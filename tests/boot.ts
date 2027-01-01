/** 装上整个插件，配真的存储和真的提示词拼装，从接口走。`study.test.ts` 和 `course.test.ts` 共用。 */
import { mkdtemp, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry, { type Agent } from '@deepseek-ai/dsh-agent'
import Storage from '@deepseek-ai/dsh-storage'
import * as storageDomain from '@deepseek-ai/dsh-storage-domain'
import * as storageJson from '@deepseek-ai/dsh-storage-json'
import SystemPrompt, { renderContextSnapshot, renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import Tools from '@deepseek-ai/dsh-tools'
import { NativeToolRegistry, ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { afterEach, vi } from 'vitest'

import type { WebServerLike } from '../src/host/http.js'
import { prepared } from './lecture/lesson.js'
import * as plugin from '../src/host/index.js'
import type { StudyTopic } from '../src/model/study.js'
import { enroll } from './enroll.js'

const dirs: string[] = []
const contexts: Context[] = []
afterEach(async () => {
  while (contexts.length) await contexts.pop()!.fiber.dispose()
  while (dirs.length) await rm(dirs.pop()!, { recursive: true, force: true })
})

type Route = Parameters<WebServerLike['register']>[0]
export interface Reply { readonly status: number; readonly body: { ok: boolean; topic: StudyTopic | null; topics: StudyTopic[] } & Record<string, unknown> }

export async function boot(options: { dir?: string; broken?: string } = {}) {
  const root = options.dir ?? await mkdtemp(join(tmpdir(), 'dtstudy-'))
  if (!options.dir) dirs.push(root)
  // 图片和它的开关放在 DSH 的数据目录里，测试不能去读写真的那一份
  process.env.DSH_HOME = root
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(Storage)
  await ctx.plugin(storageJson, { root })
  await ctx.plugin(storageDomain, { backend: 'json' })
  if (options.broken) {
    const open = ctx.storageDomain.open.bind(ctx.storageDomain)
    vi.spyOn(ctx.storageDomain, 'open').mockImplementation(((domain: { name: string }) =>
      domain.name === options.broken ? Promise.reject(new Error('disk is broken')) : open(domain as never)) as never)
  }
  ctx.provide('sessionProjections', { register: vi.fn() })
  await ctx.plugin(SystemPrompt, {})
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(Tools, {})
  ctx.tools.setRoot(new NativeToolRegistry())
  const routes: Route[] = []
  let removeServer = ctx.provide('webServer', { register: (route: Route) => { routes.push(route); return () => {} } })
  /** 模拟宿主替换 webServer 实例（0.4 启动后会重建），返回新实例收到的路由。 */
  const replaceServer = async (): Promise<Route[]> => {
    removeServer()
    const next: Route[] = []
    removeServer = ctx.provide('webServer', { register: (route: Route) => { next.push(route); return () => {} } })
    for (let i = 0; i < 100 && next.length === 0; i++) await new Promise((resolve) => setTimeout(resolve, 5))
    return next
  }
  await ctx.plugin(plugin)

  const agent = async (id: string) => {
    const it = { id, status: 'idle', session: { id }, followup: vi.fn(), steer: vi.fn(), cancel: vi.fn() }
    await enroll(ctx, it as unknown as Agent)
    return it
  }
  const call = async (path: string, body?: unknown): Promise<Reply> => {
    const route = routes.find((entry) => path.startsWith(entry.path))
    if (!route) throw new Error(`nothing serves ${path}`)
    const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), { method: body === undefined ? 'GET' : 'POST', url: path, headers: {} })
    const res = { statusCode: 200, text: '', setHeader() {}, end(text: string) { this.text = text } }
    await route.handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, {})
    return { status: res.statusCode, body: JSON.parse(res.text) as Reply['body'] }
  }
  /** 导师下一步实际会看到的东西。 */
  const sees = async (target: { id: string }) => {
    const it = target as unknown as Agent
    const prompt = await ctx.systemPrompt.assemble({ agent: it, scope: it, toolStep: ToolStep.capture(ctx.tools, it) })
    const text = renderPrompt(prompt) + renderContextSnapshot(prompt)
    return {
      text, names: prompt.tools.map((tool) => tool.name),
      tools: [...new Set(prompt.tools.map((tool) => tool.name.split('_')[0]))],
      protocols: ['WHITEBOARD LECTURE PROTOCOL', 'DIAGNOSTIC TUTOR PROTOCOL'].filter((title) => text.includes(title)),
      states: ['[Whiteboard Lecture State]', '[Diagnostic Tutor State]'].filter((title) => text.includes(title)),
    }
  }
  const event = (id: string, type: string, data: unknown = {}): void => { ctx.emit('session/event', { id } as never, { type, data, seq: 1 } as never) }
  /** 导师用一次工具，走的是会话里真能看到的那一份。 */
  const use = async (target: { id: string }, name: string, args: unknown): Promise<Record<string, unknown>> => {
    const tool = ctx.tools.get(name, target as unknown as Agent)
    if (!tool) throw new Error(`${name} is not offered here`)
    return await tool.execute((name === 'whiteboard_teach' ? prepared(args) : args) as never, { agent: target } as never) as Record<string, unknown>
  }
  const stop = async (): Promise<void> => { contexts.splice(contexts.indexOf(ctx), 1); await ctx.fiber.dispose() }
  return { root, ctx, routes, replaceServer, agent, call, sees, use, event, stop }
}
