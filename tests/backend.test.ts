/** 可插拔底层 Agent 后端与本机环回 MCP Bridge 的端到端测试。 */
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BackendManager, McpBridge, parseAgyModels, parseClaudeCatalog, parseCodexCache, parseOpencodeVerbose, resolveCommand, runAcpTurn } from '../src/host/backend/index.js'
import type { AgentDriver, ToolBridge, TurnHooks, TurnInput } from '../src/host/backend/index.js'
import { Desk } from '../src/host/lecture/desk.js'
import { boot } from './boot.js'

const tempDirs: string[] = []
afterEach(async () => {
  while (tempDirs.length) await rm(tempDirs.pop()!, { recursive: true, force: true })
})

/** 写出一个可执行的 Node 模拟 CLI 脚本（支持跨平台，用于真实子进程 + MCP 端到端测试）。 */
async function writeMockCli(scriptBody: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'grind-mock-cli-'))
  tempDirs.push(dir)
  const file = join(dir, 'mock-agent.mjs')
  await writeFile(file, `#!${process.execPath}\n${scriptBody}`, { mode: 0o755 })
  await chmod(file, 0o755)
  return file
}

async function waitFor(check: () => Promise<boolean> | boolean, label: string, timeoutMs = 2500): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
  throw new Error(`timed out waiting for: ${label}`)
}

describe('McpBridge', () => {
  it('校验 Bearer Token，并把 tools/list 与 tools/call 转发到 ToolBridge', async () => {
    const events: string[] = []
    const toolBridge: ToolBridge = {
      list: (sessionId) => sessionId === 's1'
        ? [{ name: 'course_ask', description: 'Ask questions', inputSchema: { type: 'object', properties: { n: { type: 'number' } } } }]
        : [],
      call: async (sessionId, name, args) => {
        if (name === 'boom') throw new Error('rejected: bad args')
        return { content: [{ type: 'text', text: JSON.stringify({ sessionId, name, args }) }] }
      },
    }
    const bridge = new McpBridge(toolBridge, (event) => events.push(`${event.type}:${event.sessionId}`))
    await bridge.ensureStarted()
    try {
      const url = bridge.urlFor('s1')
      // 未带 Token 或错误 Token 一律 401
      expect((await fetch(url, { method: 'POST', body: '{}' })).status).toBe(401)
      expect((await fetch(url, { method: 'POST', headers: { authorization: 'Bearer wrong' }, body: '{}' })).status).toBe(401)

      const rpc = async (body: unknown, target = url) => {
        const res = await fetch(target, {
          method: 'POST',
          headers: { authorization: `Bearer ${bridge.token}`, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        return { status: res.status, json: res.status === 200 ? await res.json() as Record<string, unknown> : null }
      }

      const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } })
      expect(init.status).toBe(200)
      expect((init.json?.result as { serverInfo: { name: string } }).serverInfo.name).toBe('dsh-grind')

      const notif = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })
      expect(notif.status).toBe(202)

      const listed = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
      const listedTools = (listed.json?.result as { tools: { name: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } }[] }).tools
      expect(listedTools.map((t) => t.name)).toEqual(['course_ask'])
      expect(listedTools[0]?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false })
      // 其他无关会话看不到工具
      const otherListed = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, bridge.urlFor('s2'))
      expect((otherListed.json?.result as { tools: unknown[] }).tools).toEqual([])

      const called = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'course_ask', arguments: { n: 2 } } })
      expect(called.json?.result).toEqual({ content: [{ type: 'text', text: '{"sessionId":"s1","name":"course_ask","args":{"n":2}}' }] })

      const failed = await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'boom', arguments: {} } })
      expect(failed.json?.result).toEqual({ content: [{ type: 'text', text: 'rejected: bad args' }], isError: true })
      expect(events).toEqual(['tool/call:s1', 'tool/result:s1', 'tool/call:s1', 'tool/result:s1'])
    } finally {
      await bridge.close()
    }
  })
})

