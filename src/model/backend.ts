/** 底层导师 Agent 后端的数据结构与校验。主页设置和宿主端共用。 */
import { z } from 'zod'

export const BACKEND_IDS = ['dsh', 'claude-code', 'codex', 'antigravity', 'opencode', 'custom'] as const
export type BackendId = (typeof BACKEND_IDS)[number]
export const BackendIdSchema = z.enum(BACKEND_IDS)

export const EXTERNAL_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type ExternalEffort = (typeof EXTERNAL_EFFORTS)[number]

/** 用户选定的导师后端配置。`id === 'dsh'` 时与原有行为完全一致。 */
export const BackendChoiceSchema = z.object({
  id: BackendIdSchema,
  /** 可选自定义可执行文件路径；留空按默认命令名在 PATH 中查找。 */
  command: z.string().trim().min(1).max(300).optional(),
  /** 可选覆盖模型名；留空使用该 CLI 自己的默认模型。 */
  model: z.string().trim().min(1).max(200).optional(),
  /** 可选推理档位；留空使用该 CLI 自己的默认档位。 */
  effort: z.string().trim().min(1).max(60).optional(),
  /** 仅 custom 后端使用：命令行参数模板。 */
  args: z.array(z.string().max(500)).max(40).optional(),
}).strict()

export type BackendChoice = z.infer<typeof BackendChoiceSchema>

export const DEFAULT_BACKEND: BackendChoice = { id: 'dsh' }

export interface BackendEffort {
  readonly id: string
  readonly name: string
}

export interface BackendModelInfo {
  readonly id: string
  readonly name: string
  readonly group?: string | undefined
  readonly efforts: readonly BackendEffort[]
}

export interface BackendModelCatalog {
  readonly models: readonly BackendModelInfo[]
  readonly defaultEfforts: readonly BackendEffort[]
}

export interface BackendInfo {
  readonly id: BackendId
  readonly name: string
  readonly command: string
  readonly available: boolean
  readonly resolvedPath?: string | undefined
  readonly version?: string | undefined
  readonly supportsEffort: boolean
  readonly supportsResume: boolean
  readonly supportsCustomArgs?: boolean | undefined
}

export interface BackendChoices {
  readonly current: BackendChoice
  readonly backends: readonly BackendInfo[]
}

export type BackendChatRole = 'user' | 'assistant' | 'tool' | 'error'

export interface BackendChatEntry {
  readonly id: string
  readonly role: BackendChatRole
  readonly text: string
  readonly toolName?: string | undefined
  readonly isError?: boolean | undefined
  readonly at: string
}

export interface BackendChatView {
  readonly backend: BackendChoice
  readonly externalSessionId?: string | undefined
  readonly running: boolean
  readonly messages: readonly BackendChatEntry[]
}

export const BACKEND_NAMES: Readonly<Record<BackendId, string>> = {
  dsh: 'DSH',
  'claude-code': 'Claude Code CLI',
  codex: 'Codex CLI',
  antigravity: 'Antigravity CLI',
  opencode: 'OpenCode CLI',
  custom: 'Custom CLI',
}

/** 顶栏按钮上显示的简短名字。 */
export function backendDisplayName(choice: BackendChoice): string {
  const base = choice.id === 'custom' && choice.command ? choice.command.split(/[\\/]/).pop() || BACKEND_NAMES.custom : BACKEND_NAMES[choice.id]
  return choice.model ? `${base} · ${choice.model}` : base
}
