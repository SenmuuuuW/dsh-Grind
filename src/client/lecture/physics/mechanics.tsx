import { useContext } from 'react'
import { Position, PlaceOnAxis, waitingForMark } from '../experiment/position.js'
import { Flight } from './flight.js'
import type { ReactNode } from 'react'
import { digits, niceTop } from '../../../model/lecture/physics/controls.js'
import { collisionAt, motionAt, motionSpan, projectileAt, springAt } from '../../../model/lecture/physics/mechanics.js'
import type { SceneProps } from '../../../model/lecture/physics/types.js'
import { Arrow } from './marks.js'
import { spot } from '../circle/spots.js'
import { Drag } from './drag.js'
import {
  Ball, Block, BUMPER, Cart, Energy, Mark, Rail, Vector,
  amber, blue, ink, line, many, muted, num, paper, teal, warm, wash,
} from './mechanics-art.js'
import { Skin } from '../experiment/art.js'
import { Circular, Pendulum } from './mechanics-orbit.js'
import { Incline, Pulley } from './mechanics-forces.js'

const { sin, cos, PI, min, max, abs, atan2 } = Math

/** 发射仰角在固定的小量角器上调，改变角度导致全图缩放时，手下的圆心不能跟着跑。 */
function Aim({ angle, x, y }: { angle: number; x: number; y: number }) {
  const a = angle * PI / 180, px = x + 53 * cos(a), py = y - 53 * sin(a)
  return <g>
    <path {...spot('mv-aim', `θ = ${angle}°`)} d={`M${x} ${y}v-54a54 54 0 0 1 54 54Z`} fill={paper} stroke={muted} strokeWidth="1.5" />
    {many(10, i => <path key={i} transform={`translate(${x} ${y}) rotate(${-10 * i})`}
      d={i % 3 ? 'M50 0h4' : 'M46 0h8'} stroke={muted} strokeWidth="1.4" />)}
    <path d={`M${x} ${y}l40 0A40 40 0 0 0 ${x + 40 * cos(a)} ${y - 40 * sin(a)}Z`} fill={amber} />
    <path d={`M${x} ${y}L${px} ${py}`} stroke={blue} strokeWidth="3.5" />
    <circle cx={x} cy={y} r="3.2" fill={ink} />
    <circle cx={px} cy={py} r="6.8" stroke={paper} strokeWidth="2" fill={blue} />
    <text {...spot('mv-degrees', `θ = ${angle}°`)} x={x + 25} y={y + 22} textAnchor="middle">{angle}°</text>
    <Drag cx={px} cy={py} r={32} control="angle" at="release" value={(xx, yy) => atan2(max(0, y - yy), max(0, xx - x)) * 180 / PI} />
  </g>
}

