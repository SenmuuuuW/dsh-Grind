/** 模型生成与校验（资料体检、知识蓝图）：不合格最多修复一次，仍不合格就明确报错。 */
import { AdvancedError, BlueprintInvalidError, activeMaterials, allMaterialReadingsComplete, allowedWebUrls, materialChoiceRequired, materialReadingPlan, parseAudit, parseBlueprint } from '../../model/advanced.js'
import type { AdvancedDesign, Blueprint } from '../../model/advanced.js'
import type { AdvancedAsk } from './model.js'
import {
  AUDIT_SYSTEM,
  BLUEPRINT_SYSTEM,
  buildAuditRepairUser,
  buildAuditUser,
  buildBlueprintRepairUser,
  buildBlueprintUser,
  parseModelJson,
} from './prompts.js'

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 调用模型并解析体检结果；校验不通过最多修一次，绝不展示半成品。 */
export async function auditWithRepair(design: AdvancedDesign, ask: AdvancedAsk, signal?: AbortSignal): Promise<ReturnType<typeof parseAudit>> {
  if (materialChoiceRequired(design)) throw new AdvancedError('materials-choice-required', '资料超过 10 份，请先选择“全部读完”或“只用前 10 份”，再开始资料体检。', 409)
  if (materialReadingPlan(design).mode === 'chunked' && !allMaterialReadingsComplete(design.materialReading)) throw new AdvancedError('read-incomplete', '还有资料分块没有读完；不会用未读内容生成体检结果。请重试全量阅读。', 409)
  const names = activeMaterials(design).map((material) => material.name)
  let issues: string[] = []
  let previous = ''
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const user = attempt === 0 ? buildAuditUser(design) : buildAuditRepairUser(design, issues, previous)
    const reply = (await ask({ system: AUDIT_SYSTEM, user }, signal ? AbortSignal.any([signal, AbortSignal.timeout(150_000)]) : AbortSignal.timeout(150_000))).text
    previous = reply
    try {
      return parseAudit(parseModelJson(reply), names)
    } catch (error) {
      issues = error instanceof BlueprintInvalidError ? [...error.issues] : [errorText(error)]
    }
  }
  throw new AdvancedError('invalid-audit', `资料体检结果未通过校验，已停止并请你重试：${issues.join('；')}`, 422, issues)
}

export async function blueprintWithRepair(design: AdvancedDesign, ask: AdvancedAsk, signal?: AbortSignal): Promise<Blueprint> {
  if (materialChoiceRequired(design)) throw new AdvancedError('materials-choice-required', '资料超过 10 份，请先选择“全部读完”或“只用前 10 份”，再生成蓝图。', 409)
  if (materialReadingPlan(design).mode === 'chunked' && !allMaterialReadingsComplete(design.materialReading)) throw new AdvancedError('read-incomplete', '还有资料分块没有读完；不会用未读内容生成蓝图。请重试全量阅读。', 409)
  const options = { allowedWebUrls: allowedWebUrls(design), allowedMaterialNames: activeMaterials(design).map((material) => material.name) }
  let issues: string[] = []
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const user = attempt === 0 ? buildBlueprintUser(design) : buildBlueprintRepairUser(design, issues)
    const reply = (await ask({ system: BLUEPRINT_SYSTEM, user }, signal ? AbortSignal.any([signal, AbortSignal.timeout(150_000)]) : AbortSignal.timeout(150_000))).text
    try {
      const parsed = parseBlueprint(parseModelJson(reply), options)
      const approved = new Map(design.research.filter((record) => record.approved && record.status === 'done').flatMap((record) => record.results.map((result) => [result.url, result] as const)))
      const normalized: Blueprint = {
        ...parsed, topic: design.topic, status: 'draft',
        nodes: parsed.nodes.map((node) => ({
          ...node,
          sources: node.sources.map((source) => {
            if (source.kind !== 'web' || source.url === undefined) return source
            const found = approved.get(source.url)
            return found ? { ...source, title: found.title, ...(found.date === undefined ? {} : { accessedAt: found.date }) } : source
          }),
        })),
      }
      return normalized
    } catch (error) {
      issues = error instanceof BlueprintInvalidError ? [...error.issues] : [`${errorText(error)}（可能是输出太长被截断）`]
    }
  }
  throw new AdvancedError('invalid-blueprint', `知识蓝图未通过校验，已停止且未保存：${issues.join('；')}`, 422, issues)
}

export function failedMessage(code: string): string {
  if (code === 'no-key') return 'DSH 没有登录 DeepSeek 或配置 API Key，无法联网补查。'
  if (code === 'no-balance') return 'DeepSeek 余额不足，无法联网补查。'
  if (code === 'busy' || code === 'RATE_LIMIT') return '搜索服务忙或触发限流，请稍后再试。'
  if (code === 'refused') return '搜索服务拒绝了请求。'
  return '联网补查失败，请稍后重试。'
}
