import { useState } from 'react'
import { beatNear, envelopeAt } from '../../../model/lecture/chalk/wave-solve.js'
import { seek } from '../../../model/lecture/chalk/wave-edits.js'
import { clamp, freq, num, say, seconds, yValue } from '../../../model/lecture/chalk/wave-units.js'
import { apart, arrow, band, blue, chart, drag, ghost, green, hint, hot, ink, line, paper, row, rule, styleOf, sub, type Shared } from './wave-ui.js'

/** The sum is a vector polygon. Its vertical projection is the actual instantaneous value. */
export function Phases({d}:{d:Shared}){
  const {field:n,reading:r,zh,w,extent}=d,z=say(zh)
  const h=w<270?158:185,radius=(h-42)/2,cx=w>=290?radius+18:w/2,cy=h/2
  const scale=radius/extent
  let a=cx,b=cy
  const terms=r.waves.map(({source,u,y},i)=>{
    const x=a,y0=b
    a+=scale*u
    b-=scale*y
    const angle=Math.atan2(-y,u)*180/Math.PI
    return {x,y0,id:source.id,right:a,bottom:b,angle,tone:styleOf(i),amplitude:source.amplitude}
  })
  // The return arrow can disappear behind the tip at a beat minimum. Keep both
  // exact end points and put the arrowheads inside the collinear segments.
  const straight=terms.length===2&&terms.every(t=>t.amplitude*scale>12)&&
    Math.abs(Math.sin((terms[1]!.angle-terms[0]!.angle)*Math.PI/180))<.18
  const legend=w>=290&&r.waves.length<=4&&r.waves.every(c=>c.source.id.length<=5)
  const side=legend?cx+radius+18:w-10
  return <div style={{minWidth:0}}>
    <div style={apart}>
      <b style={{fontWeight:580}}>{z('把相位箭头首尾相接','Add the phase vectors')}</b>
      <span style={hint}>{z('无声','Silent')}</span>
    </div>
    <svg width={w} height={h} style={chart} role="img" aria-label={z('末端的高度就是时间图中的值。','The height of the tip is the time trace value.')}>
      <circle cx={cx} cy={cy} r={radius} stroke={line} fill={blue} fillOpacity=".023"/>
      <path d={`M${cx-radius-7} ${cy}h${2*radius+14}M${cx} ${cy-radius-8}v${2*radius+16}`}
        fill="none" stroke={line} strokeWidth="1.3"/>
      <path d={`M${a} ${b}H${side-4}V${cy}`} stroke={hot} fill="none" strokeDasharray="2 3" strokeWidth="1.5"/>
      {terms.map((e,i)=><g key={e.id} data-chalk-id={e.id}>
        <line x1={e.x} y1={e.y0} x2={e.right} y2={e.bottom} stroke={e.tone.color}
          strokeWidth={n.selected.id===e.id?2.4:1.7} strokeDasharray={e.tone.dash}/>
        {!straight&&e.amplitude*scale>6&&arrow(e.right,e.bottom,e.angle,e.tone.color,8)}
        {legend&&<text x={side+3} y={cy-(terms.length-1)*10+i*20+4} fontSize="12" fill={e.tone.color}>
          {e.id} · {num(r.waves[i]!.turn*360,4)}°
        </text>}
      </g>)}
      <line x1={cx} y1={cy} x2={a} y2={b} stroke={blue} strokeWidth="2.65"/>
      {Math.hypot(a-cx,b-cy)>9&&arrow(a,b,Math.atan2(b-cy,a-cx)*180/Math.PI,blue,9)}
      {straight&&terms.map(e=>{
        const x=e.x+.79*(e.right-e.x),y=e.y0+.79*(e.bottom-e.y0)
        return <g key={e.id} data-chalk-id={e.id}>
          {arrow(x,y,e.angle,paper,10)}
          {arrow(x,y,e.angle,e.tone.color,8)}
        </g>
      })}
      <circle cx={cx} cy={cy} r="3" fill={ink}/>
      <circle cx={a} cy={b} r="4.2" fill={hot} stroke={paper} strokeWidth="1.6"/>
      <path d={`M${side-4} ${b}V${cy}`} stroke={hot} strokeWidth="2"/>
    </svg>
    <div style={{...row,...hint}}>
      <span>{z('箭头长度','Length')} · {yValue(r.size,n.unit,zh)}</span>
      <span>{z('读竖直投影 · 正弦参考','Read height · sine reference')}</span>
    </div>
  </div>
}