describe('BackendManager HTTP & end-to-end external CLI', () => {
  it('默认使用 DSH 后端；校验配置、持久化切换，且切到外部 CLI 后不依赖 DSH 默认模型即可开课', async () => {
    const mockExe = await writeMockCli('process.exit(0)\n')
    const first = await boot()
    first.ctx.provide('workspaceRegistry' as never, { get: () => ({ path: first.root }), archivedSessionIds: [] } as never)

    expect((await first.call('/diagnostic-tutor/study/backend')).body).toMatchObject({ ok: true, current: { id: 'dsh' } })
    const choices = await first.call('/diagnostic-tutor/study/backend/choices')
    expect(choices.status).toBe(200)
    expect((choices.body.backends as { id: string }[]).map((b) => b.id)).toEqual(['dsh', 'claude-code', 'codex', 'antigravity', 'opencode', 'custom'])

    // 无效参数或不存在的命令被拒绝
    expect((await first.call('/diagnostic-tutor/study/backend', { backend: { id: 'nope' } })).status).toBe(400)
    expect((await first.call('/diagnostic-tutor/study/backend', { backend: { id: 'custom' } })).status).toBe(409)
    expect((await first.call('/diagnostic-tutor/study/backend', { backend: { id: 'custom', command: '/nonexistent/grind-agent-bin' } })).status).toBe(409)

    // 切到真实存在的自定义 CLI（此时 DSH 根本没有配置 agentDefaultModel）
    const saved = await first.call('/diagnostic-tutor/study/backend', { backend: { id: 'custom', command: mockExe, model: 'test-model', effort: 'high' } })
    expect(saved.status).toBe(200)
    expect(saved.body.current).toEqual({ id: 'custom', command: mockExe, model: 'test-model', effort: 'high' })
    expect(await readFile(join(first.root, 'diagnostic-tutor', 'backend.json'), 'utf8')).toContain('test-model')

    // 无 DSH 默认模型时仍能顺利建课房间
    const room = await first.call('/diagnostic-tutor/study/room', { workspaceId: 'w' })
    expect(room.status).toBe(200)
    expect(String(room.body.sessionId)).toMatch(/^session-/)
    await first.stop()

    // 重启后配置仍保留；损坏的 backend.json 自动回退到 dsh
    const second = await boot({ dir: first.root })
    expect((await second.call('/diagnostic-tutor/study/backend')).body.current).toEqual({ id: 'custom', command: mockExe, model: 'test-model', effort: 'high' })
    await second.stop()

    await writeFile(join(first.root, 'diagnostic-tutor', 'backend.json'), '{"id":')
    const third = await boot({ dir: first.root })
    expect((await third.call('/diagnostic-tutor/study/backend')).body.current).toEqual({ id: 'dsh' })
  })

  it('通过本地外部 CLI + MCP Bridge 完成真实开课并调用 course_ask 落盘，且跨轮复用外部 sessionId', async () => {
    const captureDir = await mkdtemp(join(tmpdir(), 'grind-capture-'))
    tempDirs.push(captureDir)
    const logFile = join(captureDir, 'turns.jsonl')

    // 真实子进程脚本：读取 stdin 和环境变量，连上 MCP Bridge 调 course_ask，并输出 session_id
    const mockExe = await writeMockCli(`
import { appendFileSync, readFileSync } from 'node:fs'

let stdin = ''
for await (const chunk of process.stdin) stdin += chunk

const url = process.env.DSH_GRIND_MCP_URL
const token = process.env.DSH_GRIND_MCP_TOKEN
const sysFile = process.env.DSH_GRIND_SYSTEM_PROMPT_FILE
const prevSession = process.env.DSH_GRIND_SESSION_ID || ''
const systemText = sysFile ? readFileSync(sysFile, 'utf8') : ''

const callMcp = async (method, params, id) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  })
  return res.json()
}

const listed = await callMcp('tools/list', {}, 1)
const toolNames = listed.result.tools.map((t) => t.name)

let toolResult = null
if (!prevSession) {
  toolResult = await callMcp('tools/call', {
    name: 'course_ask',
    arguments: {
      questions: [
        { question: '你之前写过代码吗？', options: ['写过一点', '完全没写过'], multi: false },
        { question: '更想先看哪类例子？', options: ['数据分析', '自动化脚本', '小游戏'], multi: true },
      ],
    },
  }, 2)
}

appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({
  prevSession,
  hasProtocol: systemText.includes('course_ask'),
  hasState: stdin.includes('[Course State]'),
  toolNames,
  toolOk: !toolResult?.result?.isError,
}) + '\\n')

console.log(JSON.stringify({ type: 'result', session_id: 'ext-cli-session-99', result: 'done' }))
`)

    const it = await boot()
    it.ctx.provide('workspaceRegistry' as never, { get: () => ({ path: it.root }), archivedSessionIds: [] } as never)
    expect((await it.call('/diagnostic-tutor/study/backend', { backend: { id: 'custom', command: mockExe } })).status).toBe(200)

    const room = await it.call('/diagnostic-tutor/study/room', { workspaceId: 'w' })
    expect(room.status).toBe(200)
    const sessionId = String(room.body.sessionId)

    const started = await it.call('/diagnostic-tutor/course/start', {
      sessionId,
      kind: 'short',
      topic: 'Python 列表推导式',
      locale: 'zh',
    })
    expect(started.status).toBe(200)
    expect(started.body.prompted).toBe(true)

    // 等外部 CLI 子进程通过 MCP 调完 course_ask 并结束
    await waitFor(async () => {
      const state = await it.call(`/diagnostic-tutor/course/state?sessionId=${encodeURIComponent(sessionId)}`)
      const view = state.body.view as { asking?: { questions: unknown[] } | null } | null
      return Boolean(view?.asking && view.asking.questions.length === 2 && state.body.tutorRunning === false)
    }, 'first turn course_ask')

    const recorded = JSON.parse((await readFile(logFile, 'utf8')).trim()) as {
      prevSession: string; hasProtocol: boolean; hasState: boolean; toolNames: string[]; toolOk: boolean
    }
    expect(recorded.prevSession).toBe('')
    expect(recorded.hasProtocol).toBe(true)
    expect(recorded.hasState).toBe(true)
    expect(recorded.toolNames).toContain('course_ask')
    expect(recorded.toolNames).toContain('whiteboard_teach')
    expect(recorded.toolOk).toBe(true)

    // 检查外部 sessionId 已持久化，且下一轮唤醒时带上了该 sessionId
    const bindings = JSON.parse(await readFile(join(it.root, 'diagnostic-tutor', 'backend-sessions.json'), 'utf8')) as Record<string, { externalSessionId?: string }>
    expect(bindings[sessionId]?.externalSessionId).toBe('ext-cli-session-99')

    const stateBefore = await it.call(`/diagnostic-tutor/course/state?sessionId=${encodeURIComponent(sessionId)}`)
    const roundId = (stateBefore.body.view as { asking: { id: string } }).asking.id
    const basicsRes = await it.call('/diagnostic-tutor/course/basics', { sessionId, answers: [{ question: '基础', answer: '学过一点 Python 语法' }] })
    expect(basicsRes.status).toBe(200)
    const ansRes = await it.call('/diagnostic-tutor/course/answers', { sessionId, roundId, answers: ['完全没写过', '自动化脚本'] })
    expect(ansRes.status).toBe(200)

    await waitFor(async () => {
      const lines = (await readFile(logFile, 'utf8')).trim().split('\n')
      return lines.length >= 2
    }, 'second turn resume')
    const secondTurn = JSON.parse((await readFile(logFile, 'utf8')).trim().split('\n')[1]!) as { prevSession: string }
    expect(secondTurn.prevSession).toBe('ext-cli-session-99')

    // 侧边栏直接发消息，续接同一个外部 sessionId，并把对话与工具调用记入外部对话记录
    const sent = await it.call('/diagnostic-tutor/study/backend/chat', { sessionId, text: '列表推导式和 map 有啥区别？' })
    expect(sent.status).toBe(200)
    await waitFor(async () => {
      const chat = await it.call(`/diagnostic-tutor/study/backend/chat?sessionId=${encodeURIComponent(sessionId)}`)
      const messages = (chat.body.messages as { role: string; text: string }[]) ?? []
      return chat.body.running === false && messages.some((m) => m.role === 'user' && m.text.includes('map')) && messages.filter((m) => m.role === 'assistant').length >= 3
    }, 'sidebar external chat turn')
    const chatAfter = await it.call(`/diagnostic-tutor/study/backend/chat?sessionId=${encodeURIComponent(sessionId)}`)
    expect(chatAfter.body.externalSessionId).toBe('ext-cli-session-99')
    const roles = (chatAfter.body.messages as { role: string; toolName?: string }[]).map((m) => m.toolName ? `tool:${m.toolName}` : m.role)
    expect(roles).toContain('tool:course_ask')
    expect(roles).toContain('user')
    expect(roles).toContain('assistant')
    const thirdTurn = JSON.parse((await readFile(logFile, 'utf8')).trim().split('\n')[2]!) as { prevSession: string }
    expect(thirdTurn.prevSession).toBe('ext-cli-session-99')
  })
})