function Projectile({ p, t, zh, compact }: SceneProps) {
  const { x, y, height, flight, vx, vy, peak, range } = projectileAt(p, t)
  const W = compact ? 400 : 640, H = compact ? 400 : 320, floor = H - 68
  const g = p.gravity ?? 9.8, angle = p.angle ?? 40, speed = p.speed ?? 18
  // 水平、竖直共用一把尺，轨迹画到当前时刻，曲线切向就是瞬时速度。
  // 给量角器留出空位，尤其是从高处水平发射的情形。
  const scale = min((W - 138) / max(range, .00001), (floor - 83) / max(peak, .00001),
    speed > 0 ? (floor - 123) / max(height, .00001) : Infinity)
  const origin = 62 + (W - 138 - range * scale) / 2
  const X = (u: number) => origin + u * scale, Y = (v: number) => floor - v * scale
  const arc = (from: number, to: number) => {
    const a = projectileAt(p, from), b = projectileAt(p, to)
    return `M${X(a.x)} ${Y(a.y)}Q${X((a.x + b.x) / 2)} ${Y(a.y + a.vy * (to - from) / 2)} ${X(b.x)} ${Y(b.y)}`
  }
  const px = X(x), py = Y(y), top = X(vx * projectileAt(p, 0).vy / g)
  const k = 45 / max(1, Math.hypot(vx, projectileAt(p, flight).vy))
  const vertical = vx === 0, peakHere = vy <= 0 && peak > 0 && (peak - height) * scale > 16
  const dots = compact ? 8 : 12, base = Y(height)
  const step = flight / dots, delta = range / dots, landed = t >= flight
  const visited = landed ? dots : Math.floor(t / step)
  const separated = range * scale > 155, space = Y(peak) > 174 && separated
  const ruler = min(131, Y(peak) - 52)
  const interval = step > 0 && step < .1 ? num(step * 1000) + ' ms' : num(step) + ' s'
  return <g>
    <Rail y={floor + 10} right={W - 18} />
    {space && visited > 0 && <g>
      <path d={`M${origin} ${ruler}h${x * scale}`} stroke={muted} strokeWidth="1.3" />
      <text x={W / 2} y={ruler - 16} textAnchor="middle">Δx = {delta < .01 ? num(delta * 1000) + ' mm' : num(delta) + ' m'}</text>
      {many(visited + 1, i => {
        const here = X(delta * i), yy = Y(projectileAt(p, step * i).y)
        return <g key={i}>
          <path d={`M${here} ${ruler + 4}V${yy - 6}`} stroke={muted} strokeDasharray="2 6" opacity=".46" />
          <circle cx={here} cy={ruler} r="3.1" fill={blue} />
        </g>
      })}
    </g>}
    {height * scale >= 4 && <g>
      <path d={`M${origin - 11} ${base}h-27V${floor + 9}h27Z`} fill={wash} stroke={muted} strokeWidth="1.6"/>
      {many(Math.floor((height * scale + 10) / 25), i => <path key={i}
        d={`M${origin - 35} ${base + 2 + i * 25}l21 21m-21 0l21 -21`} stroke={muted} opacity=".53" strokeWidth="1.55" />)}
      <path d={`M${origin - 42} ${base}h39`} stroke={ink} strokeWidth="4" />
      <circle cx={origin - 34} cy={base + 4} r="1.8" fill={muted} />
      <circle cx={origin - 15} cy={base + 4} r="1.8" fill={muted} />
    </g>}
    {flight > 0 && t > 0 && <g fill="none">
      <path {...spot('mv-trail', `${zh ? '已走的轨迹' : 'Path travelled'} · Δt = ${interval}`, 'line')} d={arc(0, t)} stroke={blue} strokeWidth="2.6" />
      {many(visited + 1, i => {
        const when = flight * i / dots, point = projectileAt(p, when), cx = X(point.x)
        return <g key={i}>
          {separated && !space && <path d={`M${cx} ${floor + 14}V${floor + 6}`} stroke={muted} strokeWidth="1.4" />}
          <circle cx={cx} cy={Y(point.y)} r="3.35" stroke={blue} fill={blue} strokeWidth="1.5" />
        </g>
      })}
    </g>}
    {peakHere && <g>
      <path d={`M${top} ${Y(peak) - 6}l8 -19 16 -2`} stroke={warm} strokeWidth="1.6" fill="none"/>
      <text {...spot('mv-apex', `${zh ? '最高点' : 'Apex'} · y = ${num(peak)} m, vᵧ = 0`)} x={top + 27} y={Y(peak) - 22} style={{ fill: warm }}>vᵧ = 0</text>
    </g>}
    {!vertical && <path d={`M${px} ${py}V${floor}`} stroke={muted} strokeDasharray="5 5" strokeWidth="1.4" />}
    <ellipse cx={px} cy={floor + 10} rx="11" ry="2.8" fill={ink} opacity=".13" />
    <g {...spot('mv-ball', `${zh ? '小球' : 'Ball'} · t = ${num(t)} s, x = ${num(x)} m, y = ${num(y)} m`)}>
      <Ball x={px} y={py} r={10.4} />
    </g>
    <Vector id="mv-vx" name={`vₓ = ${num(vx)} m/s`} x1={px} y1={py} x2={px + k * vx} y2={py} color={blue} width={3.4} />
    <Vector id="mv-vy" name={`vᵧ = ${num(vy)} m/s`} x1={px} y1={py} x2={px} y2={py - k * vy} color={warm} width={3.4} />
    {flight > 0 ? <text x={W - 20} y="28" textAnchor="end">{zh ? '每点间隔' : 'Time step'} {interval}</text>
      : <Mark x={W / 2} y={floor - 48} width={zh ? 158 : 235}>{zh ? '试着调高初始高度' : 'Raise the launch point'}</Mark>}
    {speed > 0 && <Aim x={26} y={77} angle={angle} />}
    {vertical || landed ? <text {...spot('mv-span', `${vertical ? 'h' : 'R'} = ${num(vertical ? height : range)} m`)} x="23" y={H - 18}>{vertical ? 'h' : zh ? '射程' : 'Range'} = {!vertical && range > 0 && range < .01 ? num(range * 1000) + ' mm' : num(vertical ? height : range) + ' m'}</text>
      : <text {...spot('mv-x', `x = ${num(x)} m`)} x="23" y={H - 18}>x = {num(x)} m</text>}
    {!vertical && <g transform={`translate(${W - 160} ${H - 24})`}>
      <Arrow x1={0} y1={0} x2={31} y2={0} color={blue} /><text {...spot('mv-vx-label', `vₓ = ${num(vx)} m/s`)} x="40" y="6">vₓ</text>
      <Arrow x1={94} y1={11} x2={94} y2={-15} color={warm} /><text {...spot('mv-vy-label', `vᵧ = ${num(vy)} m/s`)} x="108" y="6">vᵧ</text>
    </g>}
    {vertical && flight > 0 && vy <= 0 && <g>
      <path d={`M${origin + 38} ${Y(peak)}h12m-6 0V${floor}m-6 0h12`} stroke={muted} strokeWidth="1.6" fill="none"/>
      <text x={origin + 57} y={(Y(peak) + floor) / 2 + 6}>{num(peak)} m</text>
      {speed === 0 && <Drag control="time" cx={px} cy={py} value={(_, yy) => Math.sqrt(2 * max(0, yy - base) / (scale * g))} />}
    </g>}
  </g>
}

