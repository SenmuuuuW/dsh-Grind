/** 已获用户确认的联网补查：搜索 + 读取前几条正文摘录（仍把网页内容只当资料）。 */
import { randomBytes } from 'node:crypto'

import { AdvancedError, researchPlanBody } from '../../model/advanced.js'
import type { AdvancedDesign, GapResolution, ResearchRecord, ResearchResult } from '../../model/advanced.js'
import { ALL_GAP_OPTIONS } from './flow.js'
import { errorText, failedMessage } from './generation.js'
import type { AdvancedWeb } from './web.js'

const MAX_PLAN_QUERIES = 3
const MAX_RESEARCH_RESULTS = 8
const MAX_READS = 3

function join(signal: AbortSignal, ms: number): AbortSignal {
  return AbortSignal.any([signal, AbortSignal.timeout(ms)])
}

/** 空资料用户也能先拿搜索计划：只建计划与一个“未上传资料”的缺口，不联网。 */
export function createDirectResearchPlan(design: AdvancedDesign, nowIso: () => string): void {
  const open = design.research.find((record) => record.status === 'pending' && !record.approved)
  if (!open) {
    const body = researchPlanBody(design)
    if (body.queries.length === 0) throw new AdvancedError('invalid-input', '主题为空，无法生成搜索词。', 400)
    let gap = design.gaps.find((one) => one.id === 'direct' && one.status === 'pending')
    if (!gap) {
      gap = {
        id: 'direct', description: '未上传资料：先联网查找权威资料作为学习依据', impact: '缺少上传资料；没有联网依据时权重只能标为 AI 推测',
        options: [...ALL_GAP_OPTIONS], status: 'pending', resolution: 'web-research',
      }
      design.gaps = [...design.gaps, gap]
    }
    design.research.push({
      plan: { id: `r${randomBytes(4).toString('hex')}`, gapId: gap.id, createdAt: nowIso(), ...body },
      approved: false, status: 'pending', results: [],
    })
    design.gaps = design.gaps.map((one) => one.id === gap.id ? { ...one, resolution: 'web-research' as GapResolution } : one)
  }
  design.stage = 'research'
}

export async function performResearch(web: AdvancedWeb, record: ResearchRecord, signal: AbortSignal): Promise<{
  readonly results: ResearchResult[]
  readonly error?: string
  readonly cancelled: boolean
}> {
  const results: ResearchResult[] = []
  const seen = new Set<string>()
  const failures: string[] = []
  for (const query of record.plan.queries.slice(0, MAX_PLAN_QUERIES)) {
    if (results.length >= MAX_RESEARCH_RESULTS) break
    try {
      for (const item of await web.search(query, join(signal, 90_000))) {
        if (seen.has(item.url)) continue
        seen.add(item.url)
        results.push(item)
        if (results.length >= MAX_RESEARCH_RESULTS) break
      }
    } catch (error) {
      if (signal.aborted) return { results, cancelled: true }
      failures.push(failedMessage(errorText(error)))
    }
  }
  if (results.length > 0 && web.read) {
    let reads = 0
    for (let index = 0; index < results.length && reads < MAX_READS; index += 1) {
      if (signal.aborted) return { results, cancelled: true }
      const result = results[index]
      if (!result) continue
      reads += 1
      try {
        const page = await web.read(result.url, join(signal, 45_000))
        const excerpt = page.text.replace(/\s+/g, ' ').trim().slice(0, 4000)
        if (excerpt !== '') results[index] = { ...result, title: result.title || page.title, excerpt }
      } catch { /* 读取失败时保留搜索摘要，不编造正文 */ }
    }
  }
  if (signal.aborted) return { results, cancelled: true }
  return { results, ...(results.length === 0 && failures[0] !== undefined ? { error: failures[0] } : {}), cancelled: false }
}
