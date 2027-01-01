/**
 * 把算好的东西摆到纸上：几块画板怎么排、字放哪儿才不压别的字和线。
 * 只出坐标，不碰 React，所以程序交图之前就能查出哪两个字叠在一起。
 */
import { axes, crossed, head, hit, spine, widthOf, wording } from './kit-axes.js'
import type { Board, Frame, Ink, Mark, Pt, Side } from './kit-build.js'

export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
interface Base { id: string; owner: string; tone: Ink }
export type Sheet = Base & (
  | { k: 'line'; d: string; dash: boolean; w: number; fill: boolean; clip?: string | undefined; heads: readonly string[] }
  | { k: 'dot'; x: number; y: number; r: number; hollow: boolean; mark?: Mark | undefined }
  | { k: 'rect'; x: number; y: number; w: number; h: number; rx: number; fill: boolean; dash: boolean }
  | { k: 'oval'; x: number; y: number; rx: number; ry: number; fill: boolean; dash: boolean }
  | { k: 'text'; x: number; y: number; text: string; size: number; strong: boolean; halo: boolean }
  | { k: 'cross'; x: number; y: number }
  | { k: 'thing'; x: number; y: number; size: number; what: string })
export interface Panel extends Box { readonly frame: Frame; readonly px: (p: Pt) => Pt; readonly back: (p: Pt) => Pt }
export interface Paper { readonly w: number; readonly h: number; readonly panels: readonly Panel[]; readonly rules: readonly Sheet[]; readonly items: readonly Sheet[]; readonly clashes: readonly string[] }
export interface Written { readonly box: Box; readonly text: string }

