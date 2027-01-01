import { factor, freq, length, num, say, scaled, seconds, yValue } from '../../../model/lecture/chalk/wave-units.js'
import { band, chart, diamond, drag, hint, hot, line, row, sub, type Shared } from './wave-ui.js'

/** Deliberately independent of the computed geometry: only the given inputs and a movable marker. */
export function Estimate({d}:{d:Shared}){
  const {field:n,reading:r,zh,w,predict,guess,extent}=d,z=say(zh)
  const h=164,cy=77,radius=59,left=56,right=w-16
  const span=extent/factor(n.unit)
  const mx=n.local?left+(right-left)*n.at/n.end:left+(right-left)*(n.point.x-n.from)/(n.to-n.from)
  const portion=guess===undefined ? .5 :(guess/span+1)/2
  const my=cy+radius-2*radius*portion
  const meter=z('在刻度上猜一个值','Place a prediction on the scale')
  const move=predict?(t:number)=>predict(+(span*(t*2-1)).toPrecision(7)):undefined
  const value=guess===undefined?z('还没选','Unset'):yValue(guess*factor(n.unit),n.unit,zh)
  return <div>
    {n.sources.map(s=>{
      const p=s.part
      const frequency=typeof p.omega==='number'?scaled(p.omega,'rad/s'):
        typeof p.period==='number'?z('周期 ','Period ')+seconds(p.period):
          typeof p.frequency==='number'||typeof p.hz==='number'?freq(s.hz):''
      const spatial=typeof p.wavelength==='number'||typeof p.lambda==='number'?`λ = ${length(s.wavelength)}`:
        typeof p.k==='number'?`k = ${num(p.k)} rad/m`:''
      const speed=p.speed!==undefined||n.medium?.speed!==undefined?scaled(s.speed,'m/s'):''
      const text=[yValue(s.amplitude,n.unit,zh),frequency,spatial,speed,s.form+' · '+num(s.phase)+'°']
      if(s.origin)text.push(`x₀ = ${length(s.origin)}`)
      return <div key={s.id} data-chalk-id={s.id} style={{...row,gap:7,marginBottom:3}}>
        <b>{s.id} {s.sign===1?'→':s.sign===-1?'←':''}</b>
        <span>{text.filter(Boolean).join(' · ')}</span>
      </div>
    })}
    <svg width={w} height={h} style={chart} {...band(meter,value,portion,move,120,true)}>
      <path fill="none" stroke={line} strokeWidth="1.3"
        d={`M${left} ${cy-radius-5}V${cy+radius+5}M${left} ${cy}H${right}`}/>
      <path fill="none" stroke={line} strokeDasharray="4 3"
        d={`M${left} ${cy-radius}H${right}M${left} ${cy+radius}H${right}`}/>
      <g fontSize="12" fill={sub} textAnchor="end">
        <text x={left-7} y={cy-radius+4}>{num(span,4)}</text>
        <text x={left-7} y={cy+4}>0</text>
        <text x={left-7} y={cy+radius+4}>{num(-span,4)}</text>
        <text x={left} y={h-4} textAnchor="start">{n.local?'t':'x'} = {n.local?seconds(n.start):length(n.from)}</text>
        <text x={right} y={h-4}>{n.local?seconds(n.start+n.duration):length(n.to)}</text>
      </g>
      <path d={`M${mx} ${cy-radius-5}V${cy+radius+5}`} stroke={hot} strokeWidth="1.5" strokeDasharray="3 3"/>
      {guess!==undefined&&<g>
        <path d={`M${left} ${my}H${mx}`} stroke={hot} strokeDasharray="4 3"/>
        {diamond(mx,my,hot,7)}
      </g>}
      <rect width={w} height={h} fill="transparent" {...drag(cy+radius,cy-radius,move,true)}/>
    </svg>
    <div style={row}>
      <span style={hint}>{n.local?'':`x = ${length(n.point.x)} · `}t = {seconds(r.t)}</span>
      {move&&<span style={{color:hot}}>{guess===undefined?z('上下拖动，或用 ↑ ↓','Drag vertically or use ↑ ↓'):z('你的预测 ','Prediction ')+value}</span>}
    </div>
  </div>
}
