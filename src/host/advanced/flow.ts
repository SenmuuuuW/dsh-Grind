/** 缺口/资料变化引起的小流程推进（纯函数，不改旧课程数据）。 */
import { ADVANCED_MATERIAL_CHOICE_THRESHOLD } from '../../model/advanced.js'
import type { AdvancedDesign } from '../../model/advanced.js'

export const ALL_GAP_OPTIONS = ['add-material', 'approve-web-research', 'continue-with-current'] as const

/** 记录资料变化后，旧体检与蓝图需要重新确认。 */
export function invalidateAfterMaterialChange(design: AdvancedDesign): void {
  delete design.audit
  delete design.auditAt
  delete design.materialReading
  delete design.exam
  delete design.examUsedAt
  design.gaps = []
  design.stage = 'materials'
  if (design.materials.length <= ADVANCED_MATERIAL_CHOICE_THRESHOLD) delete design.materialSelection
  if (design.blueprint && design.blueprint.status !== 'stale') design.blueprint = { ...design.blueprint, status: 'stale' }
  if (design.route) design.routeStale = true
}

/** 缺口处理后的下一步。 */
export function settleGapStage(design: AdvancedDesign): void {
  const pending = design.gaps.filter((gap) => gap.status === 'pending')
  if (pending.length === 0) {
    design.stage = 'intake'
    return
  }
  const openPlan = pending.some((gap) => gap.resolution === 'web-research'
    && design.research.some((record) => record.plan.gapId === gap.id && record.status === 'pending' && !record.approved))
  design.stage = openPlan ? 'research' : 'gaps'
}
