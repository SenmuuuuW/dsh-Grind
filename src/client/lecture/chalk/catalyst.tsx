import { useEffect, useRef, useState } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { solve } from '../../../model/lecture/chalk/catalyst-state.js'
import type { Scene } from '../../../model/lecture/chalk/catalyst-state.js'
import { focusK, measured, num, pair, percent, rateSuffix, timeLabel, unchanged } from '../../../model/lecture/chalk/catalyst-reading.js'
import { Baseline } from './catalyst-baseline.js'
import { ProfilePlot } from './catalyst-profile.js'
import { ClockPlot } from './catalyst-clock.js'
import { Controls } from './catalyst-controls.js'
import { BalanceGuess, Flux } from './catalyst-balance.js'
import { blue, font, green, ink, line, MathLine, object, quiet, row, sub } from './catalyst-style.js'

function Inputs({s,p}:{s:Scene;p:ChalkViewProps}){
  const {zh}=p
  const rate=rateSuffix(s,zh)
  const given:string[]=[]
  if(s.kf!==undefined)given.push('k₊ = '+num(s.kf)+(s.unit?rate:''))
  if(s.kr!==undefined)given.push('k₋ = '+num(s.kr)+(s.unit?rate:''))
  const clock=s.end>0
  return <div style={{...row,...quiet,gap:'2px 13px',marginBottom:9}}>
    {p.hidden&&<strong style={{color:ink}}>{pair(s)}</strong>}
    <span>{zh?'同温 · 封闭 · 双向一级':'Fixed temperature · closed · first order both ways'}</span>
    {!!given.length&&<span data-chalk-id={s.r.id}>{given.join(' · ')+(s.unit?'':rate)}</span>}
    {typeof s.r.K==='number'&&<span data-chalk-id={s.r.id}>K = {num(s.r.K)}</span>}
    {s.cat&&s.factor!==undefined&&<span style={{color:blue}} data-chalk-id={s.cat.id}>{zh?'正逆同时 × ':'Both rates × '}{num(s.factor)}</span>}
    {!clock&&s.mix&&<span data-chalk-id={s.mix.id}>
      {s.initial!==undefined?(zh?'起初 ':'Initially ')+s.to+' '+percent(s.initial)+' ':''}
      {s.duration!==undefined?(zh?'观察到 ':'Through ')+timeLabel(s,s.duration,zh):''}
    </span>}
  </div>
}
function Ratio({s,p}:{s:Scene;p:ChalkViewProps}){
  if(p.hidden)return null
  const {zh}=p
  const ratio=focusK(s)||p.edit
  const clock=s.end>0
  const hasSpeeds=!unchanged(s)
  const showFormula=!!ratio&&hasSpeeds
  const eq=!clock&&s.eq!==undefined&&!(p.guess!==undefined&&focusK(s))
  const title=zh?'平衡常数':'Equilibrium constant'
  const name=zh?'平衡时 ':'At equilibrium '
  const blank=s.mix&&(!s.now||!s.factor)
  return <div style={{...quiet,paddingTop:6}}>
    {(showFormula||eq)&&<div style={{...row,color:ink}} {...object(p,s.r.id,title+(s.K?' K ≈ '+num(s.K):''))}>
      {showFormula&&<MathLine body={String.raw`K = \frac{m\, k_+}{m\, k_-} = \frac{k_+}{k_-}`}/>}
      {showFormula&&<span style={{color:sub}}>{zh?'m 是共同倍数，上下相除就约掉了。':'The common factor m cancels.'}</span>}
      {s.K!==undefined&&s.r.K===undefined&&<span>K ≈ {num(s.K)}</span>}
      {eq&&<span style={{color:green,overflowWrap:'anywhere'}}>{name}{s.to} ≈ {percent(s.eq!)}</span>}
    </div>}
    {blank&&!clock&&<div>{zh?'正逆速率常数、共同倍数、初始占比和时间给齐后，才能比较同一时刻。':
      'Comparing the two courses requires both rates, their multiplier, initial fraction and time.'}</div>}
    {s.now&&!clock&&<div>{zh?'观察时间为 0，两组仍是同一份初始组成。':
      'At time zero both groups share the initial composition.'}</div>}
  </div>
}
/** Keep text at its native size even when two board scenes share one row. */
export function View(p:ChalkViewProps){
  const ref=useRef<HTMLDivElement>(null)
  const [width,size]=useState(p.narrow?316:650)
  useEffect(()=>{
    const el=ref.current
    if(!el)return
    const measure=()=>{if(el.clientWidth)size(el.clientWidth)}
    measure()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(measure);observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  let s:Scene
  try{s=solve(p.scene)}catch(e){
    return <div style={quiet}>{p.zh?'请核对反应条件。':e instanceof Error?e.message:'Check the reaction data.'}</div>
  }
  if(!s.cat)return <div ref={ref} style={{...font,color:ink,lineHeight:1.45,minWidth:0,overflowWrap:'anywhere'}}>
    <Baseline s={s} p={p} w={Math.max(260,width)}/>
    {!!p.edit&&!p.hidden&&<Controls key={s.r.id} s={s} p={p} w={width}/>}
  </div>
  const quiz=focusK(s)&&s.eq!==undefined&&(p.hidden||p.guess!==undefined)
  const timedGuess=measured(s)&&s.end>0&&!!s.final?.faster
  const wantTime=s.end>0&&(!p.hidden||timedGuess)
  const split=wantTime&&width>=637
  const w=Math.max(260,split?Math.floor((width-25)/2):width)
  const showProfile=!p.hidden||(!timedGuess&&!quiz)
  const clockFirst=wantTime&&!split&&(measured(s)||focusK(s))
  const profile=showProfile&&<div style={{minWidth:0}}>
    <ProfilePlot w={w} p={p} s={s}/>
    {split&&focusK(s)&&<Ratio s={s} p={p}/>}
  </div>
  const clock=wantTime&&<div style={{minWidth:0}}>
    <ClockPlot w={split&&!showProfile?width:w} p={p} s={s}/>
    {focusK(s)&&<Flux w={w} p={p} s={s}/>}
  </div>
  // On a phone, put the graph discussed now above the player. The other
  // coordinate system stays available, without pushing the reading below the fold.
  const stack=showProfile&&wantTime&&!split
  const beside=stack&&<details key={clockFirst?'energy':'time'} style={{...quiet,borderTop:'1px solid '+line,paddingTop:8}}>
    <summary style={{cursor:'pointer',color:blue,padding:'4px 0'}}>{clockFirst?
      (p.zh?'对照能垒':'Compare barriers'):(p.zh?'对照随时间变化的占比':'Compare fractions over time')}</summary>
    {clockFirst?profile:clock}
  </details>
  return <div ref={ref} style={{...font,color:ink,lineHeight:1.45,minWidth:0,overflowWrap:'anywhere'}}>
    <Inputs s={s} p={p}/>
    {quiz&&<BalanceGuess w={Math.max(260,width)} p={p} s={s}/>}
    <div style={{display:'grid',gridTemplateColumns:split&&showProfile?'minmax(0,1fr) minmax(0,1fr)':'minmax(0,1fr)',gap:split?25:13}}>
      {stack?(clockFirst?clock:profile):<>{profile}{clock}</>}
    </div>
    {(!split||!focusK(s))&&<Ratio s={s} p={p}/>}
    {beside}
    {!!p.edit&&!p.hidden&&<Controls key={s.r.id} s={s} w={w} p={p}/>}
  </div>
}
