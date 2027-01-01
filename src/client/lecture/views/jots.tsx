/**
 * 学习者自己在白板上写写画画：工具条、画的时候盖在板上的玻璃、画好以后描在每样板书上的那一层。
 * 每条笔记放在它挨着的那样板书里面：图停在边上不动时，写在图上的也不动。
 */
import type { ReactNode, RefObject } from 'react'
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { JOT_TEXT } from '../../../model/lecture/jots-limits.js'
import type { Jot, TextJot } from '../../../model/lecture/jots.js'
import { Icon } from '../../ui/icons.js'
import type { IconName } from '../../ui/icons.js'
import { Line } from '../../ui/words.js'
import { boundsOf, inBox, inkPath, middle, union } from '../circle/shape.js'
import type { Box, Dot } from '../circle/shape.js'
import { frameOf, rectOf } from '../circle/spots.js'
import type { Names } from '../circle/spots.js'
import { CONTROLS } from '../jot/pan.js'
import { litAt, sameSpot, shownOn, spotAt, strokeAt } from '../jot/place.js'
import type { Shown, Spot } from '../jot/place.js'
import { newId, PAINTS, TOOLS } from '../jot/state.js'
import type { Jots, Tool } from '../jot/state.js'
import { useText } from '../text.js'

/** 垫在板书底下的那张宽纸，两边空着写备注。主页的小窗里不用。 */
export const Paper = ({ bare, children }: { readonly bare: boolean; readonly children: ReactNode }): ReactNode => (bare ? children : <div className="dt2-wb-canvas">{children}</div>)

const ICONS: Readonly<Record<Tool, IconName>> = { hand: 'move', pen: 'edit', mark: 'marker', erase: 'eraser', text: 'type' }

export function JotBar({ jots }: { readonly jots: Jots }): ReactNode {
  const copy = useText()
  const now = useRef(jots)
  now.current = jots
  // 点过板上的东西，焦点常常落回整个页面，所以听的是页面
  useEffect(() => {
    const down = (event: KeyboardEvent): void => {
      if (event.isComposing || event.defaultPrevented || (event.target as Element).closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'Escape') now.current.close()
      else if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && now.current.undoable) { event.preventDefault(); now.current.undo() }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])
  const paints = PAINTS[jots.tool]
  // 点了工具焦点不留在上面，空格还是播放和暂停
  return (
    <div className="dt2-jotbar" role="toolbar" aria-label={copy.jotBar} data-dt2-jotbar="" onMouseDown={(event) => { if (!jots.draft) event.preventDefault() }}>
      {TOOLS.map((tool) => <button key={tool} type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-jot={tool} aria-pressed={jots.tool === tool} aria-label={copy.jotTools[tool]} title={copy.jotTools[tool]} onClick={() => jots.pick(tool)}><Icon name={ICONS[tool]} /></button>)}
      {paints && <i />}
      {paints?.map((color) => <button key={color} type="button" className="dt2-jot-dye" data-kind={jots.tool} data-color={color} data-dt2-jot-color={color} aria-pressed={jots.color === color} aria-label={copy.jotColors[color]} title={copy.jotColors[color]} onClick={() => jots.dye(color)} />)}
      <i />
      <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-jot="undo" disabled={!jots.undoable} aria-label={copy.jotUndo} title={copy.jotUndo} onClick={jots.undo}><Icon name="undo" /></button>
      {jots.ask && jots.list.some(({ kind }) => kind === 'pen' || kind === 'text') && <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-jot="ask" title={copy.jotAskTip} onClick={jots.ask}><Icon name="hand" size={16} />{copy.jotAsk}</button>}
      <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-jot="close" aria-label={copy.jotClose} title={copy.jotClose} onClick={jots.close}><Icon name="close" size={16} /></button>
      {jots.unsaved && <span role="status">{copy.jotUnsaved}</span>}
    </div>
  )
}

/* ------------------------------------------------------------- 画的时候 */

/** 挨着上一笔、又没隔多久，就是同一个字的下一笔。 */
const SAME_MS = 4000
const SAME_FAR = 60
/** 挪过这么多才算把那段字拖走，不然是点它来改。 */
const DRAG = 5
const hitAt = (x: number, y: number): HTMLElement[] => (document.elementsFromPoint?.(x, y) ?? []).flatMap((el) => el.closest<HTMLElement>('[data-jot]') ?? [])

