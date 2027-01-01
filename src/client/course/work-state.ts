/** 课后题的几个动作，和写了一半的过程。写一道题要好一会儿，关掉窗口再回来也得还在，所以存在本机。 */
import { useState } from 'react'

import type { LessonView } from '../../model/course/types.js'
import { lessonKey } from '../../model/course/types.js'
import { lastTurn } from '../../model/course/work.js'
import type { Work } from '../../model/course/work.js'
import { fresh } from '../write/ink.js'
import type { Stroke } from '../write/ink.js'
import { act } from './state.js'

const KEY = 'dt2-homework'
/** 忘了交的旧题不一直占着地方。 */
const MOST = 30
type Drafts = Record<string, readonly string[]>
let drafts: Drafts | undefined
function all(): Drafts {
  if (drafts === undefined) try { drafts = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Drafts } catch { drafts = {} }
  return drafts
}
function keep(key: string, lines: readonly string[] | undefined): void {
  const { [key]: _old, ...rest } = all()
  drafts = lines?.some((line) => line.trim() !== '') ? Object.fromEntries([...Object.entries(rest), [key, lines]].slice(-MOST)) : rest
  try { localStorage.setItem(KEY, JSON.stringify(drafts)) } catch { /* 存储被禁用，这次照样能写 */ }
}
/** 同一节课重讲以后留的是另一道题，不能把旧的过程带过去。 */
const keyOf = (work: Work): string => `${lessonKey(work.sessionId, work.lessonId)}:${work.createdAt}`
export const hasDraft = (work: Work): boolean => all()[keyOf(work)] !== undefined

/** 正在写的几步。交过的，接着上次交的改。 */
export function useDraft(work: Work): readonly [readonly string[], (next: readonly string[]) => void] {
  const [lines, setLines] = useState<readonly string[]>(() => all()[keyOf(work)] ?? lastTurn(work)?.lines ?? [])
  return [lines, (next) => { keep(keyOf(work), next); setLines(next) }]
}

/** 手写板上还没认成文字的。去看一眼小测、把板子收起来，回来都还在；交了就不留。 */
const inks = new Map<string, readonly Stroke[]>()
export const inkOf = (work: Work): readonly Stroke[] | undefined => inks.get(keyOf(work))
export function keepInk(work: Work, strokes: readonly Stroke[]): void {
  if (fresh(strokes).length > 0) inks.set(keyOf(work), strokes); else inks.delete(keyOf(work))
}

export async function handIn(work: Work, lines: readonly string[], stuck: boolean): Promise<boolean> {
  const sent = await act('/work', { lessonId: work.lessonId, lines: lines.map((line) => line.trimEnd()).filter((line) => line.trim() !== ''), ...(stuck ? { stuck } : {}) })
  if (sent) { keep(keyOf(work), undefined); inks.delete(keyOf(work)) }
  return sent
}
export const readAgain = ({ id }: LessonView): Promise<boolean> => act('/work/again', { lessonId: id })
export const skipWork = ({ id }: LessonView): Promise<boolean> => act('/work/skip', { lessonId: id })
export const answerBridge = ({ id }: LessonView, yes: boolean): Promise<boolean> => act('/work/bridge', { lessonId: id, yes })
export const switchWork = (on: boolean): Promise<boolean> => act('/work/switch', { on })
