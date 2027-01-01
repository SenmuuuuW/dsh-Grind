import { useState } from 'react'
import type { Part } from '../../../model/lecture/chalk/types.js'
import { pair, round, same } from '../../../model/lecture/chalk/phasor-complex.js'
import { frequencyMax, frequencyMin, rlc, symbol } from '../../../model/lecture/chalk/phasor-net.js'
import { available } from '../../../model/lecture/chalk/phasor-wire.js'
import { clockEdit, insert } from '../../../model/lecture/chalk/phasor-revise.js'
import { blue, control, divider, hint, row, type Shared } from './phasor-ui.js'

function Numeric({v,title,change}:{v:number;title:string;change:(x:number)=>void}){
  return <label style={{display:'grid',gap:3,maxWidth:'100%'}}>{title}
    <input key={v} type="number" step="any" style={{...control,width:112,cursor:'text'}} defaultValue={+v.toPrecision(13)}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{
        const x=e.currentTarget.valueAsNumber
        if(Number.isFinite(x)&&x!==+v.toPrecision(13))change(x)
        e.currentTarget.value=String(+v.toPrecision(13))
      }}/>
  </label>
}
function quantity(v:number){
  const prefix=new Map([[0,''],[-3,'m'],[-6,'μ'],[-9,'n'],[-12,'p'],[-15,'f'],[3,'k'],[6,'M'],[9,'G']])
  const exp=v>0&&v<.1||v>=1000?3*Math.floor(Math.log10(v)/3):0
  return prefix.has(exp)?{factor:10**exp,label:prefix.get(exp)!}:{factor:1,label:''}
}
function Terminals({d}:{d:Shared}){
  const {active:e,edit,n,zh}=d,z=pair(zh)
  const [a,A]=useState(e.a),[b,B]=useState(e.b)
  const pinStyle={...control,width:84,cursor:'text'}
  return <div style={{...row,alignItems:'end',paddingTop:5}}>
    <label>{z('端点','Pin')} a <input style={pinStyle} value={a} maxLength={24} onChange={event=>A(event.currentTarget.value)}/></label>
    <label>{z('端点','Pin')} b <input style={pinStyle} value={b} maxLength={24} onChange={event=>B(event.currentTarget.value)}/></label>
    <button type="button" style={control} disabled={!a||!b||a===b||a===e.a&&b===e.b}
      onClick={()=>edit?.({set:[{id:e.id,a,b}]})}>{z('改接','Reconnect')} {e.id}</button>
    {e!==n.source&&<button type="button" style={control} onClick={()=>edit?.({drop:[e.id],focus:[n.source.id]})}>
      {z('移去','Remove')} {e.id}</button>}
    <div style={hint}>{z('已有节点','Nodes')} · {n.nodes.join(' / ')}</div>
  </div>
}
const types={R:'resistor',L:'inductor',C:'capacitor'} as const
const choices={R:['Ω','kΩ','MΩ'],L:['H','mH','μH'],C:['F','mF','μF','nF','pF']}
const factors:Record<string,number>={'k':1e3,'M':1e6,'m':1e-3,'μ':1e-6,'n':1e-9,'p':1e-12}
function More({d}:{d:Shared}){
  const {active:e,n,edit,scene,zh}=d
  const z=pair(zh)
  const [kind,change]=useState<keyof typeof types>('R')
  const [unit,setUnit]=useState('Ω')
  const [value,input]=useState('')
  const [way,attach]=useState<'series'|'parallel'>('parallel')
  function put(){
    const id=available(scene.parts.map(p=>p.id),kind)
    const p:Part={id,kind:types[kind],value:Number(value)*(factors[unit[0]!]??1)}
    edit?.(insert(n,p,e.id,way))
  }
  return <div style={{...row,alignItems:'end',paddingTop:5}}>
    <label style={{display:'grid',gap:3}}>{z('接法','Connection')}
      <select style={control} value={way} onChange={a=>attach(a.target.value==='series'?'series':'parallel')}>
        <option value="series">{z('串入','Series')}</option><option value="parallel">{z('并上','Parallel')}</option>
      </select>
    </label>
    <label style={{display:'grid',gap:3}}>{z('元件','Part')}
      <select style={control} value={kind} onChange={a=>{
        const key=a.currentTarget.value as keyof typeof types
        change(key)
        setUnit(key==='R'?'Ω':key==='L'?'mH':'μF')
      }}>
        <option value="R">{z('电阻','R')}</option><option value="L">{z('电感','L')}</option><option value="C">{z('电容','C')}</option>
      </select>
    </label>
    <label style={{display:'grid',gap:3}}>{z('数值','Value')}
      <input type="number" style={{...control,width:90,cursor:'text'}} step="any" value={value} onChange={ev=>input(ev.target.value)}/>
    </label>
    <label style={{display:'grid',gap:3}}>{z('单位','Unit')}
      <select style={control} value={unit} onChange={a=>setUnit(a.target.value)}>
        {choices[kind].map(u=><option key={u} value={u}>{u}</option>)}
      </select>
    </label>
    <button type="button" style={control} disabled={!value||Number(value)<=0||n.edges.length>=24} onClick={put}>
      {z('接到','Connect to')} {e.id}</button>
  </div>
}
export function Editor({d}:{d:Shared}){
  const {active:e,n,edit,zh,select}=d,z=pair(zh)
  if(!edit)return null
  const drive=e.kind==='source'||e.kind==='current'
  const q=quantity(e.value)
  const tune=(v:number)=>edit(clockEdit(n,v))
  const fr=n.resonance?.hz
  const type=drive?e.peak?z('峰值','Peak'):z('有效值','RMS'):e.id
  return <div style={{...divider,display:'grid',gap:9,fontSize:13}}>
    <div style={{...row,alignItems:'end'}}>
      <Numeric v={n.hz} title={z('频率 · Hz','Frequency · Hz')} change={tune}/>
      <label style={{display:'grid',gap:3,maxWidth:'100%'}}>{z('选择支路','Branch')}
        <select style={control} value={e.id} onChange={a=>select(n.edges.find(p=>p.id===a.currentTarget.value)!)}>
          {n.edges.map(p=><option key={p.id} value={p.id}>{p.id}</option>)}
        </select>
      </label>
      {(drive||rlc(e))&&<Numeric v={e.value/q.factor} title={type+' · '+q.label+symbol(e.kind)}
        change={v=>edit({set:[{id:e.id,value:v*q.factor}]})}/>}
      {drive&&<Numeric v={e.phase} title={z('初相 · °','Phase · °')} change={phase=>edit({set:[{id:e.id,phase}]})}/>}
      {e.kind==='switch'&&<button type="button" style={control}
        onClick={()=>edit({set:[{id:e.id,closed:!e.closed}]})}>{e.closed?z('断开','Open'):z('闭合','Close')}</button>}
    </div>
    <div style={row}>
      {fr&&fr>=frequencyMin&&fr<=frequencyMax&&!same(fr,n.hz,1e-12)&&n.mode!=='sweep'&&
        <button type="button" style={control} onClick={()=>tune(fr)}>{z('调到谐振点','Resonance')} {round(fr)} Hz</button>}
      {n.hz>=2*frequencyMin&&<button type="button" style={control} onClick={()=>tune(n.hz/2)}>f ÷ 2</button>}
      {n.hz<=frequencyMax/2&&<button type="button" style={control} onClick={()=>tune(n.hz*2)}>f × 2</button>}
    </div>
    <details>
      <summary style={{color:blue,cursor:'pointer'}}>{z('改接或增加支路','Rewire or add a branch')} · {e.id}</summary>
      <Terminals d={d} key={e.id+' '+e.a+' '+e.b}/>
      <More d={d}/>
    </details>
  </div>
}