const SIZE = 14
const pathOf = (pts: readonly Pt[], closed = false): string => pts.map(({ x, y }, i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('') + (closed ? 'Z' : '')
const grown = ({ x, y, w, h }: Box, by: number): Box => ({ x: x - by, y: y - by, w: w + 2 * by, h: h + 2 * by })
const inside = ({ x, y, w, h }: Box, p: Pt, slack: number): boolean => p.x >= x - slack && p.x <= x + w + slack && p.y >= y - slack && p.y <= y + h + slack

/** 同一条竖线、同一侧，上下挨得最近的两处字差多少。 */
function tightest(said: readonly Extract<Mark, { k: 'label' }>[]): number {
  let least = Infinity
  for (const [i, a] of said.entries()) for (const b of said.slice(i + 1)) if (a.side === b.side && Math.abs(a.a.x - b.a.x) < 0.1) least = Math.min(least, Math.abs(a.a.y - b.a.y))
  return least
}

/** 一格最多画多大：格子和小方框撑大了难看，光是线条的图不用管。 */
function largest(mine: readonly Mark[]): number {
  return Math.min(Infinity, ...mine.map((mark) => (mark.k === 'thing' || (mark.k === 'box' && (!mark.w || !mark.h || (mark.w === 1 && mark.h <= 1))) ? 86 : mark.k === 'box' ? Math.max(86, 170 / Math.max(mark.w!, mark.h!)) : Infinity)))
}

/** 一样东西横在哪，从那儿往左、往右各伸出去多少像素。 */
function spread(mark: Mark, narrow: boolean): [number, readonly [number, number]] {
  const wide = 'text' in mark ? Math.max(...wording(mark.text).split('\n').map((one) => widthOf(one, SIZE))) : 0
  if (mark.k === 'label') return [mark.a.x, mark.side === 'left' ? [wide + 12, 0] : mark.side === 'right' ? [0, wide + 12] : mark.side ? [wide / 2, wide / 2] : [wide * 0.7 + 8, wide * 0.7 + 8]]
  if (mark.k === 'box') return [mark.a.x, mark.w === undefined ? [wide / 2 + 14, wide / 2 + 14] : [0, 0]]
  if (mark.k !== 'force') return [mark.k === 'path' ? mark.pts[0]!.x : mark.a.x, [0, 0]]
  const cos = Math.cos(mark.angle * Math.PI / 180), far = (narrow ? 84 : 104) * Math.abs(cos)
  return [mark.a.x, cos < -0.2 ? [far + wide + 14, 0] : cos > 0.2 ? [0, far + wide + 14] : [wide / 2 + 6, wide / 2 + 6]]
}

function panelsOf(frames: readonly Frame[], marks: readonly Mark[], w: number, narrow: boolean): { panels: Panel[]; h: number } {
  const beside = !narrow && frames.length > 1
  const gap = 18, each = beside ? (w - gap * (frames.length - 1)) / frames.length : w
  let top = 0, tall = 0
  const panels = frames.map((frame, i): Panel => {
    const [x0, x1] = frame.x!, [y0, y1] = frame.y!
    const lanes = frame.kind === 'lanes'
    const mine = marks.filter((mark) => mark.frame === frame.id)
    const forces = mine.some(({ k }) => k === 'force') ? 34 : 0
    // 靠边的字会伸出去多少，两边就各留多少
    const sides = [0, 1].map((i) => Math.min(each * 0.3, Math.max(14, ...mine.map((mark) => { const [at, reach] = spread(mark, narrow); return 8 + reach[i]! - (i ? x1 - at : at - x0) / (x1 - x0) * each * 0.8 }))))
    // 竖线外侧写着状态、发了什么：留够地方，上下也得错得开
    const said = mine.flatMap((mark) => (mark.k === 'label' ? [mark] : []))
    const beyond = (way: Side): number => Math.min(each * 0.3, Math.max(44, ...said.filter((one) => one.side === way).map((one) => widthOf(wording(one.text), narrow ? 12 : SIZE) + (narrow ? 14 : 24)),
      frame.names.length ? widthOf(wording(frame.names.at(way === 'left' ? 0 : -1)!), SIZE) / 2 + 14 : 0))
    const margin = frame.kind === 'axes' ? { l: frame.bare ? 14 : 40, r: 22, t: frame.yLabel ? 32 : 16, b: frame.bare ? 14 : y0 < 0 && -y0 / (y1 - y0) * (narrow ? 220 : 280) > 40 ? 12 : frame.xLabel ? 44 : 28 }
      : lanes ? { l: beyond('left'), r: beyond('right'), t: 74, b: 18 } : { l: sides[0]!, r: sides[1]!, t: 26 + forces, b: 26 + forces }
    const iw = each - margin.l - margin.r
    let ih = lanes ? Math.min(460, Math.max(170, (narrow ? 58 : 46) * mine.filter(({ k }) => k === 'link').length, (y1 - y0) * 21 / Math.max((y1 - y0) / 25, tightest(said)))) : beside ? 210 : narrow ? 220 : 280
    const s = frame.equal ? Math.min(iw / (x1 - x0), (narrow ? 300 : 340) / (y1 - y0), largest(mine)) : 1
    if (frame.equal) ih = s * (y1 - y0)
    const sx = frame.equal ? s : iw / (x1 - x0), sy = frame.equal ? s : ih / (y1 - y0)
    const left = (beside ? i * (each + gap) : 0) + margin.l + (iw - sx * (x1 - x0)) / 2
    const over = (beside ? 0 : top) + margin.t
    const h = ih + margin.t + margin.b
    if (beside) tall = Math.max(tall, h)
    else { top += h + (i < frames.length - 1 ? 8 : 0); tall = top }
    const px = ({ x, y }: Pt): Pt => ({ x: left + (x - x0) * sx, y: lanes ? over + (y - y0) * sy : over + (y1 - y) * sy })
    const back = ({ x, y }: Pt): Pt => ({ x: x0 + (x - left) / sx, y: lanes ? y0 + (y - over) / sy : y1 - (y - over) / sy })
    return { frame, x: left, y: over, w: sx * (x1 - x0), h: ih, px, back }
  })
  return { panels, h: Math.ceil(tall) }
}

/** 线连到方框的边上，不钻进框里。 */
function edge(box: Box | undefined, from: Pt, to: Pt): Pt {
  if (!box) return from
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2], dx = to.x - cx, dy = to.y - cy
  if (!dx && !dy) return from
  const k = Math.min(dx ? (box.w / 2 + 4) / Math.abs(dx) : Infinity, dy ? (box.h / 2 + 4) / Math.abs(dy) : Infinity)
  return k >= 1 ? from : { x: cx + dx * k, y: cy + dy * k }
}

interface Want extends Base { text: string; at: Pt; side?: Side | undefined; size: number; strong: boolean; gap: number; away?: Pt | undefined }
const WAYS: Readonly<Record<Side, readonly [number, number]>> = { center: [0, 0], above: [0, -1], below: [0, 1], left: [-1, 0], right: [1, 0] }
const ROUND: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0], [0.8, -0.8], [-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]

