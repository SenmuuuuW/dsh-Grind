import { Skin } from '../experiment/art.js'
import { inclineAt, pulleyAt, RAMP_LENGTH } from '../../../model/lecture/physics/mechanics.js'
import type { SceneProps } from '../../../model/lecture/physics/types.js'
import { spot } from '../circle/spots.js'
import { Drag } from './drag.js'
import { Block, Vector, Mark, Rail, amber, blue, ink, line, many, muted, num, ochre, paper, teal, warm, wash } from './mechanics-art.js'

const { cos, sin, PI, atan2, max, min, sqrt } = Math

export function Incline({ p, t, zh, compact }: SceneProps) {
  const { x, theta, normal, weight, friction, still, a } = inclineAt(p, t)
  const c = cos(theta), s = sin(theta), length = compact ? 179 : 257
  const left = compact ? 203 : 174, y = compact ? 112 : 166
  const start = left - length / 2 * c, top = y - length / 2 * s
  const end = left + length / 2 * c, base = y + length / 2 * s
  const margin = compact ? 28 : 34, travel = length - 2 * margin
  const d = margin + x * travel / RAMP_LENGTH
  const bx = start + d * c, by = top + d * s
  const tx = compact ? 216 : 476, ty = compact ? 298 : 154
  const unit = compact ? 65 : 95, scale = unit / weight
  const nx = tx + s * normal * scale, ny = ty - c * normal * scale
  const fx = tx - c * friction * scale, fy = ty - s * friction * scale
  // 重力拆成沿坡、压向坡面两份，虚线画，和真的力分开
  const along = { x: tx + c * s * unit, y: ty + s * s * unit }, into = { x: tx - s * c * unit, y: ty + c * c * unit }
  const split = s > .12 && c > .12
  return <g>
    <Mark x={compact ? 60 : 92} y={compact ? 29 : 34} width={zh ? 62 : 88}>
      {still ? (zh ? '静止' : 'At rest') : (zh ? '下滑' : 'Sliding')}
    </Mark>
    <text data-detail="" x={compact ? 382 : 311} y={compact ? 29 : 34} textAnchor="end">{num(x)} / {RAMP_LENGTH} m</text>
    <Rail left={start - 14} right={end + 11} y={base} />
    <path d={`M${start} ${top}L${end} ${base}H${start}Z`} fill={wash} stroke={ink} strokeWidth="2.2" />
    {many(15, i => {
      const r = (i + .5) / 16, h = min((1 - r) * length * s * .62, 15)
      return <path key={i} d={`M${start + r * length * c} ${top + r * length * s}l${-min(h * .6, r * length * c)} ${h}`}
        stroke={muted} opacity=".52" strokeWidth="1.4" />
    })}
    <path {...spot('mv-ramp', `θ = ${num(theta * 180 / PI)}°, μ = ${p.friction ?? .25}`, 'line')} d={`M${start} ${top}L${end} ${base}`} stroke={ink} strokeWidth="3.4" />
    <path d={`M${end} ${base}h-45A45 45 0 0 1 ${end - 45 * c} ${base - 45 * s}Z`} fill={amber} stroke={ochre} strokeWidth="1.5" />
    <path d={`M${end - 27} ${base - 6}l29 -18 14 -1`} fill="none" stroke={ochre} strokeWidth="1.6" />
    <text {...spot('mv-angle', `θ = ${num(theta * 180 / PI)}°`)} x={end + 19} y={base - 19} style={{ fill: ochre }}>{num(theta * 180 / PI)}°</text>
    <g {...spot('mv-block', `${zh ? '木块' : 'Block'} · s = ${num(x)} m, a = ${num(a)} m/s²`)} transform={`translate(${bx} ${by}) rotate(${theta * 180 / PI})`}>
      <ellipse cy="-1" rx={margin + 2} ry="3" fill={ink} opacity=".14" />
      <Block size={margin / 42} />
    </g>
    <path d={compact ? 'M25 212H375' : 'M352 24V295'} stroke={line} strokeDasharray="5 6" />
    <text x={compact ? 26 : 480} y={compact ? 249 : 33} textAnchor={compact ? 'start' : 'middle'}>{zh ? '受力图' : 'Forces'}</text>
    <g transform={`translate(${tx} ${ty}) rotate(${theta * 180 / PI})`}>
      <path d={`M${-unit - 14} 0H${unit + 14}`} stroke={muted} strokeDasharray="5 5" />
      <path d="M-12 -13L13 -13L13 12H-12Z" fill={amber} stroke={ochre} strokeWidth="1.6" />
    </g>
    {split && <g opacity=".85">
      <path d={`M${along.x} ${along.y}L${tx} ${ty + unit}L${into.x} ${into.y}`} fill="none" stroke={muted} strokeDasharray="3 4" strokeWidth="1.3" />
      <Vector id="mv-along" name={`${zh ? '重力沿坡的分力' : 'Weight along the slope'} mg sin θ = ${num(weight * s)} N`} x1={tx} y1={ty} x2={along.x} y2={along.y} color={warm} width={2.4} dashed />
      <Vector id="mv-into" name={`${zh ? '重力压向坡面的分力' : 'Weight into the slope'} mg cos θ = ${num(weight * c)} N`} x1={tx} y1={ty} x2={into.x} y2={into.y} color={warm} width={2.4} dashed />
      <text x={along.x + 8} y={along.y + 4} fontSize="15" style={{ fill: warm }}>mg sin θ</text>
      <text x={into.x - 8} y={into.y + 10} fontSize="15" textAnchor="end" style={{ fill: warm }}>mg cos θ</text>
    </g>}
    <Vector id="mv-weight" name={`mg = ${num(weight)} N`} x1={tx} y1={ty} x2={tx} y2={ty + unit} color={warm} width={3.6} />
    <Vector id="mv-normal" name={`${zh ? '支持力' : 'Normal force'} N = ${num(normal)} N`} x1={tx} y1={ty} x2={nx} y2={ny} color={blue} width={3.6} />
    <Vector id="mv-friction" name={`${zh ? '摩擦力' : 'Friction'} f = ${num(friction)} N`} x1={tx} y1={ty} x2={fx} y2={fy} color={teal} width={3.6} />
    <circle cx={tx} cy={ty} r="3.5" fill={ink} />
    <text {...spot('mv-normal-label', `N = ${num(normal)} N`)} x={nx + 8} y={ny + 5} style={{ fill: blue }}>N</text>
    <text {...spot('mv-weight-label', `mg = ${num(weight)} N`)} x={tx + 10} y={ty + unit} style={{ fill: warm }}>mg</text>
    {friction > 0 && <text {...spot('mv-friction-label', `f = ${num(friction)} N`)} x={fx - 11} y={fy - 5} textAnchor="end" style={{ fill: teal }}>f</text>}
    {!compact && <text x={tx} y="295" textAnchor="middle">{zh ? '沿坡向下为正' : 'Downhill is positive'}</text>}
    <Drag control="angle" at="release" cx={start} cy={top} r={20}
      value={(xx, yy) => atan2(max(0, y - yy), max(0, left - xx)) * 180 / PI} />
    {!still && <Drag control="time" cx={bx} cy={by} r={23}
      value={(xx, yy) => sqrt(max(0, ((xx - start) * c + (yy - top) * s - margin) * RAMP_LENGTH / travel * 2 / a))} />}
  </g>
}

