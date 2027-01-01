/** 联网补查结果接口：AI 筛选建议，以及用户勾选后读全文、入原书库并挂到当前设计。 */
import type { IncomingMessage, ServerResponse } from 'node:http'

import { AdvancedError } from '../../model/advanced.js'
import type { AdvancedDesign } from '../../model/advanced.js'
import type { BookSide } from '../book/mount.js'
import { ResearchAddWebBody, ResearchFilterBody, parseOrThrow, readBody, send } from './io.js'
import type { AdvancedAsk } from './model.js'
import { addResearchWebSources, filterResearchRecord } from './research-web.js'
import type { AdvancedStore } from './store.js'
import type { AdvancedWeb } from './web.js'

export interface ResearchRouteDeps {
  readonly store: AdvancedStore
  readonly ask: AdvancedAsk
  readonly web: AdvancedWeb
  readonly shelf?: BookSide | undefined
  readonly nowIso: () => string
  readonly exclusive: <T>(id: string, work: (signal: AbortSignal) => Promise<T>) => Promise<T>
  readonly designOf: (id: string) => AdvancedDesign
}

export async function handleResearchRoutes(req: IncomingMessage, res: ServerResponse, route: string, deps: ResearchRouteDeps): Promise<boolean> {
  const { store, ask, web, nowIso, exclusive, designOf } = deps
  if (route === 'POST /research/filter') {
    const parsed = parseOrThrow(ResearchFilterBody, await readBody(req), 'expected {designId, planId}')
    const design = designOf(parsed.designId)
    const record = design.research.find((one) => one.plan.id === parsed.planId)
    if (!record) throw new AdvancedError('not-found', '找不到这个联网补查计划。', 404)
    await exclusive(design.id, async (signal) => {
      const gap = design.gaps.find((one) => one.id === record.plan.gapId)
      record.results = await filterResearchRecord(record, ask, signal, gap?.description ?? record.plan.queries.join(' / '))
      await store.save(design)
      send(res, 200, { ok: true, design })
    })
    return true
  }
  if (route === 'POST /research/add-web') {
    const parsed = parseOrThrow(ResearchAddWebBody, await readBody(req), 'expected {designId, planId, urls}')
    const design = designOf(parsed.designId)
    const record = design.research.find((one) => one.plan.id === parsed.planId)
    if (!record) throw new AdvancedError('not-found', '找不到这个联网补查计划。', 404)
    await exclusive(design.id, async (signal) => {
      const outcome = await addResearchWebSources(design, record, parsed.urls, deps.shelf, web, signal, nowIso)
      await store.save(design)
      send(res, 200, { ok: true, design, added: outcome.added })
    })
    return true
  }
  return false
}
