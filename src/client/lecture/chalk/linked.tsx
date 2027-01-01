import { useMemo } from 'react'
import { panes, type Pair, type Pane } from '../../../model/lecture/chalk/linked-panels.js'
import { rate } from '../../../model/lecture/chalk/linked-rate.js'
import { numberStr as fmt, texNum } from '../../../model/lecture/chalk/math-expression.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { View as Circuit } from './circuit.js'
import { renderers } from './registry.js'
import { Board, Handle, MathInk, blue, clamp, grid, green, ink, sub } from './math-grid.js'

function Accumulation({pair,other,props:p}:{pair:Pair;other:Pair|undefined;props:ChalkViewProps}){
  const {zh,edit}=p
  const out=pair.left.study.prediction!,amount=rate(pair,zh)!
  const watts=pair.link!.law==='heat'
  const sweep=pair.right.scene.parts.find(t=>t.kind==='sweep')!
  const limit=Number(sweep.to),end=pair.end,at=pair.right.scene.at??end
  const elapsed=limit*at/end
  const peer=other?.link?.law===pair.link!.law?other?.left.study.prediction:undefined
  const k=out.value
  const alternative=peer?.unit===out.unit&&peer?.value!==k?peer?.value:undefined
  const span=Math.max(Math.abs(k),Math.abs(alternative??0))*limit||1
  const low=Math.min(k,alternative??0,0)*limit,high=Math.max(k,alternative??0,0)*limit
  const g=grid(340,p.narrow?130:176,{left:0,right:limit*1.07,bottom:low-.065*span,top:high+.18*span})
  const {X,Y}=g
  const x=X(elapsed),y=Y(amount.value)
  const begin='M'+X(0)+' '+Y(0)+'L'
  const original=alternative===undefined?undefined:begin+X(limit)+' '+Y(alternative*limit)
  const point=fmt(elapsed)+' s · '+fmt(amount.value)+' '+amount.unit
  const name=amount.label+' · '+point
  const rounded=(n:number)=>Number(n.toPrecision(6))
  const simple=[k,elapsed,amount.value].every(n=>Math.abs(n-rounded(n))<=Math.abs(n)*1e-12)
  const product=simple?texNum(rounded(k))+String.raw`\times `+texNum(rounded(elapsed))+'=':String.raw`\approx `
  const move=(mx:number,my:number,keyboard:boolean)=>edit?.({at:clamp(Math.round(keyboard?at+mx+my:g.valX(mx)*end/limit),0,end)})
  return <div style={{maxWidth:430,marginInline:'auto',textAlign:'center',width:'100%'}}>
    <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8,flexWrap:'wrap',fontSize:13}}>
      <span style={{color:ink}}>{amount.label} / {amount.unit}</span>
      {original&&<span style={{fontSize:12,color:sub}}>{zh?'虚线 · 原条件':'Dashed · original'}</span>}
      <span style={{color:sub}}>{zh?'通电时间':'Time'} / s</span>
    </div>
    <Board g={g} name={name} xLabel="" yLabel="" over={<Handle id={sweep.id} x={x} y={y} c={green} name={name}
      value={elapsed} move={edit?move:undefined} pick={p.pick}/>}>
      {original&&<path d={original} stroke={sub} strokeDasharray="6 4" opacity={.65} fill="none" strokeWidth={1.6}/>}
      <path d={begin+X(limit)+' '+Y(k*limit)} fill="none" stroke={blue} strokeWidth={1.55} opacity={.4}/>
      <path d={'M'+x+' '+Y(0)+'V'+y+'H'+X(0)} stroke={green} strokeDasharray="4 4" fill="none" strokeWidth={1.25}/>
      <path d={begin+x+' '+y} fill="none" stroke={blue} strokeWidth={2.6}/>
    </Board>
    <div data-chalk-id={pair.link!.id} aria-label={amount.reason} style={{color:ink,fontSize:14,lineHeight:1.65,overflowX:'auto'}}>
      <MathInk body={(simple?'':'t='+texNum(rounded(elapsed))+String.raw`\,\mathrm{s},\quad `)+'Q='+(watts?'P':'I')+'t'+(simple?'=':'')+product+texNum(rounded(amount.value))+String.raw`\,\mathrm{`+amount.unit+'}'}/>
    </div>
  </div>
}

export function View(p:ChalkViewProps){
  const {scene,zh,hidden,edit}=p
  const pair=useMemo(()=>panes(scene,zh),[scene,zh])
  const other=useMemo(()=>p.peer?.domain==='linked'&&!hidden?panes(p.peer,zh):undefined,[p.peer,zh,hidden])
  const {left,right,link}=pair
  if(p.narrow&&link?.law&&!hidden){
    const actions=edit?(patch:Parameters<typeof edit>[0])=>edit({...patch,add:patch.add?.map(row=>({...row,pane:left.key}))}):undefined
    return <div data-linked-board>
      <Circuit scene={left.scene} peer={other?.left.scene} narrow zh={zh} hidden={false}
        edit={actions} pick={p.pick} afterReading={<div style={{marginBlock:6}}>
          <Accumulation pair={pair} other={other} props={p}/>
        </div>}/>
    </div>
  }
  const block=(pane:Pane,old?:Pane)=>{
    const Picture=renderers[pane.scene.domain]
    const editable=edit&&!hidden&&(!link||pane===left)
    return <div style={{minWidth:0,width:'100%'}}>
      {!hidden&&pane.title&&<div style={{color:sub,fontSize:13,marginBottom:6}}>{pane.title}</div>}
      {Picture&&<Picture scene={pane.scene} peer={old?.scene} narrow={true} zh={zh} hidden={hidden}
        edit={editable?patch=>edit({...patch,add:patch.add?.map(row=>({...row,pane:pane.key}))}):undefined}
        pick={p.pick}/>}
    </div>
  }
  return <div data-linked-board style={{display:'grid',gap:p.narrow?8:22,alignItems:'center',gridTemplateColumns:hidden||p.narrow?'minmax(0,1fr)':
    'repeat(auto-fit,minmax(min(100%,300px),1fr))'}}>
    {block(left,other?.left)}
    {!hidden&&(link?.law?<Accumulation pair={pair} other={other} props={p}/>:block(right,other?.right))}
  </div>
}
