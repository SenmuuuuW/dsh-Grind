/** 流程图：方框和箭头依次出现，方块沿箭头移动，方框里的值会变。 */
import type { ReactNode } from 'react'
import { useMemo } from 'react'

import { LINE_H, NOTE_H, THING_H, curveAt, findRoute, layoutDiagram, wrapValue } from '../../../model/lecture/layout.js'
import { stepAside, TOKEN_H, tokenSpan, tokenWidth } from '../../../model/lecture/moving.js'
import { lightAngle } from '../../../model/lecture/things.js'
import type { Thing } from '../../../model/lecture/things.js'
import { plainMath } from '../../../model/lecture/ink.js'
import { Label } from '../../ui/label.js'
import type { DiagramLayout, NodeBox } from '../../../model/lecture/layout.js'
import type { SendAction, SetAction } from '../../../model/lecture/types.js'
import { ThingArt } from '../../ui/things.js'
import { spot } from '../circle/spots.js'
import { domId } from '../fold.js'
import type { At, Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useText } from '../text.js'
import { clamp01, ease, useProgress } from './progress.js'
import { sketchBox } from './sketch.js'

/** 四支马克笔轮着用，每个方框一种颜色。 */
const INKS = 4
/** 框里全是数或字母（树、图、数组）：颜色轮着来会让人以为有意思，都用一支笔。 */
const alike = (labels: readonly string[]): boolean => labels.length > 2 && labels.every((label) => /^[-−+]?[\p{Script=Latin}\p{Script=Greek}\d.′'₀-₉]{1,4}$/u.test(label.trim()))

function Token({ send, layout, player }: { readonly send: At<SendAction>; readonly layout: DiagramLayout; readonly player: LecturePlayer }): ReactNode {
  const p = useProgress(player, send.beat)
  const route = findRoute(layout, send.action.from, send.action.to)
  if (!route || p === 0) return null
  const width = tokenWidth(send.action.label)
  const [start, end] = tokenSpan(layout, route, send.action.from, send.action.to, width)
  const at = curveAt(route, start + (end - start) * ease(clamp01(p * 1.1)))
  return (
    <g className="dt2-wb-token" transform={`translate(${at.x} ${at.y})`}>
      <rect x={-width / 2} y={-TOKEN_H / 2} width={width} height={TOKEN_H} rx={TOKEN_H / 2} />
      <text y={4.5}><Label text={send.action.label} /></text>
    </g>
  )
}

function NodeView({ thing, light, node, index, ink, show, sets, arriving, player }: {
  readonly thing: Thing | undefined; readonly light: number | undefined; readonly node: NodeBox; readonly index: number; readonly ink: number; readonly show: number; readonly sets: readonly At<SetAction>[]; readonly arriving: number; readonly player: LecturePlayer
}): ReactNode {
  const { spots } = useText()
  const latest = sets.at(-1)
  const changing = useProgress(player, latest?.beat ?? -1)
  const arrived = useProgress(player, arriving)
  // 新值在动作过了三分之一时换上，前面留给旧值淡出
  const value = latest && changing > 0.33 ? latest.action.value : (sets.at(-2)?.action.value ?? node.value)
  const glow = Math.max(latest && changing < 1 ? Math.sin(changing * Math.PI) : 0, arriving >= 0 && arrived > 0.9 && arrived < 1 ? 1 : 0)
  const fade = latest && changing < 1 ? Math.min(1, Math.abs(changing - 0.33) * 4) : 1
  const lines = value ? wrapValue(node, value) : []
  const lift = thing ? THING_H : 0
  const labelTop = value ? 24 + lift : (node.h + lift) / 2 + (lift ? 0 : 5) - ((node.labelLines.length - 1) * LINE_H) / 2
  const valueTop = 44 + lift + (node.labelLines.length - 1 + (node.valueLines - lines.length) / 2) * LINE_H
  const outline = useMemo(() => sketchBox(node.w, node.h, index + 1), [node.w, node.h, index])
  return (
    <g className={`dt2-tone-${ink}`} opacity={show} transform={`translate(${node.x} ${node.y + (1 - show) * 6})`} data-node={node.id} {...spot(`n${node.id}`, spots.node(node.label, value))}>
      <path className="dt2-wb-node-shade" d={outline} transform="translate(4 5)" />
      <path className="dt2-wb-node" d={outline} />
      {glow > 0 && <path className="dt2-wb-node-glow" d={outline} opacity={glow} />}
      {thing && <ThingArt thing={thing} x={node.w / 2} y={11} light={light} />}
      {node.labelLines.map((line, i) => <text key={i} className="dt2-wb-node-label" x={node.w / 2} y={labelTop + i * LINE_H}><Label text={line} /></text>)}
      {lines.map((line, i) => <text key={i} className="dt2-wb-node-value" x={node.w / 2} y={valueTop + i * LINE_H} opacity={fade}><Label text={line} /></text>)}
    </g>
  )
}

/** 标签里的公式先写成普通的字，量宽度和画出来的才是同一样东西。 */
function plain({ action, sends, sets, planned, ...rest }: Extract<Item, { kind: 'diagram' }>): Extract<Item, { kind: 'diagram' }> {
  const label = <T extends { label?: string | undefined }>(one: T): T => (one.label === undefined ? one : { ...one, label: plainMath(one.label) })
  const value = <T extends { value?: string | undefined }>(one: T): T => (one.value === undefined ? one : { ...one, value: plainMath(one.value) })
  return {
    ...rest, planned: planned.map(value), sets: sets.map(({ beat, action: one }) => ({ beat, action: value(one) })), sends: sends.map(({ beat, action: one }) => ({ beat, action: label(one) })),
    action: { ...action, nodes: action.nodes.map((node) => value(label(node))), edges: action.edges.map(label) },
  }
}

export function DiagramCard({ item: raw, player, width, active }: {
  readonly item: Extract<Item, { kind: 'diagram' }>; readonly player: LecturePlayer; readonly width: number; readonly active: number
}): ReactNode {
  const { spots } = useText()
  const item = useMemo(() => plain(raw), [raw])
  const labelOf = (id: string): string => item.action.nodes.find((node) => node.id === id)?.label ?? id
  const values = [...item.planned, ...item.sets.map(({ action }) => action)]
  const valuesKey = values.map(({ node, value }) => `${node}=${value}`).join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- values 每次都是新数组，用拼出来的键判断有没有变
  const layout = useMemo(() => layoutDiagram(item.action, width, values), [item.action, width, valuesKey])
  const p = useProgress(player, item.beat)
  // 地方大就放大一点；放不下时最多缩到八成，再放不下才左右滚动，免得字小得看不清
  const scale = Math.min(1.25, Math.max(0.8, width / layout.width))
  const slots = layout.nodes.length + layout.edges.length
  const slot = (index: number): number => clamp01(p * slots - index)
  const single = alike(item.action.nodes.map(({ label }) => label))
  const send = item.sends.at(-1)
  const moving = send?.beat === active ? send : undefined
  return (
    <div className="dt2-wb-figure" tabIndex={layout.width * scale > width + 1 ? 0 : undefined}>
      <svg width={layout.width * scale} height={layout.height * scale} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={layout.nodes.map((n) => n.label).join(', ')}>
        <defs>
          <marker id={`dt2-wb-arrow-${domId(item.at)}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path className="dt2-wb-arrow" d="M0 1L9 5L0 9z" /></marker>
        </defs>
        {layout.edges.map(({ edge, a, b, c, label }, i) => {
          const drawn = slot(layout.nodes.length + i)
          if (drawn === 0) return null
          const name = spots.edge(labelOf(edge.from), labelOf(edge.to), edge.label)
          const aside = moving && stepAside(layout, i, moving.action)
          return (
            <g key={`${edge.from}>${edge.to}`}>
              <path className="dt2-wb-edge" {...spot(`e${i}`, name, 'line')} d={`M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawn} markerEnd={drawn === 1 ? `url(#dt2-wb-arrow-${domId(item.at)})` : undefined} />
              {label && <g className="dt2-wb-edge-note" style={aside ? { transform: `translate(${aside.x}px, ${aside.y}px)` } : undefined} opacity={aside === null ? 0 : drawn}>{label.lines.map((line, n) => <text key={n} className="dt2-wb-edge-label" {...spot(`e${i}`, name)} x={label.at.x} y={label.at.y + n * NOTE_H}><Label text={line} /></text>)}</g>}
            </g>
          )
        })}
        {layout.nodes.map((node, i) => (
          <NodeView key={node.id} thing={layout.things.get(node.id)} light={lightAngle(layout.nodes, layout.things, node.id)} node={node} index={i} ink={single ? 0 : i % INKS} show={slot(i)} player={player}
            sets={item.sets.filter(({ action }) => action.node === node.id)} arriving={moving?.action.to === node.id ? moving.beat : -1} />
        ))}
        {moving && <Token send={moving} layout={layout} player={player} />}
      </svg>
    </div>
  )
}
