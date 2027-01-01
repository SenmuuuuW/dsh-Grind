/**
 * 主图：一节课从头用到尾的那一张。新东西一样样长上去，旧的挪、变淡、换字，画面放不下了就慢慢往后退。
 * 小零件有空着的手时，学习者自己也能点一下接着拼；拼的只在他眼前，导师往下画就收起来。
 */
import type { ReactNode } from 'react'
import { Fragment, useMemo, useState } from 'react'

import { plainMath } from '../../../model/lecture/ink.js'
import { Label } from '../../ui/label.js'
import { bondsOf } from '../../../model/lecture/bonds.js'
import { BondView } from './bond.js'
import { FigureName } from './twins.js'
import { BLOCK_R, centreOf, corners, endsOf, freeHands, grown, labelAt, lineNames, nameOf, placesOf, REACH, reach, rectOf, tagsOf, THING_PX, THING_SCALE, TONES, turned, wordsOf } from '../../../model/lecture/scene.js'
import type { Places, Rect, ScenePart, Vec } from '../../../model/lecture/scene.js'
import { dotsClear, fitted, gathered, WHOLE } from '../../../model/lecture/scene-view.js'
import { opened } from '../../../model/lecture/solid.js'
import { arranged, pipeRoute } from '../../../model/lecture/ware.js'
import { ThingArt } from '../../ui/things.js'
import { spot } from '../circle/spots.js'
import { domId, isCopy } from '../fold.js'
import type { Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useText } from '../text.js'
import { clamp01, ease, useProgress } from './progress.js'
import { dressed, filmName, Ion, ionOf, isMembrane, Membrane, onFilm } from './scene-cell.js'
import { corkedOf, Pipe, WareView } from './scene-ware.js'
import { sketchBox } from './sketch.js'

type SceneItem = Extract<Item, { kind: 'scene' }>
const WIDEST = 680
/** 学习者自己最多接这么多块。 */
const MOST_OWN = 30
const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const blend = (a: Vec, b: Vec, t: number): Vec => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })
const SOLID: Readonly<Record<string, number>> = { faint: 0.3, gone: 0 }
const solid = (part: ScenePart | undefined): number => SOLID[part?.look ?? 'plain'] ?? 1
/** 先画图形，再画线，再画东西，字在最上面。 */
const ORDER: readonly ScenePart['is'][] = ['shape', 'solid', 'ware', 'pipe', 'line', 'dot', 'block', 'thing', 'box', 'text', 'word']

interface State { readonly parts: readonly ScenePart[]; readonly places: Places; readonly tags: ReadonlyMap<string, Vec>; readonly view: Rect; readonly px: number; readonly names: ReadonlyMap<string, Rect> }
/** 膜的名字写在膜外头，基团写在键的末端：镜头要给它们留地方。 */
function namesOut(parts: readonly ScenePart[], places: Places, px: number): Rect[] {
  const ends = (part: ScenePart): readonly [Vec, Vec] | undefined => endsOf(part, parts, places, px)
  const { bonds } = bondsOf(parts, ends)
  return parts.flatMap((part) => {
    const both = part.text && part.look !== 'gone' && (bonds.has(part.id) || isMembrane(part)) ? ends(part) : undefined
    if (!both) return []
    const [a, b] = both
    const bond = bonds.get(part.id)
    const [top, low] = a.y < b.y ? [a, b] : [b, a]
    const at = bond ? (bond.from === 'start' ? b : a) : Math.abs(b.x - a.x) > low.y - top.y ? { x: (a.x + b.x) / 2, y: top.y - 26 / px } : { x: top.x, y: top.y - 17 / px }
    return [rectOf({ id: '', is: 'text', text: part.text }, at, px)]
  })
}
/** `held`：上一步镜头对着哪，还装得下就不动。 */
function stateOf(raw: readonly ScenePart[], w: number, held?: Rect): State {
  const first = arranged(raw, placesOf(raw))
  const parts = dressed(first, placesOf(first))
  const spots = placesOf(parts)
  let view = held ?? WHOLE
  // 名字的大小不跟着图放大，所以量两遍才准
  for (let i = 0; i < 2; i += 1) { const near = w / view.w; const at = gathered(parts, spots, near); view = fitted(parts, at, tagsOf(parts, at, near), near, held, namesOut(parts, at, near)) }
  const px = w / view.w
  const places = dotsClear(parts, gathered(parts, spots, px), px)
  return { parts, places, view, px, tags: tagsOf(parts, places, px), names: lineNames(parts, places, px) }
}
const EMPTY: readonly ScenePart[] = []