/** 钢丝螺旋。背面半圈先排完，再画前面半圈及其沿线高光。 */
function Coil({ start, end, y, n }: { start: number; end: number; y: number; n: number }) {
  const pitch = (end - start) / n, half = pitch / 2, rev = min(17, pitch * 0.84), h = n === 8 ? 18 : 20
  const loops = (front: boolean) => Array.from({ length: n }, (_, i) => {
    const x = pitch * i + (front ? half : 0), dy = front ? h : -h, bulge = front ? rev : -rev
    return `M${x} ${dy} C${x + bulge} ${dy} ${x + half + bulge} ${-dy} ${x + half} ${-dy}`
  }).join(' ')
  return <g transform={`translate(${start} ${y})`} fill="none">
    <path d={`M-20 0h8C-1 0 -12 ${-h} 0 ${-h} M${end - start} ${-h}C${end - start + 11} ${-h} ${end - start + 4} 0 ${end - start + 13} 0h11`} stroke={ink} strokeWidth="3.5" />
    <path d={loops(false)} stroke={muted} strokeWidth="3.2" />
    <path d={loops(true)} stroke={ink} strokeWidth="4.35" />
    <path d={loops(true)} stroke={paper} transform="translate(-.45 -.35)" opacity=".60" strokeWidth="1.05" />
  </g>
}

