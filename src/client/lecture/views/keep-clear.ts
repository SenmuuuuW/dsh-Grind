/** 底下那块变高（留了题让人自己算、冒出几句可以问的），白板就矮了一截：正讲的往上让一让，别盖住要看的字。 */
import type { RefObject } from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'

/** 图最多缩到这么小，再小就看不清字了。 */
const SMALLEST = 0.66
/** 缩到多大才能和题一起看见。本来就放得下的不缩；怎么缩也露不出多少的，也不折腾它。 */
export function fitting(space: number, picture: number, rest: number): number {
  const scale = (space - rest) / picture
  return !(picture > 0) || scale >= 1 || scale < 0.4 ? 1 : Math.max(SMALLEST, scale)
}

/** 停下来问的时候，题和它说的那张图要同时看得见：窗口矮、挤不下，就把图等比缩一点。答完也留着，免得版面跳来跳去；再讲到这张图时才放回原样。 */
function useFitPicture(scroller: RefObject<HTMLElement | null>, target: () => HTMLElement | undefined, picture: () => HTMLElement | undefined, when: readonly unknown[]): void {
  const fitted = useRef(new Map<HTMLElement, readonly [zoom: string, width: string, margin: string]>())
  const back = (one: HTMLElement): void => {
    const was = fitted.current.get(one)
    if (was) [one.style.zoom, one.style.width, one.style.marginInline] = was
    fitted.current.delete(one)
  }
  const laid = useRef('')
  useLayoutEffect(() => {
    const [el, now, one] = [scroller.current, target(), picture()]
    // 并排的两张一起缩
    const drawn = one?.closest<HTMLElement>('.dt2-wb-twins') ?? one
    const sizes = when.slice(1, 3).join()
    if (sizes !== laid.current) [...fitted.current.keys()].forEach(back)
    laid.current = sizes
    if (now) back(now)
    if (!el || !now?.querySelector('[data-dt2-wb-ask="open"]') || !drawn || drawn === now || drawn.closest('.dt2-wb-two')) return
    back(drawn)
    const [ask, box] = [now.getBoundingClientRect(), drawn.getBoundingClientRect()]
    const scale = fitting(el.clientHeight - 64, box.height, ask.bottom - box.bottom)
    if (scale === 1 || ask.top < box.bottom - 1) return
    const zoom = Number(drawn.style.zoom) || 1
    fitted.current.set(drawn, [drawn.style.zoom, drawn.style.width, drawn.style.marginInline])
    // 宽度按原来的定住，里面就不会跟着重新排
    Object.assign(drawn.style, { zoom: String(zoom * scale), width: `${box.width / zoom}px`, marginInline: 'auto' })
  }, when)
}

/** 圈旁边的批注垂在板书外面，翻过去时要连它一起露出来。 */
export const lowest = (el: Element): number => Math.max(...[el, ...el.querySelectorAll('[data-dt2-wb-note]')].map((one) => one.getBoundingClientRect().bottom))

export function useKeepClear({ scroller, target, picture, when, on, lap }: { readonly scroller: RefObject<HTMLElement | null>; readonly target: () => HTMLElement | undefined; readonly picture: () => HTMLElement | undefined; readonly when: readonly [focus: unknown, width: number, size: unknown, asking: boolean]; readonly on: () => boolean; readonly lap: number }): void {
  useFitPicture(scroller, target, picture, when)
  const clear = useRef<() => void>(() => undefined)
  clear.current = () => {
    const [el, now] = [scroller.current, target()]
    if (!el || !now || !on()) return
    const [box, pane] = [now.getBoundingClientRect(), el.getBoundingClientRect()]
    // 装不下时先保住开头。板子一变矮，上面的图也跟着缩，它就会被带到顶上去，也得接回来
    const above = box.top - pane.top - 24
    const hidden = above < -20 && box.height <= pane.height ? above : Math.min(box.bottom - pane.bottom + lap, above)
    if (hidden > 1 || hidden < -20) el.scrollTo({ top: el.scrollTop + hidden, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  useEffect(() => {
    const el = scroller.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    let tall = el.clientHeight
    let later: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(() => {
      const next = el.clientHeight
      if (next < tall - 8) clear.current()
      if (Math.abs(next - tall) > 8) {
        clearTimeout(later)
        // 图缩放完，再看一眼
        later = setTimeout(() => clear.current(), 420)
      }
      tall = next
    })
    observer.observe(el)
    // 答案越写越长、手写板打开、认好的字放进来，答题框都会变高：别让正在写的地方钻到底下那块后面
    const high = new WeakMap<Element, number>()
    const card = new ResizeObserver((entries) => entries.forEach(({ target }) => {
      const [was, box] = [high.get(target) ?? 0, target.getBoundingClientRect()]
      high.set(target, box.height)
      const over = box.bottom - el.getBoundingClientRect().bottom + 40
      if (box.height > was + 1 && over > 1 && target.matches('[data-dt2-wb-ask="open"]')) el.scrollTop += over
    }))
    const written = (event: Event): void => {
      const at = event.target instanceof Element ? event.target.closest('[data-dt2-wb-ask]') : null
      if (!at || high.has(at)) return
      high.set(at, at.getBoundingClientRect().height)
      card.observe(at)
    }
    el.addEventListener('input', written)
    el.addEventListener('click', written)
    return () => { clearTimeout(later); observer.disconnect(); card.disconnect(); el.removeEventListener('input', written); el.removeEventListener('click', written) }
  }, [scroller])
}
