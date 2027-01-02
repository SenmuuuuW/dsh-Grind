/** 几样小的板书：一步步推导、表格和矩阵、时间线。 */
import type { ReactNode } from 'react'

import { codeLines } from '../../../model/lecture/code-line.js'
import { bareTex, plainMath } from '../../../model/lecture/ink.js'
import { splitIpa } from '../../../model/lecture/ipa-tap.js'
import { dollaredIn } from '../../../model/lecture/loose.js'
import type { FillAction } from '../../../model/lecture/types.js'
import { codeHtml, tex } from '../../ui/tex.js'
import { Line } from '../../ui/words.js'
import { spot } from '../circle/spots.js'
import type { Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useText } from '../text.js'
import { useMarks } from './marked.js'
import { clamp01, ease, useProgress } from './progress.js'

interface CardProps<K extends Item['kind']> { readonly item: Extract<Item, { kind: K }>; readonly player: LecturePlayer }
/** 从左往右露出来，像刚写上去。 */
const wipe = (part: number): { clipPath: string } | undefined => (part >= 1 ? undefined : { clipPath: `inset(-6px ${((1 - part) * 100).toFixed(1)}% -6px 0)` })

/** 左边是式子，右边是这一步为什么能这么写。 */
export function DeriveCard({ item, player }: CardProps<'derive'>): ReactNode {
  const { spots } = useText()
  const { lines } = item.action
  const p = useProgress(player, item.beat) * lines.length
  const { root, rings, beside } = useMarks<HTMLDivElement>(item, player)
  const program = codeLines(lines.map((line) => line.tex))
  return (
    <div ref={root} className="dt2-wb-marked dt2-wb-derive-card">
      {rings}
      <ol className="dt2-wb-derive">
        {lines.map(({ tex: source, why }, i) => {
          const part = clamp01(p - i)
          const code = program[i]
          return (
            <li key={i} data-on={part > 0 ? '' : undefined}>
              <span className="dt2-math" data-m={`x${i}`} style={wipe(ease(clamp01(part * 1.5)))} dangerouslySetInnerHTML={{ __html: code === undefined ? tex(bareTex(source), true) : codeHtml(code) }} />
              {why && <span className="dt2-wb-why" data-m={`y${i}`} {...spot(`y${i}`, spots.quote(why))} style={{ opacity: clamp01(part * 3 - 1.6) }}><Line text={why} /></span>}
              {beside(`x${i}`, `y${i}`)}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** 四个汉字或者八个字母以内的格子不折行，不然「谓语」会竖着排。含音标胶囊的格子允许折行。 */
const briefly = (text: string, around = text): '' | undefined => (splitIpa(text, around).some((p) => p.kind === 'ipa') ? undefined : [...text].reduce((wide, one) => wide + (one > '\u2e7f' ? 2 : 1), 0) <= 8 ? '' : undefined)

/** 「Vmax（μmol·min⁻¹）」：单位另起一行，写小一号，和名字对齐。`P(A)` 是一个整体，不拆。 */
const HEADED = /^(.*?\S)(?:（([^（()）\u2e80-\u9fff]{1,18})）|\s+\(([^()\u2e80-\u9fff]{1,18})\)|(?<=[\u4e00-\u9fff])\(([^()\u2e80-\u9fff]{1,18})\))$/u
const headed = (text: string, around = text): ReactNode => {
  const [, name, ...units] = HEADED.exec(text) ?? []
  const unit = units.find(Boolean)
  return name && unit && !/^[\d\s,.]*$/.test(unit) ? <><Line text={name} around={around} /><small><Line text={`(${unit})`} around={around} /></small></> : <Line text={text} around={around} />
}

export function TableCard({ item, player }: CardProps<'table'>): ReactNode {
  const { spots } = useText()
  const { rows, style = 'table', label } = item.action
  const p = useProgress(player, item.beat) * rows.length
  const last = item.changes.at(-1)
  const changing = useProgress(player, last?.beat ?? -1)
  const head = style === 'table' ? 1 : 0
  /** 每一格现在写着什么。最后那一次改写，过了一半才换上新的，前半段留给旧的淡出。 */
  const cells = rows.map((row) => [...row])
  const write = ({ row, col = 1, values }: FillAction): void => values.forEach((value, i) => { const line = cells[row - 1 + head]; if (line && col - 1 + i < line.length) line[col - 1 + i] = value })
  for (const { action } of item.changes) if (action.type === 'fill' && (action !== last?.action || changing > 0.4)) write(action)
  const light = item.changes.findLast(({ action }) => action.type === 'light')?.action
  const lit = (row: number, col: number): boolean => light?.type === 'light' && (light.row === undefined || light.row === row) && (light.col === undefined || light.col === col)
  const fresh = (row: number, col: number): boolean => last?.action.type === 'fill' && changing < 1 && last.action.row === row && col >= (last.action.col ?? 1) && col < (last.action.col ?? 1) + last.action.values.length
  const around = rows.flat().join(' ') + (label ?? '')
  const cell = (text: string): ReactNode => (style === 'table' ? <Line text={dollaredIn(text, around)} around={around} /> : <span className="dt2-math" dangerouslySetInnerHTML={{ __html: tex(bareTex(text)) }} />)
  const fade = Math.min(1, Math.abs(changing - 0.4) * 4)
  /** 矩阵里的每一格都是公式，念给导师时带上记号。 */
  const said = (text: string): string => (style === 'table' || text === '' ? text : `$${bareTex(text)}$`)
  const table = (
    <table>
      {head === 1 && <thead><tr style={{ opacity: clamp01(p) }}>{cells[0]!.map((text, i) => <th key={i} scope="col" data-brief={briefly(text, around)} {...spot(`h${i}`, spots.head(text))}>{headed(text, around)}</th>)}</tr></thead>}
      <tbody>
        {cells.slice(head).map((row, r) => (
          <tr key={r} data-dt2-row={r+1} {...spot(`w${r}`, spots.row(r + 1, row.map(said).join(', ')))} style={{ opacity: clamp01(p - r - head) }}>
            {row.map((text, c) => <td key={c} data-brief={briefly(text, around)} {...spot(`d${r}-${c}`, spots.cell(r + 1, c + 1, said(text)))} data-lit={lit(r + 1, c + 1) ? '' : undefined} data-fresh={fresh(r + 1, c + 1) ? '' : undefined}><span style={fresh(r + 1, c + 1) ? { opacity: fade } : undefined}>{cell(text)}</span></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
  return (
    <figure className="dt2-wb-table" data-style={style}>
      {style === 'table' ? <div className="dt2-wb-table-scroll">{table}</div> : table}
      {label && <figcaption><Line text={label} /></figcaption>}
    </figure>
  )
}

export function TimelineCard({ item, player }: CardProps<'timeline'>): ReactNode {
  const { spots } = useText()
  const { events } = item.action
  const p = useProgress(player, item.beat) * events.length
  return (
    <ol className="dt2-wb-timeline">
      {events.map(({ when, what }, i) => {
        const part = ease(clamp01(p - i))
        return <li key={i} className={`dt2-tone-${i % 4}`} {...spot(`v${i}`, spots.event(when, what))} style={{ opacity: part, transform: part < 1 ? `translateX(${(1 - part) * -8}px)` : undefined }}><b>{when}</b><span><Line text={what} /></span></li>
      })}
    </ol>
  )
}