/** 猜反向位置时只留真实刻度和起点。不能先用 −A 替学生标出答案。 */
function SpringRuler({ x, cx, origin, unit, span, rail, size, zh, wide }: {
  x: number; cx: number; origin: number; unit: number; span: number; rail: number; size: number; zh: boolean; wide: boolean
}) {
  const mark = useContext(Position)
  const predicted = mark?.value ?? (mark?.phase === 'place' ? mark.axis.start : undefined)
  const row = rail + 44, chosen = predicted === undefined ? undefined : origin + unit * predicted
  return <g>
    <path d={`M${origin - span * unit} ${row}h${2 * span * unit}`} stroke={ink} strokeWidth={1.5} />
    {many(21, i => {
      const v = span * (i - 10) / 10, major = i % (wide || span === 1 ? 5 : 10) === 0
      return <g key={i} transform={`translate(${origin + unit * v} ${row})`}>
        <path d={major ? 'M0 -9V4' : 'M0 -5V1'} stroke={muted} strokeWidth={major ? 2 : 1.4} />
        {major && <text y={27} fill={i === 10 ? ink : muted} textAnchor="middle">{digits(v, 4).replace('-', '−')}{i === 20 && ' m'}</text>}
      </g>
    })}
    <text x={origin} y={row + 58} textAnchor="middle" fontSize={wide ? 18 : 17} fill={muted}>{zh ? '平衡位置' : 'Equilibrium'}</text>
    <path d={`M${cx} ${rail + 6}V${row - 9}`} stroke={blue} strokeWidth={2.4} strokeDasharray="4 4" />
    {chosen !== undefined && <g data-student-mark={predicted} {...spot('lab-my-mark', mark!.describe(predicted!))}>
      <g transform={`translate(${chosen} ${rail}) scale(${size})`}>
        <rect x={-43} y={-58} width={86} height={61} rx={8} fill={warm} fillOpacity=".065" stroke={paper} strokeWidth={5} strokeDasharray="7 5" />
        <rect x={-43} y={-58} width={86} height={61} rx={8} fill="none" stroke={warm} strokeWidth={2.8} strokeDasharray="7 5" />
      </g>
      <path d={`M${chosen} ${rail - 66}V${row - 5}`} stroke={warm} strokeWidth={2.25} strokeDasharray="5 4" />
      <path d={`M${chosen} ${rail + 7}l-5 -8h10Z`} fill={warm} />
      <text x={chosen} y={rail - 76} textAnchor="middle" fill={warm} fontWeight={620}>
        {mark?.value === undefined ? (zh ? '拖动' : 'Drag') : (zh ? '你标的' : 'Yours')}
      </text>
      {mark?.phase === 'done' && Math.abs(cx - chosen) > 8 &&
        <path d={`M${chosen} ${row - 25}v9m0-5H${cx}m0-4v9`} fill="none" stroke={warm} strokeWidth={2} />}
    </g>}
    {mark && !waitingForMark(mark) && <circle cx={origin + unit * x} cy={row} r={4.5} fill={blue} stroke={paper} strokeWidth={1.6} />}
    <PlaceOnAxis x={origin - span * unit - 38} y={rail - 107} width={2 * span * unit + 76} height={184} zero={origin} unit={unit} />
  </g>
}

