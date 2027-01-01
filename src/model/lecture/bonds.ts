/** 示意图里的化学键：从同一点伸出三根以上、名字都是基团的线。照化学书画：基团写在键的末端，朝前的是实楔形，朝后的是虚楔形。 */
import type { ScenePart, Vec } from './scene.js'

export type Reach = 'near' | 'far' | 'flat'
export interface Bond { readonly hub: Vec; readonly reach: Reach; /** 哪一头挨着中心。 */ readonly from: 'start' | 'end' }
export interface Bonds { readonly bonds: ReadonlyMap<string, Bond>; /** 中心没写是什么、又正好四根键的，是碳。 */ readonly carbons: readonly Vec[] }

const GROUP = /^[⁻⁺−+·:δ]*(?:[A-Z][a-z]?[₀-₉⁰-⁹⁺⁻'′]*|[()]|[₀-₉])+$/
/** 这些只会是基团。`F`、`N`、`PA` 也可能是力、是线段，光有它们不算。 */
const SURELY = /^[⁻⁺−:]?(?:Br|Cl|OH|HO|CN|SH|CHO|COOH|Et|Me|Ph|Bu|Nu|LG|.*[A-Z][a-z]?[₂-₉].*)[⁻⁺]?$/
const near = (a: Vec, b: Vec): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 0.8

export function bondsOf(parts: readonly ScenePart[], ends: (part: ScenePart) => readonly [Vec, Vec] | undefined): Bonds {
  const lines = parts.flatMap((part) => {
    const text = part.text?.trim()
    // 带箭头的是力、是电子的走向，不是键
    const both = part.is === 'line' && !part.arrow && part.look !== 'gone' && text && GROUP.test(text) ? ends(part) : undefined
    return both && text ? [{ part, text, both }] : []
  })
  const bonds = new Map<string, Bond>(), carbons: Vec[] = []
  for (const hub of lines.flatMap(({ both }) => both)) {
    const star = lines.filter(({ part, both }) => !bonds.has(part.id) && both.some((end) => near(end, hub)))
    if (star.length < 3 || !(star.some(({ text }) => SURELY.test(text)) || star.every(({ text }) => text === 'H'))) continue
    const deep = star.some(({ part }) => part.thick)
    for (const { part, both } of star) bonds.set(part.id, { hub, from: near(both[0], hub) ? 'start' : 'end', reach: part.thick ? 'near' : deep && part.look === 'faint' ? 'far' : 'flat' })
    const named = parts.some(({ is, x, y, look }) => is !== 'line' && is !== 'shape' && look !== 'gone' && x !== undefined && y !== undefined && Math.hypot(x - hub.x, y - hub.y) < 5)
    if (!named && star.length === 4) carbons.push(hub)
  }
  return { bonds, carbons }
}
