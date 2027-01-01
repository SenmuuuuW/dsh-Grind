/**
 * 白板能拖着走：板书两边各留一块空白，写备注用。
 * 横着不给滚动条（两边平时用不上，多一条反而碍眼），用空白处按住拖、触控板左右划、Shift 加滚轮挪。
 */
import type { RefObject } from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'

/** 每边留多宽。和样式里 `.dt2-wb-canvas` 用的是同一个数。 */
export const EDGE = 520
/** 挪过这么多才算拖，手抖一下不算。 */
const SLACK = 4
/** 手指停下多久，才轮到白板自己滚。松了手还会滑一段，每滑一下重新算；一直按着不动，最多等这么久。 */
const [GLIDE_MS, RESTING_MS] = [400, 4000]
/** 按在这些上面是选字、点按钮、玩图，不是拖白板。 */
const CONTENT = '.dt2-wb-item, .dt2-wb-group-head, .dt2-wb-answer-head, .dt2-wb-instant, .dt2-wb-end, .dt2-wb-desk'
export const CONTROLS = 'button, a, input, textarea, select, label, summary, video, [data-jot-edit]'
/** 图上能画线、能拖着走的地方：手按在这上面是在动图。 */
const HELD = '.dt2-wb-draw rect, .dt2-wb-grab, .dt2-wb-aim, .dt2-wb-bar-room, .dt2-lab-drag'

/** 板书正好摆在中间时，横着滚了多少。没有留白的地方（主页小窗、还没排版）是 0。 */
export const homeOf = (el: HTMLElement): number => (el.querySelector('.dt2-wb-canvas') && el.scrollWidth > el.clientWidth ? EDGE : 0)
/** 横着要不要挪：这几样东西整个都看得见就不动，免得打断他写备注。 */
export const sideways = (el: HTMLElement, ...targets: readonly (Element | null | undefined)[]): number => {
  const pane = el.getBoundingClientRect()
  const seen = targets.every((target) => { const box = target?.getBoundingClientRect(); return !box || (box.left >= pane.left - 1 && box.right <= pane.right + 1) })
  return seen ? el.scrollLeft : homeOf(el)
}

/** 手指底下有没有自己能横着滚的东西，比如一张很宽的表。 */
function scrolls(from: EventTarget | null, to: HTMLElement): boolean {
  for (let el = from instanceof Element ? from : null; el && el !== to; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
  return false
}

/** `hand`：拿着「拖动」，按在哪都能拖。`onMove`：学习者自己挪了白板。给回来的是「手指还在划吗」，在划就先别替他滚。 */
export function usePan(scroller: RefObject<HTMLElement | null>, hand: boolean, onMove: () => void): () => boolean {
  const finger = useRef({ down: false, at: -Infinity })
  const moved = useRef(onMove)
  moved.current = onMove
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return undefined
    let homed = false
    const settle = (): void => { if (!homed && homeOf(el) > 0) { homed = true; el.scrollLeft = EDGE } }
    settle()
    if (typeof ResizeObserver === 'undefined') return undefined
    // 打开时还藏着，量不到大小：等看得见了再摆正
    const observer = new ResizeObserver(settle)
    observer.observe(el)
    return () => observer.disconnect()
  }, [scroller])

  useEffect(() => {
    const el = scroller.current
    if (!el) return undefined
    let from: { id: number; x: number; y: number; touch: boolean; moving: boolean } | undefined
    const down = (event: PointerEvent): void => {
      const target = event.target as Element
      const wheel = event.button === 1
      if ((event.button !== 0 && !wheel) || homeOf(el) === 0 || target.closest(`${CONTROLS}, ${HELD}`) || (!hand && !wheel && target.closest(CONTENT))) return
      // 手指划就是上下翻，划斜了也不带着横着跑，不然板书就跑出屏幕了。已经翻到边上看备注的，还能划回来
      if (event.pointerType === 'touch' && !hand && Math.abs(el.scrollLeft - EDGE) < 2) return
      // 按的是滚动条
      if (event.clientX - el.getBoundingClientRect().left > el.clientWidth) return
      if (wheel) event.preventDefault()
      from = { id: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch', moving: false }
    }
    const move = (event: PointerEvent): void => {
      if (!from || event.pointerId !== from.id) return
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
      if (!from.moving) {
        if (Math.hypot(dx, dy) < SLACK) return
        from.moving = true
        el.setAttribute('data-panning', '')
        el.setPointerCapture?.(event.pointerId)
      }
      from.x = event.clientX
      from.y = event.clientY
      moved.current()
      el.scrollLeft -= dx
      // 手指上下划，浏览器自己会滚
      if (!from.touch) el.scrollTop -= dy
    }
    const up = (event: PointerEvent): void => { if (from?.id === event.pointerId) { from = undefined; el.removeAttribute('data-panning') } }
    // 从空白处拖，不要顺手选中一片字
    const still = (event: Event): void => { if (from) event.preventDefault() }
    const wheel = (event: WheelEvent): void => {
      const across = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX
      if (across === 0 || (!event.shiftKey && Math.abs(across) <= Math.abs(event.deltaY)) || homeOf(el) === 0 || scrolls(event.target, el)) return
      moved.current()
      el.scrollLeft += event.deltaMode === 1 ? across * 16 : across
    }
    // 「别滚」（`touch-action`）写在 SVG 里面的图形上，浏览器不认：手指往上划，线没画成，页面先滚走了。按下时自己拦住
    const holding = (event: TouchEvent): void => { if (event.cancelable && event.touches.length === 1 && (event.target as Element).closest?.(HELD)) event.preventDefault() }
    const touch = (event: TouchEvent): void => { finger.current = { down: event.touches.length > 0, at: performance.now() } }
    const glide = (): void => { if (performance.now() - finger.current.at < GLIDE_MS) finger.current.at = performance.now() }
    const touches = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const
    for (const type of touches) el.addEventListener(type, touch, { passive: true })
    el.addEventListener('scroll', glide, { passive: true })
    el.addEventListener('touchstart', holding, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('selectstart', still)
    el.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      el.removeAttribute('data-panning')
      for (const type of touches) el.removeEventListener(type, touch)
      el.removeEventListener('scroll', glide)
      el.removeEventListener('touchstart', holding)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('selectstart', still)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [scroller, hand])
  return () => performance.now() - finger.current.at < (finger.current.down ? RESTING_MS : GLIDE_MS)
}
