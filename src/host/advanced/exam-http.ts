/** 往年卷接口：分析/重新分析，以及正式课程读取只读考点视图。 */
import type { IncomingMessage, ServerResponse } from 'node:http'

import { AdvancedError, materialChoiceRequired } from '../../model/advanced.js'
import type { AdvancedDesign } from '../../model/advanced.js'
import type { BookSide } from '../book/mount.js'
import { analyzePastExams, linkExamTopics } from './exam-analysis.js'
import { courseExamView } from './exam-view.js'
import { errorText } from './generation.js'
import { ExamQuery, Session, fail, parseOrThrow, readBody, send } from './io.js'
import type { AdvancedAsk } from './model.js'
import type { AdvancedStore } from './store.js'

export interface ExamRouteDeps {
  readonly store: AdvancedStore
  readonly ask: AdvancedAsk
  readonly shelf?: BookSide | undefined
  readonly nowIso: () => string
  readonly exclusive: <T>(id: string, work: (signal: AbortSignal) => Promise<T>) => Promise<T>
  readonly designOf: (id: string) => AdvancedDesign
}

export async function handleExamRoutes(req: IncomingMessage, res: ServerResponse, route: string, url: URL, deps: ExamRouteDeps): Promise<boolean> {
  const { store, ask, nowIso, exclusive, designOf } = deps
  if (route === 'GET /course-exam') {
    const query = parseOrThrow(ExamQuery, { sessionId: url.searchParams.get('sessionId') ?? '' }, 'sessionId is required')
    const design = store.forSession(query.sessionId)
    if (!design || design.enhancedCourse?.sessionId !== query.sessionId) {
      fail(res, 404, 'not-found', '这个会话不是由深度学习设计生成的课程。')
      return true
    }
    const view = courseExamView(design)
    send(res, 200, { ok: true, view: view ?? null })
    return true
  }
  if (route === 'POST /exam/analyze') {
    const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
    const design = designOf(parsed.designId)
    if (materialChoiceRequired(design)) throw new AdvancedError('materials-choice-required', '资料超过 10 份，请先选择“全部读完”或“只用前 10 份”，再分析往年卷。', 409)
    await exclusive(design.id, async (signal) => {
      const analysis = await analyzePastExams(design, deps.shelf, ask, signal, nowIso)
      design.exam = analysis
      if (design.blueprint) {
        try {
          const linked = await linkExamTopics(design, ask, signal, nowIso)
          if (linked) design.exam = linked
        } catch (error) {
          design.exam = { ...analysis, links: undefined, linkedPointIds: undefined, linkError: `考点与知识点关联失败：${errorText(error)}` }
        }
      }
      await store.save(design)
      send(res, 200, { ok: true, design })
    })
    return true
  }
  return false
}
