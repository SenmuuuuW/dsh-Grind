/**
 * 嘴上说「图上」，这一段里却还没有图：把最近讲过的那张搬到这一步旁边，学习者不用往回拖。
 * 不退回给导师重写，他不会因此多等。
 */
import type { Element } from './check.js'
import { SIGHTS } from './seen.js'
import { stepActions } from './types.js'
import type { Action, Segment, Step } from './types.js'

const NOT_PICTURES: ReadonlySet<string> = new Set<Element['type']>(['table', 'versus', 'brace', 'timeline', 'page', 'exam'])
/** 「地图上」「意图上」不是板上的图。 */
const SAYS = /(?<![地意企试贪])图[上里中]|[看照对]着?(?:这张)?图(?!书)|[这那]张图|\b(?:in|on|from) (?:the|this|that) (?:picture|drawing|diagram|figure|graph|plot)\b|\bthis (?:picture|drawing|diagram|figure)\b/i

export const saysPicture = (text: string): boolean => SAYS.test(text.replace(/\$[^$]*\$/g, ' '))

type Board = ReadonlyMap<string, Pick<Element, 'type'>>
const isPicture = (type: string | undefined): boolean => type !== undefined && SIGHTS.has(type) && !NOT_PICTURES.has(type)
/** 这个动作画的、动的是哪张图。 */
function pictureOf(action: Action, board: Board): string | undefined {
  if ('target' in action) return isPicture(board.get(action.target)?.type) ? action.target : undefined
  return 'id' in action && typeof action.id === 'string' && isPicture(action.type) ? action.id : undefined
}
const draws = (step: Step | undefined, board: Board): boolean => step !== undefined && stepActions(step).some((action) => pictureOf(action, board) !== undefined)

/** `before`：这一段之前的板书，照讲的顺序。 */
export function broughtAlong(steps: Step[], before: readonly Pick<Segment, 'steps' | 'dropped'>[], board: Board): Step[] {
  const at = steps.findIndex(({ say }) => saysPicture(say))
  const step = steps[at]
  // 下一步就要画的，说的是那一张
  if (!step || step.beside || steps.slice(0, at + 2).some((one) => draws(one, board))) return steps
  const latest = before.filter((part) => !part.dropped).flatMap((part) => part.steps.flatMap(stepActions)).map((action) => pictureOf(action, board)).findLast((id) => id !== undefined && board.has(id))
  return latest === undefined ? steps : steps.map((one, i) => (i === at ? { ...one, beside: { type: 'show', target: latest } } : one))
}
