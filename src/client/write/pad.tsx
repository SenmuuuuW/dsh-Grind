/**
 * 手写板：触控笔、手指、鼠标都能写。
 *
 * - 写到快到底了，纸自己变长，往下拖接着写。板子在页面上占的地方从头到尾不变：外面一动，笔下的字就错位了。
 * - 用过触控笔以后，手指只管上下拖，手掌碰到不会画上去；两根手指任何时候都是拖。
 */
import type { PointerEvent, ReactNode } from 'react'
import { useRef, useState } from 'react'

import { inkPath } from '../lecture/circle/shape.js'
import type { Dot } from '../lecture/circle/shape.js'
import { rubbed, strokeOf } from './ink.js'
import type { Stroke } from './ink.js'

const FIRST_TALL = 210
const ROOM = 90
const MORE = 150
/** 再长就该先认一次了，图太长字会缩得看不清。 */
const MOST_TALL = 2400
/** 触控笔翻过来，用尾巴上的橡皮。 */
const TAIL = 32

export function Pad({ strokes, erasing, disabled, label, onChange }: {
  readonly strokes: readonly Stroke[]; readonly erasing: boolean; readonly disabled: boolean; readonly label: string
  readonly onChange: (next: (now: readonly Stroke[]) => readonly Stroke[]) => void
}): ReactNode {
  const sheet = useRef<SVGSVGElement | null>(null)
  const ink = useRef<SVGPathElement | null>(null)
  const hand = useRef<{ dots: Dot[]; at: number | null; rub: boolean; readonly touches: Map<number, number>; stylus: boolean }>({ dots: [], at: null, rub: false, touches: new Map(), stylus: false })
  const reach = strokes.reduce((most, { dots }) => dots.reduce((far, { x, y }) => [Math.max(far[0]!, x), Math.max(far[1]!, y)], most), [0, 0])
  const [grown, setGrown] = useState(0)
  const tall = Math.min(MOST_TALL, Math.max(FIRST_TALL, grown, reach[1]! + ROOM))

  const spot = (event: { readonly clientX: number; readonly clientY: number }): Dot => { const { left, top } = sheet.current!.getBoundingClientRect(); return { x: event.clientX - left, y: event.clientY - top } }
  const show = (): void => { ink.current?.setAttribute('d', inkPath(hand.current.dots)) }
  const rub = (at: Dot): void => onChange((now) => { const gone = rubbed(now, at); return gone.length === 0 ? now : now.filter((one) => !gone.includes(one)) })
  const drop = (): void => { hand.current.dots = []; hand.current.at = null; show() }

  const down = (event: PointerEvent): void => {
    if (event.button !== 0 && !(event.buttons & TAIL)) return
    // 焦点留在打字框里，认好的字才知道插在哪
    event.preventDefault()
    event.stopPropagation()
    if (disabled) return
    const now = hand.current
    if (event.pointerType === 'pen') now.stylus = true
    if (event.pointerType === 'touch') now.touches.set(event.pointerId, event.clientY)
    try { sheet.current?.setPointerCapture?.(event.pointerId) } catch { /* 笔已经抬起来了，这一笔照样算 */ }
    if (now.touches.size > 1 || (now.stylus && event.pointerType === 'touch')) { if (now.touches.has(now.at ?? -1)) drop(); return }
    now.at = event.pointerId
    now.rub = erasing || (event.buttons & TAIL) !== 0
    if (now.rub) { rub(spot(event)); return }
    now.dots = [spot(event)]
    show()
  }
  const move = (event: PointerEvent): void => {
    const now = hand.current
    const from = now.touches.get(event.pointerId)
    if (from !== undefined) now.touches.set(event.pointerId, event.clientY)
    if (event.pointerId !== now.at) {
      if (from !== undefined && sheet.current?.parentElement) sheet.current.parentElement.scrollTop += (from - event.clientY) / now.touches.size
      return
    }
    const steps = event.nativeEvent.getCoalescedEvents?.() ?? []
    for (const step of steps.length > 0 ? steps : [event]) { if (now.rub) rub(spot(step)); else now.dots.push(spot(step)) }
    if (!now.rub) show()
  }
  const up = (event: PointerEvent): void => {
    const now = hand.current
    now.touches.delete(event.pointerId)
    if (event.pointerId !== now.at) return
    const { dots, rub: rubbing } = now
    drop()
    if (rubbing || dots.length === 0 || event.type === 'pointercancel') return
    onChange((list) => [...list, strokeOf(dots)])
    const low = Math.max(...dots.map(({ y }) => y))
    if (low > tall - ROOM) setGrown(tall + MORE)
  }

  return (
    <div className="dt2-pad" data-jot-edit="" data-erasing={erasing ? '' : undefined}>
      <svg ref={sheet} role="img" aria-label={label} data-dt2-pad={strokes.length} style={{ height: tall, minWidth: reach[0]! + 12 }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {strokes.map(({ id, dots, read }) => <path key={id} d={inkPath(dots)} data-read={read ? '' : undefined} />)}
        <path ref={ink} />
      </svg>
    </div>
  )
}
