/**
 * 把一张拼图展开成一件件带坐标的东西。素材（`use`）先换成它的零件，再和导师自己加的零件一起算。
 * 位置、长短、字里的数全由同一组条件算出来，所以条件一改，整张图和上面的字一起变。
 */
import { filled, formula, shown } from './kit-expr.js'
import { fitted, widened } from './kit-fit.js'
import { materialLine, materialOf, materials } from './kit-shelf.js'
import type { Input, Say, Value } from './kit-types.js'
import type { Chalk, Field, Knob, Part } from './types.js'

export interface Pt { readonly x: number; readonly y: number }
export type Range = readonly [number, number]
export type Ink = 'ink' | 'blue' | 'hot' | 'green' | 'violet' | 'muted'
export const INKS: readonly Ink[] = ['ink', 'blue', 'hot', 'green', 'violet', 'muted']
export type Side = 'above' | 'below' | 'left' | 'right' | 'center'
export interface Frame { id: string; kind: 'axes' | 'space' | 'lanes'; x?: Range | undefined; y?: Range | undefined; xLabel: string; yLabel: string; names: readonly string[]; equal: boolean; bare: boolean }
interface Base { id: string; owner: string; frame: string; tone: Ink; off: boolean }
export type Mark = Base & (
  | { k: 'path'; pts: readonly Pt[]; closed: boolean; fill: boolean; arrow?: 'end' | 'both' | undefined; dash: boolean; thick: boolean; free: boolean }
  | { k: 'link'; a: Pt; b: Pt; from?: string | undefined; to?: string | undefined; text: string; arrow?: 'end' | 'both' | undefined; dash: boolean; thick: boolean; bend: number; lost: boolean }
  | { k: 'force'; a: Pt; on?: string | undefined; size: number; angle: number; text: string; dash: boolean }
  | { k: 'dot'; a: Pt; hollow: boolean; move: readonly string[] }
  | { k: 'oval'; a: Pt; rx: number; ry: number; fill: boolean; dash: boolean }
  | { k: 'box'; a: Pt; w?: number | undefined; h?: number | undefined; text: string; note: string; fill: boolean; dash: boolean; square: boolean }
  | { k: 'label'; a: Pt; text: string; side?: Side | undefined; big: boolean }
  | { k: 'dim'; a: Pt; b: Pt; text: string }
  | { k: 'thing'; a: Pt; what: string; size: number; text: string })
/** `minor`：不动它也讲得通的条件，收起来，不堆在图下面。 */
export interface Dial extends Knob { readonly of?: string | undefined; readonly minor?: boolean | undefined }
export interface Read { readonly id: string; readonly text: string; readonly value: number; readonly unit: string; readonly options?: readonly string[] | undefined; readonly first: boolean }
export interface Board { readonly frames: readonly Frame[]; readonly marks: readonly Mark[]; readonly reads: readonly Read[]; readonly end: number; readonly at: number; readonly notes: readonly string[] }

type Over = ReadonlyMap<string, number>
interface Scope { readonly id: string; readonly values: ReadonlyMap<string, Value>; readonly lets: Map<string, string | number>; readonly parts: Part[] }
export class KitError extends Error {}
const wrong = (message: string): never => { throw new KitError(message) }
const listOf = (field: Field | undefined): (string | number)[] => (Array.isArray(field) ? [...field] : typeof field === 'string' ? field.split(/[,，\s]+/).filter(Boolean) : typeof field === 'number' ? [field] : [])

/** 素材的一个条件，导师写了什么就是什么；没写又不是举例，就得说清楚缺哪一个。 */
function given(use: Part, name: string, input: Input, example: boolean, zh: boolean): Field {
  const field = use[name]
  if (field !== undefined) return field
  if (!input.opt && !example) wrong(`${use.id} (${String(use.of)}) needs ${name}${input.label ? ` (${input.label[1]})` : ''}. If the learner did not give it, say so, or set example:true and say aloud that it is an example. ${materialLine(materialOf(String(use.of))!)}`)
  return zh ? input.value : input.en ?? input.value
}

