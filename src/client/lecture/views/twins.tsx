/** 示意图的名字，和连着的两张并排：「甲、乙放在一起看」，名字要写着，两张要同时看得见。 */
import type { ReactNode } from 'react'

import { plainMath } from '../../../model/lecture/labels.js'
import { Line } from '../../ui/words.js'
import type { Item } from '../fold.js'

/** 图里已经有一样的字，就不再写一遍。 */
export function FigureName({ label, said = [] }: { readonly label: string | undefined; readonly said?: readonly (string | undefined)[] }): ReactNode {
  const text = label?.trim()
  return !text || said.some((one) => one !== undefined && plainMath(one).trim() === plainMath(text)) ? null : <p className="dt2-wb-figname"><Line text={text} /></p>
}

const GAP = 12
/** 图缩到一半宽，字多的会挤在一起；够宽，或者没几个字的才并排。 */
const ROOMY = 300
const wordy = (item: Item): boolean => item.kind !== 'scene' || [...item.action.parts, ...item.grows.flatMap(({ action }) => action.add ?? [])].filter(({ text, note, is }) => text || note || is === 'solid').length > 1
const halfOf = (room: number): number => Math.floor((room - GAP) / 2)
export const twin = (a: Item | undefined, b: Item | undefined, room: number): boolean => a?.kind === 'scene' && b?.kind === 'scene' && (halfOf(room) >= ROOMY || (!wordy(a) && !wordy(b)))
/** 图那一边只有一样东西（并排的两张算一样），讲它的时候就一直停在眼前。 */
export const alone = (pictures: readonly Item[], room: number): boolean => pictures.length === 1 || (pictures.length === 2 && twin(pictures[0], pictures[1], room))

export function twins(list: readonly Item[], room: number, draw: (item: Item, room: number) => ReactNode): ReactNode[] {
  const out: ReactNode[] = []
  const half = halfOf(room)
  for (let i = 0; i < list.length; i += 1) {
    const [one, next] = [list[i]!, list[i + 1]]
    if (!next || !twin(one, next, room)) { out.push(draw(one, room)); continue }
    out.push(<div key={`twins-${one.at}`} className="dt2-wb-twins">{draw(one, half)}{draw(next, half)}</div>)
    i += 1
  }
  return out
}
