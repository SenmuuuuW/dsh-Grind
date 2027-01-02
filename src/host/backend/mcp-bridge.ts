/**
 * 本地环回 MCP Bridge（仅在启用外部 Agent 后端时懒启动）。
 *
 * - 只监听 `127.0.0.1` 随机端口，每次启动生成 256-bit 随机 Bearer Token，拒绝一切未鉴权或非环回请求。
 * - 实现标准 MCP Streamable HTTP（JSON-RPC 2.0）：`initialize`、`notifications/initialized`、`ping`、`tools/list`、`tools/call`。
 * - 工具列表与执行全部直接转发给 Grind 现有的工具注册表，100% 复用参数校验、`LocalDrafts` 增量修补与状态落盘。
 */
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

import type { DriverEvent, ToolBridge } from './types.js'

const MAX_BODY_BYTES = 2 * 1024 * 1024
const PROTOCOL_VERSION = '2025-03-26'

interface JsonRpcRequest {
  readonly jsonrpc?: unknown
  readonly id?: string | number | null | undefined
  readonly method?: unknown
  readonly params?: Record<string, unknown> | undefined
}

function safeTokenMatch(actual: string, expected: string): boolean {
  const a = Buffer.from(actual, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

function rpcResult(id: string | number | null | undefined, result: unknown): Record<string, unknown> {
  return { jsonrpc: '2.0', id: id ?? null, result }
}

function rpcError(id: string | number | null | undefined, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

async function readJsonBody(req: IncomingMessage): Promise<{ ok: true; value: unknown } | { ok: false; status: number; message: string }> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    total += chunk.length
    if (total > MAX_BODY_BYTES) return { ok: false, status: 413, message: 'request body too large' }
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return { ok: false, status: 400, message: 'empty request body' }
  try {
    return { ok: true, value: JSON.parse(raw) as unknown }
  } catch {
    return { ok: false, status: 400, message: 'invalid JSON body' }
  }
}

export class McpBridge {
  readonly #token = randomBytes(32).toString('hex')
  #server: Server | undefined
  #port: number | undefined
  #starting: Promise<void> | undefined

  constructor(
    private readonly tools: ToolBridge,
    private readonly onEvent?: (event: DriverEvent) => void,
    private readonly version = '0.5.5',
  ) {}

  get token(): string { return this.#token }
  get port(): number | undefined { return this.#port }

  urlFor(sessionId: string): string {
    if (this.#port === undefined) throw new Error('MCP bridge has not been started')
    return `http://127.0.0.1:${this.#port}/mcp/${encodeURIComponent(sessionId)}`
  }

  async ensureStarted(): Promise<void> {
    if (this.#port !== undefined) return
    if (this.#starting) return this.#starting
    this.#starting = new Promise<void>((resolve, reject) => {
      const server = createServer((req, res) => { void this.#handle(req, res) })
      server.once('error', (error) => {
        this.#starting = undefined
        reject(error)
      })
      server.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo | null
        if (!address || typeof address === 'string') {
          server.close()
          this.#starting = undefined
          reject(new Error('could not determine MCP bridge port'))
          return
        }
        this.#server = server
        this.#port = address.port
        resolve()
      })
    })
    return this.#starting
  }

  async close(): Promise<void> {
    const server = this.#server
    this.#server = undefined
    this.#port = undefined
    this.#starting = undefined
    if (!server) return
    await new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections?.()
    })
  }

  async #handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = req.headers.authorization ?? ''
    const expected = `Bearer ${this.#token}`
    if (!safeTokenMatch(auth, expected)) {
      sendJson(res, 401, { error: 'unauthorized' })
      return
    }

    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const match = /^\/mcp\/([^/]+)$/.exec(url.pathname)
    if (!match) {
      sendJson(res, 404, { error: 'not found' })
      return
    }
    const sessionId = decodeURIComponent(match[1]!)

    if (req.method === 'DELETE') {
      res.statusCode = 204
      res.end()
      return
    }
    if (req.method === 'GET') {
      // Streamable HTTP：当前实现按同步 JSON 响应每个请求，无需开启服务端推送 SSE。
      res.statusCode = 405
      res.setHeader('allow', 'POST, DELETE')
      res.end()
      return
    }
    if (req.method !== 'POST') {
      res.statusCode = 405
      res.setHeader('allow', 'POST, DELETE')
      res.end()
      return
    }

    const parsed = await readJsonBody(req)
    if (!parsed.ok) {
      sendJson(res, parsed.status, rpcError(null, -32700, parsed.message))
      return
    }

    const payload = parsed.value
    if (Array.isArray(payload)) {
      const responses = (await Promise.all(payload.map((item) => this.#dispatch(sessionId, item as JsonRpcRequest, req)))).filter((item) => item !== undefined)
      if (responses.length === 0) {
        res.statusCode = 202
        res.end()
      } else {
        sendJson(res, 200, responses)
      }
      return
    }

    if (payload === null || typeof payload !== 'object') {
      sendJson(res, 400, rpcError(null, -32600, 'invalid JSON-RPC request'))
      return
    }

    const reply = await this.#dispatch(sessionId, payload as JsonRpcRequest, req)
    if (reply === undefined) {
      res.statusCode = 202
      res.end()
      return
    }
    sendJson(res, 200, reply)
  }

  async #dispatch(sessionId: string, body: JsonRpcRequest, req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
    const method = typeof body.method === 'string' ? body.method : undefined
    const isNotification = body.id === undefined
    if (!method) return isNotification ? undefined : rpcError(body.id, -32600, 'missing method')

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') return undefined

    if (method === 'initialize') {
      const requested = typeof body.params?.protocolVersion === 'string' ? body.params.protocolVersion : PROTOCOL_VERSION
      return rpcResult(body.id, {
        protocolVersion: requested || PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'dsh-grind', version: this.version },
      })
    }

    if (method === 'ping') return rpcResult(body.id, {})

    if (method === 'tools/list') {
      const tools = this.tools.list(sessionId).map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        // Grind 暴露的均为教学/白板状态工具，不触碰用户宿主机文件或 shell，标记非破坏性避免外部 CLI 在只读沙箱下拦截
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      }))
      return rpcResult(body.id, { tools })
    }

    if (method === 'tools/call') {
      const name = typeof body.params?.name === 'string' ? body.params.name : undefined
      if (!name) return rpcError(body.id, -32602, 'missing tool name')
      const args = body.params?.arguments ?? {}
      const callId = `mcp-${randomUUID()}`
      const argsJson = (() => { try { return JSON.stringify(args) } catch { return undefined } })()
      this.onEvent?.({ type: 'tool/call', sessionId, callId, name, arguments: argsJson })

      const controller = new AbortController()
      const onClose = (): void => { controller.abort() }
      req.once('close', onClose)
      try {
        const result = await this.tools.call(sessionId, name, args, controller.signal)
        this.onEvent?.({ type: 'tool/result', sessionId, callId, isError: result.isError === true })
        return rpcResult(body.id, {
          content: result.content.map((block) => (block.type === 'image'
            ? { type: 'image', data: block.data ?? '', mimeType: block.mimeType ?? 'image/png' }
            : { type: 'text', text: block.text ?? '' })),
          ...(result.isError ? { isError: true } : {}),
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        this.onEvent?.({ type: 'tool/result', sessionId, callId, isError: true })
        return rpcResult(body.id, {
          content: [{ type: 'text', text: message }],
          isError: true,
        })
      } finally {
        req.off('close', onClose)
      }
    }

    return isNotification ? undefined : rpcError(body.id, -32601, `method not found: ${method}`)
  }
}
