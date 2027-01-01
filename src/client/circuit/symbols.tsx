/** 只画不算的电路里那些元件长什么样。两只脚的横着画，由外面转到该朝的方向；三只脚的自己摆。 */
import type { ReactNode } from 'react'
import type { DrawnKind, End } from '../../model/circuit/drawn.js'
import type { Part } from '../../model/circuit/plan.js'
import type { Tripod, XY } from './paper.js'

const PAPER = 'var(--dc-paper)'
/** 从中间往两边，线画到离中心多远的地方停。 */
export const GAP: Readonly<Partial<Record<Part['kind'], number>>> = { capacitor: 6, inductor: 26, diode: 13, zener: 13, led: 13, ac: 19, current: 19, controlled: 23, resistor: 24, source: 23, switch: 22 }

const triangle = <path d="M-13 -12V12L11 0Z" fill={PAPER} />
export function TwoPin({ kind, angle }: { readonly kind: DrawnKind; readonly angle: number }): ReactNode {
  switch (kind) {
    case 'capacitor': return <path d="M-6 -18V18M6 -18V18" strokeWidth={3.4} />
    case 'inductor': return <path d="M-26 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0" />
    case 'diode': return <>{triangle}<path d="M12 -13V13" strokeWidth={3.2} /></>
    case 'zener': return <>{triangle}<path d="M6 -16L12 -12V12L18 16" strokeWidth={3} /></>
    case 'led': return <>{triangle}<path d="M12 -13V13" strokeWidth={3.2} /><path d="M2 -18L12 -29M12 -29l-6 1.5M12 -29l-1.2 6M13 -16L23 -27M23 -27l-6 1.5M23 -27l-1.2 6" strokeWidth={2} /></>
    case 'ac': return <><circle r={19} fill={PAPER} /><path d="M-11 0C-8 -11 -3 -11 0 0S8 11 11 0" transform={`rotate(${-angle})`} /></>
    case 'current': return <><circle r={19} fill={PAPER} /><path d="M-11 0H10M3 -6L11 0L3 6" /></>
    case 'controlled': return <><path d="M-23 0L0 -19L23 0L0 19Z" fill={PAPER} /><path d="M-11 0H10M3 -6L11 0L3 6" /></>
    default: return null
  }
}

/** 从 `from` 到 `to` 的线上，在 `at` 成处画一个箭头。 */
function arrow(from: XY, to: XY, at: number, back: boolean): string {
  const [x, y] = [from.x + (to.x - from.x) * at, from.y + (to.y - from.y) * at]
  const way = Math.atan2(to.y - from.y, to.x - from.x) + (back ? Math.PI : 0)
  const spot = (far: number, side: number): string => `${x + Math.cos(way) * far - Math.sin(way) * side} ${y + Math.sin(way) * far + Math.cos(way) * side}`
  return `M${spot(9, 0)}L${spot(-6, 7)}L${spot(-6, -7)}Z`
}

/** 三极管、场效应管和运放。`tri` 里是三只脚在纸上的位置。 */
export function ThreePin({ part, tri }: { readonly part: Part; readonly tri: Tripod }): ReactNode {
  const { mid, side, lone, first, second } = tri
  const at = (x: number, y: number): XY => ({ x: mid.x + x * side, y: mid.y + y })
  const go = (...dots: readonly XY[]): string => `M${dots.map(({ x, y }) => `${x} ${y}`).join('L')}`
  if (part.kind === 'opamp') {
    // `side` 是输出在哪一边；`first` 是同相端
    const [plus, minus] = [Math.sign(first.y - mid.y) * 28, Math.sign(second.y - mid.y) * 28]
    const [p, m] = [at(-44, plus), at(-44, minus)]
    return (
      <>
        <path d={go(first, { x: first.x, y: p.y }, p) + go(second, { x: second.x, y: m.y }, m) + go(at(52, 0), lone)} />
        <path d={`${go(at(-44, -60), at(52, 0), at(-44, 60))}Z`} fill={PAPER} />
        <path d={`${go({ x: p.x + 15 * side - 7, y: p.y }, { x: p.x + 15 * side + 7, y: p.y })}${go({ x: p.x + 15 * side, y: p.y - 7 }, { x: p.x + 15 * side, y: p.y + 7 })}${go({ x: m.x + 15 * side - 7, y: m.y }, { x: m.x + 15 * side + 7, y: m.y })}`} strokeWidth={2.4} />
      </>
    )
  }
  // `side` 是基极（栅极）在哪一边；`first` 是集电极（漏极），`second` 是发射极（源极）
  const mos = part.kind === 'nmos' || part.kind === 'pmos'
  const inward = part.kind === 'pnp' || part.kind === 'pmos'
  const [up, down] = [Math.sign(first.y - mid.y), Math.sign(second.y - mid.y)]
  if (mos) {
    const [drain, source] = [at(14, 17 * up), at(14, 17 * down)]
    return (
      <>
        <circle cx={at(9, 0).x} cy={mid.y} r={32} fill={PAPER} />
        <path d={go(lone, at(24, 0)) + go(first, { x: mid.x, y: drain.y }, drain) + go(second, { x: mid.x, y: source.y }, source)} />
        <path d={go(at(24, -19), at(24, 19)) + go(at(14, -25), at(14, 25))} strokeWidth={3.6} />
        <path d={arrow(source, { x: mid.x, y: source.y }, 0.55, inward)} fill="currentColor" stroke="none" />
      </>
    )
  }
  const [collector, emitter] = [at(17, 9 * up), at(17, 9 * down)]
  const [upper, lower] = [{ x: mid.x, y: mid.y + 27 * up }, { x: mid.x, y: mid.y + 27 * down }]
  return (
    <>
      <circle cx={at(9, 0).x} cy={mid.y} r={32} fill={PAPER} />
      <path d={go(lone, at(17, 0)) + go(first, upper, collector) + go(second, lower, emitter)} />
      <path d={go(at(17, -20), at(17, 20))} strokeWidth={4.4} />
      <path d={arrow(emitter, lower, 0.6, inward)} fill="currentColor" stroke="none" />
    </>
  )
}

/** 接到头的那一端：地平时往下画，电源端往上画，那边有线就换一边；输入输出是一个空心圈。 */
export function EndMark({ end, at, way }: { readonly end: End; readonly at: XY; readonly way: number }): ReactNode {
  const { x, y } = at
  if (end.is === 'ground') return <path d={`M${x} ${y}v${14 * way}M${x - 15} ${y + 14 * way}h30M${x - 9.5} ${y + 20 * way}h19M${x - 4} ${y + 26 * way}h8`} />
  if (end.is === 'supply') return <path d={`M${x} ${y}v${13 * way}M${x - 13} ${y + 13 * way}h26`} strokeWidth={3} />
  return <circle cx={x} cy={y} r={6} fill={PAPER} />
}