const bare = (source: string): string => source.replace(/\s+/g, '')
export class Kit {
  private readonly scopes = new Map<string, Scope>()
  private readonly knobs: Dial[] = []
  private readonly notes: string[] = []
  private over: Over = new Map()
  private at = 0
  private end = 0
  private readonly fixed = new Set<string>()
  readonly secrets = new Set<string>()

  /** `cover`：还没讲到的几个读数，连图上用到它们的字一起写成「?」。 */
  constructor(private readonly scene: Chalk, private readonly zh: boolean, private readonly hidden: boolean, private readonly cover: readonly string[] = []) {
    const z: Say = (cn, en) => (zh ? cn : en)
    for (const knob of scene.vars ?? []) this.knobs.push(knob)
    const own = scene.parts.filter(({ kind }) => kind !== 'use')
    this.scopes.set('', { id: '', values: new Map(), lets: this.letsOf(own), parts: own })
    for (const use of scene.parts.filter(({ kind }) => kind === 'use')) {
      const material = materialOf(String(use.of ?? '')) ?? wrong(`${use.id}: no material called "${String(use.of)}". The shelf has ${materials().map((one) => one.name).join(', ')}. Or build it from the plain parts`)
      const known = new Set(['id', 'kind', 'of', 'show', 'hide', 'tone', ...Object.keys(material.inputs)])
      const odd = Object.keys(use).filter((key) => !known.has(key))
      if (odd.length) wrong(`${use.id} (${material.name}) has no ${odd.join(', ')}. ${materialLine(material)}`)
      const values = new Map<string, Value>()
      for (const [name, input] of Object.entries(material.inputs)) values.set(name, this.read(use, name, input, given(use, name, input, scene.example === true, zh)))
      const bad = material.check?.(Object.fromEntries(values) as never, z)
      if (bad) wrong(`${use.id} (${material.name}): ${bad}`)
      const parts = material.parts(Object.fromEntries(values) as never, z)
      this.scopes.set(use.id, { id: use.id, values, lets: this.letsOf(parts), parts })
      if (material.end !== undefined) this.fixed.add(use.id)
      this.end = Math.max(this.end, typeof material.end === 'function' ? material.end(Object.fromEntries(values) as never) : material.end ?? 0)
      const note = material.note?.(Object.fromEntries(values) as never, z)
      if (note) this.notes.push(note)
    }
    for (const { id, parts } of this.scopes.values()) for (const part of parts) {
      // 一帧一帧换着露的（有 show 又有 hide），最后一帧就是末步，不再多出一张空的
      const last = part.show ?? part.hide
      if (last !== undefined && part.each === undefined && !(id && this.fixed.has(id))) this.end = Math.max(this.end, Math.round(this.num(id, part, part.show === undefined ? 'hide' : 'show')))
      if (part.kind !== 'read' || (!hidden && !cover.includes(id ? id + '/' + part.id : part.id))) continue
      const { lets, values } = this.scopes.get(id)!, is = String(part.is ?? '')
      for (const name of is.match(/[\p{L}_][\p{L}\p{N}_]*/gu) ?? []) if (lets.has(name)) this.secrets.add(`${id}/${name}`)
      if (!values.has(is)) this.secrets.add(`${id}=${bare(is)}`)
    }
    this.at = scene.at ?? this.end
  }

  private letsOf(parts: readonly Part[]): Map<string, string | number> {
    return new Map(parts.filter(({ kind }) => kind === 'let').map((part) => [part.id, typeof part.is === 'number' || typeof part.is === 'string' ? part.is : wrong(`${part.id} needs "is"`)] as const))
  }

