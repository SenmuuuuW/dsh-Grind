/** 画面都按 640×320 画，有的图只用到上面一半。做选择题时图是静止的，把上下的空白收掉，选项才不会被顶到屏幕外面。 */
import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

const ROOM = 10

/** 从画布里留下有内容的那一截；空白不多就不动。 */
export function snug(top: number, bottom: number, full: number): readonly [y: number, height: number] {
  const from = Math.max(0, top - ROOM), to = Math.min(full, bottom + ROOM)
  return to > from && full - (to - from) > full * 0.12 ? [from, to - from] : [0, full]
}

export function useSnug(frame: RefObject<HTMLElement | null>, on: boolean): void {
  useLayoutEffect(() => {
    const svg = on ? frame.current?.querySelector<SVGSVGElement>('svg[viewBox][role="group"]') : null
    const whole = svg?.getAttribute('viewBox')
    if (!svg || !whole || typeof svg.getBBox !== 'function') return
    const [x, , width, full] = whole.split(' ').map(Number) as [number, number, number, number]
    const box = svg.getBBox()
    const [y, height] = snug(box.y, box.y + box.height, full)
    svg.setAttribute('viewBox', `${x} ${y} ${width} ${height}`)
    return () => svg.setAttribute('viewBox', whole)
  }, [frame, on])
}

/** 题面里「R = 1 kΩ, C = 47 µF.」这种一串数值，中文里用中文的逗号和句号。小数点不动。 */
export const chinesePoints = (text: string): string => text.replace(/, +/g, '，').replace(/\.(?: +|$)/g, '。')