/** 刚接上的这块，另一只手正好碰到了别的零件：这一圈有几块。没合上就是 0。 */
function ringOf(parts: readonly ScenePart[], last: string): number {
  const places = placesOf(parts)
  const blocks = parts.filter(({ is }) => is === 'block').map(({ id }) => ({ id, at: places.get(id)! }))
  const near = (id: string): string[] => { const { hands, x, y } = places.get(id)!; return hands.flatMap((way) => { const end = reach({ x, y }, way, REACH * 2); return blocks.filter(({ at }) => Math.hypot(at.x - end.x, at.y - end.y) < 0.6).map((one) => one.id) }) }
  let best = 0
  for (const first of near(last)) {
    const seen = new Map([[first, 1]])
    const queue = [first]
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) for (const next of near(id)) {
      if (seen.has(next) || (next === last && id === first)) continue
      seen.set(next, seen.get(id)! + 1)
      queue.push(next)
    }
    const size = seen.get(last)
    if (size !== undefined && (best === 0 || size < best)) best = size
  }
  return best
}

/** 排在这条线前面的那些线，字都写在哪。 */
function earlier(names: ReadonlyMap<string, Rect>, id: string): Rect[] { const all = [...names]; const mine = all.findIndex(([one]) => one === id); return (mine < 0 ? all : all.slice(0, mine)).map(([, rect]) => rect) }

function Written({ part, at, className }: { readonly part: ScenePart; readonly at: Vec; readonly className: string }): ReactNode {
  const { text, note, h } = wordsOf(part)
  const top = at.y - h / 2
  return (
    <>
      {text.map((line, i) => <text key={`t${i}`} className={className} x={at.x} y={top + 15 + i * 20}><Label text={line} /></text>)}
      {note.map((line, i) => <text key={`n${i}`} className="dt2-wb-scene-note" x={at.x} y={top + text.length * 20 + 13 + i * 17}><Label text={line} /></text>)}
    </>
  )
}

