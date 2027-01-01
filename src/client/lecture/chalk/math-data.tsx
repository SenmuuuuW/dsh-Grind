import { useState } from 'react'
import { numberStr as n } from '../../../model/lecture/chalk/math-expression.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Series } from '../../../model/lecture/chalk/math-data.js'
import { unitFor } from '../../../model/lecture/chalk/math-state.js'
import { acc, blue, Board, clamp, green, grid, Handle, hot, ink, InkLine, mix, NumberInput, paper, Place, round, sliderStep, span, sub, Tags, ticks } from './math-grid.js'
import type { Tag } from './math-grid.js'

type Props={data:Series;p:ChalkViewProps;w:number;index:number;select:(i:number)=>void}
const describe=(d:Series,i:number,zh:boolean)=>(zh?'观测 ':'Observation ')+(i+1)+' · '+(d.x?'('+n(d.x[i]!)+', '+n(d.values[i]!)+')':n(d.values[i]!)+(d.part.unit?' '+d.part.unit:''))
function update(d:Series,p:ChalkViewProps,i:number,x:number,y?:number){
  const values=d.values.slice(),xs=d.x?.slice()
  values[i]=y??x
  if(xs)xs[i]=x
  p.edit?.({set:[{id:d.part.id,values,...(xs?{x:xs}:{})}]})
}
function scales(p:ChalkViewProps,d:Series,key:'values'|'x',padding:number){
  const other=p.hidden?undefined:p.peer?.parts.find(o=>o.id===d.part.id&&o.kind===d.part.kind&&o.unit===d.part.unit)
  const xs=other?.[key]
  const both=[...(d[key]??[]),...(Array.isArray(xs)?xs.filter((x):x is number=>typeof x==='number'):[])]
  return span(Math.min(...both),Math.max(...both),padding)
}
function DotPlot({data:d,p,w,index,select}:Props){
  const {values,stats,part}=d
  const {zh,hidden,guess,edit,predict}=p
  const [min,max]=scales(p,d,'values',.16)
  const padding=24,l=padding,r=w-padding,scale=(r-l)/(max-min)
  const X=(v:number)=>l+(v-min)*scale,value=(x:number)=>min+(x-l)/scale
  const step=sliderStep(max-min)
  const shown=(kind:string)=>!hidden&&stats.some(a=>a.part.show===kind)
  const variance=!hidden&&stats.some(k=>['sd','sample','variance','sampleSD'].includes(String(k.part.show)))
  const mean=shown('mean')||variance,median=shown('median')
  const statTag=p.scene.focus?.at(-1)
  const predicting=stats.some(k=>k.part.id===(statTag??p.scene.parts.at(-1)?.id)&&['mean','median'].includes(String(k.part.show)))
  const mark=predicting?guess:undefined
  const rows:number[]=[]
  // Stack collisions vertically. Every dot keeps the measured horizontal coordinate.
  const layout=values.map((v,i)=>({i,x:X(v)})).sort((a,b)=>a.x-b.x).map(({i,x})=>{
    let row=rows.findIndex(prev=>prev+16<x)
    if(row<0)row=rows.length
    rows[row]=x
    return {i,x,row}
  })
  const gap=clamp(176/rows.length,1.6,20)
  const radius=clamp(gap*.36,1.2,6.8),head=mean?43:22
  const axis=head+Math.max(76,rows.length*gap+15),h=axis+(median?78:48)
  const c=hidden?blue:green
  const stick=(v:number)=>clamp(X(v),l,r)
  const marks=ticks(min,max,(r-l)/54)
  const label=typeof part.unit==='string'?part.unit:''
  const meanX=X(d.mean),medianX=X(d.median)
  const handle=(i:number,x:number,y:number)=>
    <Handle key={i} id={part.id} x={x} y={y} c={blue} name={describe(d,i,zh)} value={values[i]!} visible={false} pick={id=>{select(i);p.pick?.(id)}}
      move={edit?(u,v,key)=>{
        select(i)
        update(d,p,i,round(key?values[i]!+(u||v)*step:value(u),step/10))
      }:undefined}/>
  const tag=mean?stats.find(k=>k.part.show==='mean')?.part.id??stats[0]!.part.id:part.id
  return <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{display:'block',fontFamily:'inherit',fontSize:13,userSelect:'none'}}
    aria-label={(zh?'点图':'Dot plot')+(label?' / '+label:'')}>
    <path d={`M${l} ${axis}H${r}`} stroke={sub} strokeWidth={1.35}/>
    {marks.map(v=><g key={v}><path d={`M${X(v)} ${axis}v6`} stroke={sub}/>
      <text x={X(v)} y={axis+21} fill={sub} textAnchor="middle">{n(v,5)}</text></g>)}
    {mean&&<g {...acc(tag,(zh?'均值 ':'Mean ')+n(d.mean),p)}>
      <line x1={meanX} x2={meanX} y1={23} y2={axis} stroke={green} strokeWidth={1.8}/>
      <path d={`M${meanX} 23l-5 7h10Z`} fill={green}/>
      <text x={clamp(meanX,62,w-62)} y={16} fill={green} textAnchor="middle">{zh?'均值 ':'Mean '}{n(d.mean,5)}</text>
    </g>}
    {median&&<g {...acc(stats.find(s=>s.part.show==='median')!.part.id,(zh?'中位数 ':'Median ')+n(d.median),p)}>
      <line x1={medianX} x2={medianX} y1={head} y2={axis+9} stroke={hot} strokeDasharray="4 3" strokeWidth={1.65}/>
      <path d={`M${medianX} ${axis+27}l-4 5 4 5 4-5Z`} fill={hot}/>
      <text x={clamp(medianX,68,w-68)} y={axis+56} fill={hot} textAnchor="middle">{zh?'中位数 ':'Median '}{n(d.median,5)}</text>
    </g>}
    {variance&&layout.map(({x,i},k)=>{
      const y=head+3+(axis-head-9)*k/layout.length
      return <line key={i} x1={x} x2={meanX} y1={y} y2={y} stroke={mix(c,40)} strokeWidth={1.6}/>
    })}
    {layout.map(({i,x,row})=><g key={i} data-chalk-id={part.id} aria-label={describe(d,i,zh)}>
      <circle cx={x} cy={axis-14-row*gap} r={radius} fill={blue} stroke={paper} strokeWidth={1.2}/>
      {edit&&i===index&&<circle cx={x} cy={axis-14-row*gap} r={radius+3} stroke={ink} strokeWidth={1.3} fill="none"/>}
      {values.length<=10&&row===0&&Math.abs((marks.find(v=>Math.abs(X(v)-x)<20)??Infinity)-values[i]!)>1e-8&&
        layout.every(other=>other.i===i||Math.abs(other.x-x)>41)&&
        <text x={x} y={axis-30} textAnchor="middle" fill={ink} stroke={paper} strokeWidth={3} paintOrder="stroke">{n(values[i]!,5)}</text>}
      {edit&&handle(i,x,axis-14-row*gap)}
    </g>)}
    {mark!==undefined&&<g>
      <path d={`M${stick(mark)} 20V${axis}`} fill="none" stroke={hot} strokeWidth={2} strokeDasharray="2 4"/>
      <path d={`M${stick(mark)-6} 17h12l-6 9Z`} fill={hot}/>
    </g>}
    {hidden&&predicting&&predict&&<Place x={l} y={0} w={r-l} h={axis+24} label={zh?'标出预测位置':'Place a prediction'}
      move={(u,_,arrow)=>predict(round(arrow?(guess??(min+max)/2)+arrow*step:value(u),step/10))}/>}
  </svg>
}
function Scatter({data:d,p,w,index,select}:Props){
  const {x:xs,values}=d
  if(!xs)return null
  const [left,right]=scales(p,d,'x',.15)
  const [bottom,top]=scales(p,d,'values',.15)
  const g=grid(w,w<400?265:308,{left,right,bottom,top})
  const{X,Y}=g
  const {zh,hidden,edit}=p
  const line=d.fit&&!hidden?(v:number)=>d.fit!.slope*v+d.fit!.offset:undefined
  const sx=sliderStep(right-left),sy=sliderStep(top-bottom),tags:Tag[]=[]
  const marks=values.map((v,i)=>{
    const x=xs[i]!,label=describe(d,i,zh)
    if(values.length<=5||edit&&i===index)tags.push({id:d.part.id,text:'('+n(x)+', '+n(v)+')',c:ink,x:X(x),y:Y(v)})
    return <Handle key={i} id={d.part.id} x={X(x)} y={Y(v)} value={v} name={label} c={edit&&i===index?hot:blue}
      pick={id=>{select(i);p.pick?.(id)}}
      move={edit?(u,w,key)=>{select(i);update(d,p,i,key&&!u?x:round(key?x+u*sx:g.valX(u),sx/10),key&&!w?v:round(key?v+w*sy:g.valY(w),sy/10))}:undefined}/>
  })
  return <Board g={g} name={zh?'散点':'Scatter plot'} xLabel={String(d.part.xLabel??'x')} yLabel={String(d.part.yLabel??'y')}
    over={<>{marks}<Tags tags={tags} w={w} h={g.h}/></>}>
    {line&&<g {...acc(d.stats.find(a=>a.part.show==='fit')!.part.id,zh?'拟合线与残差':'Fit and residuals',p)}>
      {values.map((v,i)=>{
        const x=xs[i]!,fit=line(x)
        return <path key={i} stroke={v>=fit?green:hot} strokeDasharray={v>=fit?undefined:'4 3'} strokeWidth={2}
          d={`M${X(x)} ${Y(v)}V${Y(fit)}`}/>
      })}
      <path d={`M${g.l} ${Y(line(left))}L${g.r} ${Y(line(right))}`} stroke={ink} strokeWidth={2.15}/>
    </g>}
  </Board>
}
export function Data({p,data:d,w}:{p:ChalkViewProps;data:Series;w:number}){
  const [current,select]=useState<number>()
  const {zh,edit}=p,{values,x,stats,part}=d
  const index=current!==undefined&&current<values.length?current:values.length-1
  const rendered=stats.filter(stat=>d.x||!['median','mean'].includes(String(stat.part.show)))
  return <div style={{marginBlock:6}}>
    {values.length<=14&&!x&&<InkLine id={part.id} p={p} style={{fontVariantNumeric:'tabular-nums',letterSpacing:'.02em'}}>
      {values.map(v=>n(v,6)).join('   ·   ')}{part.unit?'  '+part.unit:''}
    </InkLine>}
    {x?<Scatter data={d} p={p} w={w} index={index} select={select}/>:<DotPlot data={d} p={p} w={w} index={index} select={select}/>}
    {!p.hidden&&rendered.map(stat=><InkLine key={stat.part.id} id={stat.part.id} p={p}>
      {stat.note} {unitFor(part,stat.part)??''}
    </InkLine>)}
    {edit&&<div style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center'}}>
      <select aria-label={zh?'选一个观测值':'Observation'} value={index} onChange={e=>select(Number(e.currentTarget.value))}
        style={{font:'inherit',fontSize:13,color:ink,background:paper,border:'1px solid '+mix(sub,36),maxWidth:88,minHeight:34,borderRadius:6}}>
        {values.map((_,i)=><option key={i} value={i}>{zh?'第 '+(i+1)+' 个':'No. '+(i+1)}</option>)}
      </select>
      {x&&<NumberInput value={x[index]!} label="x" onChange={v=>update(d,p,index,v,values[index])}/>}
      <NumberInput value={values[index]!} label={x?'y':zh?'数值':'Value'} onChange={v=>update(d,p,index,x?.[index]??v,x?v:undefined)}/>
    </div>}
  </div>
}
