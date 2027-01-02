/** 把 Grind 现有的 ToolRegistry、提示词拼装与开房流程接到 BackendManager 上，保持 `host/index.ts` 简洁。 */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ToolDefinition, ToolRegistry } from '@deepseek-ai/dsh-tools'

import type { Settled } from '../../model/course/guide.js'
import { courseProtocolText, courseStateText } from '../course/prompt.js'
import type { CourseStore } from '../course/store.js'
import { lectureProtocolText, lectureStateText } from '../lecture/prompt.js'
import type { LectureStore } from '../lecture/store.js'
import type { OwnModels } from '../own-model.js'
import { openRoom, workspaceDirectory } from '../room.js'
import type { DtutorStore } from '../store.js'
import { tutorProtocolText, tutorStateText } from '../tutor/prompt.js'
import type { BackendManager } from './manager.js'
import { VIRTUAL_AGENT } from './types.js'
import type { ExposedTool, PromptProvider, ToolBridge, ToolCallContent, ToolCallResult } from './types.js'

export type RegistryLike = Pick<ToolRegistry, 'get' | 'getAll'>

/** 把 Grind 的若干 ToolRegistry 聚合成 MCP Bridge 使用的 ToolBridge。 */
export function createToolBridge(
  ctx: Context,
  registries: () => readonly (RegistryLike | undefined)[],
): ToolBridge {
  const virtualAgents = new Map<string, Agent>()
  const scopeOf = (sessionId: string): Agent => {
    const live = ctx.get('agents')?.get(sessionId as never)
    if (live) return live
    let virtual = virtualAgents.get(sessionId)
    if (!virtual) {
      virtual = { id: sessionId, session: { id: sessionId }, [VIRTUAL_AGENT]: true } as unknown as Agent
      virtualAgents.set(sessionId, virtual)
    }
    return virtual
  }

  const allTools = (sessionId: string): ToolDefinition[] => {
    const scope = scopeOf(sessionId)
    const seen = new Set<string>()
    const out: ToolDefinition[] = []
    for (const reg of registries()) {
      if (!reg) continue
      for (const tool of reg.getAll(scope)) {
        if (seen.has(tool.name)) continue
        seen.add(tool.name)
        out.push(tool)
      }
    }
    return out
  }

  return {
    list(sessionId: string): readonly ExposedTool[] {
      return allTools(sessionId).map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: (tool.parameters as Record<string, unknown>) ?? { type: 'object', properties: {} },
      }))
    },
    async call(sessionId: string, name: string, args: unknown, signal?: AbortSignal): Promise<ToolCallResult> {
      const scope = scopeOf(sessionId)
      const tool = allTools(sessionId).find((one) => one.name === name)
      if (!tool) throw new Error(`tool "${name}" is not available in this session`)
      const rawResult = await tool.execute(args as never, { agent: scope, signal } as never)
      const rendered = tool.output?.render ? tool.output.render(args as never, rawResult as never) : [{ type: 'text' as const, text: JSON.stringify(rawResult) }]
      const content: ToolCallContent[] = []
      for (const block of rendered) {
        if (block && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
          content.push({ type: 'text', text: block.text })
        } else if (block && typeof block === 'object' && block.type === 'image') {
          const att = (block as { attachment?: { data?: Buffer | Uint8Array | string; mediaType?: string } }).attachment
          if (att?.data) {
            const base64 = typeof att.data === 'string' ? att.data : Buffer.from(att.data).toString('base64')
            content.push({ type: 'image', data: base64, mimeType: att.mediaType ?? 'image/png' })
          }
        }
      }
      if (content.length === 0) content.push({ type: 'text', text: JSON.stringify(rawResult) })
      return { content }
    },
  }
}

export function createPromptProvider(deps: {
  readonly store: DtutorStore
  readonly course: CourseStore | undefined
  readonly lecture: LectureStore | undefined
  readonly settled: (sessionId: string, ...at: Parameters<Settled>) => boolean
}): PromptProvider {
  return (sessionId, mode) => {
    if (mode === 'course' && deps.course) {
      return { systemPrompt: courseProtocolText(deps.course, sessionId), dynamicContext: courseStateText(deps.course, deps.lecture, sessionId, deps.settled) }
    }
    if (mode === 'teach' && deps.lecture) {
      return { systemPrompt: lectureProtocolText(deps.lecture, sessionId), dynamicContext: lectureStateText(deps.lecture, sessionId) }
    }
    if (mode === 'review') {
      return { systemPrompt: tutorProtocolText(deps.store, sessionId), dynamicContext: tutorStateText(deps.store, sessionId) }
    }
    return undefined
  }
}

export async function openBackendRoom(ctx: Context, workspaceId: string, models: OwnModels, backend: BackendManager): Promise<string> {
  if (backend.isExternal) await backend.ensureReady()
  const cwd = workspaceDirectory(ctx, workspaceId)
  const sessionId = await openRoom(ctx, workspaceId, backend.isExternal ? undefined : await models.forCourse(), backend.isExternal)
  if (cwd) backend.registerRoom(sessionId, cwd)
  return sessionId
}
