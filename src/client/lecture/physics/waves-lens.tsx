import { imageOf } from '../../../model/lecture/physics/waves.js'
import { useContext } from 'react'
import type { SceneProps } from '../../../model/lecture/physics/types.js'
import { spot } from '../circle/spots.js'
import { Position, waitingForMark } from '../experiment/position.js'
import { Drag } from './drag.js'
import { blue, guide, ink, muted, paper, rounded, Stroke, teal, warm, wash } from './waves-art.js'

function Flag({ x, base, h, cloth, size, name, id }: { name: string; id: string; x: number; base: number; h: number; cloth: string; size: number }) {
  const s = Math.sign(h)
  return <g transform={`translate(${x} ${base}) scale(${s})`} stroke={ink}>
    <path {...spot(`lab-pole-${id}`, name, 'line')} d={`M-6 0H6M0 0V${-Math.abs(h)}`} fill="none" strokeWidth={2.5} />
    <g {...spot(`lab-flag-${id}`, name)} transform={`translate(0 ${-Math.abs(h)}) scale(${size})`}>
      <path d="M0 4C-9 0 -15 10 -29 4L-21 13L-29 23C-14 27 -10 16 0 22Z" fill={cloth} strokeWidth={1.7} />
      <path d="M-20 9Q-12 10 -5 6 M-19 21L-6 17" stroke={paper} strokeWidth={2} fill="none" opacity={0.7} />
      <path d="M-10 4Q-16 10 -11 21L-5 19L-6 4Z" fill={ink} opacity={0.18} stroke="none" />
    </g>
    <circle cy={-Math.abs(h)} r={3.5} strokeWidth={1.7} fill={cloth} />
  </g>
}

