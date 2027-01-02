/**
 * 底层 Agent 后端管理器：统一调度默认的 DSH 宿主 Agent 与可插拔的本地外部 Agent CLI。
 *
 * - 选 `dsh`（默认）时完全退让给宿主原有的 `wakeLecturer` / `promptSession` / `agents`，零行为变化。
 * - 选外部 CLI（如 Claude Code / Codex / Antigravity / OpenCode / Custom）时：
 *   1. 懒启动本地环回 MCP Bridge，把 Grind 现有工具（含校验、草稿修补）直接暴露给外部 Agent；
 *   2. 每轮按当前模式实时拼装静态协议与动态状态（`[Course State]` / `[Whiteboard Lecture State]`）；
 *   3. 完整衔接 `Desk` 抢占逻辑：后台预备课时遇学生举手，中止当前外部子进程，立即优先答疑；
 *   4. 持久化外部会话 ID 映射（`backend-sessions.json`），重启 DSH 后仍可 `--resume`。
 */
import { readFile, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { z } from 'zod'

import { BACKEND_NAMES, BackendChoiceSchema, BackendIdSchema, DEFAULT_BACKEND } from '../../model/backend.js'
import type { BackendChatView, BackendChoice, BackendChoices, BackendId, BackendInfo, BackendModelCatalog } from '../../model/backend.js'
import type { StudyMode } from '../../model/study.js'
import type { Desk, Waits } from '../lecture/desk.js'
import type { AskEfforts } from '../lecture/effort.js'
import { isRunning as isHostRunning, wake as wakeHost, type Said, type WakeResult } from '../lecture/prompt.js'
import type { OwnModels } from '../own-model.js'
import { soon } from '../own-model.js'
import { promptSession } from '../tutor/prompt.js'
import { BackendChatStore } from './chat-store.js'
import { BUILTIN_DRIVERS } from './drivers.js'
import { prepareTurnFiles, writeJsonAtomic } from './exec.js'
import { McpBridge } from './mcp-bridge.js'
import { BackendUnavailableError } from './types.js'
import type { AgentDriver, DriverEvent, PromptProvider, ToolBridge } from './types.js'

const SessionBindingSchema = z.object({
  backendId: BackendIdSchema,
  externalSessionId: z.string().min(1).max(300).optional(),
  cwd: z.string().min(1).max(1000).optional(),
})
type SessionBinding = z.infer<typeof SessionBindingSchema>

interface QueuedTurn {
  readonly mode: StudyMode
  readonly text: string
}

interface ActiveRun {
  controller: AbortController | undefined
  readonly queue: QueuedTurn[]
  running: boolean
  toolCallsThisTurn: number
}

export interface WakeOptions {
  readonly mode: StudyMode
  readonly midTurn?: boolean | undefined
  readonly waits?: Waits | undefined
  readonly said?: Said | undefined
  readonly desk?: Desk | undefined
  readonly efforts?: AskEfforts | undefined
  readonly models?: OwnModels | undefined
}

export class BackendManager {
  #current: BackendChoice = DEFAULT_BACKEND
  readonly #drivers: Map<Exclude<BackendId, 'dsh'>, AgentDriver>
  readonly #bindings = new Map<string, SessionBinding>()
  readonly #runs = new Map<string, ActiveRun>()
  readonly #listeners = new Set<(event: DriverEvent) => void>()
  readonly #bridge: McpBridge
  readonly #chats: BackendChatStore
  #prompts: PromptProvider | undefined
  #desk: Desk | undefined
  #saving: Promise<void> = Promise.resolve()

  constructor(
    private readonly ctx: Context,
    tools: ToolBridge,
    options: { readonly dir?: string; readonly drivers?: ReadonlyMap<Exclude<BackendId, 'dsh'>, AgentDriver>; readonly version?: string } = {},
  ) {
    this.dir = options.dir ?? join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'diagnostic-tutor')
    this.#drivers = new Map(options.drivers ?? BUILTIN_DRIVERS)
    this.#chats = new BackendChatStore(this.dir)
    this.#bridge = new McpBridge(tools, (event) => {
      if (event.type === 'tool/call') {
        const run = this.#runs.get(event.sessionId)
        if (run) run.toolCallsThisTurn += 1
        this.#chats.append(event.sessionId, { id: event.callId, role: 'tool', toolName: event.name, text: event.name })
      } else if (event.type === 'tool/result') {
        this.#chats.markToolResult(event.sessionId, event.callId, event.isError)
      }
      this.#emit(event)
    }, options.version)
  }

  readonly dir: string

  setPromptProvider(provider: PromptProvider): void { this.#prompts = provider }
  setDesk(desk: Desk): void { this.#desk = desk }

  /** 注册自定义或第三方外部 Agent 驱动。 */
  registerDriver(driver: AgentDriver): void {
    this.#drivers.set(driver.id, driver)
  }

  get current(): BackendChoice { return this.#current }
  get isExternal(): boolean { return this.#current.id !== 'dsh' }

  async open(): Promise<this> {
    this.ctx.effect(() => () => this.close())
    const load = async (name: string): Promise<unknown> => JSON.parse(await readFile(join(this.dir, name), 'utf8'))
    try { this.#current = BackendChoiceSchema.parse(await load('backend.json')) } catch { /* 还没选过，默认 DSH */ }
    try {
      const parsed = z.record(z.string(), SessionBindingSchema).parse(await load('backend-sessions.json'))
      for (const [id, binding] of Object.entries(parsed)) this.#bindings.set(id, binding)
    } catch { /* 还没有外部会话映射 */ }
    return this
  }

  async close(): Promise<void> {
    for (const run of this.#runs.values()) {
      run.queue.length = 0
      run.controller?.abort()
    }
    this.#runs.clear()
    await this.#bridge.close()
    await this.#chats.flush()
    await this.#saving
  }

  onEvent(listener: (event: DriverEvent) => void): () => void {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  #emit(event: DriverEvent): void {
    for (const listener of [...this.#listeners]) listener(event)
  }

  /** 列出所有可选后端及其本机可用状态。 */
  async choices(): Promise<BackendChoices> {
    const entries = [...this.#drivers.values()]
    const detected = await Promise.all(entries.map(async (driver): Promise<BackendInfo> => {
      const customCmd = this.#current.id === driver.id ? this.#current.command : undefined
      const found = await soon(driver.detect(customCmd), { available: false })
      return {
        id: driver.id,
        name: driver.name,
        command: customCmd ?? driver.command,
        available: found.available,
        ...(found.resolvedPath === undefined ? {} : { resolvedPath: found.resolvedPath }),
        ...(found.version === undefined ? {} : { version: found.version }),
        supportsEffort: driver.supportsEffort,
        supportsResume: driver.supportsResume,
        ...(driver.supportsCustomArgs ? { supportsCustomArgs: true } : {}),
      }
    }))
    const dsh: BackendInfo = { id: 'dsh', name: BACKEND_NAMES.dsh, command: 'dsh', available: true, supportsEffort: true, supportsResume: true }
    return { current: this.#current, backends: [dsh, ...detected] }
  }

  /** 查询指定外部后端当前可用的模型与推理等级。 */
  async listModels(id: BackendId, customCommand?: string): Promise<BackendModelCatalog> {
    if (id === 'dsh') return { models: [], defaultEfforts: [] }
    const driver = this.#drivers.get(id)
    if (!driver?.listModels) return { models: [], defaultEfforts: [] }
    const command = customCommand ?? (this.#current.id === id ? this.#current.command : undefined)
    return driver.listModels(command).catch(() => ({ models: [], defaultEfforts: [] }))
  }

  /** 切换底层导师后端并落盘；切到外部 CLI 前先检查本机是否存在该可执行文件。 */
  async pick(next: BackendChoice): Promise<BackendChoice> {
    const parsed = BackendChoiceSchema.parse(next)
    if (parsed.id !== 'dsh') {
      const driver = this.#drivers.get(parsed.id)
      if (!driver) throw new BackendUnavailableError(`unknown backend "${parsed.id}"`)
      if (parsed.id === 'custom' && !parsed.command) throw new BackendUnavailableError('custom backend requires an executable command path')
      const found = await driver.detect(parsed.command)
      if (!found.available) throw new BackendUnavailableError(`command "${parsed.command ?? driver.command}" was not found on this computer`)
    }
    await this.#write('backend.json', parsed)
    this.#current = parsed
    return parsed
  }

  /** 校验当前外部后端可用（开新课时检查，避免静默失败）。 */
  async ensureReady(): Promise<void> {
    if (!this.isExternal) return
    const driver = this.#drivers.get(this.#current.id as Exclude<BackendId, 'dsh'>)
    if (!driver) throw new BackendUnavailableError(`backend "${this.#current.id}" is not registered`)
    const found = await driver.detect(this.#current.command)
    if (!found.available) throw new BackendUnavailableError(`the selected agent "${this.#current.command ?? driver.command}" is not available on this computer`)
  }

  /** 记录一门课的工作目录，供外部 CLI 启动时设置 cwd。 */
  registerRoom(sessionId: string, cwd: string): void {
    const before = this.#bindings.get(sessionId)
    this.#bindings.set(sessionId, {
      backendId: before?.backendId ?? this.#current.id,
      ...(before?.externalSessionId === undefined ? {} : { externalSessionId: before.externalSessionId }),
      cwd,
    })
    this.#keepBindings()
  }

  isRunning(sessionId: string): boolean {
    if (this.#runs.get(sessionId)?.running === true) return true
    return isHostRunning(this.ctx, sessionId)
  }

  cancel(sessionId: string): void {
    const run = this.#runs.get(sessionId)
    if (run) {
      run.queue.length = 0
      run.controller?.abort()
    }
    this.ctx.get('agents')?.get(sessionId as never)?.cancel({ kind: 'user' })
  }

  forget(sessionId: string): void {
    this.cancel(sessionId)
    this.#runs.delete(sessionId)
    this.#chats.forget(sessionId)
    if (this.#bindings.delete(sessionId)) this.#keepBindings()
  }

  carry(from: string, to: string): void {
    this.#chats.carry(from, to)
    const before = this.#bindings.get(from)
    if (!before) return
    this.#bindings.delete(from)
    this.#bindings.set(to, before)
    this.#keepBindings()
  }

  /** 读取侧边栏「导师对话」的外部 Agent 聊天记录与运行状态。 */
  async chatView(sessionId: string): Promise<BackendChatView> {
    const messages = await this.#chats.load(sessionId)
    const binding = this.#bindings.get(sessionId)
    const externalSessionId = binding?.backendId === this.#current.id ? binding.externalSessionId : undefined
    return {
      backend: this.#current,
      ...(externalSessionId === undefined ? {} : { externalSessionId }),
      running: this.isRunning(sessionId),
      messages,
    }
  }

  /** 学习者在右侧边栏直接向当前外部 Agent 发消息，继续同一会话上下文。 */
  sendChat(sessionId: string, mode: StudyMode, text: string): WakeResult {
    return this.wake(sessionId, text, { mode, midTurn: true, waits: 'waits', said: true, desk: this.#desk })
  }

  /** 唤醒导师：默认走 DSH 宿主，切到外部后端时走本地 CLI + MCP Bridge。 */
  wake(sessionId: string, text: string, opts: WakeOptions): WakeResult {
    if (!this.isExternal) {
      if (opts.mode === 'review') return promptSession(this.ctx, sessionId, text, opts.said, opts.models)
      return wakeHost(this.ctx, sessionId, text, {
        ...(opts.midTurn === undefined ? {} : { midTurn: opts.midTurn }),
        waits: opts.waits,
        said: opts.said,
        ...(opts.desk === undefined ? {} : { desk: opts.desk }),
        efforts: opts.efforts,
      })
    }

    const driver = this.#drivers.get(this.#current.id as Exclude<BackendId, 'dsh'>)
    if (!driver) return { prompted: false, reason: 'backend-unavailable' }

    // 学习者可见的话同步记入外部 Agent 对话流，让侧边栏与白板共享同一份上下文
    const visible = opts.said === true ? text : typeof opts.said === 'string' ? opts.said : undefined
    if (visible?.trim()) this.#chats.append(sessionId, { role: 'user', text: visible.trim() })

    const run = this.#runs.get(sessionId) ?? { controller: undefined, queue: [], running: false, toolCallsThisTurn: 0 }
    this.#runs.set(sessionId, run)

    const yields = opts.waits !== undefined && opts.desk?.wait(sessionId, opts.waits) === true
    if (opts.midTurn !== false && yields && run.running) {
      opts.desk!.stopped(sessionId)
      // 取消正在进行的后台预备课子进程，把学习者正等着的问题插到队首优先执行
      run.queue.unshift({ mode: opts.mode, text })
      run.controller?.abort()
      return { prompted: true }
    }

    run.queue.push({ mode: opts.mode, text })
    if (!run.running) void this.#drain(sessionId, run)
    return { prompted: true }
  }

  async #drain(sessionId: string, run: ActiveRun): Promise<void> {
    if (run.running) return
    run.running = true
    try {
      while (run.queue.length > 0) {
        const next = run.queue.shift()!
        const choice = this.#current
        if (choice.id === 'dsh') break
        const driver = this.#drivers.get(choice.id)
        if (!driver) break

        await this.#executeOne(sessionId, run, driver, choice, next)
      }
    } finally {
      run.running = false
      run.controller = undefined
      if (run.queue.length === 0) this.#runs.delete(sessionId)
    }
  }

  async #executeOne(sessionId: string, run: ActiveRun, driver: AgentDriver, choice: BackendChoice, turn: QueuedTurn): Promise<void> {
    const controller = new AbortController()
    run.controller = controller
    run.toolCallsThisTurn = 0

    let tempDir: string | undefined
    let reason: 'completed' | 'aborted' | 'error' = 'completed'
    let errorMessage: string | undefined

    try {
      await this.#bridge.ensureStarted()
      const mcpUrl = this.#bridge.urlFor(sessionId)
      const snapshot = this.#prompts?.(sessionId, turn.mode) ?? { systemPrompt: '', dynamicContext: '' }
      const files = await prepareTurnFiles(join(this.dir, 'tmp'), mcpUrl, this.#bridge.token, snapshot.systemPrompt)
      tempDir = files.tempDir

      const binding = this.#bindings.get(sessionId)
      const cwd = binding?.cwd ?? this.#cwdFromHost(sessionId) ?? process.cwd()
      const sameBackend = binding?.backendId === choice.id
      const externalSessionId = sameBackend ? binding?.externalSessionId : undefined

      const onExternalSessionId = (id: string): void => {
        const latest = this.#bindings.get(sessionId)
        if (latest?.backendId === choice.id && latest.externalSessionId === id) return
        this.#bindings.set(sessionId, { backendId: choice.id, externalSessionId: id, cwd })
        this.#keepBindings()
      }

      const invoke = (resumeId: string | undefined) => driver.runTurn(
        { sessionId, cwd, mode: turn.mode, systemPrompt: snapshot.systemPrompt, dynamicContext: snapshot.dynamicContext, userText: turn.text, choice },
        { externalSessionId: resumeId, mcpUrl, mcpToken: this.#bridge.token, mcpConfigPath: files.mcpConfigPath, systemPromptFile: files.systemPromptFile, tempDir: files.tempDir, signal: controller.signal, onExternalSessionId, onEvent: (event) => this.#emit(event) },
      )

      let replyText = ''
      try {
        const result = await invoke(externalSessionId)
        replyText = result.text
        if (result.externalSessionId) onExternalSessionId(result.externalSessionId)
      } catch (error) {
        // 如果旧的外部会话 ID 已被清理且本轮尚未调用任何工具，自动降级为新会话重试一次
        if (!controller.signal.aborted && externalSessionId !== undefined && run.toolCallsThisTurn === 0) {
          this.ctx.logger.warn(`[diagnostic-tutor] ${driver.name} resume failed for ${sessionId}, starting fresh session: ${String(error)}`)
          this.#bindings.set(sessionId, { backendId: choice.id, cwd })
          this.#keepBindings()
          const retry = await invoke(undefined)
          replyText = retry.text
          if (retry.externalSessionId) onExternalSessionId(retry.externalSessionId)
        } else {
          throw error
        }
      }
      if (replyText.trim()) this.#chats.append(sessionId, { role: 'assistant', text: replyText.trim() })
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        reason = 'aborted'
      } else {
        reason = 'error'
        errorMessage = error instanceof Error ? error.message : String(error)
        this.#chats.append(sessionId, { role: 'error', text: errorMessage })
        this.ctx.logger.warn(`[diagnostic-tutor] external agent "${driver.id}" failed on ${sessionId}: ${errorMessage}`)
      }
    } finally {
      if (run.controller === controller) run.controller = undefined
      if (tempDir) await rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
      this.#emit({ type: 'turn/end', sessionId, reason, ...(errorMessage === undefined ? {} : { error: errorMessage }) })
    }
  }

  #cwdFromHost(sessionId: string): string | undefined {
    const agent = this.ctx.get('agents')?.get(sessionId as never) as { session?: { meta?: { cwd?: string } } } | undefined
    return agent?.session?.meta?.cwd
  }

  #keepBindings(): void {
    this.#saving = this.#saving
      .then(() => this.#write('backend-sessions.json', Object.fromEntries(this.#bindings)))
      .catch(() => undefined)
  }

  async #write(name: string, value: unknown): Promise<void> {
    await writeJsonAtomic(join(this.dir, name), value)
  }
}
