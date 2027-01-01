/** 把一节节课归成几个单元。两边都用，全是纯函数。 */
import type { PlanLesson } from './types.js'

type Row = Pick<PlanLesson, 'unit' | 'kind' | 'title'>
export type UnitLesson = Pick<PlanLesson, 'unit' | 'kind' | 'title' | 'day'> & { readonly started?: boolean | undefined }
export interface Unit<T> {
  /** 没有名字时只写「第几单元」；整门课只有一个没名字的单元，就不用分。 */
  readonly name: string | undefined
  readonly lessons: readonly T[]
  /** 这个单元的第一节，是整门课的第几节，从 0 数起。 */
  readonly from: number
}

/** 课不多时不用分单元。 */
export const UNIT_FREE = 4

/**
 * 导师写了单元名，就按名字归；同名的挨在一起才算一个单元。
 * 以前排的课没有单元名：每次测试收住一个单元，名字从测试的标题里找，比如「阶段测验一：向量和方程组」。
 */
export function unitsOf<T extends Row>(lessons: readonly T[]): Unit<T>[] {
  const groups: { name: string | undefined; lessons: T[]; from: number }[] = []
  const start = (name: string | undefined, from: number): T[] => { const list: T[] = []; groups.push({ name, lessons: list, from }); return list }
  if (lessons.some(({ unit }) => unit)) {
    let now: T[] = []
    lessons.forEach((lesson, i) => {
      if (i === 0 || (lesson.unit && lesson.unit !== groups.at(-1)?.name)) now = start(lesson.unit, i)
      now.push(lesson)
    })
    return groups
  }
  let now = start(undefined, 0)
  lessons.forEach((lesson, i) => {
    now.push(lesson)
    if (lessons.length <= UNIT_FREE || lesson.kind !== 'test' || now.length < 3 || i === lessons.length - 1) return
    now = start(undefined, i + 1)
  })
  if (groups.length > 1) for (const group of groups) group.name = group.lessons.at(-1)?.title.split(/[：:]\s*/).slice(1).join('：') || undefined
  return groups
}

/** 换了日子或顺序以后，落在别的单元中间的那一节，跟着前一节走，一个单元不会被切成两半。 */
export function tidyUnits<T extends Row>(lessons: readonly T[]): T[] {
  const closed = new Set<string>()
  let now: string | undefined
  return lessons.map((lesson) => {
    if (!lesson.unit || lesson.unit === now) return lesson
    if (closed.has(lesson.unit)) return { ...lesson, unit: now }
    if (now) closed.add(now)
    now = lesson.unit
    return lesson
  })
}

/** 整章移动只发生在两端都没有开始的单元之间；已经开始的课不跟着挪。 */
export function canMoveUnit<T extends UnitLesson>(lessons: readonly T[], from: number, by: -1 | 1): boolean {
  const units = unitsOf(lessons)
  const to = from + by
  if (from < 0 || from >= units.length || to < 0 || to >= units.length) return false
  return !units[from]!.lessons.some(({ started }) => started) && !units[to]!.lessons.some(({ started }) => started)
}

/** 两个相邻的未开始单元互换时间段，并整块换顺序；原课节内容和已开始记录原样保留。 */
export function moveUnit<T extends UnitLesson>(lessons: readonly T[], from: number, by: -1 | 1): T[] {
  if (!canMoveUnit(lessons, from, by)) return [...lessons]
  const units = unitsOf(lessons)
  const to = from + by
  const [a, b] = [units[from]!, units[to]!]
  const days = (list: readonly T[]): readonly number[] => [...new Set(list.map(({ day }) => day))].sort((x, y) => x - y)
  const [aDays, bDays] = [days(a.lessons), days(b.lessons)]
  const onDays = (list: readonly T[], slots: readonly number[]): T[] => list.map((lesson, i) => ({ ...lesson, day: slots[Math.min(i, slots.length - 1)]! }))
  const blocks = units.map((unit, index) => index === from ? onDays(unit.lessons, bDays) : index === to ? onDays(unit.lessons, aDays) : [...unit.lessons])
  const [aBlock, bBlock] = [blocks[from]!, blocks[to]!]
  blocks[from] = bBlock
  blocks[to] = aBlock
  return blocks.flat()
}