export function Lens({ p, t, zh, rulers, compact }: SceneProps) {
  const setup = waitingForMark(useContext(Position))
  const u = p.distance!, f = p.focal!
  const w = compact ? 400 : 640, y = compact ? 199 : 155
  const image = imageOf(p)
  const virtual = image !== null && image.v < 0
  const inView = image !== null && Math.abs(image.v) <= 5 * f
  const v = inView ? image.v : 0
  // 旗杆在固定的拖动区内。其余部分按薄透镜成像关系重排，让焦点和像都留在纸面。
  const rail = rulers?.find(c => c.key === 'distance')
  const near = rail?.min ?? .4 * u, far = rail?.max ?? 1.6 * u
  const step = (compact ? 123 : 211) / (far - near)
  const x0 = 56 + (far - u) * step
  const extent = Math.max(f, -v)
  const unit = Math.min((w - 45 - x0) / (u + Math.max(v, f)), extent > u ? (x0 - 33) / (extent - u) : Infinity)
  const cx = x0 + u * unit, x1 = cx + v * unit
  const h = (compact ? 105 : 82) / Math.max(1, Math.abs(v / u))
  const r = compact ? 125 : 102
  const caption = !image ? (zh ? '平行出射' : 'Parallel rays') : !inView ? (zh ? '像在画面外' : 'Image off screen')
    : virtual ? (zh ? '正立虚像' : 'Upright virtual image') : (zh ? '倒立实像' : 'Inverted real image')
  const objectName = zh ? `小旗，物距 ${u} cm` : `Flag, object distance ${u} cm`
  const imageName = image ? `${caption} · v = ${rounded(image.v)} cm, m = ${rounded(image.m)}` : caption
  // 第三条过左边焦点（物在焦点以内时，是它的反向延长线过），出来平行于主轴
  const rays = setup ? [] : [{ y0: y - h, slope: h / (f * unit), color: blue }, { y0: y, slope: h / (u * unit), color: teal },
    ...(inView ? [{ y0: y - image.m * h, slope: 0, color: warm }] : [])]
  const floor = compact ? 359 : 286
  const size = Math.min(1, h / 36, inView ? 1 / Math.abs(image.m) : 1)
  const ruler = cx - x0
  const center = Math.max(78, (x0 + cx) / 2), gap = Math.min(55, ruler / 2)
  const labelY = floor + (ruler < 134 ? 19 : 0)
  // 名字贴着各自的小旗。写在两个角上的话，虚像在左边，正好顶着「物体」两个字
  const width = (text: string) => (zh ? 16 : 8.4) * text.length
  const within = (x: number, text: string) => Math.max(8 + width(text) / 2, Math.min(w - 8 - width(text) / 2, x))
  const inside = u < f, objectWord = zh ? '物体' : 'Object'
  const imageAt = !inView ? null : virtual ? { x: within(x1, caption), y: y - image.m * h - 12 }
    : { x: within(x1, caption), y: y - (Math.abs(x1 - cx - f * unit) < width(caption) / 2 + 14 ? 34 : 12) }
  const name = { fontWeight: 600, stroke: paper, strokeWidth: 4, paintOrder: 'stroke' } as const
  return <g>
    <path d={`M15 ${y} H${w - 15}`} stroke={muted} strokeWidth={1.3} />
    <g transform={`translate(${cx} ${y})`}>
      <path {...spot('lab-lens', `${zh ? '凸透镜' : 'Converging lens'} · f = ${f} cm`, 'weak')} d={`M2 ${-r} q37 ${r} 0 ${r * 2} h-4 q-37 ${-r} 0 ${-r * 2}Z`} fill={wash} stroke="var(--lab-print)" strokeWidth={1.8} />
      <path d={`M0 ${-r} q37 ${r} 0 ${r * 2} q-37 ${-r} 0 ${-r * 2}Z`} fill={blue} opacity={0.13} />
      <path d={`M0 ${-r + 10} Q-26 -10 -8 ${r - 32}`} stroke={paper} strokeWidth={4} fill="none" />
      <path d={`M8 ${-r + 43} Q26 7 3 ${r - 10} M12 -20l4 -6 M12 -13l5 -7 M12 -6l5 -5`} stroke={blue} opacity={0.48} strokeWidth={1.5} fill="none" />
      <path d={`M0 ${-r - 5}V${r + 4}`} stroke={muted} strokeDasharray="4 5" />
      <circle {...spot('lab-center', zh ? '光心' : 'Optical center')} r={3.2} fill={ink} />
    </g>
    {[-1, 1].map((sign) => {
      const x = cx + sign * f * unit
      return <g key={sign} {...spot(sign < 0 ? 'lab-f1' : 'lab-f2', `${zh ? '焦点' : 'Focus'} ${sign < 0 ? 'F₁' : 'F₂'} · f = ${f} cm`)}>
        <path d={`M${x} ${y - 5} v10`} strokeWidth={2} stroke={ink} />
        <text x={x} y={y + (sign > 0 ? -14 : Math.abs(x - x0) < 31 ? 43 : 27)} textAnchor="middle" fontStyle="italic">{sign < 0 ? 'F₁' : 'F₂'}</text>
      </g>
    })}
    {rays.map(({ y0, slope, color }, i) => {
      const ray = i === 2 ? (zh ? '入射时经过焦点（或延长线经过焦点）、出射平行主轴的光线' : 'Ray through the near focus, leaving parallel to the axis') : i ? (zh ? '通过光心的光线' : 'Ray through the center') : (zh ? '平行主轴入射、出射经过焦点的光线' : 'Parallel incident ray refracted through the focus')
      const end = Math.min(w - 13, slope ? cx + (y + r - y0) / slope : Infinity)
      const x = x0 + (t % 3) / 3 * (end - x0)
      const onRay = (px: number) => (px < cx ? y - h + (y0 - y + h) * (px - x0) / (cx - x0) : y0 + (px - cx) * slope)
      const back = inView ? x1 : Math.max(24, cx - (y0 - (y - r)) / (slope || 1))
      const tip = cx + (end - cx) * 0.55
      return <g key={color} stroke={color} fill="none">
        {virtual && <line {...spot(`lab-extension-${i}`, `${zh ? '反向延长线' : 'Backward extension'} · ${ray}`, 'line')} x1={cx} y1={y0} x2={back} y2={y0 + (back - cx) * slope} strokeWidth={1.8} strokeDasharray="5 6" />}
        <path {...spot(`lab-ray-${i}`, ray, 'line')} d={`M${x0} ${y - h} L${cx} ${y0} L${end} ${onRay(end)}`} strokeWidth={2.35} />
        <path d="M-6 -5L3 0L-6 5" strokeWidth={2.5} transform={`translate(${tip} ${onRay(tip)}) rotate(${Math.atan(slope) * 180 / Math.PI})`} />
        <circle cx={x} cy={onRay(x)} r={4.8} fill={color} stroke={paper} strokeWidth={1.4} />
      </g>
    })}
    {inView && !setup && <Flag id="image" name={imageName} x={x1} base={y} h={image.m * h} size={Math.abs(image.m) * size} cloth={ink} />}
    <Flag id="object" name={objectName} x={x0} base={y} h={h} size={size} cloth={warm} />
    <text {...spot('lab-object', objectName)} {...name} fill={warm} x={inside ? x0 + 22 : within(x0, objectWord)} y={inside ? y + 20 : y - h - 12} textAnchor={inside ? 'start' : 'middle'}>{objectWord}</text>
    {!setup && <text {...spot('lab-image', imageName)} {...name} fill={ink} x={imageAt?.x ?? w - 24} y={imageAt?.y ?? 33} textAnchor={imageAt ? 'middle' : 'end'}>{caption}</text>}
    <path d={`M${x0} ${y + 7}V${floor} M${cx} ${y + r + 4}V${floor}`} stroke={guide} strokeDasharray="4 4" />
    <path d={`M${x0} ${floor - 7}v14m0 -7H${center - gap}M${center + gap} ${floor}H${cx}m0 -7v14`} stroke={muted} strokeWidth={1.4} fill="none" />
    {ruler < 134 && <path d={`M${x0} ${floor}H${cx}`} stroke={muted} strokeWidth={1.4} />}
    <Stroke x={center} y={labelY + 1} w={103} />
    <text {...spot('lab-measure', objectName)} className="dt2-lab-bare" x={center} y={labelY + 6} textAnchor="middle" fontStyle="italic" fill={ink}>{zh ? `物距 ${u} cm` : `u = ${u} cm`}</text>
    {!setup && <path transform={`translate(${x0} ${y + 14})`} d="M-15 0h30 M-10 -4L-16 0L-10 4 M10 -4L16 0L10 4" stroke={warm} strokeWidth={2} fill="none" />}
    <Drag cx={x0} cy={y - h / 2} r={Math.max(27, h / 2 + 6)} control="distance" value={(px) => far - (px - 56) / step} />
  </g>
}