  private read(use: Part, name: string, input: Input, field: Field): Value {
    const label = `${use.id}.${name}`
    if (input.pick) return input.pick.includes(String(field)) ? String(field) : wrong(`${label} is one of ${input.pick.join(', ')}`)
    if (typeof input.value === 'string') return String(field)
    if (Array.isArray(input.value)) {
      const items = listOf(field)
      if (!items.length || items.length > (input.most ?? 24)) wrong(`${label} takes 1 to ${input.most ?? 24} items`)
      return typeof input.value[0] === 'number' ? items.map((one) => { const n = Number(one); return Number.isFinite(n) ? n : this.value('', String(one), new Map(), label) }) : items.map(String)
    }
    const value = typeof field === 'number' ? field : typeof field === 'string' ? this.value('', field, new Map(), label) : wrong(`${label} takes a number`)
    if (!Number.isFinite(value)) wrong(`${label} is not a number`)
    if (input.min !== undefined && value < input.min - 1e-9 || input.max !== undefined && value > input.max + 1e-9) wrong(`${label} has to lie between ${input.min} and ${input.max}`)
    if (typeof field === 'number' || use[name] === undefined) {
      if (input.min !== undefined && input.max !== undefined) this.knobs.push({ name, of: use.id, value, min: input.min, max: input.max, step: input.step ?? 1, label: input.label?.[this.zh ? 0 : 1] ?? name, unit: input.unit, minor: input.opt })
    }
    return value
  }

  /** 名字找谁：先看循环里的编号，再看这份素材自己的条件和算出来的量，最后看整张图的参数。 */
  private value(scope: string, source: string, loop: ReadonlyMap<string, number>, where: string, trail: readonly string[] = []): number {
    const look = (name: string): number | undefined => {
      if (loop.has(name)) return loop.get(name)
      if (name === 'at') return this.at
      const dot = name.indexOf('.')
      if (dot > 0 && this.scopes.has(name.slice(0, dot))) return this.value(name.slice(0, dot), name.slice(dot + 1), new Map(), where, trail)
      const here = this.scopes.get(scope)
      const held = this.over.get(scope ? `${scope}.${name}` : name)
      if (held !== undefined) return held
      const local = here?.values.get(name)
      if (typeof local === 'number') return local
      const made = here?.lets.get(name)
      if (made !== undefined) {
        const key = `${scope}/${name}`
        if (trail.includes(key)) wrong(`${name} is defined by itself`)
        return typeof made === 'number' ? made : this.value(scope, made, new Map(), name, [...trail, key])
      }
      if (scope) return this.value('', name, new Map(), where, trail)
      return this.over.get(name) ?? this.scene.vars?.find((knob) => knob.name === name)?.value
    }
    try { return formula(source)(look) } catch (error) { return wrong(error instanceof KitError ? error.message : `${where}: ${error instanceof Error ? error.message : 'cannot be calculated'}`) }
  }
  private num(scope: string, part: Part, key: string, fallback?: number, loop: ReadonlyMap<string, number> = new Map()): number {
    const field = part[key]
    if (typeof field === 'boolean') return Number(field)
    if (field === undefined || Array.isArray(field)) return fallback ?? wrong(`${part.id} (${part.kind}) needs ${key}`)
    const value = typeof field === 'number' ? field : this.value(scope, field, loop, `${part.id}.${key}`)
    return Number.isFinite(value) ? value : wrong(`${part.id}.${key} is not a number with these values`)
  }
  /** 图上这个式子写出来，是不是就把要猜的数说出去了：用到了答案，或者写的就是它。 */
  private tells(scope: string, source: string): boolean {
    return this.secrets.has(`${scope}=${bare(source)}`) || (source.match(/[\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)?/gu) ?? []).some((name) => this.secrets.has(name.includes('.') ? name.replace('.', '/') : `${scope}/${name}`))
  }
  private words(scope: string, text: Field | undefined, loop: ReadonlyMap<string, number>, where: string): string {
    if (typeof text !== 'string') return text === undefined ? '' : String(text)
    let covered = false
    const out = filled(text, (source) => {
      if (this.secrets.size && this.tells(scope, source)) { covered = true; return 0 }
      return this.value(scope, source, loop, where)
    }, (n, digits) => { if (!covered) return shown(n, digits); covered = false; return '?' })
    return out.replace(/\\n/g, '\n')
  }