function SpringFocus({ focus, p, t, w, cx, rail, zh }: {
  focus: string; p: SceneProps['p']; t: number; w: number; cx: number; rail: number; zh: boolean
}) {
  const { x, v, force, kinetic, potential, A, period } = springAt(p, t)
  const forceView = focus === 'force', motion = focus === 'v'
  const charge = focus === 'kinetic' || focus === 'potential'
  const value = motion ? v : forceView ? force : charge ? (focus === 'kinetic' ? kinetic : potential) : x
  const unit = motion ? 'm/s' : forceView ? 'N' : charge ? 'J' : 'm'
  const label = motion ? (zh ? '速度' : 'Velocity') : forceView ? (zh ? '回复力' : 'Force')
    : charge ? focus === 'kinetic' ? (zh ? '动能' : 'Kinetic energy') : (zh ? '弹性势能' : 'Spring energy') : (zh ? '位移' : 'Position')
  const color = forceView ? warm : blue, name = `${label} ${num(value)} ${unit}`
  const span = motion ? (v * period / (2 * PI * A)) : -x / A
  const length = Math.min(84, Math.max(0, w - cx - 17), Math.max(0, cx - 17))
  return <g {...spot('mv-spring-value', name)}>
    <text x={w / 2} y={31} fill={color} textAnchor="middle" fontSize={21} fontWeight={620}>{name}</text>
    {(motion || forceView) && <g transform={`translate(${cx} ${rail - 80})`}>
      <Vector id="mv-focus" name={name} x1={0} y1={0} x2={length * span} y2={0} width={3.7} color={color} />
      <circle r={3.2} fill={color} />
    </g>}
    {charge && <g transform={`translate(${w / 2 - 92} 48)`}>
      <path d="M0 0H184" stroke={line} strokeWidth={9} />
      {value > 1e-9 && <path d={`M0 0h${184 * value / (kinetic + potential)}`} stroke={blue} strokeWidth={9} />}
    </g>}
  </g>
}

function Spring({ p, t, zh, rulers, compact = false, uid, focus, paired, graph }: SceneProps) {
  const mark = useContext(Position)
  const { x, kinetic, potential, force, A } = springAt(p, t)
  if (paired || graph) focus = 'v'
  const w = compact ? 400 : 640, rail = focus ? (compact ? 207 : 160) : compact ? 183 : 148
  const span = mark?.axis.max ?? niceTop(rulers?.find(c => c.key === 'amplitude')?.max ?? 1.2 * A)
  const origin = compact ? 242 : 368, unit = (compact ? 101 : 191) / span, cx = origin + unit * x
  // 每一组实验内，箭长正比于回复力；拉到最大时，箭头不会越过平衡线。
  const f = cx + force * unit / (p.stiffness ?? 16), size = compact ? .86 : 1, y = rail - 27 * size
  const gap = max(0, 34 - unit * A)
  return <g>
    <Rail right={w - 18} y={rail} />
    <g transform={`translate(30 ${rail})`}>
      <path d="M-18 0V-97L1 -96V0Z" fill={line} opacity=".5" />
      {many(9, i => <path key={i} d={`M-15 ${-4 - 10 * i}l13 -11`} stroke={muted} strokeWidth="1.45" />)}
      <path d="M0 0V-96M-16 -96H3" stroke={ink} strokeWidth="3.3" />
    </g>
    <path {...spot('mv-equilibrium', zh ? '平衡位置 x = 0' : 'Equilibrium x = 0', 'line')} d={`M${origin} 41V${rail + 27}`} stroke={muted} strokeDasharray="5 5" strokeWidth="1.6" />
    {!focus && <><path d={`M${origin - unit * A} ${rail + 15}h${2 * unit * A}`} stroke={blue} strokeWidth="2" />
    {[-1, 0, 1].map(i => <g key={i} transform={`translate(${origin + unit * A * i} ${rail + 15})`}>
      <path d="M0 -5V7" stroke={ink} strokeWidth="1.8" />
      <text {...spot(`mv-end-${i}`, `x = ${num(A * i)} m`)} x={gap * i} y="29" textAnchor="middle">{i === 0 ? '0' : i < 0 ? '−A' : '+A'}</text>
    </g>)}</>}
    <ellipse cx={cx} cy={rail} rx={40 * size} ry="4" fill={ink} opacity=".13" />
    <g {...spot('mv-coil', `${zh ? '弹簧' : 'Spring'} · k = ${p.stiffness ?? 16} N/m, x = ${num(x)} m`)}>
      <Coil start={49} end={cx - 39 * size - 17} y={y} n={compact ? 8 : 12} />
    </g>
    <path d={`M30 ${y - 7}c15 0 15 14 0 14Z`} fill={paper} stroke={ink} strokeWidth="2.7" />
    <path d={`M30 ${y}h12`} stroke={ink} strokeWidth="3" />
    <g {...spot('mv-block', `${zh ? '木块' : 'Block'} · m = ${p.mass ?? 1} kg, x = ${num(x)} m, t = ${num(t)} s`)} transform={`translate(${cx} ${rail})`}>
      <Skin name="physics/block" x={-39 * size} y={-55 * size} w={79 * size} h={55 * size}>
        <Block size={size} />
      </Skin>
    </g>
    <path d={`M${cx} ${rail + 5}l-5 -8h10Z`} fill={blue} />
    {paired ? <g>
      <text x={w / 2} y={66} fontSize={31} fontWeight="600" textAnchor="middle" {...spot('spring-paired-x', `x = ${num(x)} m`)}>{`x = ${num(x)} m`}</text>
      <path d={`M${origin} ${rail+49}H${cx}`} stroke={teal} strokeWidth={6} />
      <text x={origin} y={rail+91} textAnchor="middle" fontSize={27}>0</text>
    </g> : focus ? <>
      <SpringRuler span={span} x={x} cx={cx} origin={origin} unit={unit} rail={rail} size={size} zh={zh} wide={!compact} />
      {!mark && !graph && <SpringFocus {...{ focus, p, t, w, cx, rail, zh }} />}
    </> : <>
    <g transform={`translate(0 ${rail - 83})`}>
      <Vector id="mv-force" name={`${zh ? '回复力' : 'Restoring force'} F = ${num(force)} N`} x1={cx} y1={0} x2={f} y2={0} width={4} color={warm} />
      <circle cx={cx} r="3.6" fill={warm} />
      <text {...spot('mv-force-label', `F = ${num(force)} N`)} x={(cx + f) / 2} y="-13" textAnchor="middle" style={{ fill: warm }} fontStyle="italic">{abs(force) < 1e-9 ? 'F = 0' : 'F'}</text>
    </g>
    <Mark x={compact ? 200 : 320} y={compact ? 267 : 219} width={zh ? 107 : 153}>{zh ? '拉开后松手' : 'Pull and release'}</Mark>
    <Energy {...{ kinetic, total: kinetic + potential, zh, compact, uid }} />
    </>}
    {!mark && <Drag cx={cx} cy={y} r={35} control="amplitude" at={xx => xx < origin ? 'opposite' : 'release'} value={xx => abs(xx - origin) / unit} />}
  </g>
}