describe('BackendManager preemption with Desk', () => {
  it('后台预备课进行中时，学习者举手会中止旧子进程并插队执行答疑', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'grind-preempt-'))
    tempDirs.push(dir)
    const ctx = new Context()
    const order: string[] = []
    let releasePrep: (() => void) | undefined
    let prepStarted!: () => void
    const prepReady = new Promise<void>((resolve) => { prepStarted = resolve })

    const fakeDriver: AgentDriver = {
      id: 'claude-code',
      name: 'Fake Claude',
      command: 'fake-claude',
      supportsEffort: true,
      supportsResume: true,
      detect: async () => ({ available: true, resolvedPath: '/bin/fake-claude', version: '1.0.0' }),
      runTurn: async (input: TurnInput, hooks: TurnHooks) => {
        order.push(`start:${input.userText}`)
        if (input.userText === 'prep') {
          prepStarted()
          await new Promise<void>((resolve, reject) => {
            releasePrep = resolve
            hooks.signal.addEventListener('abort', () => {
              order.push('aborted:prep')
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
            }, { once: true })
          })
        }
        order.push(`done:${input.userText}`)
        return { text: 'ok', externalSessionId: 'fake-s1' }
      },
    }

    const tools: ToolBridge = { list: () => [], call: async () => ({ content: [{ type: 'text', text: '{}' }] }) }
    const manager = await new BackendManager(ctx, tools, { dir, drivers: new Map([['claude-code', fakeDriver]]) }).open()
    try {
      await manager.pick({ id: 'claude-code' })
      const desk = new Desk()
      desk.ours('s1')
      // 1. 后台提前备课（不传 waits）
      expect(manager.wake('s1', 'prep', { mode: 'course', midTurn: true, desk }).prompted).toBe(true)
      await prepReady
      expect(manager.isRunning('s1')).toBe(true)

      // 2. 学习者举手（传 waits）应立刻抢占中止 prep 并优先执行 hand
      const finished = vi.fn()
      manager.onEvent((event) => {
        if (event.type === 'turn/end') finished(event.reason)
      })
      expect(manager.wake('s1', 'hand', { mode: 'course', midTurn: true, waits: 'waits', desk }).prompted).toBe(true)

      await waitFor(() => order.includes('done:hand') && !manager.isRunning('s1'), 'preempted hand turn')
      expect(order).toEqual(['start:prep', 'aborted:prep', 'start:hand', 'done:hand'])
      expect(finished).toHaveBeenCalledWith('aborted')
      expect(finished).toHaveBeenCalledWith('completed')
      releasePrep?.()
    } finally {
      await manager.close()
      await ctx.fiber.dispose()
    }
  })

  it('resolveCommand 能识别本机 node 可执行文件并拒绝不存在的命令', async () => {
    expect(await resolveCommand(process.execPath)).toBe(process.execPath)
    expect(await resolveCommand('definitely-not-a-real-grind-cli-binary-xyz')).toBeUndefined()
  })

  it('能正确解析 Antigravity / Codex / OpenCode / Claude 的模型与推理等级目录', () => {
    const agy = parseAgyModels([
      'Fetching available models...',
      'gemini-4-neon-high\tGemini Neon (High)',
      'gemini-pro-orchestrator\tOrchestrator (Carbon)',
    ].join('\n'))
    expect(agy.models).toEqual([
      { id: 'gemini-4-neon-high', name: 'Gemini Neon (High)', efforts: [] },
      { id: 'gemini-pro-orchestrator', name: 'Orchestrator (Carbon)', efforts: agy.defaultEfforts },
    ])

    const codex = parseCodexCache(JSON.stringify({
      models: [
        { slug: 'hidden-one', display_name: 'Hidden', visibility: 'hide', supported_reasoning_levels: ['low'] },
        { slug: 'gpt-6-luna', display_name: 'GPT-6-Luna', visibility: 'list', supported_reasoning_levels: [{ effort: 'low' }, { effort: 'high' }, { effort: 'xhigh' }] },
      ],
    }), 'model = "custom-codex"\n')
    expect(codex.models.map((m) => m.id)).toEqual(['custom-codex', 'gpt-6-luna'])
    expect(codex.models[1]?.efforts.map((e) => e.id)).toEqual(['low', 'high', 'xhigh'])

    const oc = parseOpencodeVerbose([
      'opencode/big-pickle',
      '{"id":"big-pickle","name":"Big Pickle","variants":{"low":{},"max":{}}}',
      'naiwa/claude-sonnet',
      '{"id":"claude-sonnet","name":"Claude Sonnet","variants":{}}',
    ].join('\n'))
    expect(oc.models).toEqual([
      { id: 'opencode/big-pickle', name: 'Big Pickle', group: 'opencode', efforts: [{ id: 'low', name: 'Low' }, { id: 'max', name: 'Max' }] },
      { id: 'naiwa/claude-sonnet', name: 'Claude Sonnet', group: 'naiwa', efforts: [] },
    ])

    const claude = parseClaudeCatalog(
      "  --effort <level>  Effort level (low, medium, high, max)\n  --model <model>   Use an alias (e.g. 'fable', 'opus', or 'sonnet')\n",
      JSON.stringify({ model: 'my-custom-model', modelPicker: { options: [{ model: 'picker/model-a', label: 'Picker A' }] } }),
    )
    expect(claude.models.map((m) => m.id)).toEqual(['my-custom-model', 'picker/model-a', 'fable', 'opus', 'sonnet', 'haiku'])
    expect(claude.defaultEfforts.map((e) => e.id)).toEqual(['low', 'medium', 'high', 'max'])
  })

  it('runAcpTurn 支持新建会话、session/load 续接、忽略历史回放并只收集当轮回复', async () => {
    const mockAcp = await writeMockCli(`
import { createInterface } from 'node:readline'
const rl = createInterface({ input: process.stdin })
const write = (obj) => process.stdout.write(JSON.stringify(obj) + '\\n')
let selectedModel = ''
let mcpCount = 0
rl.on('line', (line) => {
  const msg = JSON.parse(line)
  if (msg.method === 'initialize') {
    write({ jsonrpc: '2.0', id: msg.id, result: { agentCapabilities: { loadSession: true } } })
  } else if (msg.method === 'session/new') {
    mcpCount = msg.params.mcpServers.length
    write({ jsonrpc: '2.0', id: msg.id, result: { sessionId: 'acp-s-42' } })
  } else if (msg.method === 'session/load') {
    mcpCount = msg.params.mcpServers.length
    // 模拟 ACP 协议回放历史消息（客户端应忽略，不能拼进本轮回复）
    write({ jsonrpc: '2.0', method: 'session/update', params: { update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'OLD_HISTORY' } } } })
    write({ jsonrpc: '2.0', id: msg.id, result: { sessionId: msg.params.sessionId } })
  } else if (msg.method === 'session/set_model') {
    selectedModel = msg.params.modelId
    write({ jsonrpc: '2.0', id: msg.id, result: {} })
  } else if (msg.method === 'session/prompt') {
    write({ jsonrpc: '2.0', method: 'session/update', params: { update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'reply:' + selectedModel + ':' + mcpCount + ':' + msg.params.prompt[0].text } } } })
    write({ jsonrpc: '2.0', id: msg.id, result: { stopReason: 'end_turn' } })
  }
})
`)
    const ids: string[] = []
    const ac = new AbortController()
    const first = await runAcpTurn({
      driverName: 'Mock ACP',
      command: mockAcp,
      args: [],
      cwd: process.cwd(),
      mcpUrl: 'http://127.0.0.1:9999/mcp/s1',
      mcpToken: 'tok',
      prompt: 'turn1',
      model: 'gemini-4-neon-high',
      signal: ac.signal,
      onExternalSessionId: (id) => ids.push(id),
    })
    expect(first).toEqual({ text: 'reply:gemini-4-neon-high:1:turn1', externalSessionId: 'acp-s-42' })
    expect(ids).toEqual(['acp-s-42'])

    const second = await runAcpTurn({
      driverName: 'Mock ACP',
      command: mockAcp,
      args: [],
      cwd: process.cwd(),
      mcpUrl: 'http://127.0.0.1:9999/mcp/s1',
      mcpToken: 'tok',
      prompt: 'turn2',
      externalSessionId: 'acp-s-42',
      model: 'gemini-4-neon-high',
      signal: ac.signal,
      onExternalSessionId: (id) => ids.push(id),
    })
    expect(second.text).toBe('reply:gemini-4-neon-high:1:turn2')
    expect(second.text).not.toContain('OLD_HISTORY')
  })
})
