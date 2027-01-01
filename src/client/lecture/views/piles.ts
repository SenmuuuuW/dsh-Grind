/** 一段板书怎么分左右两边：哪些算图、哪些算字，一张图配哪几句话。 */
import type { Item } from '../fold.js'
import type { PlayerView } from '../player.js'
import { stepActions } from '../../../model/lecture/types.js'
import { twin } from './twins.js'

/** 算作图的几样，宽白板上放在另一边。 */
export const FIGURES: ReadonlySet<string> = new Set<Item['kind']>(['diagram', 'plot', 'plane', 'table', 'bars', 'timeline', 'brace', 'versus', 'picture', 'molecule', 'circuit', 'schematic', 'ray', 'physics', 'chalk', 'scene'])
/** 按格子和坐标画的，跟着字号整个放大缩小；其余的用字搭成，字号变了自己会变。 */
export const SCALED: ReadonlySet<string> = new Set<Item['kind']>(['diagram', 'plot', 'plane', 'molecule', 'circuit', 'ray', 'scene'])
/** 整段里有没有图、有没有字，一开始就看好，免得讲到一半突然变成两栏。书页和导师画的图也各占一边，对着看。 */
/** 主图和实验：讲它的时候一直停在眼前。 */
export const isMain = ({ kind }: Pick<Item, 'kind'>): boolean => kind === 'scene' || kind === 'physics' || kind === 'chalk'
const TEXTS: ReadonlySet<string> = new Set(['write', 'derive', 'term', 'said'])
/** 从学习者自己的资料上来的：书页、卷子上的题、论文上剪的一块。 */
export const SHEETS: ReadonlySet<string> = new Set<Item['kind']>(['page', 'exam', 'clip'])
/** 每一段的板上会有哪几种东西。用到前面几段的，会接一份过来，也算这一段的。`spoken`：讲的话也摆在板上。 */
export function kindsIn(beats: PlayerView['beats'], spoken = false): ReadonlyMap<string, ReadonlySet<string>> {
  const segments = new Set(beats.map(({ segment }) => segment))
  const made = new Map([...segments].flatMap(({ steps }) => steps.flatMap(stepActions).flatMap((action) => ('id' in action ? [[action.id, action.type] as const] : []))))
  return new Map([...segments].map(({ id, steps }) => [id, new Set<string>([...(spoken ? ['said'] : []), ...steps.flatMap(stepActions).flatMap((action) => ('target' in action ? made.get(action.target) ?? [] : action.type))])]))
}
export const some = (kinds: ReadonlySet<string> | undefined, of: ReadonlySet<string>): boolean => [...kinds ?? []].some((kind) => of.has(kind))
export function splitting(kinds: ReadonlyMap<string, ReadonlySet<string>>): ReadonlySet<string> {
  const ids = [...kinds].flatMap(([id, own]) => ((some(own, FIGURES) && (some(own, TEXTS) || (own.has('table') && (own.has('physics') || own.has('chalk') || own.has('scene'))) || own.has('ask') || some(own, SHEETS))) || (some(own, SHEETS) && some(own, TEXTS)) ? [id] : []))
  return new Set(ids)
}
/**
 * 分成两栏：按坐标画的图在一边，字在另一边；表格、条形图和时间线放哪边都行，哪边东西少就放哪边，不会一边很长一边空着。
 * 一张图配一排：讲到另一张图就另起一排，说它的话都挨着它，不会字在上面、图在下面。
 * 每一样只看排在它前面的，后面再讲多少，前面的都不会挪地方。
 */
export interface Row { readonly notes: Item[]; readonly pictures: Item[] }
export function pile(items: readonly Item[], drawn: boolean, main: boolean, room = 0): Row[] {
  const rows: Row[] = [{ notes: [], pictures: [] }]
  // 导师在这一段里还要画图，书页和真题就摆在字那边，和图并排；不画，书页自己占图的那一边
  const big = ({ kind }: Item): boolean => (main ? isMain({ kind }) : SHEETS.has(kind) ? !drawn : SCALED.has(kind))
  for (const [i, item] of items.entries()) {
    // 连着的两张示意图是拿来对着看的，留在同一排
    const beside = rows.at(-1)!.pictures.length === 1 && twin(items[i - 1], item, room)
    if (big(item) && !beside && rows.at(-1)!.pictures.some(big)) rows.push({ notes: [], pictures: [] })
    const { notes, pictures } = rows.at(-1)!
    ;(big(item) || (!main && FIGURES.has(item.kind) && pictures.length <= notes.length) ? pictures : notes).push(item)
  }
  return rows
}