/** `free`：导师没在讲，学习者可以自己动手接。 */
export function SceneCard({ item, player, width, free }: { readonly item: SceneItem; readonly player: LecturePlayer; readonly width: number; readonly free: boolean }): ReactNode {
  const { spots, scene: copy } = useText()
  const latest = item.grows.at(-1)
  const grown01 = useProgress(player, latest?.beat ?? item.beat)
  const w = Math.min(width, WIDEST)
  const [mine, setMine] = useState<{ readonly step: number; readonly parts: readonly ScenePart[] } | null>(null)
  const steps = item.grows.length
  const plain = (part: ScenePart): ScenePart => ({ ...part, ...(part.text ? { text: plainMath(part.text) } : {}), ...(part.note ? { note: plainMath(part.note) } : {}) })
  const [before, after] = useMemo(() => {
    const base = item.action.parts.map(plain).flatMap(opened)
    const all = item.grows.map(({ action: { add, change, ...rest } }) => ({ ...rest, add: add?.map(plain), change: change?.map((one) => plain(one as ScenePart)) }))
    let [old, now] = [stateOf(isCopy(item) ? base : EMPTY, w), stateOf(base, w)]
    let parts: readonly ScenePart[] = base
    for (const one of all) { parts = grown(parts, one); [old, now] = [now, stateOf(parts, w, now.view)] }
    // 头一回画出来，镜头已经对好了，不从整块画布推过来
    return [old.parts.length > 0 ? old : { ...old, view: now.view }, now]
  }, [item.action, steps, w])
  const settled = grown01 === 1
  const own = settled && mine?.step === steps ? mine.parts : EMPTY
  const now = useMemo(() => (own.length > 0 ? stateOf([...after.parts, ...own], w, after.view) : after), [after, own, w])

  const p = ease(grown01)
  const view = { x: mix(before.view.x, now.view.x, p), y: mix(before.view.y, now.view.y, p), w: mix(before.view.w, now.view.w, p), h: mix(before.view.h, now.view.h, p) }
  const [px, h] = [w / view.w, Math.round((w * view.h) / view.w)]
  const toPx = ({ x, y }: Vec): Vec => ({ x: (x - view.x - view.w / 2) * px + w / 2, y: (y - view.y - view.h / 2) * px + h / 2 })
  const old = new Map(before.parts.map((part) => [part.id, part]))
  const kept = new Set(now.parts.map(({ id }) => id))
  const fresh = now.parts.filter(({ id }) => !old.has(id)).map(({ id }) => id)
  const order = new Map(fresh.map((id, i) => [id, i]))
  // 一样样出来：多的时候挨得紧一点，总共不超过这一步的时间
  const lag = fresh.length > 1 ? Math.min(0.72, 0.24 * fresh.length) / (fresh.length - 1) : 0
  const showing = (id: string): number => { const i = order.get(id); return i === undefined || settled ? 1 : clamp01((grown01 - i * lag) / (1 - (fresh.length - 1) * lag)) }
  const spotOf = (state: State, id: string): Vec | undefined => state.tags.get(id) ?? state.places.get(id)
  const whereIs = (id: string): Vec | undefined => { const [a, b] = [spotOf(before, id), spotOf(now, id)]; return a && b ? blend(a, b, p) : b ?? a }

  const chem = bondsOf(now.parts, (part) => endsOf(part, now.parts, now.places, px))
  const draw = (part: ScenePart): ReactNode => {
    const was = old.get(part.id)
    const leaving = !kept.has(part.id)
    const show = leaving ? 1 - p : showing(part.id)
    if (show <= 0) return null
    const opacity = leaving ? (1 - p) * solid(was) : (was ? mix(solid(was), solid(part), p) : solid(part) * Math.min(1, show * 1.6))
    // 换了字：旧的淡下去，新的再出来
    const swap = was !== undefined && !leaving && (was.text !== part.text || was.note !== part.note)
    const said = swap && grown01 < 0.5 ? was : part
    const look = (grown01 < 0.5 && was ? was : part).look
    const tone = (grown01 < 0.5 && was ? was : part).tone
    const common = { 'data-look': look, 'data-tone': tone, 'data-part': part.id }
    // 立体图形上的一条棱，圈到了就叫它「AB」
    const named = part.text ?? (part.is === 'line' && part.of ? part.id.slice(part.of.length + 1) : undefined)
    const quote = named ? spots.quote(named.replace(/\n/g, ' ')) : undefined
    if (part.is === 'line') {
      const state = leaving ? before : now
      const spread = new Map([...state.places].map(([id, place]) => [id, { ...place, ...whereIs(id) }]))
      const ends = endsOf(part, state.parts.map((one) => { const at = whereIs(one.id); return at ? { ...one, x: at.x, y: at.y } : one }), spread, px)
      if (!ends) return null
      const about = centreOf(part, state.places)
      const [a, b] = ends
      const bond = chem.bonds.get(part.id)
      if (bond && said.text) return <g key={part.id} {...common} opacity={bond.reach === 'far' ? Math.max(opacity, show * 0.8) : opacity} className="dt2-wb-scene-line"><BondView bond={bond} a={toPx(a)} b={toPx(b)} text={said.text} bare={!chem.carbons.some((one) => one === bond.hub)} show={ease(show)} line={spot(`p${part.id}`, quote ?? spots.sceneLine, 'line')} label={{ className: 'dt2-wb-scene-aside', ...spot(`p${part.id}`, quote ?? '') }} /></g>
      return (
        <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-line">
          {Array.from({ length: part.around ?? 1 }, (_, i) => {
            const [from, to] = [a, b].map((end) => toPx(turned(end, about, (360 / (part.around ?? 1)) * i))) as [Vec, Vec]
            const film = isMembrane(part) && look !== 'ghost'
            return <Fragment key={i}>{film && <Membrane a={from} b={to} show={ease(show)} />}<path {...spot(`p${part.id}`, quote ?? spots.sceneLine, 'line')} data-thick={part.thick ? '' : undefined} data-film={film ? '' : undefined} d={`M${from.x} ${from.y}L${to.x} ${to.y}`} pathLength={look === 'ghost' ? undefined : 1} strokeDasharray={look === 'ghost' ? '3 7' : '1 1'} strokeDashoffset={look === 'ghost' ? undefined : 1 - ease(show)} markerEnd={part.arrow && show > 0.96 ? `url(#dt2-wb-tip-${domId(item.at)}-${tone ?? 'base'})` : undefined} /></Fragment>
          })}
          {said.text && <g opacity={swap ? Math.abs(grown01 - 0.5) * 2 : clamp01(show * 2 - 1)}><text className="dt2-wb-scene-aside" {...spot(`p${part.id}`, quote ?? '')} {...((): Vec => { if (isMembrane(part)) return filmName(toPx(a), toPx(b)); const mid = toPx(labelAt([a, b], said.text, state.parts, spread, px, earlier(state.names, part.id))); return { x: mid.x, y: mid.y + 5 } })()}><Label text={said.text} /></text></g>}
        </g>
      )
    }
    if (part.is === 'pipe') {
      const state = leaving ? before : now
      const route = pipeRoute(part, state.parts, new Map([...state.places].map(([id, place]) => [id, { ...place, ...whereIs(id) }]))).map(toPx)
      const top = route.reduce((a, b) => (b.y < a.y ? b : a), route[0] ?? { x: 0, y: 0 })
      const far = route.filter(({ y }) => Math.abs(y - top.y) < 1)
      return <g key={part.id} {...common} opacity={opacity} {...spot(`p${part.id}`, quote ?? spots.sceneLine, 'line')}><Pipe route={route} solid={part.thick === true} flow={part.arrow === true} show={ease(show)} bubbling={/-liquid$/.test(part.to ?? '') && !part.thick} />{said.text && <text className="dt2-wb-scene-aside" x={far.reduce((sum, { x }) => sum + x, 0) / (far.length || 1)} y={top.y - 11}><Label text={said.text} /></text>}</g>
    }
    const at = whereIs(part.id)
    if (!at || part.is === 'solid' || part.port !== undefined) return null
    const c = toPx(at)
    if (part.is === 'ware') {
      const all = (leaving ? before : now).parts
      const usual = part.ware === 'condenser' ? 1 : part.ware === 'thermometer' ? 0.55 : part.ware === 'burner' ? 0.6 : 0
      const boiling = all.some(({ ware, on, look: lit }) => ware === 'burner' && lit !== 'gone' && on === `${part.id}-bottom`)
      return <g key={part.id} {...common} opacity={opacity} {...spot(`p${part.id}`, all.find(({ id }) => id === `${part.id}-name`)?.text ?? spots.sceneThing)}><WareView part={part} at={c} px={px} clip={`dt2-wb-ware-${domId(item.at)}-${part.id}`} corked={corkedOf(part, all)} boiling={boiling} show={was ? 1 : ease(show)} fill={mix(was?.fill ?? part.fill ?? usual, part.fill ?? usual, p)} /></g>
    }
    if (part.is === 'dot') {
      const ion = ionOf(said)
      if (ion && said.text) return <g key={part.id} {...common} opacity={opacity} {...spot(`p${part.id}`, quote ?? '')}><Ion kind={ion} text={said.text} at={c} show={was ? 1 : ease(show)} /></g>
      const way = (leaving ? before : now).places.get(part.id)?.hands[0] ?? -45
      const name = nameOf(said, { ...at, hands: [way] }, px)
      const beside = toPx({ x: name.x + name.w / 2, y: name.y + name.h / 2 })
      // 立体自己的顶点不点出来，两条棱碰头就看得见；后来取的点才要一个点
      return <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-dot" {...spot(`p${part.id}`, quote ?? '')}>{!part.of && <circle cx={c.x} cy={c.y} r={3.6} />}{said.text && <text className="dt2-wb-scene-aside" x={beside.x} y={beside.y + 5}><Label text={said.text} /></text>}</g>
    }
    if (part.is === 'shape') {
      const r = mix(was?.r ?? part.r ?? 10, part.r ?? 10, p)
      const tall = mix(was?.ry ?? was?.r ?? part.ry ?? r, part.ry ?? part.r ?? 10, p)
      const big = was ? 1 : 0.6 + 0.4 * ease(show)
      const outline = part.sides ? corners({ ...part, r: r * big }, at).map((one) => { const { x, y } = toPx(one); return `${x} ${y}` }).join('L') : undefined
      return outline ? <path key={part.id} {...common} {...spot(`p${part.id}`, quote ?? spots.sceneShape, 'weak')} className="dt2-wb-scene-shape" opacity={opacity} d={`M${outline}Z`} /> : <ellipse key={part.id} {...common} {...spot(`p${part.id}`, quote ?? spots.sceneShape, 'weak')} className="dt2-wb-scene-shape" data-tiny={(part.r ?? 10) <= 2.5 ? '' : undefined} opacity={opacity} cx={c.x} cy={c.y} rx={r * big * px} ry={tall * big * px} transform={part.ry !== undefined && part.turn ? `rotate(${part.turn} ${c.x} ${c.y})` : undefined} />
    }
    if (part.is === 'block') {
      const place = (leaving ? before : now).places.get(part.id)!
      const first = place.hands[0] ?? 0
      // 新来的从外面过来，拉上手才算到
      const away = part.on === undefined ? 0 : (1 - ease(show)) * 9
      const here = toPx(reach(at, first + 180, away))
      const state = leaving ? before : now
      return (
        <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-block" {...spot(`p${part.id}`, quote ?? spots.sceneBlock)}>
          {place.hands.map((way, i) => {
            const end = reach(at, way, REACH * 2)
            const held = [...state.places].some(([id, one]) => id !== part.id && one.hands.length > 0 && Math.hypot(one.x - end.x, one.y - end.y) < 0.6 && showing(id) > 0.9)
            const [from, to] = [reach({ x: 0, y: 0 }, way, BLOCK_R * px), reach({ x: 0, y: 0 }, way, (held ? REACH : REACH - 1.4) * px)]
            return <g key={i} data-held={held ? '' : undefined}><path d={`M${here.x + from.x} ${here.y + from.y}L${here.x + to.x} ${here.y + to.y}`} strokeWidth={Math.max(1.6, px * 0.85)} />{!held && <circle className="dt2-wb-scene-palm" cx={here.x + to.x} cy={here.y + to.y} r={Math.max(1.8, px * 0.95)} />}</g>
          })}
          <circle className="dt2-wb-scene-body" cx={here.x} cy={here.y} r={BLOCK_R * px} />
          <circle className="dt2-wb-scene-shine" cx={here.x - px * 1.2} cy={here.y - px * 1.3} r={px * 0.85} />
        </g>
      )
    }
    const fade = swap ? Math.abs(grown01 - 0.5) * 2 : 1
    if (part.is === 'thing') {
      const { h: tall } = wordsOf(part)
      const top = c.y - (THING_PX.h + (tall ? tall + 4 : 0)) / 2
      return (
        <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-thing" {...spot(`p${part.id}`, quote ?? spots.sceneThing)}>
          <g transform={`translate(${c.x} ${top}) scale(${THING_SCALE * (was ? 1 : 0.7 + 0.3 * ease(show))})`}><ThingArt thing={part.thing ?? 'person'} x={0} y={0} /></g>
          <g opacity={fade}><Written part={said} at={{ x: c.x, y: top + THING_PX.h + 4 + tall / 2 }} className="dt2-wb-scene-text" /></g>
        </g>
      )
    }
    const box = rectOf(said, { x: 0, y: 0 }, 1)
    if (part.is === 'box') {
      return (
        <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-box" {...spot(`p${part.id}`, quote ?? '')}>
          <g transform={`translate(${c.x - box.w / 2} ${c.y - box.h / 2 + (1 - show) * 8})`}><path className="dt2-wb-scene-shade" transform="translate(3 4)" d={sketchBox(box.w, box.h, part.id.length)} /><path className="dt2-wb-scene-card" d={sketchBox(box.w, box.h, part.id.length)} /></g>
          <g opacity={fade} transform={`translate(0 ${(1 - show) * 8})`}><Written part={said} at={c} className="dt2-wb-scene-text" /></g>
        </g>
      )
    }
    const host = part.by === undefined ? undefined : (leaving ? before : now).parts.find(({ id }) => id === part.by)
    const from = host && whereIs(host.id)
    if (part.is === 'word' && from) {
      const side = rectOf(host, from, px)
      const near = toPx({ x: Math.min(side.x + side.w, Math.max(side.x, at.x)), y: Math.min(side.y + side.h, Math.max(side.y, at.y)) })
      const tip = { x: Math.min(c.x + box.w / 2, Math.max(c.x - box.w / 2, near.x)), y: Math.min(c.y + box.h / 2, Math.max(c.y - box.h / 2, near.y)) }
      return (
        <g key={part.id} {...common} opacity={opacity} className="dt2-wb-scene-word" {...spot(`p${part.id}`, quote ?? '')}>
          <path className="dt2-wb-scene-leader" d={`M${near.x} ${near.y}L${tip.x} ${tip.y}`} />
          <rect x={c.x - box.w / 2} y={c.y - box.h / 2} width={box.w} height={box.h} rx={12} />
          <Written part={said} at={c} className="dt2-wb-scene-new" />
        </g>
      )
    }
    // 说的是仪器上的一个地方，名字写得远了就牵一条细线过去
    const far = host?.port !== undefined && from ? toPx(from) : undefined
    const tip = far && { x: Math.min(c.x + box.w / 2, Math.max(c.x - box.w / 2, far.x)), y: Math.min(c.y + box.h / 2, Math.max(c.y - box.h / 2, far.y)) }
    if (far && tip && Math.hypot(far.x - tip.x, far.y - tip.y) > 16) return <g key={part.id} {...common} opacity={opacity * fade} className="dt2-wb-scene-label" {...spot(`p${part.id}`, quote ?? '')}><path className="dt2-wb-ware-lead" d={`M${far.x} ${far.y}L${tip.x} ${tip.y}`} /><circle className="dt2-wb-ware-lead" cx={far.x} cy={far.y} r={2.4} /><Written part={said} at={c} className="dt2-wb-scene-aside" /></g>
    return <g key={part.id} {...common} opacity={opacity * fade} className="dt2-wb-scene-label" {...spot(`p${part.id}`, quote ?? '')}><Written part={said} at={c} className="dt2-wb-scene-aside" /></g>
  }

  // 大的垫在底下，小的画在上面：后来才加的那圈海水，不能把地球盖住
  const spread = (part: ScenePart): number => (part.is === 'shape' ? (part.r ?? 10) * (part.ry ?? part.r ?? 10) : 0)
  const drawn = [...now.parts, ...before.parts.filter(({ id }) => !kept.has(id))].sort((a, b) => spread(b) - spread(a))
  // 长在膜上的受体、通道，画在膜上面
  const over = onFilm(drawn, now.places)
  const open = free && settled && own.length < MOST_OWN ? freeHands(now.parts, now.places).filter(({ id }) => solid(now.parts.find((part) => part.id === id)) === 1) : []
  const attach = (id: string, hand: number): void => setMine({ step: steps, parts: [...own, { id: `own${own.length}`, is: 'block', on: id, hand, hands: now.parts.find((part) => part.id === id)?.hands, tone: 'mine' }] })
  const last = own.at(-1)
  const ring = last ? ringOf(now.parts, last.id) : 0
  return (
    <div className="dt2-wb-figure dt2-wb-scene">
      <FigureName label={item.action.label} said={now.parts.map(({ text }) => text)} />
      <svg className="dt2-wb-paper" width={w} height={h} role="group" aria-label={plainMath(item.action.label ?? copy.name)}>
        <defs>{[undefined, ...TONES].map(tone => <marker key={tone ?? 'base'} data-tone={tone} id={`dt2-wb-tip-${domId(item.at)}-${tone ?? 'base'}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path className="dt2-wb-scene-tip" d="M0 1L9 5L0 9z" /></marker>)}</defs>
        {chem.carbons.map((at, i) => { const c = toPx(at); return <text key={i} className="dt2-wb-scene-aside" x={c.x} y={c.y + 5} opacity={solid(drawn.find(({ id }) => chem.bonds.get(id)?.hub === at))}>C</text> })}
        {ORDER.map((is) => <g key={is}>{drawn.filter((part) => part.is === is && !over.has(part.id)).map(draw)}{is === 'line' && over.size > 0 && <g className="dt2-wb-scene-gates">{drawn.filter(({ id }) => over.has(id)).map(draw)}</g>}</g>)}
        {open.map(({ id, hand, way }) => {
          const at = toPx(reach(now.places.get(id)!, way, REACH - 1.4))
          return <circle key={`${id}-${hand}`} className="dt2-wb-scene-open" cx={at.x} cy={at.y} r={Math.max(9, Math.min(17, px * 3.4))} tabIndex={0} role="button" aria-label={copy.attach} onClick={() => attach(id, hand)} onKeyDown={(event) => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); event.stopPropagation(); attach(id, hand) }} />
        })}
      </svg>
      {(open.length > 0 || own.length > 0) && (
        <div className="dt2-wb-play">
          <span role="status">{ring > 0 ? copy.closed(ring) : copy.hint}</span>
          {own.length > 0 && <button type="button" className="dt2-btn-link" onClick={() => setMine(null)}>{copy.reset}</button>}
        </div>
      )}
    </div>
  )
}