/** `pass`：板上这一块照常能用（导师正请他在图上先试）。 */
export function JotGlass({ scroller, sheet, jots, names, pass }: { readonly scroller: RefObject<HTMLElement | null>; readonly sheet: RefObject<HTMLElement | null>; readonly jots: Jots; readonly names: Names; readonly pass: string | undefined }): ReactNode {
  const ink = useRef<SVGPathElement | null>(null)
  const now = useRef({ jots, names, pass })
  now.current = { jots, names, pass }
  const { tool } = jots
  useEffect(() => {
    const [el, paper] = [scroller.current, sheet.current]
    if (!el || !paper) return undefined
    const fingers = new Map<number, Dot>()
    /** 用过手写笔，手指就只管拖白板，手掌碰到也不会画上去。 */
    let stylus = false
    let working: number | undefined
    /** 这一笔的点，从板书的左上角量：画到一半白板滚了也不会歪。 */
    let dots: Dot[] = []
    let lately: { readonly spot: Spot; readonly box: Box; readonly time: number } | undefined
    const rubbed = new Map<string, HTMLElement>()
    let grabbed: { readonly jot: TextJot; readonly el: HTMLElement; readonly from: Dot; moved: boolean } | undefined
    /** 按下去时正打着字：这一下只是写完了，不另起一段。 */
    let ending = false

    const corner = (): Dot => { const { left, top } = paper.getBoundingClientRect(); return { x: left, y: top } }
    const show = (): void => {
      const [from, pane] = [corner(), el.getBoundingClientRect()]
      ink.current?.setAttribute('d', inkPath(dots.map(({ x, y }) => ({ x: x + from.x - pane.left, y: y + from.y - pane.top }))))
    }
    const rub = (x: number, y: number): void => { for (const hit of hitAt(x, y)) { rubbed.set(hit.dataset.jot!, hit); hit.setAttribute('data-rubbed', '') } }
    const drawn = (): void => {
      const { jots: { list, color, change }, names: words } = now.current
      const from = corner()
      const real = dots.map(({ x, y }) => ({ x: x + from.x, y: y + from.y }))
      const box = boundsOf(dots)
      if (tool === 'mark') {
        if (box.w < 4 && box.h < 4) return
        const lit = litAt(paper, real, words)
        if (lit) {
          // 同样几个字再涂一遍：颜色一样就不用动，不一样就换掉
          const same = list.filter((jot) => jot.kind === 'lit' && jot.at === lit.at && jot.spots.join() === lit.spots.join())
          if (!same.some((jot) => jot.color === color)) change([{ kind: 'lit', id: newId(), color, ...lit }], same.map(({ id }) => id))
          return
        }
      }
      const near = lately && tool === 'pen' && Date.now() - lately.time < SAME_MS && inBox(lately.box, middle(box), SAME_FAR + Math.max(box.w, box.h) / 2) ? lately : undefined
      const same = near && sameSpot(paper, near.spot)
      const place = same ? { spot: near.spot, from: same } : spotAt(paper, middle(boundsOf(real)))
      if (!place) return
      change([{ kind: tool === 'mark' ? 'mark' : 'pen', id: newId(), color, ...place.spot, dots: strokeAt(place.from, real) }])
      lately = { spot: place.spot, box: near && same ? union([near.box, box]) : box, time: Date.now() }
    }
    const typed = (x: number, y: number): void => {
      const { jots: { type, color, change } } = now.current
      if (grabbed?.moved) {
        const { left, top } = grabbed.el.getBoundingClientRect()
        const place = spotAt(paper, { x: left, y: top })
        grabbed.el.style.translate = ''
        if (place) { const { on: _on, side: _side, ...jot } = grabbed.jot; change([{ ...jot, ...place.spot, x: left - place.from.x, y: top - place.from.y }]) }
      } else if (grabbed) type(grabbed.jot)
      else if (!ending) {
        // 点在哪，字的第一行就从哪开始，字的中间对着手点的地方
        const place = spotAt(paper, { x, y })
        if (place) type({ kind: 'text', id: newId(), color, ...place.spot, x: x - place.from.x, y: y - place.from.y - 14, text: '' })
      }
    }

    const through = (event: Event): boolean => event.target instanceof Element && event.target.closest(now.current.pass ? `${CONTROLS}, ${now.current.pass}` : CONTROLS) !== null
    const down = (event: PointerEvent): void => {
      const at = { x: event.clientX, y: event.clientY }
      if (event.button !== 0 || through(event) || at.x - el.getBoundingClientRect().left > el.clientWidth) return
      event.preventDefault()
      event.stopPropagation()
      now.current.jots.touch()
      if (event.pointerType === 'pen') stylus = true
      fingers.set(event.pointerId, at)
      ending = now.current.jots.draft !== null
      if (ending) (document.activeElement as HTMLElement | null)?.blur()
      // 两根手指是挪白板，刚才那一笔不算
      working = fingers.size > 1 || (stylus && event.pointerType === 'touch') ? undefined : event.pointerId
      dots = []
      if (working !== undefined) {
        el.setPointerCapture?.(event.pointerId)
        const from = corner()
        if (tool === 'erase') rub(at.x, at.y)
        else if (tool === 'text') {
          const hit = hitAt(at.x, at.y).find(({ classList }) => classList.contains('dt2-jot-text'))
          const jot = hit && now.current.jots.list.find((one): one is TextJot => one.id === hit.dataset.jot && one.kind === 'text')
          grabbed = hit && jot && !ending ? { jot, el: hit, from: at, moved: false } : undefined
        } else dots = [{ x: at.x - from.x, y: at.y - from.y }]
      }
      show()
    }
    const move = (event: PointerEvent): void => {
      const last = fingers.get(event.pointerId)
      if (!last) return
      event.stopPropagation()
      const at = { x: event.clientX, y: event.clientY }
      fingers.set(event.pointerId, at)
      if (working === undefined) { el.scrollBy((last.x - at.x) / fingers.size, (last.y - at.y) / fingers.size); return }
      if (working !== event.pointerId) return
      now.current.jots.touch()
      if (tool === 'erase') { const steps = Math.ceil(Math.hypot(at.x - last.x, at.y - last.y) / 6) || 1; for (let i = 1; i <= steps; i += 1) rub(last.x + ((at.x - last.x) * i) / steps, last.y + ((at.y - last.y) * i) / steps); return }
      if (tool === 'text') {
        if (!grabbed) return
        const [dx, dy] = [at.x - grabbed.from.x, at.y - grabbed.from.y]
        grabbed.moved ||= Math.hypot(dx, dy) > DRAG
        if (grabbed.moved) grabbed.el.style.translate = `${dx}px ${dy}px`
        return
      }
      const from = corner()
      const all = event.getCoalescedEvents?.() ?? []
      for (const { clientX, clientY } of all.length > 0 ? all : [event]) {
        const [end, next] = [dots.at(-1), { x: clientX - from.x, y: clientY - from.y }]
        // 按着 Shift 画直线
        if (event.shiftKey) dots = [dots[0] ?? next, next]
        else if (!end || Math.hypot(next.x - end.x, next.y - end.y) > 1) dots.push(next)
      }
      show()
    }
    const up = (event: PointerEvent): void => {
      if (!fingers.delete(event.pointerId)) return
      event.stopPropagation()
      if (working !== event.pointerId) return
      working = undefined
      now.current.jots.touch()
      if (event.type === 'pointercancel') { for (const hit of rubbed.values()) hit.removeAttribute('data-rubbed'); if (grabbed) grabbed.el.style.translate = '' }
      else if (tool === 'erase') now.current.jots.change([], [...rubbed.keys()])
      else if (tool === 'text') typed(event.clientX, event.clientY)
      else if (dots.length > 0) drawn()
      rubbed.clear()
      grabbed = undefined
      dots = []
      show()
    }
    // 拿着笔的时候，板上能拖的图都先不响应；按钮和答题框照常能用
    const still = (event: Event): void => { if (through(event)) return; event.preventDefault(); event.stopPropagation() }
    const on = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['click', still]] as unknown as [string, EventListener][]
    for (const [type, listener] of on) el.addEventListener(type, listener, true)
    return () => { for (const [type, listener] of on) el.removeEventListener(type, listener, true) }
  }, [scroller, sheet, tool])
  return <svg className="dt2-wb-ink" aria-hidden="true"><path ref={ink} className="dt2-jot-stroke" data-kind={tool === 'mark' ? 'mark' : 'pen'} data-color={jots.color} /></svg>
}