  /** 每个能动的量各取两头，看图最大会有多大，拖的时候才不会一会儿放大一会儿缩小。 */
  private extremes(): Over[] {
    const dials = this.dials()
    const key = ({ of, name }: Dial): string => (of ? `${of}.${name}` : name)
    if (dials.length > 3) return dials.flatMap((dial) => [dial.min, dial.max].map((v) => new Map([[key(dial), v]])))
    return dials.reduce<Map<string, number>[]>((all, dial) => all.flatMap((one) => [dial.min, dial.max].map((v) => new Map([...one, [key(dial), v]]))), [new Map()]).filter(({ size }) => size > 0)
  }
  dials(): readonly Dial[] { return this.knobs }

  /** 一个能拖的点，在某组条件下落在哪。 */
  locate(mark: Mark): ((over: Over) => Pt) | undefined {
    const [scope, id] = this.home(mark.id)
    const part = this.scopes.get(scope)?.parts.find((one) => one.id === id)
    if (!part) return undefined
    return (over) => { this.over = over; try { return { x: this.num(scope, part, 'x'), y: this.num(scope, part, 'y', 0) } } finally { this.over = new Map() } }
  }
  private home(id: string): [string, string] { const cut = id.indexOf('/'); return cut < 0 ? ['', id] : [id.slice(0, cut), id.slice(cut + 1)] }

  /** `hold`：坐标轴照这个范围，不自己另定。 */
  board(hold?: ReadonlyMap<string, Pick<Frame, 'x' | 'y'>>): Board {
    const frames = this.frames()
    let now = this.marks(frames)
    const before = frames.map(({ x }) => x?.join())
    const fit = frames.filter((frame) => !frame.x || !frame.y)
    if (fit.length) {
      const wide = this.extremes().flatMap((over) => { this.over = over; try { return this.marks(frames) } catch { return [] } finally { this.over = new Map() } })
      for (const frame of fit) fitted(frame, now, wide)
    }
    for (const frame of frames) { const off = widened(frame, now); if (off) wrong(off) }
    for (const frame of frames) { const { x, y } = hold?.get(frame.id) ?? {}; if (x && y) { frame.x = x; frame.y = y } }
    // 横轴变长了，曲线也得接着画到头
    if (frames.some(({ x }, i) => before[i] !== undefined && x?.join() !== before[i])) now = this.marks(frames)
    return { frames: frames.filter((frame) => now.some((mark) => mark.frame === frame.id) || frame.kind !== 'space'), marks: now, reads: this.reads(), end: this.end, at: this.at,
      // 图下那句话说的是结果：一步步来的，走到最后才说；让学生先猜的时候不说
      notes: this.at >= this.end && !this.hidden && !this.cover.length ? this.notes : [] }
  }

  /** 素材里的一件，能单独点亮：`m.root1`。 */
  holds(name: string): boolean {
    const cut = name.indexOf('.')
    return cut > 0 && this.scopes.get(name.slice(0, cut))?.parts.some(({ id }) => id === name.slice(cut + 1)) === true
  }
  /** 能单独点亮的都有谁，点错了好告诉导师。 */
  partsOf(name: string): string[] { return [...new Set(this.scopes.get(name)?.parts.flatMap(({ id, kind }) => (/^(?:let|read|axes|space|lanes)$/.test(kind) || /\d_|\d\d/.test(id) ? [] : [id])))] }

  /** `all`：还没走到那一步、图下没列出来的也算，图上的字可能已经用到它。 */
  reads(all = false): Read[] {
    return [...this.scopes.values()].flatMap(({ id, parts }) => parts.filter(({ kind }) => kind === 'read').filter((part) => all || this.visible(id, part, new Map())).map((part) => {
      const options = Array.isArray(part.options) ? part.options.map(String) : undefined
      return { id: id ? id + '/' + part.id : part.id, text: this.words(id, part.text ?? part.id, new Map(), part.id), value: this.num(id, part, 'is'), unit: String(part.unit ?? ''), options, first: part.ask === true }
    }))
  }

