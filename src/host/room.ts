/**
 * 给一门课建自己的对话。来源标成 `side`：宿主的左栏和搜索都不列它（rc.5 `tree.ts` sessionVisible、`list.ts` search），
 * 存盘、重试、停止、选模型照旧归宿主管。不带父对话，也不带任何别处的历史。
 */
import { randomUUID } from 'node:crypto'

import type { Context } from '@deepseek-ai/cordis'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import type { CreateAgentOptions, ModelSelection } from '@deepseek-ai/dsh-agent'

import type { ModelPick } from '../model/own-model.js'

/** 宿主这三个服务里，这里用得到的那一小块。 */
interface Workspaces {
  /** 0.4 起工作区不再直接记文件夹（`path`），要从它的默认环境里读主目录。 */
  get(id: string): { readonly path?: string; readonly defaultEnvironmentId?: string } | undefined
  readonly environments?: { mainDirectory(id: string): string }
}
interface DefaultModel { currentSelection(): ModelPick }
interface Presets { resolve(id?: string): Promise<{ readonly id: string; readonly broken?: unknown }>; mount(ctx: Context, id?: string): Promise<unknown> }

/**
 * 课用哪种会话模式。讲课要导师自己一次次调工具，课上到哪了也是照这些调用记的。
 * - 智能体模式（`ptc`，0.4.1 起是默认）只让它写一段程序去调，公式里的反斜杠还容易写坏；聊天模式（`chat`）只留联网工具。
 *   学习者的默认是这两种时，课改用传统模式。它从 0.4.1 起不在选择框里，但照样能按名字用。
 * - 默认是别的、或者他自己配的，就照他的。
 */
const NOT_FOR_LESSONS = new Set(['ptc', 'chat'])
async function presetFor(presets: Presets | undefined): Promise<string | undefined> {
  const usual = (await presets?.resolve())?.id
  if (usual === undefined || !NOT_FOR_LESSONS.has(usual)) return usual
  const plain = await presets?.resolve('standard').catch(() => undefined)
  return plain && plain.broken === undefined ? plain.id : usual
}

/** `Context.root`，这个插件只引用类型，所以照它的名字取。 */
const ROOT: unique symbol = Symbol.for('cordis.root') as never

export class NoRoomError extends Error {}

/** 工作区 ID 对应的文件夹；0.4 起也可能放在它的默认环境里。 */
export function workspaceDirectory(ctx: Context, workspaceId: string): string | undefined {
  const registry = (ctx.get as (name: string) => unknown)('workspaceRegistry') as Workspaces | undefined
  const { path, defaultEnvironmentId } = registry?.get(workspaceId) ?? {}
  return path ?? (defaultEnvironmentId === undefined ? undefined : registry?.environments?.mainDirectory(defaultEnvironmentId))
}

/** `own`：学习者单独给 DSH-Grind 选的模型。没有就用 DSH 的默认模型，档位也照它的。`external` 为真时允许在宿主未配默认模型时仍生成独立课程编号。 */
export async function openRoom(ctx: Context, workspaceId: string, own?: ModelPick, external = false): Promise<string> {
  return openRoomAt(ctx, workspaceDirectory(ctx, workspaceId), own, external)
}

export async function openRoomAt(ctx: Context, cwd: string | undefined, own?: ModelPick, external = false): Promise<string> {
  const service = <T>(name: string): T | undefined => (ctx.get as (name: string) => unknown)(name) as T | undefined
  // 谁建的对话，谁一停就跟着从列表里撤掉。用根上的来建，更新插件时课还在（rc.5 `agents.create` 归调用的那个上下文）
  const agents = (ctx as { readonly [ROOT]?: Context })[ROOT]?.get('agents') ?? ctx.get('agents')
  const model = (own ?? service<DefaultModel>('agentDefaultModel')?.currentSelection()) as ModelSelection | undefined
  if (cwd === undefined) throw new NoRoomError('this host cannot give a course its own conversation')
  if (!agents || !model) {
    if (external) return `session-${randomUUID()}`
    throw new NoRoomError('this host cannot give a course its own conversation')
  }
  const presets = service<Presets>('agentPresets')
  const preset = await presetFor(presets)
  const { agent } = await agents.create({
    sessionId: `session-${randomUUID()}` as NonNullable<CreateAgentOptions['sessionId']>,
    meta: { cwd, origin: 'side', ...(preset === undefined ? {} : { agentPreset: preset }) },
    agentOptions: { ...model },
    setup: async (agentCtx) => {
      installModelSelection(agentCtx)
      if (preset !== undefined) await presets?.mount(agentCtx, preset)
    },
  })
  // 单独选的要记进这个对话。不记的话，还没开讲就重开 DSH，宿主会换成它的默认模型
  if (own) agent.model.select(model)
  return String(agent.id)
}