/** A separate envelope window prevents dense high-frequency carriers being drawn as a slow alias. */
export function Beats({d}:{d:Shared}){
  const {field:n,pattern:p,reading:r,zh,w,edit}=d,z=say(zh),b=p.beats!
  const [pinned,hold]=useState<number>()
  const period=b.period,span=1.5*period
  let start=n.duration<.9*period?Math.floor(r.t/period)*period:n.start
  if(pinned!==undefined&&r.t>=pinned-1e-9*span&&r.t<=pinned+span+1e-9*span)start=pinned
  if(start>r.t)start-=period
  const left=14,right=w-13,top=14,bottom=91
  const screen=(t:number)=>left+(right-left)*(t-start)/span
  const height=(v:number)=>bottom-(bottom-top)*(v/b.high)
  const mx=screen(r.t),my=height(r.size)
  const steps=300
  const trace=Array.from({length:steps+1},(_,i)=>{
    const t=start+span*i/steps
    return `${i?'L':'M'}${screen(t).toFixed(2)} ${height(envelopeAt(p,t)).toFixed(2)}`
  }).join('')
  const available=period*n.fastest<1e7
  const jump=(t:number)=>{
    hold(start)
    const mid=Math.round(n.end/2)
    edit?.({...seek(n,t-n.duration*mid/n.end),at:mid})
  }
  const move=edit&&available?(u:number)=>jump(start+u*span):undefined
  const hi=clockRange(n.start,n.start+n.duration)
  function clockRange(a:number,b:number){
    return [clamp(screen(a),left,right),clamp(screen(b),left,right)] as const
  }
  const zoom=span/n.duration
  const name=z('调包络上的时刻','Adjust time on envelope')
  const instant=`t = ${seconds(r.t)} · ${yValue(r.size,n.unit,zh)}`
  return <div style={rule}>
    <div style={apart}>
      <b style={{fontWeight:565}}>{b.slow?z('拍频 Beats','Beat frequency'):z('频率差','Frequency difference')} · {freq(b.hz)}</b>
      <span style={{color:sub}}>{z('包络每 ','Envelope period · ')}{seconds(period)}{z(' 重复','')}</span>
    </div>
    <svg width={w} height={119} style={chart} {...band(move?name:z('振幅包络','Envelope'),instant,(r.t-start)/span,move,steps)}>
      <path d={`M${left} ${bottom}H${right}`} stroke={line}/>
      <rect x={hi[0]} y={top} width={Math.max(.8,hi[1]-hi[0])} height={bottom-top} fill={blue} fillOpacity=".09"/>
      <path d={trace+`V${bottom}H${left}Z`} fill={green} fillOpacity=".07"/>
      <path d={trace} fill="none" stroke={green} strokeWidth="2.25"/>
      <path d={`M${mx} ${bottom}V${top-2}`} stroke={hot} strokeWidth="1.5"/>
      <circle cx={mx} cy={my} r="4.8" stroke={paper} strokeWidth="1.55" fill={hot}/>
      <g fill={sub} fontSize="12">
        <text x={left} y="111">t = {seconds(start,4)}</text>
        <text x={right} y="111" textAnchor="end">{seconds(start+span,4)}</text>
      </g>
      <rect x={left-8} y={0} width={right-left+16} height="119" fill="transparent" {...drag(left,right,move)}/>
    </svg>
    <div style={apart}>
      <span style={hint}>{zoom>15?z(`时间图放大竖线附近的 ${seconds(n.duration,4)}`,
        `Time trace zooms into ${seconds(n.duration,4)} near the cursor`):z('浅色带是时间图的范围','Shading marks the detailed time span')}</span>
      {move&&<div style={row}>
        <button type="button" style={ghost} onClick={()=>jump(beatNear(p,r.t,true))}>{z('看最强','Peak')}</button>
        <button type="button" style={ghost} onClick={()=>jump(beatNear(p,r.t,false))}>{z('看最弱','Dip')}</button>
      </div>}
    </div>
    {!available&&<div style={hint}>{z('频差太小，长时相位超出计算精度。只查看包络。','Long-term carrier phase is outside numerical precision. Envelope only.')}</div>}
  </div>
}
