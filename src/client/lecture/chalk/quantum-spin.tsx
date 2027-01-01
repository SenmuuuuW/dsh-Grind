import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { fmt, pair } from '../../../model/lecture/chalk/quantum-base.js'
import { dot, length, mult, sum, trig, X, Y, Z, type V } from '../../../model/lecture/chalk/quantum-program.js'
import { rotate, type Run, type Step } from '../../../model/lecture/chalk/quantum-evolve.js'
import { axisName, vector } from '../../../model/lecture/chalk/quantum-solve.js'
import { blue, green, hint, hot, ink, keys, line, paper, row, sub, type Props } from './quantum-ui.js'

function viewBasis(yaw:number,elevation:number){
  const [c,s]=trig(yaw),[a,b]=trig(elevation)
  // The plotted screen y coordinate points down. right × (−down) must face the viewer.
  return {right:[-c,s,0] as V,down:[s*b,c*b,-a] as V,front:[s*a,c*a,b] as V}
}
function motion(s:Step|undefined){
  if(!s||s.op.p.kind!=='rotate'&&s.op.p.kind!=='evolve'||!s.before)return
  const angle=s.op.angle*s.progress,n=Math.max(1,Math.ceil(Math.min(Math.abs(angle),360)/4))
  const span=Math.sign(angle)*Math.min(360,Math.abs(angle))
  return Array.from({length:n+1},(_,i)=>rotate(s.before!,s.op.axis,angle-span+i*span/n))
}
export function Sphere({t,w,zh,hidden,apply}:Props&{t:Run}){
  const z=pair(zh)
  const [angle,turn]=useState(38)
  const drag=useRef<{x:number;angle:number}|null>(null)
  const r=Math.min(118,w*.316),cx=w/2,cy=r+43,height=cy+r+30
  const {right,down,front}=viewBasis(angle,19)
  const xy=(p:V)=>[cx+dot(p,right)*r,cy+dot(p,down)*r] as const
  const point=(p:V)=>xy(p).join(' ')
  const grid=(a:V,b:V)=>Array.from({length:97},(_,i)=>{
    const [c,s]=trig(360*i/96)
    return sum(mult(a,c),mult(b,s))
  })
  function arc(points:V[],back:boolean){
    const commands:string[]=[]
    let last=false
    for(const [i,a] of points.entries()){
      const p=points[i-1]
      if(!p)continue
      const visible=(dot(sum(a,p),front)<0)===back
      if(visible)commands.push((last?'':'M'+point(p))+'L'+point(a))
      last=visible
    }
    return commands.join('')
  }
  const circles=[grid(X,Y),grid(X,Z),grid(Y,Z)]
  const last=t.last
  const measuring=last?.op.p.kind==='measure'
  const axis=measuring?last.op.axis:undefined
  const track=hidden?undefined:motion(measuring?t.steps.at(-2):t.last)
  const input=hidden?t.root:measuring?last.before:t.state
  const after=hidden?null:measuring?last.after:null
  const [vx,vy]=input?xy(input):[cx,cy]
  const [ux,uy]=after?xy(after):[cx,cy]
  const dim=Math.hypot(vx-cx,vy-cy)<7
  const arrow=Math.atan2(vy-cy,vx-cx)*180/Math.PI
  const spin=(e:PointerEvent<SVGSVGElement>,start:boolean)=>{
    if(!apply)return
    if(start){
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={x:e.clientX,angle}
    }else if(e.currentTarget.hasPointerCapture(e.pointerId)&&drag.current){
      turn(Math.round((drag.current.angle+(e.clientX-drag.current.x)*.68+36000)%360))
    }
  }
  const description=hidden?z('初态与指定测量轴','Preparation and requested measurement axis'):
    input?`${measuring?z('测量前 ','Before measurement '):''}r = ${vector(input)}`:z('没有粒子到达','No arrivals')
  return <>
    <svg width={w} height={height} style={{display:'block',fontFamily:'inherit',touchAction:apply?'pan-y':'auto',
      cursor:apply?'grab':'default',userSelect:'none'}}
      aria-label={description} role={apply?'slider':'img'} {...(apply?keys(angle,360,z('转动观察视角','Orbit view'),turn):{})}
      data-chalk-id={hidden?t.initial.id:last?.op.p.id??t.initial.id}
      onPointerDown={e=>spin(e,true)} onPointerMove={e=>spin(e,false)}>
      <circle cx={cx} cy={cy} r={r} fill={blue} fillOpacity=".025" stroke={line} strokeWidth="1.5"/>
      {circles.map((c,i)=><g key={i}>
        <path d={arc(c,true)} fill="none" stroke={sub} strokeOpacity=".42" strokeDasharray="3 5"/>
        <path d={arc(c,false)} fill="none" stroke={sub} strokeOpacity=".54" strokeWidth="1.1"/>
      </g>)}
      {[X,Y,Z].map((a,i)=>{
        const [x,y]=xy(mult(a,1.24))
        return <g key={i}>
          <path d={`M${point(mult(a,-1))}L${cx} ${cy}`} stroke={sub} strokeOpacity=".36" strokeDasharray="2 3"/>
          <path d={`M${cx} ${cy}L${point(mult(a,1.13))}`} stroke={sub} strokeOpacity=".66"/>
          <text x={x} y={y+4} fill={ink} fontSize="14" fontStyle="italic" fontWeight="600" textAnchor="middle">{'xyz'[i]}</text>
        </g>
      })}
      {axis&&<g>
        <path d={`M${point(mult(axis,-1.08))}L${point(mult(axis,1.08))}`} stroke={green} strokeWidth="2" strokeDasharray="6 4"/>
        <circle cx={xy(axis)[0]} cy={xy(axis)[1]} r="5" fill={paper} stroke={green} strokeWidth="2"/>
      </g>}
      {track&&<g>
        <path d={arc(track,true)} stroke={blue} strokeWidth="1.7" strokeOpacity=".5" strokeDasharray="3 4" fill="none"/>
        <path d={arc(track,false)} stroke={blue} strokeWidth="2" strokeLinecap="round" fill="none" opacity=".7"/>
        <circle cx={xy(track[0]!)[0]} cy={xy(track[0]!)[1]} r="3" fill={paper} stroke={blue} strokeWidth="1.5"/>
      </g>}
      {input&&<g>
        <path d={`M${cx} ${cy}L${vx} ${vy}`} stroke={paper} strokeWidth="5" strokeLinecap="round"/>
        <path d={`M${cx} ${cy}L${vx} ${vy}`} stroke={blue} strokeWidth="3" strokeLinecap="round"
          strokeDasharray={dot(input,front)<0?'6 3':undefined}/>
        {dim?<circle cx={vx} cy={vy} r="4.5" stroke={blue} strokeWidth="2" fill={paper}/>:
          <path d="M0 0L-10 -5L-9 0L-10 5Z" fill={blue} transform={`translate(${vx} ${vy}) rotate(${arrow})`}/>}
      </g>}
      {after&&input&&<g>
        <line x1={vx} y1={vy} x2={ux} y2={uy} stroke={hot} strokeWidth="1.45" strokeDasharray="3 4"/>
        <line x1={cx} y1={cy} x2={ux} y2={uy} stroke={hot} strokeWidth="2.4" strokeDasharray="4 2"/>
        <circle cx={ux} cy={uy} r="4" fill={hot} stroke={paper} strokeWidth="1.5"/>
      </g>}
      <circle cx={cx} cy={cy} r="2.3" fill={ink}/>
      {apply&&<text x="3" y="15" fontSize="12" fill={sub}>{z('拖动换视角','Drag to orbit')}</text>}
    </svg>
    <div style={{...row,...hint,justifyContent:'center',gap:'4px 13px'}}>
      <span><b style={{color:blue}}>↗</b> {hidden?z('初态','Initial'):measuring?z('测量前','Before measurement'):z('当前态','State')}</span>
      {axis&&<span><b style={{color:green}}>○</b> {z('测量轴','Measure')} {axisName(last!.op.p)}</span>}
      {after&&<span><b style={{color:hot}}>●</b> {last?.op.keep?z('筛选后','Selected state'):z('测后平均','Ensemble after')} · |r| = {fmt(length(after),4)}</span>}
    </div>
    {!hidden&&input&&<div style={{textAlign:'center',color:sub,marginTop:6}}>{description}</div>}
  </>
}
