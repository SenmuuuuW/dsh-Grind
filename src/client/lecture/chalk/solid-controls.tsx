import {useState,type KeyboardEvent} from 'react'
import type {ChalkViewProps,Part,Revise} from '../../../model/lecture/chalk/types.js'
import {nextId,preview} from '../../../model/lecture/chalk/solid-change.js'
import {axes,letters,world,type World} from '../../../model/lecture/chalk/solid-space.js'
import {equation,label} from '../../../model/lecture/chalk/solid-explain.js'
type Edit=Omit<Revise,'type'|'target'>
type Props=ChalkViewProps&{w:World;chosen:Part}
const names:Record<string,[string,string]>={
  r:['半径','Radius'],w:['长 x','Length x'],d:['宽 y','Depth y'],h:['高','Height'],size:['棱长','Edge'],
  x:['位置 x','Position x'],y:['位置 y','Position y'],z:['位置 z','Position z'],
  from:['起点','From'],to:['终点','To'],
  depth:['孔深','Bore depth'],u:['偏移 u','Offset u'],v:['偏移 v','Offset v'],gap:['间距','Gap'],
}
function options(p:Part,w:World):[string,number][]{
  const keys=p.kind==='hole'?['r','depth','u','v']:p.kind==='box'?['w','d','h']:p.kind==='cube'?['size']:
    p.kind==='sphere'?['r']:p.kind==='revolve'?['from','to']:['r','h']
  if(p.kind!=='hole'&&p.kind!=='revolve')keys.push('x','y','z')
  if(p.face)keys.push('gap')
  return keys.map(key=>{
    if(key==='depth'&&p[key]===undefined){
      const body=w.bodies.find(b=>b.part.id===p.of)!,h=body.holes.find(h=>h.part.id===p.id)!
      return [key,h.size[h.a]]
    }
    return [key,Number(p[key]??0)]
  })
}
function Input({value,unit,name,apply}:{value:number;unit:string;name:string;apply:(n:number)=>void}){
  const [draft,write]=useState<string>()
  const submit=()=>{
    const n=Number(draft)
    if(draft?.trim()&&Number.isFinite(n)&&n!==value)apply(n)
    write(undefined)
  }
  const key=(e:KeyboardEvent<HTMLInputElement>)=>{
    e.stopPropagation()
    if(e.key==='Enter')e.currentTarget.blur()
    if(e.key==='Escape')write(undefined)
  }
  return <span className="sc-number">
    <input aria-label={name} type="number" step="any" inputMode="decimal" value={draft??String(+value.toPrecision(10))}
      onKeyDown={key} onChange={e=>write(e.target.value)} onBlur={submit}/>
    {unit}
  </span>
}
export function Controls({scene,w,zh,chosen,edit}:Props){
  const t=(a:string,b:string)=>zh?a:b
  const [issue,flag]=useState(''),[field,choose]=useState('')
  const p=w.plane,list=options(chosen,w),[key,value]=list.find(([k])=>k===field)??list[0]!
  const views=scene.parts.find(p=>p.kind==='views')
  const send=(a:Edit)=>{
    try{
      world(preview(scene,{...a,type:'revise',target:scene.id}))
      flag('');edit?.(a)
    }catch(e){flag(e instanceof Error?e.message:t('请检查尺寸。','Check dimensions.'))}
  }
  const setPos=(n:number)=>p&&send({set:[{id:p.part.id,pos:n}],at:p.part.from!==undefined?w.end:w.at})
  const a=p?.axis??2
  const size=w.bodies[0]!.center
  const axis=(index:0|1|2)=>{
    const next:Part={kind:'slice',id:nextId(scene,'S'),axis:letters[index],pos:size[index]}
    send({drop:p?[p.part.id]:[],add:[next],at:scene.parts.some(p=>p.kind==='move')?w.at:0,focus:[next.id]})
  }
  const close=()=>{
    if(p)send({drop:[p.part.id],at:scene.parts.some(p=>p.kind==='move')?w.at:0,focus:[chosen.id]})
    else axis(w.bodies[0]!.revolved?w.bodies[0]!.a:2)
  }
  const resetPlane=()=>{
    if(!p)return
    const center=w.bodies[0]!.center
    setPos(axes.reduce<number>((d,i)=>d+p.n[i]*center[i],0))
  }
  const low=p?Math.min(p.pos,p.range[0]):0,high=p?Math.max(p.pos,p.range[1]):0
  const sliderName=t('移动切面','Slide the plane')
  const keyLabel=names[key]![zh?0:1]
  return <div className="sc-adjust">
    {p&&<div className="sc-lane">
      <span>{sliderName}</span>
      <input aria-label={sliderName} aria-valuetext={equation(p)} type="range" min={low} max={high} step="any" value={p.pos}
        onChange={e=>setPos(+Number(e.currentTarget.value).toPrecision(7))}/>
      <Input name={t('切面常数','Plane offset')} value={p.pos} unit={w.unit} apply={setPos}/>
    </div>}
    <div className="sc-actions">
      <button type="button" onClick={close}>{p?t('看完整实体','Remove cut'):t('切开','Cut open')}</button>
      {p&&<>
        {axes.map(i=><button type="button" key={i} aria-label={t('垂直于 ','Normal to ')+letters[i]}
          aria-pressed={p.axis!==undefined&&a===i} onClick={()=>axis(i)}>{letters[i]}</button>)}
        <button type="button" onClick={resetPlane}>{t('过中心','Through centre')}</button>
      </>}
      <button type="button" aria-pressed={!!views} onClick={()=>views?send({drop:[views.id],focus:[chosen.id]}):
        send({add:[{id:nextId(scene,'V'),kind:'views'}]})}>{t('三视图','Three views')}</button>
    </div>
    <div className="sc-edit">
      <span>{label(chosen,zh)}</span>
      <select aria-label={t('选择尺寸','Choose dimension')} value={key} onChange={e=>choose(e.target.value)}>
        {list.map(([k])=><option key={k} value={k}>{names[k]![zh?0:1]}</option>)}
      </select>
      <Input key={chosen.id+key} value={value} unit={w.unit} name={keyLabel}
        apply={n=>send({set:[{id:chosen.id,[key]:n}],focus:[chosen.id]})}/>
    </div>
    {chosen.base&&<small>{t('位置按相对基准件的偏移量填写。','Positions are offsets from the base part.')}</small>}
    {issue&&<span role="alert">{issue}</span>}
  </div>
}
