/** 三样讲概念用的板书：术语卡（中英文、定义、公式）、一个大括号分几类、两样东西对着比。 */
import type { ReactNode } from 'react'

import { written } from '../../../model/lecture/bits.js'
import { bareTex } from '../../../model/lecture/ink.js'
import { englishOf } from '../../../model/lecture/sheet.js'
import { tex } from '../../ui/tex.js'
import { Line } from '../../ui/words.js'
import { spot } from '../circle/spots.js'
import type { Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useText } from '../text.js'
import { useMarks } from './marked.js'
import { clamp01, ease, useProgress } from './progress.js'

interface CardProps<K extends Item['kind']> { readonly item: Extract<Item, { kind: K }>; readonly player: LecturePlayer }
/** 从左往右露出来，像刚写上去。 */
const wipe = (part: number): { clipPath: string } | undefined => (part >= 1 ? undefined : { clipPath: `inset(-8px ${((1 - part) * 100).toFixed(1)}% -8px -4px)` })
const rise = (part: number): { opacity: number; transform: string | undefined } => ({ opacity: part, transform: part < 1 ? `translateY(${((1 - part) * 6).toFixed(1)}px)` : undefined })

/** 先写出名字，再写英文，定义跟着，公式最后。 */
export function TermCard({ item, player }: CardProps<'term'>): ReactNode {
  const { spots } = useText()
  const { word } = item.action
  const { def, tex: formula } = written(item.action)
  const en = englishOf(item.action)
  const p = useProgress(player, item.beat)
  const at = (from: number, to: number): number => ease(clamp01((p - from) / (to - from)))
  const { root, rings, beside } = useMarks<HTMLElement>(item, player)
  return (
    <figure ref={root} className="dt2-wb-term" aria-label={word}>
      {rings}
      <figcaption>
        <b data-m="word" {...spot('tw', spots.quote(word))} style={wipe(at(0, 0.25))}><Line text={word} /></b>
        {en && <i lang="en" data-m="en" {...spot('te', spots.quote(en))} style={wipe(at(0.2, 0.42))}>{en}</i>}
        {beside('word', 'en')}
      </figcaption>
      <p data-m="def" {...spot('td', spots.quote(def))} style={rise(at(0.4, 0.75))}><Line text={def} /></p>
      {beside('def')}
      {formula && <div className="dt2-math" data-m="tex" {...spot('tf', spots.quote(`$${bareTex(formula)}$`))} style={wipe(at(0.7, 1))} dangerouslySetInnerHTML={{ __html: tex(bareTex(formula), true) }} />}
      {beside('tex')}
    </figure>
  )
}

/** 左边一样东西，右边是它的几类或者几部分。大括号从中间往两头画开。 */
export function BraceCard({ item, player }: CardProps<'brace'>): ReactNode {
  const { spots } = useText()
  const { title, items } = item.action
  const p = useProgress(player, item.beat) * (items.length + 1)
  const open = ease(clamp01(p)) * 50
  const { root, rings, beside } = useMarks<HTMLElement>(item, player)
  return (
    <figure ref={root} className="dt2-wb-brace" aria-label={title}>
      <figcaption style={rise(clamp01(p * 2))} {...spot('bt', spots.quote(title))}><span data-m="title"><Line text={title} /></span>{beside('title')}</figcaption>
      <svg viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true" style={{ clipPath: `inset(${(50 - open).toFixed(1)}% -4px)` }}><path vectorEffect="non-scaling-stroke" d="M21 1.5C11 1.5 13 12 12.6 28S13 48 3 50c10 2 9.2 6 9.6 22S11 98.500 21 98.500" /></svg>
      <ol>
        {items.map(({ label, note }, i) => (
          <li key={i} className={`dt2-tone-${i % 4}`} {...spot(`v${i}`, spots.quote(note ? `${label}：${note}` : label))} style={rise(ease(clamp01(p - i - 0.7)))}>
            <b data-m={`x${i}`}><Line text={label} /></b>{note && <span data-m={`y${i}`}><Line text={note} /></span>}{beside(`x${i}`, `y${i}`)}
          </li>
        ))}
      </ol>
      {rings}
    </figure>
  )
}

/** 左右对着看。同一行说的是同一件事。 */
export function VersusCard({ item, player }: CardProps<'versus'>): ReactNode {
  const { spots } = useText()
  const { left, right } = item.action
  const rows = Math.max(left.points.length, right.points.length)
  const p = useProgress(player, item.beat) * (rows + 1)
  const { root, rings, beside } = useMarks<HTMLElement>(item, player)
  const cell = (text: string | undefined, side: 'l' | 'r', row: number): ReactNode => (
    <td {...(text === undefined ? {} : spot(`c${side}${row}`, spots.quote(text)))} style={rise(ease(clamp01(p - row - (side === 'r' ? 1 : 0.7))))}>{text !== undefined && <><span data-m={`${side}${row}`}><Line text={text} /></span>{beside(`${side}${row}`)}</>}</td>
  )
  return (
    <figure ref={root} className="dt2-wb-versus" aria-label={`${left.title} / ${right.title}`}>
      {rings}
      <table>
        <thead><tr style={rise(clamp01(p * 1.6))}><th scope="col" {...spot('cl', spots.quote(left.title))}><span data-m="l"><Line text={left.title} /></span>{beside('l')}</th><th scope="col" {...spot('cr', spots.quote(right.title))}><span data-m="r"><Line text={right.title} /></span>{beside('r')}</th></tr></thead>
        <tbody>{Array.from({ length: rows }, (_, row) => <tr key={row}>{cell(left.points[row], 'l', row)}{cell(right.points[row], 'r', row)}</tr>)}</tbody>
      </table>
    </figure>
  )
}
