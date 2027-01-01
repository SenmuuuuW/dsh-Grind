import { useEffect, useState } from 'react'
import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { pair, percent } from '../../../model/lecture/chalk/quantum-base.js'
import { axisName, component, reading, solve, type Solution } from '../../../model/lecture/chalk/quantum-solve.js'
import type { Run } from '../../../model/lecture/chalk/quantum-evolve.js'
import { preview, type Update } from '../../../model/lecture/chalk/quantum-revise.js'
import { blue, Diamond, green, Guess, hint, hot, hr, ink, keys, line, paper, row, scrub, sub, textButton,
  useWidth, type Props } from './quantum-ui.js'
import { Ladder } from './quantum-thermal.js'
import { Sphere } from './quantum-spin.js'
import { Paths } from './quantum-paths.js'
import { Editor } from './quantum-edit.js'

function Probability({t,w,zh,hidden,predict,guess}:Props&{t:Run}){
  const z=pair(zh),r=reading(t),path=t.type==='path'
  const a=path?'A':'+',b=path?'B':'−'
  const x=12,span=w-2*x,move=hidden?predict:undefined
  if(!hidden&&r.p===null)return <div style={{...hr,color:hot}}>{z('到达比例 0% · 条件概率未定义','0% reach this measurement · probability undefined')}</div>
  return <div style={hr}>
    <div style={{...row,justifyContent:'space-between'}}>
      <span style={{color:blue,fontWeight:600}}>P({r.label}){hidden?' = ?':' = '+percent(r.p!)}</span>
      {!hidden&&<span style={hint}>{r.reach===1?z('理论概率','Theory'):z('到达比例 ','Arrivals ')+percent(r.reach)}</span>}
    </div>
    <svg width={w} height="53" style={{display:'block',fontFamily:'inherit',touchAction:move?'pan-y':'auto'}} role={move?'slider':'img'}
      aria-label={z('结果概率','Outcome probability')} {...keys(guess??50,100,`P(${r.label}) %`,move)}>
      <rect x={x} y="13" width={span} height="13" fill={line} rx="3"/>
      {!hidden&&<>
        <rect x={x+span*r.p!} y="13" width={span*(1-r.p!)} height="13" fill={green} fillOpacity=".4" rx="2"/>
        <rect x={x} y="13" width={span*r.p!} height="13" fill={blue} rx="2"/>
        <path d={`M${x+span*r.p!} 10v19`} stroke={blue} strokeWidth="2"/>
      </>}
      <path d={`M${x+span/2} 10v20`} stroke={sub} strokeDasharray="3 2"/>
      <g fontSize="12" fill={sub}>
        <text x={x} y="45">{hidden?'0%':a}</text>
        <text x={x+span/2} y="45" textAnchor="middle">50%</text>
        <text x={x+span} y="45" textAnchor="end">{hidden?'100%':b+' · '+percent(1-r.p!)}</text>
      </g>
      {guess!==undefined&&<Diamond x={x+span*guess/100} y={19.5}/>}
      <rect width={w} height="53" fill="transparent" {...scrub(w,x,span,100,move)}/>
    </svg>
    <Guess zh={zh} hidden={hidden} predict={predict} guess={guess}/>
  </div>
}
function Samples({t,w,zh}:{t:Run;w:number;zh:boolean}){
  const z=pair(zh),sample=t.tally,path=t.type==='path'
  if(!sample.total)return null
  const a=path?'A':'+',b=path?'B':'−',cols=Math.min(32,Math.max(8,Math.floor((w-8)/15)))
  const outcomes=sample.outcomes.slice(-2*cols),pitch=(w-8)/cols,n=Math.ceil(outcomes.length/cols)
  const measurements=t.ops.filter(o=>o.p.kind==='measure')
  const trace=sample.lastPath.map((sign,i)=>{
    const op=measurements[i]!.p
    return (path?op.id:axisName(op))+' '+(sign===0?'—':sign===1?a:b)
  }).join(' → ')
  const count=sample.total===1?z('这一次','One observation'):z(`模拟 ${sample.total} 次`,`${sample.total} trials`)
  return <div style={hr} data-chalk-id={t.trials!.id}>
    <div style={row}>
      <b>{count}</b>
      <span style={{color:blue}}>● {a} · {sample.up}</span>
      <span style={{color:green}}>▲ {b} · {sample.down}</span>
      {!!sample.lost&&<span style={hint}>{z('未到达','Filtered out')} · {sample.lost}</span>}
    </div>
    <svg width={w} height={n*16+6} style={{display:'block'}} role="img" aria-label={count}>
      {outcomes.map((v,i)=>{
        const x=(i%cols+.5)*pitch+4,y=12+Math.floor(i/cols)*16
        return v===1?<circle key={i} cx={x} cy={y} r="4.5" fill={blue}/>:v===-1?
          <path key={i} d={`M${x} ${y-5}l5 9h-10Z`} fill={green}/>:
          <path key={i} d={`M${x-4} ${y}h8`} stroke={sub} strokeWidth="1.6"/>
      })}
    </svg>
    {measurements.length>1&&<div style={hint}>{z('最近一次','Last trial')} · {trace}</div>}
    <div style={hint}>{sample.total>outcomes.length&&z(`仅画末尾 ${outcomes.length} 次 · `,`Last ${outcomes.length} shown · `)}
      {z('每次重新制备 · 种子 ','Fresh preparation · seed ')}{t.seed}</div>
  </div>
}
function Sequence(props:Props&{t:Run}){
  const {t,selected,zh,hidden,select}=props
  const path=t.type==='path'
  const chosen=hidden?t.initial:selected
  const parts=[t.initial,...t.ops.map(o=>o.p)]
  const active=t.last?.op.p??t.initial
  return <>
    {!path&&<div style={{...row,gap:'2px 7px'}}>
      {parts.map((p,i)=><span key={p.id} style={{...row,gap:7,maxWidth:'100%'}}>
        {i>0&&<span aria-hidden="true" style={{color:sub}}>→</span>}
        <button type="button" data-chalk-id={p.id} onClick={()=>select(p)}
          style={{...textButton,borderBottomColor:selected.id===p.id?blue:'transparent',
            color:!hidden&&active.id===p.id?blue:ink,fontWeight:active.id===p.id?600:400,overflowWrap:'anywhere'}}>
          {component(p,path,zh)}
        </button>
      </span>)}
    </div>}
    {path?<Paths {...props}/>:<Sphere {...props}/>}
    {path&&chosen.kind!=='trials'&&<div style={{...hint,margin:'4px 0'}} data-chalk-id={chosen.id}>
      {chosen.id} · {component(chosen,path,zh)}
    </div>}
    <Probability {...props}/>
    {!hidden&&<Samples t={t} w={props.w} zh={zh}/>}
  </>
}
export function View(props:ChalkViewProps){
  const {scene,hidden,zh,edit}=props
  const {ref,w}=useWidth(props.narrow)
  const [current,choose]=useState<string>()
  const [warning,warn]=useState<string>()
  useEffect(()=>{choose(undefined);warn(undefined)},[scene.id,scene.focus?.join(' ')])
  function select(p:Part){
    choose(p.id)
    props.pick?.(p.id)
  }
  function apply(delta:Update,end=false){
    try{
      const next=preview(scene,delta)
      const t=solve(end?{...next,at:undefined}:next)
      edit?.(end?{...delta,at:t.end}:delta)
      warn(undefined)
    }catch(e){
      warn(e instanceof Error?e.message:zh?'请检查这一步的参数。':'Check the inputs.')
    }
  }
  let t:Solution
  try{t=solve(scene)}catch(e){
    return <div role="status">{e instanceof Error?e.message:zh?'请检查条件和单位。':'Check the inputs and units.'}</div>
  }
  const find=(id:string|undefined)=>scene.parts.find(p=>p.id===id&&p.kind!=='order')
  const selected=find(current)??find(scene.focus?.[0])??(t.kind==='thermal'?find(t.selected.id)!:t.last?.op.p??t.initial)
  const shared:Props={...props,w,selected,apply:edit&&!hidden?apply:undefined,select}
  return <div ref={ref} style={{boxSizing:'border-box',width:'100%',minWidth:0,overflowX:'auto',fontVariantNumeric:'tabular-nums',
    color:ink,fontSize:13,lineHeight:1.45,overflowWrap:'anywhere'}}>
    {t.kind==='thermal'?<Ladder {...shared} t={t}/>:<Sequence {...shared} t={t}/>}
    {shared.apply&&<Editor t={t} {...shared}/>}
    {warning&&!hidden&&<div role="alert" style={{color:hot,background:paper,paddingTop:6}}>{warning}</div>}
  </div>
}
