/** 可插拔底层 Agent 驱动的规范接口。新增本地 CLI 或协议驱动只需实现 `AgentDriver`。 */
import type { BackendChoice, BackendId, BackendModelCatalog } from '../../model/backend.js'
import type { StudyMode } from '../../model/study.js'

export interface ExposedTool {
  readonly name: string
  readonly description: string
  readonly inputSchema: Record<string, unknown>
}

export interface ToolCallContent {
  readonly type: 'text' | 'image'
  readonly text?: string | undefined
  readonly data?: string | undefined
  readonly mimeType?: string | undefined
}

export interface ToolCallResult {
  readonly content: readonly ToolCallContent[]
  readonly isError?: boolean | undefined
}

export interface ToolBridge {
  list(sessionId: string): readonly ExposedTool[]
  call(sessionId: string, name: string, args: unknown, signal?: AbortSignal): Promise<ToolCallResult>
}

export interface PromptSnapshot {
  readonly systemPrompt: string
  readonly dynamicContext: string
}

export type PromptProvider = (sessionId: string, mode: StudyMode) => PromptSnapshot | undefined

export type DriverEvent =
  | { readonly type: 'tool/call'; readonly sessionId: string; readonly callId: string; readonly name: string; readonly arguments?: string | undefined }
  | { readonly type: 'tool/result'; readonly sessionId: string; readonly callId: string; readonly isError: boolean }
  | { readonly type: 'turn/end'; readonly sessionId: string; readonly reason: 'completed' | 'aborted' | 'error'; readonly error?: string | undefined }

export interface DriverDetectResult {
  readonly available: boolean
  readonly resolvedPath?: string | undefined
  readonly version?: string | undefined
}

export interface TurnInput {
  readonly sessionId: string
  readonly cwd: string
  readonly mode: StudyMode
  readonly systemPrompt: string
  readonly dynamicContext: string
  readonly userText: string
  readonly choice: BackendChoice
}

export interface TurnHooks {
  readonly externalSessionId?: string | undefined
  readonly mcpUrl: string
  readonly mcpToken: string
  readonly mcpConfigPath: string
  readonly systemPromptFile: string
  readonly tempDir: string
  readonly signal: AbortSignal
  readonly onExternalSessionId: (externalSessionId: string) => void
  readonly onEvent?: ((event: DriverEvent) => void) | undefined
}

export interface TurnResult {
  readonly text: string
  readonly externalSessionId?: string | undefined
}

/** 规范化的外部 Agent 后端驱动接口。 */
export interface AgentDriver {
  readonly id: Exclude<BackendId, 'dsh'>
  readonly name: string
  readonly command: string
  readonly supportsEffort: boolean
  readonly supportsResume: boolean
  readonly supportsCustomArgs?: boolean | undefined
  detect(customCommand?: string): Promise<DriverDetectResult>
  listModels?(customCommand?: string): Promise<BackendModelCatalog>
  runTurn(input: TurnInput, hooks: TurnHooks): Promise<TurnResult>
}

export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackendUnavailableError'
  }
}

/** 标记由外部 Agent MCP Bridge 创建的虚拟 Agent 作用域，避免破坏原有按 Agent 对象授权的隔离。 */
export const VIRTUAL_AGENT: unique symbol = Symbol('dsh-grind.virtual-agent')

export function isVirtualAgent(scope: unknown): boolean {
  return scope !== null && typeof scope === 'object' && (scope as Record<PropertyKey, unknown>)[VIRTUAL_AGENT] === true
}
