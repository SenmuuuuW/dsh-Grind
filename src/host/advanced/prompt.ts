/** 把已确认的权重作为只读上下文交给已绑定的原有课程/白板会话；不改旧课程数据结构。 */
import type { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'

import { activeMaterials } from '../../model/advanced.js'
import type { AdvancedDesign } from '../../model/advanced.js'
import type { AdvancedStore } from './store.js'

export function weightsContextOf(design: AdvancedDesign): string {
  const blueprint = design.appliedBlueprint
  if (!blueprint || blueprint.status !== 'confirmed' || (design.linkedSessionId === undefined && design.enhancedCourse === undefined)) return ''
  const titleOf = (id: string): string => blueprint.nodes.find((node) => node.id === id)?.title ?? id
  const lines = blueprint.nodes.map((node) => {
    const prereq = node.prereqIds.length > 0 ? `；先修：${node.prereqIds.map(titleOf).join('、')}` : ''
    return `- [${node.weight}] ${node.title}（建议时间占比 ${node.timeShare}%${prereq}）`
  }).join('\n')
  const policy = design.linkPolicy === 'advanced'
    ? 'The learner confirmed: where the existing course/materials/old plan conflict with this advanced design, treat the confirmed advanced design as authoritative for learning goals, priorities, explanation depth, practice and quiz emphasis; still mention the conflict and do not rewrite old records or route.'
    : design.linkPolicy === 'existing'
      ? 'The learner confirmed: where the existing course goals/materials/route conflict with this advanced design, keep the existing course authoritative. Use these weights only as suggestions for emphasis where they do not contradict the existing course; mention the conflict briefly.'
      : ''
  const materialPolicy = design.enhancedCourse !== undefined && (design.enhancedCourse.attachedBooks?.length ?? 0) > 0
    ? [
        '[Advanced Course Materials]',
        'The confirmed advanced blueprint is authoritative for this course: it sets the lesson sequence, the knowledge point of each lesson, the weights and the prerequisites. Course books were attached from that blueprint as reference. A lesson page range may cover the whole source book because the blueprint has no page-level breakdown; it does not mean every page is required.',
        'For this enhanced course, use the table of contents and `book_read` to inspect the pages directly relevant to the current knowledge point. Do not teach or require the whole book in one lesson, and do not read every page before teaching. If the attached material does not cover the current point, say so plainly and use the blueprint/model knowledge without pretending the book said it. Quizzes should test the current point and, when available, the attached material. Do not ignore the material accuracy rules.',
        'These rules override conflicting instructions in [THE LEARNER\'S OWN MATERIAL] that treat all chosen pages of a book as the whole course or require reading all pages of every lesson before teaching.',
        '[/Advanced Course Materials]',
      ]
    : []
  return [
    '[Advanced Blueprint Weights]',
    'Learner confirmed this weighted blueprint in the optional advanced design panel and linked it to this session.',
    'Use the confirmed weights when choosing default explanation depth, practice emphasis and quiz emphasis: A = core must-know (more explanation, examples and practice), B = important, C = awareness, D = optional/skippable. Respect the prerequisite relations; do not treat C/D as equal to A. Weights are goal-dependent suggestions based on the learner materials, not absolute truth; if the course materials disagree, say so. Do not change the existing course route or old records because of this block. These weights set only default planning and emphasis priorities; they are not an upper limit on answer depth. Whenever the learner explicitly asks for a detailed explanation of any topic, follow the learner request and explain it fully even if it is C or D; never shorten, skip, or refuse because of its weight. You may briefly note that it was not among the planned priorities.',
    `Topic: ${design.topic}`,
    lines,
    ...(policy === '' ? [] : [`Conflict resolution chosen by learner: ${policy}`]),
    '[/Advanced Blueprint Weights]',
    ...materialPolicy,
  ].join('\n')
}

export function advancedWeightsFor(store: AdvancedStore, sessionId: string): string {
  if (sessionId === '') return ''
  const design = store.forSession(sessionId)
  return design ? weightsContextOf(design) : ''
}

export function registerAdvancedPrompt(systemPrompt: Pick<SystemPrompt, 'context'>, store: AdvancedStore): () => void {
  return systemPrompt.context({
    name: 'learning-advanced:weights', order: 262, interpolate: false,
    text: (assembly: { agent?: { id?: unknown } | undefined }) => advancedWeightsFor(store, String(assembly.agent?.id ?? '')),
  })
}
