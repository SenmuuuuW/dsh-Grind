import { useState } from 'react'
import type { Part } from '../../../model/lecture/chalk/types.js'
import { energyLabel, pair } from '../../../model/lecture/chalk/quantum-base.js'
import { fresh } from '../../../model/lecture/chalk/quantum-text.js'
import { ordered } from '../../../model/lecture/chalk/quantum-revise.js'
import type { Solution } from '../../../model/lecture/chalk/quantum-solve.js'
import type { Run } from '../../../model/lecture/chalk/quantum-evolve.js'
import type { Thermal } from '../../../model/lecture/chalk/quantum-thermal.js'
import { blue, button, hint, hr, ink, row, type Props } from './quantum-ui.js'

type Update=(field:string,n:number|string)=>void
const input={...button,color:ink}
function Field({p,k,name,update,initial,step='any'}:{p:Part;k:string;name:string;update:Update;initial?:number;step?:number|string}){
  const v=Number(p[k]??initial)
  return <label style={{display:'grid',gap:3,maxWidth:'100%'}}>{name}
    <input type="number" key={p.id+'-'+k+'-'+v} step={step} defaultValue={v} style={{...input,width:108,cursor:'text'}}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={e=>{
        const n=e.currentTarget.valueAsNumber
        if(Number.isFinite(n)&&n!==v)update(k,n)
        e.currentTarget.value=String(v)
      }}/>
  </label>
}
function Choose({name,value,items,onChange}:{name:string;value:string;items:string[][];onChange:(x:string)=>void}){
  return <label style={{display:'grid',gap:3,maxWidth:'100%'}}>{name}
    <select value={value} style={input} onChange={e=>onChange(e.target.value)}>
      {items.map(([k,s])=><option key={k} value={k}>{s}</option>)}
    </select>
  </label>
}
function BathEditor({t,props}:{t:Thermal;props:Props}){
  const {apply,zh,scene,selected,select}=props
  const z=pair(zh),levels=scene.parts.filter(p=>p.kind==='level')
  const p=selected.kind==='level'?selected:levels[0]!
  const edit:Update=(k,n)=>apply?.({set:[{id:p.id,[k]:n}]})
  const [energy,setEnergy]=useState('')
  const [g,setG]=useState('1')
  return <>
    <div style={{...row,alignItems:'end'}}>
      <Field p={t.bath} name={t.unit==='ε'?'k_B T/ε':z('终温 · K','Final T · K')} k="temperature"
        update={(k,n)=>apply?.({set:[{id:t.bath.id,[k]:n}]},true)}/>
      <Choose name={z('选择能级','Level')} value={p.id} items={levels.map(o=>[o.id,o.id])}
        onChange={id=>select(levels.find(o=>o.id===id)!)}/>
      <Field p={p} k="energy" name={energyLabel(t.unit)} update={edit}/>
      <Field p={p} k="g" name={z('简并度 g','Degeneracy g')} step={1} initial={1} update={edit}/>
      {levels.length>1&&<button type="button" style={button} onClick={()=>apply?.({drop:[p.id],focus:[levels.find(l=>l.id!==p.id)!.id]})}>
        {z('移去','Remove')} {p.id}</button>}
    </div>
    {levels.length<16&&<details>
      <summary style={{...hint,cursor:'pointer',color:blue}}>{z('增加一个能级','Add a level')}</summary>
      <div style={{...row,paddingTop:5}}>
        <label>{energyLabel(t.unit)} <input type="number" step="any" value={energy} style={{...input,width:92}}
          onChange={e=>setEnergy(e.target.value)}/></label>
        <label>g <input type="number" min={1} step={1} value={g} style={{...input,width:68}} onChange={e=>setG(e.target.value)}/></label>
        <button type="button" disabled={energy===''||g===''} style={button} onClick={()=>{
          const id=fresh(scene.parts,'E')
          apply?.({add:[{id,kind:'level',energy:Number(energy),g:Number(g)}],focus:[id]})
        }}>{z('加入','Add')}</button>
      </div>
    </details>}
  </>
}
const axes=['x','y','z','-x','-y','-z']
function ChainEditor({t,props}:{t:Run;props:Props}){
  const {apply,zh,scene,selected:p,select}=props
  const z=pair(zh),path=t.type==='path'
  const [axis,setAxis]=useState('y')
  const [angle,setAngle]=useState('90')
  const list=t.ops.map(o=>o.p)
  const ids=list.map(x=>x.id),pos=ids.indexOf(p.id)
  const choose=[t.initial,...list,...t.trials?[t.trials]:[]]
  const update:Update=(k,n)=>apply?.({set:[{id:p.id,[k]:n}]},true)
  function move(j:number){
    const reordered=[...ids]
    reordered.splice(pos,1)
    reordered.splice(j,0,p.id)
    apply?.(ordered(scene,reordered),true)
  }
  function remove(id:string){
    const remain=ids.filter(k=>k!==id)
    apply?.(ordered(scene,remain,{drop:[id],focus:[remain.at(-1)??t.initial.id]}),true)
  }
  function insert(element:Part,j:number){
    const next=[...ids]
    next.splice(j,0,element.id)
    apply?.(ordered(scene,next,{add:[element],focus:[element.id]}),true)
  }
  const record=list.slice(0,-1).find(x=>x.kind==='measure')
  const lastBS=list.findLastIndex(x=>x.kind==='splitter')
  const label:Record<string,string>={
    angle:z('角度 · °','Angle · °'),reflectance:'R · 0–1',theta:'θ · °',phi:'φ · °',
    freq:'f · Hz',omega:'ω · rad/s',time:'t · s',gap:'Δ · '+String(p.unit??''),visibility:'η · 0–1',length:'|r| · 0–1',
    count:z('试验次数','Trials'),seed:z('种子','Seed'),
  }
  return <>
    <div style={{...row,alignItems:'end'}}>
      <Choose name={z('改哪一步','Edit stage')} items={choose.map(a=>[a.id,a.id])} value={p.id}
        onChange={id=>select(choose.find(o=>o.id===id)!)}/>
      {!path&&p.kind!=='trials'&&p.theta===undefined&&<Choose name={z('轴','Axis')} value={String(p.axis)}
        items={Array.from(new Set([String(p.axis),...axes])).map(a=>[a,a])} onChange={x=>update('axis',x)}/>}
      {p.kind==='path'&&<Choose name={z('输入口','Input')} items={[['A','A'],['B','B']]} value={String(p.port)} onChange={x=>update('port',x)}/>}
      {p.kind==='phase'&&<Choose name={z('移相臂','Arm')} items={[['A','A'],['B','B']]} value={String(p.arm??'B')} onChange={x=>update('arm',x)}/>}
      {Object.keys(label).filter(k=>typeof p[k]==='number'||p.kind==='spin'&&k==='length'||p.theta!==undefined&&k==='phi'||
        p.kind==='trials'&&k==='seed').map(k=><Field key={p.id+k} p={p} k={k} name={label[k]!} update={update}
          initial={k==='length'?1:k==='seed'?17:0} step={k==='count'||k==='seed'?1:'any'}/>)}
      {p.kind==='measure'&&<Choose name={z('测完后保留','Keep after measuring')}
        items={[['both',z('两支','Both')],['plus',path?'A':'+'],['minus',path?'B':'−']]} value={String(p.keep??'both')}
        onChange={v=>update('keep',v)}/>}
    </div>
    <div style={row}>
      {pos>0&&<button type="button" style={button} onClick={()=>move(pos-1)}>{z('← 前移','← Earlier')}</button>}
      {pos>=0&&pos<ids.length-1&&<button type="button" style={button} onClick={()=>move(pos+1)}>{z('后移 →','Later →')}</button>}
      {pos>=0&&<button type="button" style={button} onClick={()=>remove(p.id)}>{z('移去','Remove')} {p.id}</button>}
      {path&&lastBS>0&&<button type="button" style={button} onClick={()=>
        record?remove(record.id):insert({id:fresh(scene.parts,'M'),kind:'measure'},lastBS)}>
        {record?z('不记录路径','Remove path readout'):z('合束前记录路径','Read the path before recombining')}</button>}
      {!t.trials&&list.at(-1)?.kind==='measure'&&<button type="button" style={button}
        onClick={()=>apply?.({add:[{id:fresh(scene.parts,'shots'),kind:'trials',count:1,seed:17}]},true)}>
        {z('模拟 1 次','Simulate once')}</button>}
      {t.trials&&<button type="button" style={button} onClick={()=>apply?.({
        set:[{id:t.trials!.id,seed:(t.seed+1)>>>0}]},true)}>{z('换一组样本','New sample')}</button>}
    </div>
    {!path&&t.ops.length<16&&<details>
      <summary style={{...hint,color:blue,cursor:'pointer'}}>{z('加一次旋转或测量','Add a rotation or measurement')}</summary>
      <div style={{...row,alignItems:'end',paddingTop:6}}>
        <Choose name={z('方向','Axis')} value={axis} items={axes.map(a=>[a,a])} onChange={setAxis}/>
        <label style={{display:'grid'}}>{z('角度 · °','Angle · °')}
          <input type="number" value={angle} step="any" onChange={e=>setAngle(e.target.value)} style={{...input,width:88}}/>
        </label>
        <button type="button" style={button} disabled={angle===''} onClick={()=>
          insert({id:fresh(scene.parts,'r'),kind:'rotate',axis,angle:Number(angle)},pos>=0?pos:0)}>
          {z('在这一步前旋转','Rotate before this step')}</button>
        <button type="button" style={button} onClick={()=>insert({id:fresh(scene.parts,'m'),kind:'measure',axis},ids.length)}>
          {z('在最后测量','Measure at the end')}</button>
      </div>
    </details>}
  </>
}
export function Editor(props:Props&{t:Solution}){
  return <div style={{...hr,display:'grid',gap:9,color:ink,fontSize:13}}>
    {props.t.kind==='thermal'?<BathEditor t={props.t} props={props}/>:<ChainEditor t={props.t} props={props}/>}
  </div>
}