function Drum({ turn, size }: { turn: number; size: number }) {
  return <g transform={`scale(${size})`}>
    <path d="M-53 -46H53M0 -46V0" stroke="var(--lab-print)" strokeWidth="4" />
    {many(11, i => <path key={i} d={`M${-51 + 9.5 * i} -48l7 -8`} stroke={muted} strokeWidth="1.6"/>)}
    <g transform={`rotate(${turn})`}>
      <Skin name="physics/wheel" x={-38} y={-38} w={76} h={76}>
        <circle r="37" fill={wash} stroke="var(--lab-print)" strokeWidth="2.3"/>
        <circle r="33.5" fill="none" stroke={line} strokeWidth="5.5"/>
        <circle r="30" fill="none" stroke={muted} strokeWidth="1.5"/>
        {many(6, i => <g key={i} transform={`rotate(${60 * i})`}>
          <path d="M-3 0L-2 -29H2L3 0Z" fill={line} stroke={muted} strokeWidth="1.3" />
        </g>)}
      </Skin>
      <circle cy="-26" r="4.4" fill={warm} stroke={paper} strokeWidth="1.6"/>
    </g>
    <path d="M-5 -44H5L8 -1A8 8 0 0 1 -8 0Z" stroke="var(--lab-print)" fill={paper} strokeWidth="1.8" />
    <circle r="4.5" fill={ink}/><circle r="1.8" fill={paper}/>
  </g>
}

function Weight({ name, color }: { name: string; color: string }) {
  return <g>
    <path d="M-4 10V5A4 4 0 0 1 4 5V10" stroke="var(--lab-print)" fill="none" strokeWidth="2.2"/>
    <path d="M-22 16Q-21 8 0 9Q22 8 22 16V42Q0 49 -22 42Z" fill={paper} stroke="var(--lab-print)" strokeWidth="2.3"/>
    <path d="M-21 15Q0 21 21 15V41Q0 47 -21 41Z" fill={color} opacity=".3"/>
    <path d="M-21 16Q0 21 21 16M-21 39Q0 45 21 39" fill="none" stroke={color} strokeWidth="1.65" />
    <path d="M-16 20V37" stroke="white" strokeWidth="3" opacity=".78"/>
    <path d="M16 20V37" stroke="var(--lab-print)" strokeWidth="5" opacity=".16"/>
    <text className="dt2-lab-bare" y="36" fontWeight="650" textAnchor="middle">{name}</text>
  </g>
}

