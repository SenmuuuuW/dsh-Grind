/**
 * 图上算出来的数，讲到了才露：没人说过、也不是题目给的，先写成「?」。
 *
 * 这样导师一上来就能把图摆好，又不会把后面要算的答案先摆出来。说没说过由程序比对：念的话、板书、推导、表格里出现了这个数就算。
 */
import { stepActions, type Step } from '../types.js'
import type { Beat } from '../order.js'
import type { Chalk } from './types.js'
import { KitError, Kit, type Read } from './kit-build.js'

/** 不是说给人听的字段：编号、画图的参数、选项（对的那一项就混在里面）。 */
const MUTE = new Set(['type', 'id', 'target', 'parts', 'vars', 'set', 'add', 'drop', 'options', 'replies', 'answer', 'at', 'focus', 'point', 'of', 'domain', 'fn', 'xMin', 'xMax', 'guess', 'kind'])
function textIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value === 'number') return [String(value)]
  if (Array.isArray(value)) return value.flatMap(textIn)
  return value && typeof value === 'object' ? Object.entries(value).flatMap(([key, one]) => (MUTE.has(key) ? [] : textIn(one))) : []
}
/** 这一步说出来、写出来的字。`answered`：题已经答了，对的那一项也算说过。 */
export const spokenIn = (step: Step, answered = false): string =>
  [step.say, ...stepActions(step).flatMap((action) => [...textIn(action), ...(answered && action.type === 'ask' ? [action.answer ?? ''] : [])])].join(' ; ')

const plain = (text: string): string => text.replace(/−|–/g, '-').replace(/\\[dt]frac/g, '\\frac').replace(/\\[,;! ]|\\left|\\right/g, '').replace(/(\d)[,，](?=\d{3}(?!\d))/g, '$1')
const NUM = '(\\d+(?:\\.\\d+)?)'
/** 一段话里的数，分数、根号、百分数、科学记数法都算成小数。不分正负。 */
export function numbersSaid(text: string): number[] {
  const t = plain(text), out: number[] = []
  const take = (pattern: string, make: (...n: number[]) => number): void => { for (const m of t.matchAll(new RegExp(pattern, 'g'))) { const n = make(...m.slice(1).map((one) => (one === undefined ? 1 : Number(one)))); if (Number.isFinite(n)) out.push(n) } }
  take(NUM, (a) => a)
  take(NUM + '\\s*\\\\?%', (a) => a / 100)
  take(NUM + '\\s*‰', (a) => a / 1000)
  take('\\\\frac\\{' + NUM + '\\}\\{' + NUM + '\\}', (a, b) => a / b)
  take(NUM + '\\s*/\\s*' + NUM, (a, b) => a / b)
  take('(?:' + NUM + '\\s*)?(?:\\\\sqrt\\{?|√)' + NUM, (a, b) => a * Math.sqrt(b))
  take(NUM + '\\s*(?:×|\\\\times)\\s*10\\^\\{?(-?\\d+)\\}?', (a, b) => a * 10 ** b)
  return out
}

const near = (said: number, value: number): boolean => (value === 0 ? said === 0 : Math.abs(said - Math.abs(value)) <= 0.015 * Math.abs(value))
/** 20 以内的整数到处都是，只有图摆上以后说的才算。 */
const common = (value: number): boolean => Number.isInteger(value) && Math.abs(value) <= 20

/** 哪几个读数还没人说过。`before`：图摆上以前说的；`since`：从摆上那一步起说的。 */
export function unsaidReads(reads: readonly Read[], scene: Chalk, before: string, since: string): string[] {
  const own = numbersSaid(since), all = [...own, ...numbersSaid(before)]
  const given = [...(scene.vars ?? []).map(({ value }) => value), ...scene.parts.filter(({ kind }) => kind === 'use').flatMap((use) => Object.values(use).flatMap((one) => (typeof one === 'number' ? [one] : [])))]
  return reads.filter(({ value, options }) => {
    const word = options?.[value]
    if (word !== undefined) return !since.includes(word)
    return !(common(value) ? own : [...all, ...given.map(Math.abs)]).some((said) => near(said, value))
  }).map(({ id }) => id)
}

/** 图上这会儿写着的字，一处一条。 */
export function drawnWords(scene: Chalk): string[] {
  try { return new Kit(scene, true, false).board().marks.flatMap((mark) => ('text' in mark && mark.text ? [mark.text.trim()] : [])) } catch { return [] }
}
const wordsOn = (scene: Chalk, zh: boolean, cover: readonly string[]): string => new Kit(scene, zh, false, cover).board().marks.map((mark) => ('text' in mark ? mark.text : '')).join('|')
/** 这几步里没人说到、图上又看得见的数叫什么名字。给导师看。 */
export function standing(scene: Chalk, zh: boolean, said: string): string[] {
  if (scene.domain !== 'kit' || scene.guess) return []
  try {
    const kit = new Kit(scene, zh, false), all = kit.reads(true), now = new Set(kit.reads().map(({ id }) => id)), bare = wordsOn(scene, zh, [])
    return unsaidReads(all, scene, '', said).filter((id) => now.has(id) || wordsOn(scene, zh, [id]) !== bare).map((id) => all.find((one) => one.id === id)!.text)
  } catch { return [] }
}

/** 放到 `active` 这一步时，这张图上还有哪几个读数不该露。点名看某个数、先猜过的、整节讲完了，都不盖。 */
export function coveredReads(beats: readonly Beat[], beat: number, active: number, scene: Chalk, zh: boolean): string[] {
  const own = beats[beat], now = beats[Math.max(active, beat)]
  if (scene.domain !== 'kit' || !own || !now || (now.segment.last && now.index === now.segment.steps.length - 1)) return []
  let reads: readonly Read[]
  try { reads = new Kit(scene, zh, false).reads(true) } catch (error) { if (error instanceof KitError) return []; throw error }
  const text = (from: number, to: number): string => beats.slice(from, to).map(({ step, segment }) => spokenIn(step, segment.reply !== undefined)).join(' ; ')
  const left = unsaidReads(reads, scene, text(0, beat), text(beat, Math.max(active, beat) + 1))
  return left.filter((id) => !scene.focus?.some((name) => name.replace('.', '/') === id))
}
