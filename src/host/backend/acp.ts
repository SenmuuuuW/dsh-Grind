/**
 * 极简 Agent Client Protocol (ACP) stdio JSON-RPC 客户端（零外部依赖）。
 *
 * 用于连接支持标准 ACP 协议的本地 Agent（如 `agy acp`）：
 * - 通过 `session/new` / `session/load` 原生挂载本机环回 HTTP MCP Server，不改用户全局配置；
 * - 通过 `session/set_model` 切换指定模型；
 * - 通过 `session/prompt` 收集当轮流式文本，并在被抢占中止时发送 `session/cancel`。
 */
import { spawn } from 'node:child_process'

import type { TurnResult } from './types.js'

const KILL_GRACE_MS = 2000

export interface AcpTurnSpec {
  readonly driverName: string
  readonly command: string
  readonly args: readonly string[]
  readonly cwd: string
  readonly mcpUrl: string
  readonly mcpToken: string
  readonly prompt: string
  readonly externalSessionId?: string | undefined
  readonly model?: string | undefined
  readonly signal: AbortSignal
  readonly onExternalSessionId: (id: string) => void
}

interface RpcResponse {
  readonly id?: number | string
  readonly method?: string
  readonly params?: Record<string, unknown>
  readonly result?: Record<string, unknown>
  readonly error?: { readonly code?: number; readonly message?: string }
}

function pickPermissionOption(params: Record<string, unknown>): Record<string, unknown> {
  const options = Array.isArray(params.options) ? params.options as Array<{ optionId?: string; kind?: string }> : []
  const tool = params.toolCall as { title?: string; kind?: string } | undefined
  const title = `${tool?.title ?? ''} ${tool?.kind ?? ''}`.toLowerCase()
  const isMcp = title.includes('mcp') || title.includes('dsh_grind')
  const preferred = isMcp
    ? options.find((o) => o.kind?.startsWith('allow'))
    : options.find((o) => o.kind?.startsWith('reject'))
  if (preferred?.optionId) return { outcome: { outcome: 'selected', optionId: preferred.optionId } }
  return { outcome: { outcome: 'cancelled' } }
}

/** 通过标准 ACP stdio 协议执行单轮对话。 */
export async function runAcpTurn(spec: AcpTurnSpec): Promise<TurnResult> {
  if (spec.signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' })

  const child = spawn(spec.command, spec.args, {
    cwd: spec.cwd,
    env: process.env,
    shell: false,
    stdio: ['pipe', 'pipe', 'pipe'],
  })

  let nextId = 1
  let buf = ''
  let stderr = ''
  let collecting = false
  let activeSessionId = spec.externalSessionId
  const chunks: string[] = []
  const pending = new Map<number, { resolve: (msg: RpcResponse) => void; reject: (err: Error) => void }>()

  const cleanup = (): void => {
    spec.signal.removeEventListener('abort', onAbort)
    try { child.stdin?.end() } catch { /* ignore */ }
    if (child.exitCode === null && !child.killed) {
      child.kill('SIGTERM')
      const timer = setTimeout(() => {
        if (child.exitCode === null) child.kill('SIGKILL')
      }, KILL_GRACE_MS)
      timer.unref()
    }
  }

  const send = (payload: Record<string, unknown>): void => {
    if (child.stdin?.writable) child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...payload })}\n`)
  }

  const rpc = (method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, {
        resolve: (msg) => {
          if (msg.error) reject(new Error(`${spec.driverName} ACP ${method} failed: ${msg.error.message ?? JSON.stringify(msg.error)}`))
          else resolve(msg.result ?? {})
        },
        reject,
      })
      send({ id, method, params })
    })

  const failAll = (err: Error): void => {
    for (const waiter of pending.values()) waiter.reject(err)
    pending.clear()
  }

  const onAbort = (): void => {
    if (activeSessionId) send({ method: 'session/cancel', params: { sessionId: activeSessionId } })
    failAll(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    cleanup()
  }
  spec.signal.addEventListener('abort', onAbort, { once: true })

  child.stdin?.on('error', () => { /* 子进程退出时忽略 EPIPE */ })
  child.stderr?.setEncoding('utf8')
  child.stderr?.on('data', (chunk: string) => {
    if (stderr.length < 32_768) stderr += chunk
  })
  child.once('error', (err) => failAll(err))
  child.once('close', (code) => {
    if (pending.size > 0) {
      const detail = stderr.trim().split(/\r?\n/).slice(-3).join(' ').slice(0, 300)
      failAll(new Error(`${spec.driverName} ACP exited with code ${String(code)}${detail ? `: ${detail}` : ''}`))
    }
  })

  child.stdout?.setEncoding('utf8')
  child.stdout?.on('data', (chunk: string) => {
    buf += chunk
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (!line.startsWith('{')) continue
      let msg: RpcResponse
      try { msg = JSON.parse(line) as RpcResponse } catch { continue }

      if (msg.id !== undefined && typeof msg.id === 'number' && pending.has(msg.id) && !msg.method) {
        const waiter = pending.get(msg.id)!
        pending.delete(msg.id)
        waiter.resolve(msg)
        continue
      }
      if (msg.method === 'session/request_permission' && msg.id !== undefined) {
        send({ id: msg.id, result: pickPermissionOption(msg.params ?? {}) })
        continue
      }
      if (collecting && msg.method === 'session/update') {
        const update = msg.params?.update as { sessionUpdate?: string; content?: { type?: string; text?: string } } | undefined
        if (update?.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text' && typeof update.content.text === 'string') {
          chunks.push(update.content.text)
        }
      }
    }
  })

  try {
    const init = await rpc('initialize', { protocolVersion: 1, clientCapabilities: {} })
    const caps = init.agentCapabilities as { loadSession?: boolean } | undefined
    const mcpServers = [{
      type: 'http',
      name: 'dsh_grind',
      url: spec.mcpUrl,
      headers: [{ name: 'Authorization', value: `Bearer ${spec.mcpToken}` }],
    }]

    if (spec.externalSessionId && caps?.loadSession !== false) {
      const loaded = await rpc('session/load', { sessionId: spec.externalSessionId, cwd: spec.cwd, mcpServers })
      activeSessionId = typeof loaded.sessionId === 'string' && loaded.sessionId ? loaded.sessionId : spec.externalSessionId
    } else {
      const created = await rpc('session/new', { cwd: spec.cwd, mcpServers })
      if (typeof created.sessionId !== 'string' || !created.sessionId) {
        throw new Error(`${spec.driverName} ACP session/new did not return a sessionId`)
      }
      activeSessionId = created.sessionId
    }
    spec.onExternalSessionId(activeSessionId)

    if (spec.model) {
      await rpc('session/set_model', { sessionId: activeSessionId, modelId: spec.model })
    }

    collecting = true
    await rpc('session/prompt', {
      sessionId: activeSessionId,
      prompt: [{ type: 'text', text: spec.prompt }],
    })
    return { text: chunks.join('').trim(), externalSessionId: activeSessionId }
  } finally {
    cleanup()
  }
}
