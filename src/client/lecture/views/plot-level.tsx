/** 水箱和水位曲线共用纵轴。坐标、点和水面只从这一张图的函数取值，不另拟一个规律。 */
import type { KeyboardEvent, ReactNode, RefObject } from 'react'

import type { Beat } from '../../../model/lecture/order.js'
import { plotKnots } from '../../../model/lecture/expr.js'
import { layoutPlot, plotNumber } from '../../../model/lecture/layout.js'
import type { PlotLayout } from '../../../model/lecture/layout.js'
import type { CurveAction, PlotAction, PointAction } from '../../../model/lecture/types.js'
import { spot } from '../circle/spots.js'
import type { At } from '../fold.js'
import { useLocale } from '../text.js'
import { follow } from './drag.js'

interface Units { readonly time: string; readonly length: string }
const units: Record<string, string> = {
  秒: 's', 毫秒: 'ms', 分: 'min', 分钟: 'min', 小时: 'h', 时: 'h', 天: 'd', sec: 's', hour: 'h',
  米: 'm', 厘米: 'cm', 毫米: 'mm', 分米: 'dm',
}
const unit = (s: string): string => units[s] ?? s
const clean = (s = ''): string => s.normalize('NFKC').trim().toLowerCase()

function sameScale(label: string | undefined, length: string): boolean {
  const explicit = /(?:水位|液位|水深|water level)\s*[(\[/]\s*(毫米|厘米|分米|米|mm|cm|dm|m)\s*(?:[)\]]|$)/.exec(clean(label))?.[1]
  return !explicit || unit(explicit) === length
}

/** “水”“温度”“水位变化率”、没有单位、相对水位等仍用普通函数图。 */
function match(action: PlotAction): Units | undefined {
  const what = clean(action.label) + ' ' + clean(action.yLabel)
  if (action.xMin < 0 || !/水箱|水槽|水罐|水池|进水|放水|注水|排水|蓄水|\btank\b|inflow|outflow/.test(what)) return
  if (/相对|变化量|偏差|误差|水位差|变化率|增量|deviation|relative|rate of|difference/.test(what)) return
  const time = /^(?:时间|时刻|经过时间|time|elapsed time|t)\s*(?:t\s*)?[(\[/\s]\s*(毫秒|秒|分钟?|小时|时|天|s|ms|sec|min|hour|h|d)\s*[)\]]?$/.exec(clean(action.xLabel))?.[1]
  const length = /^(?:(?:蓄?水箱|水池|水槽|水罐|储水罐|tank)\s*)?(?:水位|水面高度|液位|水深|water (?:level|height|depth)|height of water)\s*(?:h\s*)?[(\[/\s]\s*(毫米|厘米|分米|米|mm|cm|dm|m)\s*[)\]]?$/.exec(clean(action.yLabel))?.[1]
  if (time && length && sameScale(action.label, unit(length))) return { time: unit(time), length: unit(length) }
}

export function withTank(action: PlotAction, width: number, others: string[], asked: boolean, heights: number[], marked: number[]): { plot: PlotLayout; level?: Units } {
  const level = match(action)
  const normal = () => ({ plot: layoutPlot(action, width, others, asked, heights, marked) })
  if (!level) return normal()
  // 显示真零点，水柱不会因纵轴截断而看似干涸。容器上沿不是题设容量。
  const plot = layoutPlot(action, width, others, asked, [0, ...heights], marked)
  const zero = plot.toY(0)
  if (!plot.points.every(p => p && p.y <= zero) || zero - plot.frame.top < 70) return normal()
  const room = Math.min(76, Math.max(54, Math.round(plot.width * 0.17)))
  const { left, right } = plot.frame
  if (right - left - room < 136) return normal()
  const narrow = (x: number): number => x - room * ((x - left) / (right - left))
  // 分段从非零时刻开始时，起点不能靠猜。尤其是回调那一秒。
  const ticks = [action.xMin, action.xMax]
  for (const t of plot.xTicks) {
    if (ticks.every(k => Math.abs(narrow(plot.toX(t)) - narrow(plot.toX(k))) > 10 + 3.6 * (String(k).length + String(t).length))) ticks.push(t)
  }
  const line = (points: PlotLayout['points']) => points.map(p => p && ({ x: narrow(p.x), y: p.y }))
  return { level, plot: {
    ...plot, xTicks: ticks.sort((a, b) => a - b), frame: { ...plot.frame, right: right - room }, toX: x => narrow(plot.toX(x)),
    points: line(plot.points), extra: plot.extra.map(c => ({ fn: c.fn, points: line(c.points) })),
  } }
}

