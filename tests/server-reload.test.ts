/** 宿主替换 webServer 实例后，插件路由必须跟到新实例上，而不是留在旧实例。 */
import { describe, expect, it } from 'vitest'

import { boot } from './boot.js'

describe('webServer 重挂', () => {
  it('新实例上重新挂载所有插件路由', async () => {
    const app = await boot()
    expect(app.routes.map((route) => route.path)).toContain('/diagnostic-tutor/study')
    const next = await app.replaceServer()
    expect(next.map((route) => route.path)).toEqual(expect.arrayContaining([
      '/diagnostic-tutor/study',
      '/diagnostic-tutor/course',
      '/diagnostic-tutor/lecture',
      '/diagnostic-tutor/api',
    ]))
  })
})