/* ------------------------------------------------------------- 画好以后 */

type Done = (draft: TextJot, text: string) => void
function Typing({ draft, at, onDone }: { readonly draft: TextJot; readonly at: Dot; readonly onDone: Done }): ReactNode {
  const copy = useText()
  const [text, setText] = useState(draft.text)
  const box = useRef<HTMLTextAreaElement | null>(null)
  const now = useRef({ text, onDone, over: false })
  now.current.text = text
  now.current.onDone = onDone
  const finish = (): void => { if (now.current.over) return; now.current.over = true; now.current.onDone(draft, now.current.text) }
  useEffect(() => {
    const el = box.current
    el?.focus({ preventScroll: true })
    el?.setSelectionRange(el.value.length, el.value.length)
    // 写在边上，字框露不全：白板让一让
    const pane = el?.closest<HTMLElement>('.dt2-wb-board')
    if (el && pane) pane.scrollLeft += Math.max(0, el.getBoundingClientRect().right - pane.getBoundingClientRect().right + 16)
    // 没点别处就把工具收起来了，写的也要留下
    return finish
  }, [])
  return (
    <textarea ref={box} className="dt2-jot-text dt2-jot-typing" data-jot-edit="" data-color={draft.color} style={{ left: at.x, top: at.y }} rows={Math.max(1, text.split('\n').length)} maxLength={JOT_TEXT} value={text} placeholder={copy.jotHere} aria-label={copy.jotHere}
      onChange={(event) => setText(event.target.value)} onBlur={finish}
      onKeyDown={(event) => { event.stopPropagation(); if (!event.nativeEvent.isComposing && (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey)))) event.currentTarget.blur() }} />
  )
}