/** 导师写出四舍五入的纵坐标时，该点仍能沿原曲线走；不挪动独立标出的参照点。 */
export function onLevel(plot: PlotLayout, move: At<PointAction>): At<PointAction> {
  const { x, y, label } = move.action
  if (y === undefined || /猜|参考|假设|若|预[测计]|guess|reference/i.test(label ?? '')) return move
  const exact = plot.fn(x)
  const digits = String(y).split('.')[1]?.length
  if (exact !== y && (!digits || Number(exact.toFixed(digits)) !== y)) return move
  return { ...move, action: { ...move.action, y: undefined } }
}

const compact = (n: number): string => {
  if (n !== 0 && (Math.abs(n) < 0.01 || Math.abs(n) >= 10000)) return n.toExponential(1)
  return String(Number(n.toFixed(Math.abs(n) < 100 ? 2 : 1)))
}
const comparison = (label = '', length: string): boolean =>
  sameScale(label, length) &&
  /水位|液位|水深|不(?:拧|关|调|改|变|回)|若仍|保持原|照旧|[调拧]回|water level|unchanged|without adjustment/i.test(label) &&
  !/偏差|误差|差值|变化率|速度|斜率|导数|slope|rate|error/i.test(label)

const reference = (curves: readonly At<CurveAction>[], level: Units): number => curves.findLastIndex(c => comparison(c.action.label, level.length))

/** 笔尖停在实际采样点上。分段函数还有额外折点，不能假定每两个点等距。 */
export function tracingTime(plot: PlotLayout, action: PlotAction, drawn: number, overlay: number, count: number): number | undefined {
  if (drawn === 1 && overlay === 1) return
  const points = drawn < 1 ? plot.points : plot.extra[count - 1]?.points
  const tip = points?.[Math.ceil(points.length * (drawn < 1 ? drawn : overlay)) - 1]
  const { left, right } = plot.frame
  return tip ? action.xMin + (tip.x - left) * plot.xSpan / (right - left) : action.xMin
}

/** 只比较起点与眼前的量，不推测阀门动作、终值或未来走势。 */
export function levelHint(zh: boolean, plot: PlotLayout, action: PlotAction, curves: readonly At<CurveAction>[], x: number, level: Units): string {
  const ref = reference(curves, level)
  const baseline = plot.extra[ref]?.fn
  if (baseline && /不(?:拧|调|改|变|回)|照旧|unchanged|without adjustment/i.test(curves[ref]?.action.label ?? '') && x > action.xMin && /[拧调]回|调节|调[小大]|adjust/i.test(action.label ?? '')) {
    const now = plot.fn(x) - plot.fn(action.xMin)
    const old = baseline(x) - baseline(action.xMin)
    const start = `${plotNumber(action.xMin)} ${level.time}`
    if (now * old < 0 && baseline(x) >= 0) {
      if (zh) return `比起 ${start}，调节后水位${now < 0 ? '降' : '升'}了，不调则${old > 0 ? '升' : '降'}了。`
      return `Since ${start}: ${now < 0 ? 'lower' : 'higher'} after adjustment, ${old > 0 ? 'higher' : 'lower'} without it.`
    }
  }
  return zh ? '左右拖动，看同一时刻的水位' : 'Drag across to read the water level'
}

interface Props {
  readonly plot: PlotLayout
  readonly level: Units
  readonly action: PlotAction
  readonly curves: readonly At<CurveAction>[]
  readonly svg: RefObject<SVGSVGElement | null>
  readonly x: number
  readonly linked: boolean
  readonly live: boolean
  readonly stops: readonly number[]
  readonly seek: (x: number) => void
  readonly overlayProgress: number
}

