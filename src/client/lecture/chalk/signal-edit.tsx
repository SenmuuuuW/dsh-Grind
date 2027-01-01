import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { ChalkViewProps, Part, Revise } from '../../../model/lecture/chalk/types.js'
import { args, bitIndex, firstSample, gates, indexAt, multi, sampling } from '../../../model/lecture/chalk/signal-network.js'
import { brief, fmt } from '../../../model/lecture/chalk/signal-read.js'
import { preview } from '../../../model/lecture/chalk/signal-revise.js'
import { solve, weight, type Trace } from '../../../model/lecture/chalk/signal-solve.js'
import { blue, dim, hot, ink, line, paper } from './signal-diagram.js'

type Delta=Omit<Revise,'type'|'target'>
const field:CSSProperties={font:'inherit',color:ink,background:paper,boxSizing:'border-box',
  border:`1px solid ${line}`,borderRadius:7,minHeight:34,maxWidth:'100%',padding:'4px 7px',cursor:'pointer'}
export const button:CSSProperties={...field,color:blue,fontWeight:600,padding:'5px 10px'}
const bar:CSSProperties={display:'flex',alignItems:'end',gap:'7px 10px',flexWrap:'wrap',minWidth:0}
function NumberInput({label,v,commit,integer}:{label:string;v:number;commit:(x:number)=>void;integer?:boolean}){
  return <label style={{display:'grid',gap:3,maxWidth:'100%'}}>
    {label}
    <input type="number" step={integer?1:'any'} key={String(v)} defaultValue={v}
      style={{...field,width:105,cursor:'text'}} onBlur={e=>{
        const el=e.currentTarget
        if(Number.isFinite(el.valueAsNumber)&&el.valueAsNumber!==v)commit(el.valueAsNumber)
        el.value=String(v)
      }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
  </label>
}
function knobs(p:Part,zh:boolean):[string,string,(number|undefined)?,boolean?][]{
  const z=(a:string,b:string)=>zh?a:b
  const lag:[string,string,number,boolean]=['delay',z('延后 · 格','Delay · ticks'),0,true]
  const init:[string,string,number]=['initial',z('初值','Initial'),0]
  switch(p.kind){
    case 'clock':return [['period',z('周期 · 格','Period · ticks'),undefined,true],
      ['high',p.invert?z('低 · 格','Low · ticks'):z('高 · 格','High · ticks'),undefined,true],lag]
    case 'pulse':return [['start',z('起点 n','Start n'),0,true],['width',z('宽度 · 格','Width · ticks'),undefined,true]]
    case 'step':return [['value',z('终值','Step value')],['start',z('起点 n','Start n'),0,true],init]
    case 'bits':return [['hold',z('每位 · 格','Ticks/bit'),1,true],lag]
    case 'sin':case 'cos':return [p.freq!==undefined?['freq','Hz']:['cycles',z('周/格','Cycles/tick')],
      ['amp',z('峰值','Peak'),1],['phase','φ · °',0],['offset',z('直流分量','DC'),0]]
    case 'delay':return [['lag',z('延后 · 格','Delay · ticks'),undefined,true],init]
    case 'dff':case 'sample':return typeof p.initial==='number'?[init]:[]
    case 'gain':return [['gain',z('增益','Gain')],['bias',z('偏置','Bias'),0]]
    case 'lag':return [['tau','τ · s'],['gain','K',1],init]
    case 'integral':return [init]
    case 'threshold':return [['level',z('门限','Threshold')]]
    case 'clip':return [['min',z('下限','Min')],['max',z('上限','Max')]]
  }
  return []
}
export interface EditorProps extends ChalkViewProps {
  net:Trace;active:Part;select:(id:string)=>void;sample?:number|undefined
}
export function Editor({scene,net,active:p,edit,select,zh,sample}:EditorProps){
  const [warning,warn]=useState('')
  const z=(a:string,b:string)=>zh?a:b
  const apply=(delta:Delta)=>{
    try{
      const next=preview(scene,{...delta,type:'revise',target:scene.id})
      solve(next)
      edit?.(delta)
      warn('')
    }catch(e){warn(e instanceof Error?e.message:z('请检查这一步的连接。','Check this connection.'))}
  }
  const patch=(values:Record<string,number|string|number[]|string[]|boolean>)=>{
    const clear=p.kind==='seq'&&values.start!==undefined?net.parts.filter(t=>t.kind==='conv'&&t.column&&args(t).includes(p.id)):[]
    apply({set:[{id:p.id,...values},...clear.map(t=>({id:t.id,column:false}))]})
  }
  const numeric=knobs(p,zh)
  const ports=args(p)
  const bit=p.kind==='bits'?bitIndex(p,net.at):-1
  const seq=p.kind==='seq'?p.values as number[]:[]
  const signed=seq.length>0&&net.parts.every(v=>v.kind==='seq'||v.kind==='conv')
  const first=seq.length?firstSample(p):0
  const actual=(sample??indexAt(net))-first
  const index=signed&&(actual<0||actual>=seq.length)?0:actual
  const sum=p.kind==='sum'?ports.map((_,i)=>weight(p,i)):[]
  const changeWire=(i:number,id:string)=>{
    if(multi.includes(p.kind))patch({inputs:ports.map((v,j)=>j===i?id:v)})
    else patch({[i?'clock':'input']:id})
  }
  return <div style={{display:'grid',gap:10,padding:'10px 3px',fontSize:13,color:dim,borderTop:`1px solid ${line}`}}>
    <div style={bar}>
      <label style={{display:'grid',gap:3,maxWidth:'100%'}}>{z('改哪一路','Edit track')}
        <select value={p.id} style={field} onChange={e=>{warn('');select(e.target.value)}}>
          {net.parts.map(s=><option key={s.id} value={s.id}>{s.id} · {brief(s,zh)}</option>)}
        </select>
      </label>
      {p.kind==='bits'&&bit>=0&&<button type="button" style={button} onClick={()=>{
        const bits=String(p.bits)
        patch({bits:bits.slice(0,bit)+(bits[bit]==='1'?'0':'1')+bits.slice(bit+1)})
      }}>{z(`翻转第 ${bit+1} 位`,`Flip bit ${bit+1}`)}</button>}
      {sampling(p)&&<button type="button" style={button}
        onClick={()=>patch({edge:p.edge==='fall'?'rise':'fall'})}>
        {p.edge==='fall'?z('改用 ↑ 上升沿','Sample on ↑'):z('改用 ↓ 下降沿','Sample on ↓')}</button>}
      {p.kind==='clock'&&<button type="button" style={button}
        onClick={()=>patch({invert:!p.invert})}>{z('翻转时钟','Invert clock')}</button>}
      {gates.includes(p.kind)&&p.kind!=='not'&&<label style={{display:'grid',gap:3}}>{z('换门','Gate')}
        <select value={p.kind} style={field} onChange={e=>apply({drop:[p.id],add:[{...p,kind:e.target.value}]})}>
          {gates.filter(k=>k!=='not').map(k=><option key={k} value={k}>{k.toUpperCase()}</option>)}
        </select>
      </label>}
      {seq.length>index&&index>=0&&<NumberInput key={p.id+index} label={`${p.id}[${index+first}]`} v={seq[index]!}
        commit={x=>patch({values:seq.map((v,j)=>j===index?x:v)})}/>}
      {signed&&<NumberInput label={z('首项下标','First index')} v={first} integer commit={start=>patch({start})}/>}
      {numeric.map(([key,label,fallback,integer])=><NumberInput key={p.id+key} label={label}
        v={(p[key]??fallback) as number} integer={!!integer} commit={x=>patch({[key]:x})}/>)}
    </div>
    {ports.length>0&&<div style={bar}>
      {ports.map((ref,i)=><label key={i} style={{display:'grid',gap:3,maxWidth:'100%'}}>
        {sampling(p)?i?z('时钟','Clock'):z('数据','Data'):z('输入','Input')+' '+(i+1)}
        <select style={field} value={ref} onChange={e=>changeWire(i,e.target.value)}>
          {net.parts.filter(s=>sampling(p)&&i?['clock','pulse','bits'].includes(s.kind):s.id!==p.id||ref===p.id)
            .map(s=><option key={s.id} value={s.id}>{s.id}</option>)}
        </select>
      </label>)}
      {sum.map((v,i)=><NumberInput key={i} v={v} label={z('权重','Weight')+' '+(i+1)}
        commit={x=>patch({weights:sum.map((a,j)=>i===j?x:a)})}/>)}
    </div>}
    {p.kind==='filter'&&<details>
      <summary style={{cursor:'pointer'}}>{z('滤波系数','Filter coefficients')}</summary>
      <div style={bar}>
        {(['b','a'] as const).map(k=>(p[k] as number[]|undefined)?.map((v,i,a)=>
          <NumberInput key={k+i} v={v} label={k+'['+i+']'} commit={x=>patch({[k]:a.map((a,j)=>j===i?x:a)})}/>))}
      </div>
    </details>}
    {p.kind==='bits'&&<div style={{display:'flex',gap:3,flexWrap:'wrap'}}>
      {(p.bits as string).length<=32&&Array.from(p.bits as string,(v,i)=><button type="button" key={i}
        aria-label={z(`第 ${i+1} 位 ${v}，点击翻转`,`Bit ${i+1} is ${v}, click to toggle`)}
        style={{...field,width:32,padding:2,borderColor:bit===i?blue:line,color:bit===i?blue:ink}}
        onClick={()=>{
          const bits=String(p.bits),start=i*Number(p.hold??1)+Number(p.delay??0)
          apply({set:[{id:p.id,bits:bits.slice(0,i)+(v==='1'?'0':'1')+bits.slice(i+1)}],
            at:start>net.end?net.at:start})
        }}>{v}</button>)}
    </div>}
    {p.kind==='clock'&&<span>{z('高电平占','High')} {fmt(100*(p.invert?1-Number(p.high)/Number(p.period):
        Number(p.high)/Number(p.period)))}%</span>}
    {warning&&<span role="alert" style={{color:hot}}>{warning}</span>}
  </div>
}