export function Pulley({ p, t, zh, compact }: SceneProps) {
  const { m1, m2, weight1, weight2, tension, x, length1, length2, a } = pulleyAt(p, t)
  const ox = compact ? 200 : 152, oy = compact ? 48 : 66
  const unit = compact ? 40 : 58, radius = compact ? 31 : 40, zero = oy + 1.75 * unit
  const y1 = oy + length1 * unit, y2 = oy + length2 * unit
  const centre = compact ? 295 : 158, k = (compact ? 47 : 79) / max(weight1, weight2)
  const sides = [
    { name: 'A', sub: '₁', mass: m1, weight: weight1, dx: -1, y: y1, color: blue },
    { name: 'B', sub: '₂', mass: m2, weight: weight2, dx: 1, y: y2, color: teal },
  ]
  return <g>
    <g {...spot('mv-drum', zh ? '定滑轮' : 'Fixed pulley')} transform={`translate(${ox} ${oy})`}><Drum turn={-x * unit / radius * 180 / PI} size={radius / 38} /></g>
    <path {...spot('mv-rope', `${zh ? '绳的张力' : 'Rope tension'} T = ${num(tension)} N`, 'line')} d={`M${ox - radius} ${y1}V${oy}a${radius} ${radius} 0 0 1 ${2 * radius} 0V${y2}`} stroke={ink} strokeWidth="2.9" fill="none" />
    <path d={`M${ox - 120} ${zero + 26}h240`} stroke={muted} strokeDasharray="4 6" />
    <path d={compact ? 'M23 212H377' : 'M303 25V295'} stroke={line} strokeDasharray="5 6"/>
    {!compact && <text x="472" y="30" textAnchor="middle">{zh ? '两物受力' : 'Forces on A and B'} (N)</text>}
    {sides.map(({ name, sub, mass, weight, dx, y, color }) => {
      const cx = ox + radius * dx, guide = ox + (radius + 38) * dx
      const fx = compact ? 200 + dx * 94 : 472 + dx * 78
      const up = centre - tension * k, down = centre + weight * k
      const info = `${name} · m${sub} = ${mass} kg, Δy↓ = ${num(-dx * x)} m`
      return <g key={name}>
        <g {...spot(`mv-${name}`, info)} transform={`translate(${cx} ${y})`}><Weight {...{ name, color }} /></g>
        <Vector id={`mv-travel-${name}`} name={info} x1={guide} y1={zero + 26} x2={guide} y2={y + 26} color={color} width={3.2} />
        <text x={compact ? ox + dx * 121 : ox + dx * 73} y={compact ? 92 : 302} textAnchor="middle" style={{ fill: color }}>
          {name} {x === 0 ? '' : y > zero ? '↓' : '↑'} <tspan data-detail="">{num(Math.abs(x))} m</tspan>
        </text>
        <Vector id={`mv-tension-${name}`} name={`${name} · T = ${num(tension)} N`} x1={fx} y1={centre} x2={fx} y2={up} color={teal} width={3.5} />
        <Vector id={`mv-weight-${name}`} name={`m${sub}g = ${num(weight)} N`} x1={fx} y1={centre} x2={fx} y2={down} color={warm} width={3.5} />
        <circle cx={fx} cy={centre} r="3.5" fill={ink} />
        <text {...spot(`mv-tension-tag-${name}`, `${name} · T = ${num(tension)} N`)} x={fx} y={up - 10} textAnchor="middle" style={{ fill: teal }}>T<tspan data-detail=""> = {num(tension)}{compact ? ' N' : ''}</tspan></text>
        <text {...spot(`mv-weight-tag-${name}`, `m${sub}g = ${num(weight)} N`)} x={fx} y={down + 21} textAnchor="middle" style={{ fill: warm }}>m{sub}g<tspan data-detail=""> = {num(weight)}{compact ? ' N' : ''}</tspan></text>
        <text data-detail="" x={fx} y={compact ? 390 : 302} textAnchor="middle" style={{ fill: color }}>{name} · m{sub} = {mass} kg</text>
        {a !== 0 && <Drag cx={cx} cy={y + 26} r={26} control="time" value={(_, yy) => sqrt(max(0, -2 * dx * (yy - zero - 26) / (unit * a)))} />}
      </g>
    })}
  </g>
}