export function place(board: Board, w: number, narrow = w < 480): Paper {
  const marks = board.marks.filter(({ off }) => !off)
  const { panels, h } = panelsOf(board.frames, marks, w, narrow)
  const items: Sheet[] = [], rules: Sheet[] = [], wants: Want[] = [], solid: Box[] = [], ink: Pt[] = [], rails: Pt[] = [], texts: Written[] = [], clashes: string[] = []
  const boxes = new Map<string, Box>()
  const forces = Math.max(1e-12, ...board.marks.map((mark) => (mark.k === 'force' ? Math.abs(mark.size) : 0)))

  const stroke = (pts: readonly Pt[], onto = ink): void => {
    for (let i = 1; i < pts.length; i += 1) {
      const [a, b] = [pts[i - 1]!, pts[i]!], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 7))
      for (let j = 0; j <= n; j += 1) onto.push({ x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n })
    }
  }
  const write = ({ id, owner, tone }: Base, text: string, at: Pt, size: number, strong: boolean, halo: boolean): void => {
    const tw = widthOf(text, size)
    texts.push({ box: { x: at.x - tw / 2, y: at.y - size * 0.62, w: tw, h: size * 1.24 }, text })
    items.push({ id, owner, tone, k: 'text', x: at.x, y: at.y + size * 0.36, text, size, strong, halo })
  }

  /** 时间从上往下走的几条竖线，头上写着是谁。 */
  function heads({ frame, px, y, h: high }: Panel): void {
    frame.names.forEach((name, i) => {
      const at = px({ x: i, y: 0 }), label = wording(name), bw = Math.max(64, widthOf(label, SIZE) + 22)
      const base: Base = { id: frame.id + '!' + String(i), owner: frame.id, tone: 'ink' }
      rules.push({ ...base, k: 'line', d: pathOf([{ x: at.x, y: at.y - 22 }, { x: at.x, y: y + high }]), dash: true, w: 1.3, fill: false, heads: [] })
      items.push({ ...base, k: 'rect', x: at.x - bw / 2, y: at.y - 54, w: bw, h: 30, rx: 8, fill: true, dash: false })
      write(base, label, { x: at.x, y: at.y - 39 }, SIZE, true, false)
      stroke([{ x: at.x, y: at.y - 22 }, { x: at.x, y: y + high }])
    })
  }

  function crate(mark: Extract<Mark, { k: 'box' }>, { px }: Panel): void {
    const at = px(mark.a), wide = Math.abs(px({ x: mark.a.x + 1, y: 0 }).x - at.x), up = Math.abs(px({ x: 0, y: mark.a.y + 1 }).y - at.y)
    const lines = wording(mark.text).split('\n').filter(Boolean), note = wording(mark.note)
    const bw = mark.w !== undefined ? mark.w * wide : Math.max(44, ...lines.map((one) => widthOf(one, SIZE) + 24), note ? widthOf(note, 12) + 20 : 0)
    const bh = mark.h !== undefined ? mark.h * up : lines.length * 18 + (note ? 16 : 0) + 16
    const box = { x: at.x - bw / 2, y: at.y - bh / 2, w: bw, h: bh }
    boxes.set(mark.id, box)
    items.push({ id: mark.id, owner: mark.owner, tone: mark.tone, k: 'rect', ...box, rx: mark.square ? 2 : 10, fill: mark.fill, dash: mark.dash })
    stroke([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([i, j]) => ({ x: box.x + i! * bw, y: box.y + j! * bh })))
    const one: Base = { id: mark.id, owner: mark.owner, tone: mark.tone === 'blue' ? 'ink' : mark.tone }
    const rows = [...lines.map((text) => ({ text, size: SIZE, strong: true })), ...(note ? [{ text: note, size: 12, strong: false }] : [])]
    if (!rows.length) return
    const small = Math.min(1, (bw - 6) / Math.max(1, ...rows.map(({ text, size }) => widthOf(text, size))))
    const total = rows.reduce((sum, { size }) => sum + size * 1.28, 0) * small
    // 字缩到十一号还放不下，就写到框外面去
    if (small * SIZE < 11 || total > bh) { wants.push({ ...one, text: rows.map(({ text }) => text).join(' '), at, size: SIZE, strong: true, gap: Math.max(bh, 20) / 2 + 9 }); return }
    let y = at.y - total / 2
    for (const row of rows) {
      const size = row.size * small
      write({ ...one, tone: row.strong ? one.tone : 'muted' }, row.text, { x: at.x, y: y + size * 0.64 }, size, row.strong, false)
      y += size * 1.28
    }
    solid.push(box)
  }

  function link(mark: Extract<Mark, { k: 'link' }>, one: Base, { px }: Panel): void {
    const [start, stop] = [px(mark.a), px(mark.b)]
    const mid = { x: (start.x + stop.x) / 2 + (stop.y - start.y) * mark.bend, y: (start.y + stop.y) / 2 - (stop.x - start.x) * mark.bend }
    const a = edge(boxes.get(mark.from ?? ''), start, mid), b = edge(boxes.get(mark.to ?? ''), stop, mid)
    const cut = mark.lost ? 0.62 : 1
    const bow = (t: number): Pt => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mid.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * mid.y + t * t * b.y })
    const pts = mark.bend ? Array.from({ length: 25 }, (_, i) => bow(cut * i / 24)) : [a, { x: a.x + (b.x - a.x) * cut, y: a.y + (b.y - a.y) * cut }]
    const tip = pts.at(-1)!, prior = pts.at(mark.bend ? -4 : -2)!, second = pts[mark.bend ? 3 : 1]!
    const way = Math.atan2(tip.y - prior.y, tip.x - prior.x), pointed = mark.arrow !== undefined && !mark.lost
    const tips = pointed ? [head(tip, way), ...(mark.arrow === 'both' ? [head(a, Math.atan2(a.y - second.y, a.x - second.x))] : [])] : []
    const drawn = pointed ? [...pts.slice(0, -1), { x: tip.x - 5 * Math.cos(way), y: tip.y - 5 * Math.sin(way) }] : pts
    items.push({ ...one, k: 'line', d: pathOf(drawn), dash: mark.dash, w: mark.thick ? 3.4 : 2, fill: false, heads: tips })
    if (mark.lost) items.push({ ...one, tone: 'hot', k: 'cross', x: tip.x, y: tip.y })
    stroke(pts)
    // 线比字短，就在逗号处折成两行
    const words = wording(mark.text), length = Math.hypot(tip.x - a.x, tip.y - a.y)
    const text = widthOf(words, 13) > Math.max(90, length * 0.94) ? words.replace(/([,，])\s*/, '$1\n') : words
    if (mark.text) wants.push({ ...one, text, at: pts.length > 2 ? pts[12]! : { x: (a.x + tip.x) / 2, y: (a.y + tip.y) / 2 }, size: narrow ? 12 : 13, strong: false, gap: 11 })
  }

  function put(mark: Mark, panel: Panel): void {
    const { frame, px } = panel
    const one: Base = { id: mark.id, owner: mark.owner, tone: mark.tone }
    if (mark.k === 'link') link(mark, one, panel)
    else if (mark.k === 'path') {
      const pts = mark.pts.map(px), last = pts.at(-1)!, prior = pts.at(-3) ?? pts[0]!, cloth = mark.fill && mark.free
      items.push({ ...one, k: 'line', d: pathOf(pts, mark.closed), dash: mark.dash, w: cloth ? 0 : mark.thick ? 4 : mark.free ? 2.6 : 2, fill: mark.fill, clip: frame.kind === 'axes' ? frame.id : undefined, heads: mark.arrow ? [head(last, Math.atan2(last.y - prior.y, last.x - prior.x))] : [] })
      if (!cloth) stroke((mark.closed ? [...pts, pts[0]!] : pts).filter((p) => inside(panel, p, 4)))
    } else if (mark.k === 'oval') {
      const at = px(mark.a), rx = Math.abs(px({ x: mark.a.x + mark.rx, y: 0 }).x - at.x), ry = Math.abs(px({ x: 0, y: mark.a.y + mark.ry }).y - at.y)
      items.push({ ...one, k: 'oval', ...at, rx, ry, fill: mark.fill, dash: mark.dash })
      stroke(Array.from({ length: 41 }, (_, i) => ({ x: at.x + rx * Math.cos(i * Math.PI / 20), y: at.y + ry * Math.sin(i * Math.PI / 20) })))
    } else if (mark.k === 'force') {
      const way = -mark.angle * Math.PI / 180, heart = px(mark.a), a = edge(boxes.get(mark.on ?? ''), heart, { x: heart.x + 900 * Math.cos(way), y: heart.y + 900 * Math.sin(way) }), long = Math.abs(mark.size) / forces * (narrow ? 84 : 104)
      if (long < 3) return
      const cos = Math.cos(way), sin = Math.sin(way), tip = { x: a.x + long * cos, y: a.y + long * sin }
      items.push({ ...one, k: 'line', d: pathOf([a, { x: tip.x - 7 * cos, y: tip.y - 7 * sin }]), dash: mark.dash, w: 3.2, fill: false, heads: [head(tip, way, 11)] })
      stroke([a, tip])
      wants.push({ ...one, text: wording(mark.text), at: tip, size: SIZE, strong: true, gap: 13, away: { x: cos, y: sin } })
    } else if (mark.k === 'dim') {
      const [a, b] = [px(mark.a), px(mark.b)], way = Math.atan2(b.y - a.y, b.x - a.x), side = { x: -Math.sin(way) * 5, y: Math.cos(way) * 5 }
      const ends = [a, b].map((p) => pathOf([{ x: p.x - side.x, y: p.y - side.y }, { x: p.x + side.x, y: p.y + side.y }])).join('')
      items.push({ ...one, k: 'line', d: pathOf([a, b]) + ends, dash: false, w: 1.5, fill: false, heads: [] })
      stroke([a, b])
      if (mark.text) wants.push({ ...one, text: wording(mark.text), at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, size: SIZE, strong: true, gap: 13 })
    } else if (mark.k === 'thing') {
      const at = px(mark.a), size = Math.min(200, Math.max(38, mark.size * Math.abs(px({ x: 1, y: 0 }).x - px({ x: 0, y: 0 }).x)))
      items.push({ ...one, k: 'thing', ...at, size, what: mark.what })
      const slim = /^(?:person|astronaut|lamp|torch|bulb|phone|server|drop|tree)$/.test(mark.what) ? size * 0.4 : size
      solid.push({ x: at.x - slim / 2, y: at.y - size * 0.35, w: slim, h: size * 0.7 })
      if (mark.text) wants.push({ ...one, tone: 'ink', text: wording(mark.text), at, side: 'below', size: SIZE, strong: false, gap: size / 2 + 11 })
    } else if (mark.k === 'dot') {
      const at = px(mark.a)
      if (frame.kind === 'axes' && !inside(panel, at, 3)) return
      items.push({ ...one, k: 'dot', ...at, r: mark.move.length ? 8 : 5, hollow: mark.hollow, mark: mark.move.length ? mark : undefined })
      const r = mark.move.length ? 9 : 6
      solid.push({ x: at.x - r, y: at.y - r, w: 2 * r, h: 2 * r })
    } else if (mark.k === 'label') {
      const at = px(mark.a)
      if (frame.kind === 'axes' && !inside(panel, at, 30)) return
      wants.push({ ...one, text: wording(mark.text), at, side: mark.side, size: mark.big ? 18 : narrow && frame.kind === 'lanes' ? 12 : SIZE, strong: mark.big || mark.tone !== 'muted', gap: mark.side === 'center' ? 0 : 13 })
    }
  }

  function settle(want: Want): void {
    const rows = want.text.split('\n'), tw = Math.max(...rows.map((one) => widthOf(one, want.size))), th = want.size * 1.24 * rows.length
    const middle = want.side === 'center'
    const look = (ways: readonly (readonly [number, number])[], fars: readonly number[], free: boolean): { box: Box; cost: number; over: number } => {
      let best: { box: Box; cost: number; over: number } | undefined
      for (const [rank, [dx, dy]] of ways.entries()) for (const far of fars) {
        const gap = Math.max(want.gap, free ? 12 : 0), cx = want.at.x + dx * (tw / 2 + gap * far * 0.8), cy = want.at.y + dy * (th / 2 + gap * far * 0.62)
        const box = { x: Math.min(w - tw - 2, Math.max(2, cx - tw / 2)), y: Math.min(h - th - 1, Math.max(1, cy - th / 2)), w: tw, h: th }
        const over = texts.reduce((sum, one) => sum + hit(grown(one.box, 2), box), 0), flat = middle && !free
        const cost = rank * 1.6 + far * 7 + over * 6 + (flat ? 0 : solid.reduce((sum, one) => sum + hit(one, box), 0) * 0.8 + [ink, rails].reduce((sum, one) => sum + crossed(one, box), 0) * 7)
          + Math.abs(cx - tw / 2 - box.x) + Math.abs(cy - th / 2 - box.y)
        if (!best || cost < best.cost) best = { box, cost, over: Math.max(0, ...texts.map((one) => hit(one.box, box))) }
      }
      return best!
    }
    let found = look(want.side ? [WAYS[want.side]] : [...(want.away ? [[want.away.x, want.away.y] as const] : []), ...ROUND], middle ? [0] : [1, 1.5, 2.2], false)
    if (found.over > 14) {
      // 近处都被占了：挪远一点，拉一根细线指回去
      const away = look(ROUND, [2, 3.2, 4.6, 6.4], true)
      if (away.over <= 14) {
        const { x, y } = want.at, to = { x: Math.min(away.box.x + tw, Math.max(away.box.x, x)), y: Math.min(away.box.y + th, Math.max(away.box.y, y)) }
        if (Math.hypot(to.x - x, to.y - y) > 16) rules.push({ id: want.id, owner: want.owner, tone: 'muted', k: 'line', d: pathOf([want.at, to]), dash: false, w: 1, fill: false, heads: [] })
        found = away
      }
    }
    const { box } = found, over = texts.find((one) => hit(one.box, box) > 14)
    if (over) clashes.push('"' + want.text + '" and "' + over.text + '"')
    rows.forEach((row, i) => write(want, row, { x: box.x + tw / 2, y: box.y + want.size * 1.24 * (i + 0.5) }, want.size, want.strong, true))
  }

  for (const panel of panels) {
    const mine = marks.filter((mark) => mark.frame === panel.frame.id)
    if (panel.frame.kind === 'lanes') heads(panel)
    // 坐标轴也算线，字要绕开它
    if (panel.frame.kind === 'axes') for (const line of spine(panel)) stroke(line, rails)
    // 方框先摆：别的线要绕开它、连到它的边上
    for (const mark of mine) if (mark.k === 'box') crate(mark, panel)
    for (const mark of mine) if (mark.k !== 'box') put(mark, panel)
  }
  for (const want of wants) if (want.side === 'center') settle(want)
  for (const want of wants) if (want.side !== 'center') settle(want)
  for (const panel of panels) if (panel.frame.kind === 'axes') rules.push(...axes(panel, texts, solid, ink))
  return { w, h, panels, rules, items, clashes }
}