  private frames(): Frame[] {
    const out: Frame[] = []
    const pair = (scope: string, part: Part, key: 'x' | 'y'): Range | undefined => {
      const field = part[key]
      if (field === undefined) return undefined
      const ends = Array.isArray(field) ? field.map((one) => (typeof one === 'number' ? one : this.value(scope, one, new Map(), `${part.id}.${key}`))) : wrong(`${part.id}.${key} is a pair [from, to]`)
      return ends.length === 2 && ends[0]! < ends[1]! ? [ends[0]!, ends[1]!] : wrong(`${part.id}.${key} needs two rising numbers`)
    }
    for (const { id: scope, parts } of this.scopes.values()) for (const part of parts) {
      if (part.kind !== 'axes' && part.kind !== 'space' && part.kind !== 'lanes') continue
      const names = Array.isArray(part.names) ? part.names.map(String) : []
      const id = scope ? `${scope}/${part.id}` : part.id
      const word = (key: string): string => this.words(scope, part[key], new Map(), part.id)
      out.push(part.kind === 'lanes'
        ? { id, kind: 'lanes', x: [0, Math.max(1, names.length - 1)], y: [0, this.num(scope, part, 'end')], xLabel: '', yLabel: word('yLabel'), names: names.length > 1 ? names : wrong(`${part.id} needs at least two names`), equal: false, bare: false }
        : { id, kind: part.kind, x: pair(scope, part, 'x'), y: pair(scope, part, 'y'), xLabel: word('xLabel'), yLabel: word('yLabel'), names: [], equal: part.kind === 'space' || part.equal === true, bare: part.bare === true })
    }
    if (!out.length) {
      const curves = [...this.scopes.values()].some(({ parts }) => parts.some(({ kind, t }) => (kind === 'curve' && t === undefined) || kind === 'area'))
      out.push({ id: 'frame', kind: curves ? 'axes' : 'space', x: curves ? [-5, 5] : undefined, y: undefined, xLabel: curves ? 'x' : '', yLabel: curves ? 'y' : '', names: [], equal: !curves, bare: false })
    }
    if (out.length > 3) wrong('a drawing holds at most 3 panels')
    return out
  }

  private visible(scope: string, part: Part, loop: ReadonlyMap<string, number>): boolean {
    if (this.hidden && part.secret === true) return false
    const use = scope ? this.scene.parts.find(({ id }) => id === scope) : undefined
    return (part.show === undefined || this.at >= this.num(scope, part, 'show', 0, loop) - 1e-9) && (part.hide === undefined || this.at < this.num(scope, part, 'hide', 0, loop) - 1e-9) &&
      (!use || ((use.show === undefined || this.at >= Number(use.show)) && (use.hide === undefined || this.at < Number(use.hide))))
  }

  private marks(frames: readonly Frame[]): Mark[] {
    const out: Mark[] = []
    for (const scope of this.scopes.values()) for (const part of scope.parts) {
      if (['let', 'read', 'axes', 'space', 'lanes'].includes(part.kind)) continue
      for (const loop of this.loops(scope.id, part)) {
        out.push(...this.draw(scope.id, part, loop, frames))
        if (out.length > 600) wrong('too many objects at once: repeat fewer')
      }
    }
    return out
  }
  private loops(scope: string, part: Part): ReadonlyMap<string, number>[] {
    if (part.each === undefined) return [new Map()]
    return String(part.each).split(/[;；]/).reduce<Map<string, number>[]>((all, one) => {
      const [, name, from, to] = /^\s*([\p{L}_][\p{L}\p{N}_]*)\s*=\s*(.+?)\s*\.\.\s*(.+?)\s*$/u.exec(one) ?? wrong(`${part.id}.each looks like "i=0..5"`)
      return all.flatMap((loop) => {
        const [a, b] = [from!, to!].map((source) => Math.round(this.value(scope, source, loop, `${part.id}.each`)))
        if (b! - a! > 200) wrong(`${part.id}.each repeats more than 200 times`)
        return Array.from({ length: Math.max(0, b! - a! + 1) }, (_, i) => new Map([...loop, [name!, a! + i]]))
      })
    }, [new Map()])
  }