export function Tank({ plot, action, level, svg, x, linked, curves, live, stops, seek, overlayProgress }: Props): ReactNode {
  const zh = useLocale() === 'zh'
  const { frame, width, toX, toY, xSpan } = plot
  const { xMin, xMax } = action
  const h = plot.fn(x)
  if (!Number.isFinite(h) || h < 0 || h > plot.yMax) return null
  const px = toX(x), surface = toY(h), bottom = toY(0), left = frame.right + 13, right = width - 9, center = (left + right) / 2
  const t = `${plotNumber(x, xSpan)} ${level.time}`
  const name = `${t} · ${zh ? '水位' : 'Water level'} ${plotNumber(h)} ${level.length}`
  const read = (value: number, y: number, ink: string): ReactNode => (
    <text x={center} y={y} textAnchor="middle" style={{ fontSize: 12.5, fontWeight: 650, fontVariantNumeric: 'tabular-nums', fill: ink, stroke: 'var(--dt2-raised)', strokeWidth: 3, paintOrder: 'stroke' }}>{compact(value)}</text>
  )
  const other = reference(curves, level)
  const alternate = plot.extra[other]?.fn(x)
  const compared = alternate !== undefined && alternate >= 0 && alternate <= plot.yMax && (other < curves.length - 1 || overlayProgress > 0)
  const altY = compared ? toY(alternate) : undefined
  const lower = altY !== undefined && surface > altY && surface + 20 < bottom
  const anchors = [...stops, ...plotKnots(action), ...plot.xTicks]
  const move = (next: number, tolerance: number): void => {
    const close = anchors.reduce((a, b) => Math.abs(next - b) < Math.abs(next - a) ? b : a, xMin)
    const at = Math.abs(next - close) < tolerance ? close : next
    seek(Math.max(xMin, Math.min(xMax, at)))
  }
  const keys = (event: KeyboardEvent): void => {
    const dir = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (!dir && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    event.stopPropagation()
    if (!dir) return seek(event.key === 'Home' ? xMin : xMax)
    const next = x + dir * xSpan / (event.shiftKey ? 10 : 100)
    move(anchors.reduce((best, v) => dir * (v - x) > 1e-10 * xSpan && dir * (v - best) < 0 ? v : best, next), 0)
  }

  return (
    <g data-level-time={x} data-level-height={h}>
      <g pointerEvents="none" {...spot('level', name)}>
        <path fill="none" stroke="var(--dt2-accent)" strokeOpacity=".6" strokeDasharray="3 4" d={`M${left} ${surface}H${px}V${frame.bottom}`} />
        {!linked && <circle cx={px} cy={surface} r="5.5" stroke="var(--dt2-raised)" strokeWidth="2" fill="var(--dt2-accent)" />}
        <text x={width - 10} y={17} textAnchor="end" style={{ fontWeight: 600, fill: 'var(--dt2-accent-ink)', fontVariantNumeric: 'tabular-nums' }}>t = {t}</text>
        <rect data-water="" x={left} y={surface} width={right - left} height={bottom - surface} fill="var(--dt2-accent)" opacity=".23" />
        <path d={`M${left + 5} ${surface}V${bottom}M${right - 5} ${surface}V${bottom}`} stroke="var(--dt2-accent)" strokeOpacity=".16" strokeWidth="5" />
        <path d={`M${left} ${surface}H${right}`} stroke="var(--dt2-accent)" strokeWidth="2.5" />
        <path d={`M${left - 3} ${frame.top}h3V${bottom}H${right}V${frame.top}h3`} fill="none" stroke="var(--dt2-text)" strokeOpacity=".75" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        {plot.yTicks.filter(v => v > 0).map(v => <path key={v} d={`M${right} ${toY(v)}h-5`} stroke="var(--dt2-text)" strokeOpacity=".55" />)}
        {read(h, lower ? surface + 16 : surface - 6, 'var(--dt2-accent-ink)')}
        <text className="dt2-wb-tick" x={center} y={bottom + 18} textAnchor="middle">{level.length}</text>
      </g>
      {altY !== undefined && alternate !== undefined && <g className={`dt2-tone-${(other % 3) + 1}`} pointerEvents="none" data-reference-height={alternate}
        {...spot('level-alt', `${t} · ${curves[other]!.action.label} ${plotNumber(alternate)} ${level.length}`)}>
        <path d={`M${px} ${altY}H${right}M${px} ${altY}V${surface}`} stroke="var(--n)" strokeWidth="1.6" strokeDasharray="5 4" fill="none" />
        <circle cx={px} cy={altY} r="4" stroke="var(--n)" strokeWidth="2" fill="var(--dt2-raised)" />
        {Math.abs(altY - surface) > 18 && read(alternate, altY - 6, 'var(--n)')}
      </g>}
      {live && <rect x={frame.left} y={frame.top} width={frame.right - frame.left} height={frame.bottom - frame.top} fill="transparent"
        style={{ cursor: 'ew-resize', touchAction: 'pan-y' }} role="slider" tabIndex={0} aria-label={zh ? '左右拖动，读这一刻的水位' : 'Drag across to read the water level'}
        aria-valuemin={xMin} aria-valuemax={xMax} aria-valuenow={x} aria-valuetext={compared ? `${name} · ${curves[other]!.action.label} ${plotNumber(alternate)} ${level.length}` : name} onKeyDown={keys}
        onPointerDown={event => follow(event, svg, p => {
          const raw = xMin + (p.x * width - frame.left) / (frame.right - frame.left) * xSpan
          move(xMin + Math.round((raw - xMin) * 500 / xSpan) * xSpan / 500, 2 * xSpan / (frame.right - frame.left))
        }, true)} />}
    </g>
  )
}

/** The first note can state the tank's two levels before a freehand
 * prediction. Use only those givens. Never sample the next curve here. */
export function LevelSetup({beat}:{beat:Beat}){
  const zh=useLocale()==='zh'
  const next=beat.segment.steps[beat.index+1]?.do
  if(next?.type!=='plot'||!next.guess||beat.step.do?.type!=='write')return null
  const scale=match(next)
  if(!scale)return null
  const note=clean(beat.step.do.text).replace(/[*_$]/g,'')
  if(!/水位|液位|water level/.test(note))return null
  const rows=[...note.matchAll(/(?:^|\n)\s*[-•]?\s*(原来|初始|调[整大高小低](?:进水|出水|水量|进水量|流量)?后|最后|最终|初值|终值|initial|final|target|new steady)[^:\n\d]{0,9}[:=]?\s*(\d+(?:\.\d+)?)\s*(毫米|厘米|分米|米|mm|cm|dm|m)\s*(?=\n|$)/gi)]
  if(rows.length!==2||rows.some(r=>unit(r[3]!)!==scale.length))return null
  const first=/^(?:原来|初始|初值|initial)$/i
  if(!first.test(rows[0]![1]!)||first.test(rows[1]![1]!))return null
  const low=Number(rows[0]![2]),last=Number(rows[1]![2])
  const max=Math.max(low,last)
  if(!Number.isFinite(max)||max<=0||low===last)return null
  const surface=99-73*low/max,mark=99-73*last/max
  if(Math.abs(mark-surface)<6)return null
  const name=(zh?'水箱初始水位 ':'Starting level ')+low+' '+scale.length
  const goal=(zh?'最终水位 ':'Final level ')+last+' '+scale.length
  return <svg viewBox="0 0 268 114" width="268" role="img" aria-label={name+' · '+goal}
      style={{display:'block',width:'100%',maxWidth:288,margin:'0 auto 8px',fontSize:13,fill:'currentColor'}}>
    <g {...spot('initial-level',name)}>
      <path d={'M66 '+surface+'H173V99H66Z'} fill="var(--dt2-accent)" opacity=".16"/>
      <path d={'M66 '+surface+'H173'} stroke="var(--dt2-accent)" strokeWidth="2"/>
      <text fill="var(--dt2-accent)" textAnchor="end" x="59" y={surface+4}>{zh?'开始':'Start'}</text>
    </g>
    <g {...spot('target-level',goal)}>
      <path d={'M66 '+mark+'H187'} stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 3"/>
      <text x="191" y={mark+4}>{zh?'最终':'Final'}</text>
    </g>
    <path d="M66 10V99H173V10" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
    <path d="M58 104H181" stroke="currentColor" strokeOpacity=".24" strokeWidth="3"/>
  </svg>
}
