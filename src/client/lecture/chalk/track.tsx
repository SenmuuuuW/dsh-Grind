/** A response curve is sampled from the real board. The ring is calculated at the
 * actual setting, including when that setting is not one of the sampled values. */
import { useMemo } from 'react'
import type { Chalk, Knob, Reading } from '../../../model/lecture/chalk/types.js'
import { response } from '../../../model/lecture/chalk/track.js'
import { numberStr as n } from '../../../model/lecture/chalk/math-expression.js'
import { Board, Place, blue, clamp, green, grid, hot, ink, paper, span, sub } from './math-grid.js'

interface Props {
  scene:Chalk
  parameter:Knob
  out:Reading
  zh:boolean
  narrow:boolean
  change?:((x:number)=>void)|undefined
}

export function Track({scene,parameter:k,out,zh,narrow,change}:Props){
  // Exclude only the swept value. A different time, bound, topology or selected reading
  // changes every sample. Never reuse samples after such a change.
  const timeline=scene.track===true
  const key=JSON.stringify([scene.parts,scene.vars?.map(v=>!timeline&&v.name===k.name?{...v,value:0}:v),timeline?null:scene.at,
    scene.domain,scene.track,scene.focus,zh,out.label,out.unit])
  const dots=useMemo(()=>response(scene,k,out,zh),[key])
  const ys=dots.flatMap(a=>a.y===undefined?[]:[a.y])
  const valid=ys.length
  const [bottom,top]=span(Math.min(...ys,out.value),Math.max(...ys,out.value),.19)
  const [left,right]=span(k.min,k.max,.035)
  const xTitle=(k.label||k.name)+(k.unit?' / '+k.unit:'')
  const yTitle=out.label+(out.unit?' / '+out.unit:'')
  const point=n(k.value)+(k.unit?' '+k.unit:'')+' → '+n(out.value)+(out.unit?' '+out.unit:'')
  const name=xTitle+' · '+yTitle+' · '+point
  if(!Number.isFinite(top-bottom+right-left)||!(top>bottom&&right>left))
    return <p className="dt2-chalk-issue">{zh?'这个范围太大，请收窄再比较。':'Narrow the interval to compare these values.'}</p>
  const g=grid(narrow?336:530,144,{left,right,top,bottom})
  const {X,Y}=g
  const x=X(k.value),y=Y(out.value)
  const missed=valid!==dots.length
  const axis=timeline&&scene.domain==='motion'&&scene.parts.find(p=>p.kind==='clock')?.read
  const hint=axis==='vx'?(zh?'向右为正':'Right is positive'):axis==='vy'?(zh?'向上为正':'Up is positive'):
    axis==='along'?(zh?'沿面向前为正':'Along the surface'):axis==='speed'?(zh?'速率只看大小':'Speed has no sign'):
    change?(zh?'拖动查看':'Drag to inspect'):(zh?'绿色圆环标出当前一步':'Ring shows the current step')
  return <figure className="dt2-linked-reading" style={{width:'100%',maxWidth:narrow?366:555,margin:'6px auto',fontSize:13}}>
    <figcaption style={{display:'flex',alignItems:'baseline',gap:'2px 12px',justifyContent:'space-between',flexWrap:'wrap'}}>
      <span style={{color:ink}}>{yTitle}</span><strong style={{fontWeight:550,color:green}}>{point}</strong>
    </figcaption>
    <Board g={g} name={name} xLabel="" yLabel="">
      {dots.map(a=>a.y===undefined?
        <path key={a.x} d={'M'+(X(a.x)-2)+' '+(g.b-5)+'l4 4m0 -4l-4 4'} stroke={hot} strokeWidth={1.5}/>:
        <circle key={a.x} cx={X(a.x)} cy={Y(a.y)} r={timeline&&dots.length>60?1.72:2.25}
          opacity={timeline&&a.x>k.value ? .28 : 1} fill={blue}><title>{n(a.x)+' → '+n(a.y)}</title></circle>)}
      <path d={'M'+g.l+' '+y+'H'+x+'V'+g.b} strokeDasharray="3 4" stroke={green} fill="none"/>
      <circle cx={x} cy={y} r={6} stroke={green} strokeWidth="2.2" fill={paper}/><circle cx={x} cy={y} r={2.5} fill={green}/>
      {change&&<Place x={g.l} y={g.t} w={g.r-g.l} h={g.b-g.t} label={(zh?'调整 ':'Change ')+xTitle}
        move={(u,_,by)=>{
          const raw=by?k.value+by*k.step:g.valX(u)
          const value=raw<=k.min?k.min:raw>=k.max?k.max:Number((k.min+Math.round((raw-k.min)/k.step)*k.step).toPrecision(13))
          change(clamp(value,k.min,k.max))
        }}/>}
    </Board>
    <div style={{display:'flex',justifyContent:'space-between',color:sub,gap:12,fontSize:12}}>
      <span>{timeline&&!missed?hint:zh?valid+' 个计算点'+(missed?'，× 处没有相同口径的结果':''):valid+' samples'+(missed?' · × unavailable':'')}</span>
      <span>{xTitle}</span>
    </div>
  </figure>
}