  private draw(scope: string, part: Part, loop: ReadonlyMap<string, number>, frames: readonly Frame[]): Mark[] {
    const tail = loop.size ? `.${[...loop.values()].join('.')}` : ''
    const id = `${scope ? `${scope}/` : ''}${part.id}${tail}`
    const asked = part.in === undefined ? undefined : String(part.in)
    const frame = (asked === undefined ? undefined : frames.find((one) => one.id === asked || one.id === `${scope}/${asked}` || one.id.startsWith(`${asked}/`)) ?? wrong(`${part.id}.in: no panel called "${asked}"`))
      ?? frames.find((one) => scope && one.id.startsWith(`${scope}/`)) ?? frames[0]!
    const tone = INKS.includes(part.tone as Ink) ? part.tone as Ink : part.tone === undefined ? 'blue' : wrong(`${part.id}.tone is one of ${INKS.join(', ')}`)
    const base: Base = { id, owner: scope || part.id, frame: frame.id, tone, off: !this.visible(scope, part, loop) }
    const n = (key: string, fallback?: number): number => this.num(scope, part, key, fallback, loop)
    const pt = (x: string, y: string, fallback?: Pt): Pt => ({ x: n(x, fallback?.x), y: n(y, fallback?.y) })
    const text = this.words(scope, part.text, loop, part.id)
    const label = (a: Pt, side?: Side): Mark[] => (text ? [{ ...base, id: `${id}~`, k: 'label', a, text, side, big: false }] : [])
    const dash = part.dash === true, fill = part.fill === true, thick = part.thick === true
    const side = part.side as Side | undefined
    const arrow = part.kind === 'arrow' ? (part.both === true ? 'both' as const : 'end' as const) : undefined
    switch (part.kind) {
      case 'dot': return [{ ...base, k: 'dot', a: pt('x', 'y'), hollow: part.hollow === true, move: listOf(part.move).map(String) }, ...label(pt('x', 'y'), side)]
      case 'line': case 'arrow': {
        const end = (key: 'from' | 'to', x: string, y: string): [Pt, string | undefined] => {
          const name = part[key]
          if (name === undefined) return [pt(x, y), undefined]
          const target = this.find(scope, String(name), loop) ?? wrong(`${part.id}.${key}: nothing called "${String(name)}"`)
          return [target.at, target.id]
        }
        const [a, from] = end('from', 'x', 'y'), [b, to] = end('to', 'x2', 'y2')
        return [{ ...base, k: 'link', a, b, from, to, text, arrow, dash, thick, bend: n('bend', 0), lost: part.lost === undefined ? false : n('lost') !== 0 }]
      }
      case 'force': {
        const size = n('size'), on = part.on === undefined ? undefined : this.find(scope, String(part.on), loop) ?? wrong(`${part.id}.on: nothing called "${String(part.on)}"`)
        return [{ ...base, k: 'force', a: on?.at ?? pt('x', 'y'), on: on?.id, size, angle: n('angle'), text: text || `${shown(size)} N`, dash }]
      }
      case 'curve': return this.curve(scope, part, loop, base, frame, text, { dash, thick })
      case 'area': {
        const [from, to] = [n('from'), n('to')], steps = 80
        const line = (key: string, i: number): Pt => { const x = from + (to - from) * i / steps; return { x, y: this.num(scope, part, key, 0, new Map([...loop, ['x', x]])) } }
        const pts = [...Array.from({ length: steps + 1 }, (_, i) => line('y', i)), ...Array.from({ length: steps + 1 }, (_, i) => line('y2', steps - i))]
        const mid = { x: (from + to) / 2, y: (line('y', steps / 2).y + line('y2', steps / 2).y) / 2 }
        return [{ ...base, k: 'path', pts, closed: true, fill: true, dash: false, thick: false, free: true }, ...label(mid, 'center')]
      }
      case 'poly': {
        const pts = (Array.isArray(part.points) ? part.points : wrong(`${part.id} needs points: ["0,0","3,0"]`)).map(String).map((one) => { const [x, y] = split(one); return { x: this.value(scope, x, loop, part.id), y: this.value(scope, y, loop, part.id) } })
        if (pts.length < 2) wrong(`${part.id} needs at least two points`)
        const mid = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length }
        return [{ ...base, k: 'path', pts, closed: part.open !== true, fill, dash, thick, free: false }, ...label(mid, side ?? 'center')]
      }
      case 'circle': { const r = n('r'), ry = n('ry', r), a = pt('x', 'y'); return r > 0 && ry > 0 ? [{ ...base, k: 'oval', a, rx: r, ry, fill, dash }, ...label({ x: a.x, y: a.y + ry }, side ?? 'above')] : wrong(`${part.id}.r has to be positive`) }
      case 'arc': {
        const [r, from, to] = [n('r'), n('from'), n('to')], a = pt('x', 'y')
        const on = (deg: number, far = r): Pt => ({ x: a.x + far * Math.cos(deg * Math.PI / 180), y: a.y + far * Math.sin(deg * Math.PI / 180) })
        return [{ ...base, k: 'path', pts: Array.from({ length: 33 }, (_, i) => on(from + (to - from) * i / 32)), closed: false, fill: false, arrow: part.arrow === true ? 'end' : undefined, dash, thick, free: true }, ...label(on((from + to) / 2, r * 1.55), 'center')]
      }
      case 'box': return [{ ...base, k: 'box', a: pt('x', 'y'), w: part.w === undefined ? undefined : n('w'), h: part.h === undefined ? undefined : n('h'), text, note: this.words(scope, part.note, loop, part.id), fill, dash, square: part.square === true }]
      case 'cells': {
        const values = listOf(part.values), a = pt('x', 'y', { x: 0, y: 0 }), hot = new Set(listOf(part.hot).map(Number))
        if (!values.length) wrong(`${part.id} needs values`)
        return values.flatMap((value, i): Mark[] => [
          { ...base, id: `${id}.${i}`, k: 'box', tone: hot.has(i) ? 'hot' : tone, a: { x: a.x + i, y: a.y }, w: 1, h: 1, text: this.words(scope, String(value), loop, part.id).replace(/^_$/, ''), note: '', fill: hot.has(i) || fill, dash, square: true },
          ...(part.index === true ? [{ ...base, id: `${id}#${i}`, k: 'label' as const, tone: 'muted' as const, a: { x: a.x + i, y: a.y - 0.5 }, text: String(i), side: 'below' as const, big: false }] : []),
        ]).concat(text ? [{ ...base, id: `${id}~`, k: 'label', a: { x: a.x - 0.5, y: a.y }, text, side: 'left', big: false }] : [])
      }
      case 'text': return text ? [{ ...base, k: 'label', a: pt('x', 'y'), text, side: side ?? 'center', big: part.big === true }] : wrong(`${part.id} needs text`)
      case 'dim': return [{ ...base, k: 'dim', a: pt('x', 'y'), b: pt('x2', 'y2'), text }]
      case 'thing': return [{ ...base, k: 'thing', a: pt('x', 'y'), what: String(part.what ?? ''), size: n('size', 1.4), text }]
      default: return wrong(`"${part.kind}" is not a part of kit`)
    }
  }

  private find(scope: string, name: string, loop: ReadonlyMap<string, number>): { at: Pt; id: string } | undefined {
    // `n{i+1}` 指循环里的某一个
    const real = name.replace(/\{([^{}]+)\}/g, (_, source: string) => String(Math.round(this.value(scope, source, loop, name))))
    const [home, rest] = real.includes('.') && this.scopes.has(real.split('.')[0]!) ? [real.split('.')[0]!, real.slice(real.indexOf('.') + 1)] : [scope, real]
    for (const part of this.scopes.get(home)?.parts ?? []) {
      if (part.x === undefined && part.kind !== 'cells') continue
      if (part.id !== rest && !rest.startsWith(`${part.id}.`)) continue
      const keep = part.each === undefined ? new Map<string, number>() : this.loops(home, part).find((one) => rest === `${part.id}.${[...one.values()].join('.')}`)
      if (!keep) continue
      const shift = part.kind === 'cells' && rest !== part.id ? Number(rest.slice(part.id.length + 1)) : 0
      return { at: { x: this.num(home, part, 'x', 0, keep) + shift, y: this.num(home, part, 'y', 0, keep) }, id: `${home ? `${home}/` : ''}${rest}` }
    }
    return undefined
  }

  private curve(scope: string, part: Part, loop: ReadonlyMap<string, number>, base: Base, frame: Frame, text: string, look: { dash: boolean; thick: boolean }): Mark[] {
    const t = part.t
    const bounds = (field: Field | undefined, spare: Range): Range => (Array.isArray(field) && field.length === 2 ? [0, 1].map((i) => (typeof field[i] === 'number' ? field[i] : this.value(scope, String(field[i]), loop, part.id))) as unknown as Range : spare)
    const free = t === undefined ? 'x' : 't'
    const [from, to] = t === undefined ? [this.num(scope, part, 'from', frame.x?.[0] ?? -5, loop), this.num(scope, part, 'to', frame.x?.[1] ?? 5, loop)] : bounds(t, [0, 1])
    if (!(to > from)) return []
    const raw = (source: Field | undefined, at: number): number => (typeof source === 'number' ? source : typeof source === 'string' ? this.value(scope, source, new Map([...loop, [free, at]]), `${part.id}`) : wrong(`${part.id} needs y, a formula in ${free}`))
    const runs: Pt[][] = [[]]
    const span = frame.y ? frame.y[1] - frame.y[0] : undefined
    for (let i = 0; i <= 240; i += 1) {
      const at = from + (to - from) * i / 240
      const spot = { x: t === undefined ? at : raw(part.x, at), y: raw(part.y, at) }
      const run = runs.at(-1)!, last = run.at(-1)
      // 渐近线两边不连
      const jump = last !== undefined && span !== undefined && Math.abs(spot.y - last.y) > span * 1.5 && (spot.y - frame.y![0]) * (last.y - frame.y![0]) < 0
      if (!Number.isFinite(spot.x) || !Number.isFinite(spot.y)) { if (run.length) runs.push([]) } else if (jump) runs.push([spot])
      else run.push(spot)
    }
    const good = runs.filter((run) => run.length > 1)
    if (!good.length) wrong(`${part.id} has no real values between ${shown(from)} and ${shown(to)}`)
    const inside = good.flat().filter((p) => (!frame.y || (p.y >= frame.y[0] && p.y <= frame.y[1])) && (!frame.x || (p.x >= frame.x[0] && p.x <= frame.x[1])))
    const spot = inside.length ? inside[Math.floor(inside.length * 0.86)] : undefined
    return [...good.map((pts, i): Mark => ({ ...base, id: i ? `${base.id}+${i}` : base.id, k: 'path', pts, closed: false, fill: false, free: true, ...look })),
      ...(text && spot ? [{ ...base, id: `${base.id}~`, k: 'label' as const, a: spot, text, side: undefined, big: false }] : [])]
  }
}

/** `"a+1, max(b,2)"`：只在括号外的逗号处分开。 */
function split(pair: string): [string, string] {
  let depth = 0
  for (let i = 0; i < pair.length; i += 1) {
    if (pair[i] === '(') depth += 1
    else if (pair[i] === ')') depth -= 1
    else if (/[,，]/.test(pair[i]!) && depth === 0) return [pair.slice(0, i), pair.slice(i + 1)]
  }
  return wrong(`write a point as "x,y", not "${pair}"`)
}