function Collision({ p, t, zh, compact = false, uid }: SceneProps) {
  const { v1, v2, hit, u, x1, x2, initial, kinetic } = collisionAt(p, t)
  const w = compact ? 400 : 640, rail = compact ? 208 : 168, size = compact ? .78 : 1
  const half = BUMPER * size, scale = (w - 4 * half - 48) / 6
  const contact = 22 + 2 * half + scale * 2
  const a = contact - half + x1 * scale, b = contact + half + x2 * scale
  return <g>
    <Mark x={compact ? 86 : 108} y={33} width={zh ? 78 : 139}>
      {t < hit ? (zh ? '碰撞前' : 'Before impact') : (zh ? '碰撞后' : 'After impact')}
    </Mark>
    <text data-detail="" x={w - 20} y="33" textAnchor="end">{zh ? '碰撞时刻' : 'Impact at'} {num(hit)} s</text>
    <Rail right={w - 15} y={rail} />
    <path {...spot('mv-impact', `${zh ? '碰撞时刻' : 'Impact'} t = ${num(hit)} s`, 'line')} d={`M${contact} 53V${rail + 18}`} stroke={muted} strokeDasharray="4 5" strokeWidth="1.6" />
    <path d={`M${contact - 5} ${rail + 20}l5 -8 5 8Z`} fill={warm} />
    <g {...spot('mv-a', `${zh ? '甲车' : 'Cart A'} · m₁ = ${p.mass1 ?? 1} kg, v₁ = ${num(v1)} m/s`)}>
      <Cart x={a} y={rail} roll={x1 * scale} color={blue} name={zh ? '甲' : 'A'} size={size} />
    </g>
    <g {...spot('mv-b', `${zh ? '乙车' : 'Cart B'} · m₂ = ${p.mass2 ?? 1.5} kg, v₂ = ${num(v2)} m/s`)}>
      <Cart x={b} y={rail} roll={x2 * scale} color={teal} name={zh ? '乙' : 'B'} size={size} />
    </g>
    <Vector id="mv-v1" name={`v₁ = ${num(v1)} m/s`} x1={a} y1={rail - 70} x2={a + 28 * v1 / u} y2={rail - 70} width={3.8} color={blue} />
    <Vector id="mv-v2" name={`v₂ = ${num(v2)} m/s`} x1={b} y1={rail - 94} x2={b + 28 * v2 / u} y2={rail - 94} width={3.8} color={teal} />
    <text data-detail="" {...spot('mv-v1-label', `v₁ = ${num(v1)} m/s`)} x={max(51, min(a, (a + b) / 2 - 53))} y={rail + 46} textAnchor="middle" style={{ fill: blue }}>{num(v1)} m/s</text>
    <text data-detail="" {...spot('mv-v2-label', `v₂ = ${num(v2)} m/s`)} x={min(w - 51, max(b, (a + b) / 2 + 53))} y={rail + 46} textAnchor="middle" style={{ fill: teal }}>{num(v2)} m/s</text>
    <g data-detail=""><Energy {...{ kinetic, total: initial, collision: true, zh, compact, uid }} /></g>
    {t <= hit && <Drag cx={a} cy={rail - 23} control="time" r={31} value={xx => min(hit, hit + (xx - contact + half) / (scale * u))} />}
    {t >= hit && <Drag cx={b} cy={rail - 23} control="time" r={31} value={xx => max(hit, hit + (xx - contact - half) / (scale * v2))} />}
  </g>
}

