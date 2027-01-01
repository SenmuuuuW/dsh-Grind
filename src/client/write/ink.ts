/** 手写板上的笔迹：存成一笔一笔的点，要认字时再画成一张白底黑字的图。 */
import { boundsOf, inkPath } from '../lecture/circle/shape.js'
import type { Dot } from '../lecture/circle/shape.js'
import { saved } from '../book/photo.js'

/** `read`：已经认成文字了。再写的只认新的，不把前面的又抄一遍。 */
export interface Stroke { readonly id: number; readonly dots: readonly Dot[]; readonly read?: true }

let last = 0
export const strokeOf = (dots: readonly Dot[]): Stroke => ({ id: (last += 1), dots })
export const fresh = (strokes: readonly Stroke[]): readonly Stroke[] => strokes.filter(({ read }) => !read)

const NEAR = 9
/** 橡皮碰到了哪几笔。点和点之间的线也算。 */
export const rubbed = (strokes: readonly Stroke[], at: Dot): readonly Stroke[] => strokes.filter(({ dots }) => dots.some((dot, i) => {
  const from = dots[i - 1] ?? dot
  const [dx, dy] = [dot.x - from.x, dot.y - from.y]
  const along = Math.max(0, Math.min(1, ((at.x - from.x) * dx + (at.y - from.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(from.x + dx * along - at.x, from.y + dy * along - at.y) < NEAR
}))

/** 别处写的字（板上的笔记）搬到这块板上：挪到左上角，太宽就缩小。 */
export function brought(lines: readonly (readonly Dot[])[], width: number): Stroke[] {
  const all = lines.filter((dots) => dots.length > 0)
  if (all.length === 0) return []
  const box = boundsOf(all.flat())
  const scale = Math.min(1, (width - 2 * EDGE) / Math.max(1, box.w))
  return all.map((dots) => strokeOf(dots.map(({ x, y }) => ({ x: EDGE + (x - box.x) * scale, y: EDGE + (y - box.y) * scale }))))
}

const EDGE = 24
const LONGEST = 1800
/** 只画还没认的。字放大一倍，细节看得清。 */
export async function pictureOf(strokes: readonly Stroke[]): Promise<Blob> {
  const box = boundsOf(strokes.flatMap(({ dots }) => dots))
  const [w, h] = [box.w + EDGE * 2, box.h + EDGE * 2]
  const scale = Math.min(2, LONGEST / Math.max(w, h))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * scale), height: Math.ceil(h * scale) })
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('cannot draw')
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.setTransform(scale, 0, 0, scale, (EDGE - box.x) * scale, (EDGE - box.y) * scale)
  Object.assign(pen, { strokeStyle: '#111', lineWidth: 2.6, lineCap: 'round', lineJoin: 'round' })
  for (const { dots } of strokes) pen.stroke(new Path2D(inkPath(dots)))
  return saved(canvas, 'image/png')
}
