/** 一根化学键：末端写基团，中间不压字。朝前的实楔形，朝后的一道道横线，越远越宽。 */
import type { ReactNode, SVGProps } from 'react'

import type { Bond } from '../../../model/lecture/bonds.js'
import { textWidth } from '../../../model/lecture/layout.js'
import type { Vec } from '../../../model/lecture/scene.js'
import { Label } from '../../ui/label.js'

const HALF = 5.5
export function BondView({ bond, a, b, text, bare, show, line, label }: {
  readonly bond: Bond; readonly a: Vec; readonly b: Vec; readonly text: string
  /** 中心没有字，键就画到底。 */
  readonly bare: boolean
  readonly show: number; readonly line: SVGProps<SVGPathElement>; readonly label: SVGProps<SVGTextElement>
}): ReactNode {
  const [hub, tip] = bond.from === 'start' ? [a, b] : [b, a]
  const long = Math.hypot(tip.x - hub.x, tip.y - hub.y) || 1
  const [ux, uy] = [(tip.x - hub.x) / long, (tip.y - hub.y) / long]
  const [from, to] = [bare ? 0 : 11, long - Math.min((textWidth(text, 14) / 2 + 3) / (Math.abs(ux) || 1e-6), 12 / (Math.abs(uy) || 1e-6))]
  const at = (far: number, side = 0): string => `${(hub.x + ux * far - uy * side).toFixed(1)} ${(hub.y + uy * far + ux * side).toFixed(1)}`
  const end = from + Math.max(8, to - from) * Math.min(1, show * 1.4)
  const steps = Math.max(4, Math.round((end - from) / 7))
  const d = bond.reach === 'near' ? `M${at(from)}L${at(end, HALF)}L${at(end, -HALF)}Z`
    : bond.reach === 'far' ? Array.from({ length: steps }, (_, i) => { const t = (i + 0.7) / steps, wide = 1 + (HALF - 1) * t; return `M${at(from + (end - from) * t, wide)}L${at(from + (end - from) * t, -wide)}` }).join('')
      : `M${at(from)}L${at(end)}`
  return (
    <>
      <path {...line} data-bond={bond.reach} d={d} />
      <text {...label} x={tip.x} y={tip.y + 5} opacity={Math.min(1, Math.max(0, show * 2 - 1))}><Label text={text} /></text>
    </>
  )
}