function Motion({ p, t, zh, compact }: SceneProps) {
  const span = motionSpan(p), intervals = span > 600 ? 3 : 6
  const end = motionAt(p, span), { x, v, v0, turn } = motionAt(p, t)
  const atStop = turn > 0 && Math.abs(t - turn) <= 1e-10
  const w = compact ? 400 : 640, rail = compact ? 107 : 88
  const extreme = turn > 0 && turn < span ? motionAt(p, turn).x : 0
  const lo = min(0, end.x, extreme), hi = max(0, end.x, extreme)
  const X = (s: number) => w / 2 + (w - 128) * (s - (lo + hi) / 2) / max(hi - lo, 1)
  const vmax = max(1, abs(v0), abs(end.v))
  const zero = compact ? 267 : 218, top = compact ? 86 : 55
  const T = (s: number) => 62 + s * (w - 105) / span, V = (u: number) => zero - u * top / vmax
  const edge = min(t, max(0, turn))
  const fill = (from: number, to: number) => {
    const a = motionAt(p, from).v, b = motionAt(p, to).v
    const color = a + b > 0 ? blue : warm
    return <g>
      <path d={`M${T(from)} ${zero}V${V(a)}L${T(to)} ${V(b)}V${zero}Z`} fill={color} opacity=".23" />
      {T(to) - T(from) > 47 && abs(V((a + b) / 2) - zero) > 22 &&
        <text x={T((from + to) / 2)} y={V((a + b) / 4) + 6} fontWeight="bold" textAnchor="middle" style={{ fill: color }}>{a + b > 0 ? '+' : '−'}</text>}
    </g>
  }
  return <g>
    <Rail y={rail} right={w - 18} />
    <text data-detail={atStop ? undefined : ''} x={w / 2} y={23} textAnchor="middle" fontWeight={600}>
      {atStop && `t = ${num(t)} s　`}x = {num(x)} m</text>
    <path d={`M${X(0)} 25V${rail + 14}`} stroke={muted} strokeDasharray="4 5" strokeWidth="1.6" />
    <text x={X(0)} y={rail + 31} textAnchor="middle">0 m</text>
    {abs(X(extreme) - X(0)) > 62 && <g>
      <path d={`M${X(extreme)} ${rail}v14`} stroke={warm} strokeWidth="2" />
      <text {...spot('mv-turn', `${zh ? '速度为零' : 'Zero speed'} · x = ${num(extreme)} m, t = ${num(turn)} s`)} x={X(extreme)} y={rail + 31} textAnchor="middle" style={{ fill: warm }}>v = 0</text>
    </g>}
    <g {...spot('mv-cart', `${zh ? '小车' : 'Cart'} · x = ${num(x)} m, v = ${num(v)} m/s`)}>
      <Cart x={X(x)} y={rail} roll={X(x) - X(0)} name="x" color={blue} />
    </g>
    <Vector id="mv-velocity" name={`v = ${num(v)} m/s`} x1={X(x)} y1={rail - 68} x2={X(x) + 48 * v / vmax} y2={rail - 68} color={v < 0 ? warm : blue} width={3.6} />
    <text x="16" y={V(vmax) - 18}>v (m/s)</text>
    <text x={w - 21} y={V(vmax) - 18} textAnchor="end">{zh ? '带符号面积 = 位移' : 'Signed area = displacement'}</text>
    {Array.from({ length: intervals + 1 }, (_, i) => i * span / intervals).map(i => <g key={i}><path d={`M${T(i)} ${V(vmax)}V${V(-vmax)}`} stroke={line} />
      <text x={T(i)} y={V(-vmax) + 30} textAnchor="middle">{digits(i, 4)}</text></g>)}
    {[vmax, 0, -vmax].map(u => <g key={u}>
      <path d={`M62 ${V(u)}H${T(span)}`} stroke={u ? line : muted} strokeWidth={u ? 1 : 1.8} />
      <text x="53" y={V(u) + 6} textAnchor="end">{num(u)}</text>
    </g>)}
    <text x={w - 15} y={V(-vmax) + 30} textAnchor="end">s</text>
    {fill(0, edge)}{fill(edge, t)}
    <path {...spot('mv-velocity-graph', `v₀ = ${v0} m/s, a = ${end.a} m/s²`, 'line')} d={`M62 ${V(v0)}L${T(atStop ? t : span)} ${V(atStop ? 0 : end.v)}`} stroke={muted} strokeDasharray="5 6" strokeWidth="1.8" />
    <path d={`M62 ${V(v0)}L${T(t)} ${V(v)}`} stroke={blue} strokeWidth="3" />
    <path d={`M${T(t)} ${V(v)}V${zero}`} stroke={warm} strokeWidth="1.7" />
    <circle {...spot('mv-now', `t = ${num(t)} s, v = ${num(v)} m/s`)} cx={T(t)} cy={V(v)} r="6.5" fill={warm} stroke={paper} strokeWidth="2" />
    <Drag control="time" cx={T(t)} cy={V(v)} value={xx => (xx - 62) * span / (w - 105)} />
  </g>
}

export function MechanicsScene(props: SceneProps): ReactNode {
  switch (props.name) {
    case 'projectile': return props.focus || props.reference || props.graph ? <Flight {...props} aim={<Aim x={26} y={77} angle={props.p.angle!} />} /> : <Projectile {...props} />
    case 'motion': return <Motion {...props} />
    case 'incline': return <Incline {...props} />
    case 'spring': return <Spring {...props} />
    case 'collision': return <Collision {...props} />
    case 'pendulum': return <Pendulum {...props} />
    case 'circular': return <Circular {...props} />
    case 'pulley': return <Pulley {...props} />
    default: return null
  }
}
