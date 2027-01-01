/** 把可选的增强面板接到宿主上：独立存储、模型、联网搜索与 HTTP 路由。 */
import type { Context } from '@deepseek-ai/cordis'
import type { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'

import type { BookSide } from '../book/mount.js'
import type { WebServerLike } from '../http.js'
import type { OwnModels } from '../own-model.js'
import type { CourseStore } from '../course/store.js'
import { registerAdvancedHttp } from './http.js'
import { hostAdvancedAsk } from './model.js'
import { registerAdvancedPrompt } from './prompt.js'
import { openAdvancedStore } from './store.js'
import type { AdvancedStore } from './store.js'
import { hostAdvancedWeb } from './web.js'

export async function mountAdvanced(ctx: Context, models: OwnModels, shelf?: BookSide, courses?: CourseStore): Promise<void> {
  let store: AdvancedStore
  try {
    store = await openAdvancedStore()
  } catch (error) {
    ctx.logger.error(`[diagnostic-tutor] could not open the advanced design store: ${String(error)}. The optional advanced panel is off; the rest works as before.`)
    return
  }
  ctx.effect(() => () => store.close())
  if (courses) {
    for (const summary of store.list()) {
      const sessionId = store.get(summary.id)?.enhancedCourse?.sessionId
      if (sessionId === undefined) continue
      const course = courses.view(sessionId)?.course
      if (course && course.advanced !== true) await courses.change(sessionId, () => ({ advanced: true })).catch(() => undefined)
    }
  }
  const ask = hostAdvancedAsk(ctx, () => (models.own ? { provider: models.own.provider, model: models.own.model } : null))
  const web = hostAdvancedWeb(ctx)
  const attach = (target: Context, value: unknown): void => {
    const server = value as WebServerLike
    target.effect(() => registerAdvancedHttp(target, server, { store, ask, web, ...(shelf === undefined ? {} : { shelf }), ...(courses === undefined ? {} : { courses }) }))
  }
  const ready = ctx.get('webServer')
  if (ready) attach(ctx, ready)
  else ctx.inject(['webServer'], (scope) => { attach(scope, scope.get('webServer')) })
  const attachPrompt = (target: Context, value: unknown): void => {
    target.effect(() => registerAdvancedPrompt(value as Pick<SystemPrompt, 'context'>, store, courses))
  }
  const prompt = ctx.get('systemPrompt')
  if (prompt) attachPrompt(ctx, prompt)
  else ctx.inject(['systemPrompt'], (scope) => { attachPrompt(scope, scope.get('systemPrompt')) })
}