const Drawn = memo(function Drawn({ one }: { readonly one: Exclude<Shown, { kind: 'text' }> }): ReactNode {
  if (one.kind === 'lit') return <g data-jot={one.id} data-color={one.color}>{one.boxes.map(({ x, y, w, h }, i) => <rect key={i} className="dt2-jot-lit" x={x} y={y} width={w} height={h} rx={4} />)}</g>
  const d = inkPath(one.dots)
  return <g data-jot={one.id} data-on-page={one.page ? '' : undefined}><path className="dt2-jot-hit" d={d} /><path className="dt2-jot-stroke" data-kind={one.kind} data-color={one.color} style={one.k === 1 ? undefined : { strokeWidth: `calc(var(--wide) * ${one.k})` }} d={d} /></g>
})

/** `zoom`：这样板书整个放大了多少。笔记不跟着放大，先除回去。 */
export const JotLayer = memo(function JotLayer({ jots, zoom, draft, onDone }: { readonly jots: readonly Jot[]; readonly zoom: number; readonly draft: TextJot | null; readonly onDone: Done }): ReactNode {
  const root = useRef<HTMLDivElement | null>(null)
  const [shown, setShown] = useState<readonly Shown[]>([])
  const all = useMemo(() => (draft ? [...jots.filter(({ id }) => id !== draft.id), draft] : jots), [jots, draft])
  useLayoutEffect(() => {
    const item = root.current?.parentElement
    if (!item) return undefined
    let last = ''
    const measure = (): void => {
      if (rectOf(item).w === 0 && last !== '') return
      const next = shownOn(item, all)
      const key = JSON.stringify(next)
      if (key === last) return
      last = key
      setShown(next)
    }
    measure()
    let frame = 0
    const later = (): void => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
    resized?.observe(item)
    const figure = frameOf(item)
    if (figure) resized?.observe(figure)
    // 书在窗口里滑动、字体换好了，写在上面的跟着走
    const glided = new MutationObserver(later)
    for (const paper of item.querySelectorAll('.dt2-wb-page-paper')) glided.observe(paper, { attributes: true, attributeFilter: ['style'] })
    document.fonts?.ready.then(later).catch(() => undefined)
    return () => { cancelAnimationFrame(frame); resized?.disconnect(); glided.disconnect() }
  }, [all, zoom])
  const [flat, inked, typed] = [shown.flatMap((one) => (one.kind === 'lit' || one.kind === 'mark' ? [one] : [])), shown.flatMap((one) => (one.kind === 'pen' ? [one] : [])), shown.flatMap((one) => (one.kind === 'text' ? [one] : []))]
  return (
    <div ref={root} className="dt2-jots" data-dt2-jots="" style={zoom === 1 ? undefined : { zoom: 1 / zoom }}>
      {flat.length > 0 && <svg className="dt2-jots-flat" width={1} height={1} aria-hidden="true">{flat.map((one) => <Drawn key={one.id} one={one} />)}</svg>}
      {inked.length > 0 && <svg className="dt2-jots-ink" width={1} height={1} aria-hidden="true">{inked.map((one) => <Drawn key={one.id} one={one} />)}</svg>}
      {typed.map((one) => (one.id === draft?.id
        ? <Typing key={one.id} draft={draft} at={one} onDone={onDone} />
        : <div key={one.id} className="dt2-jot-text" data-jot={one.id} data-on-page={one.page ? '' : undefined} data-color={one.color} style={{ left: one.x, top: one.y }}>{one.text.split('\n').map((line, i) => <Fragment key={i}>{i > 0 && <br />}<Line text={line} /></Fragment>)}</div>))}
    </div>
  )
})

/* ------------------------------------------------------------- 写在边上的 */

/** 离边多远。 */
const EDGE_ROOM = 40
interface Hidden { readonly y: number; readonly color: string; readonly by: number }
/** 两边空白里写过东西、这会儿又露不出来的，在那一侧的边上留个小标，点一下就挪过去。 */
export function JotEdges({ scroller, jots, onGo }: { readonly scroller: RefObject<HTMLElement | null>; readonly jots: Jots; readonly onGo: () => void }): ReactNode {
  const copy = useText()
  const [off, setOff] = useState<Readonly<Partial<Record<'left' | 'right', Hidden>>>>({})
  // 写在图上、字上的跟着板书走，不用另外找
  const beside = useMemo(() => new Set(jots.list.flatMap((jot) => (jot.kind !== 'lit' && jot.side ? [jot.id] : []))), [jots.list])
  useEffect(() => {
    const el = scroller.current
    if (!el || beside.size === 0) { setOff({}); return undefined }
    let [frame, last] = [0, '']
    const look = (): void => {
      const pane = el.getBoundingClientRect()
      const found: Partial<Record<'left' | 'right', Hidden>> = {}
      for (const one of el.querySelectorAll<HTMLElement>('.dt2-jots [data-jot]')) {
        if (!beside.has(one.dataset.jot!)) continue
        const box = one.getBoundingClientRect()
        const y = box.top + box.height / 2 - pane.top
        const side = box.left > pane.right - 10 ? 'right' : box.right < pane.left + 10 ? 'left' : undefined
        if (!side || box.width === 0 || y < 20 || y > pane.height - 150) continue
        const by = side === 'right' ? Math.max(found.right?.by ?? 0, box.right - pane.right + EDGE_ROOM) : Math.min(found.left?.by ?? 0, box.left - pane.left - EDGE_ROOM)
        const top = found[side]
        found[side] = { ...(top && top.y <= y ? top : { y: Math.round(y), color: one.dataset.color ?? one.querySelector<HTMLElement>('[data-color]')?.dataset.color ?? 'blue' }), by: Math.round(by) }
      }
      const key = JSON.stringify(found)
      if (key !== last) { last = key; setOff(found) }
    }
    const later = (): void => { cancelAnimationFrame(frame); frame = requestAnimationFrame(look) }
    later()
    el.addEventListener('scroll', later, { passive: true })
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
    for (const one of [el, el.firstElementChild]) if (one) resized?.observe(one)
    return () => { cancelAnimationFrame(frame); el.removeEventListener('scroll', later); resized?.disconnect() }
  }, [scroller, beside])
  return (['left', 'right'] as const).map((side) => {
    const one = off[side]
    return one && <button key={side} type="button" className="dt2-jot-edge" data-side={side} data-color={one.color} data-dt2-jot-edge={side} style={{ top: one.y }} aria-label={copy.jotAside} title={copy.jotAside}
      onClick={() => { onGo(); scroller.current?.scrollBy({ left: one.by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }}><Icon name="edit" size={15} /></button>
  })
}

/** 打完一段：空的不留，没改的不动。 */
export function finishText({ list, type, change }: Jots, draft: TextJot, text: string): void {
  type(null)
  const said = text.trim()
  if (said === '') { if (list.some(({ id }) => id === draft.id)) change([], [draft.id]) } else if (said !== draft.text) change([{ ...draft, text: said }])
}
