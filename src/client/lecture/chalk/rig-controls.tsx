import {useState,type FormEvent} from 'react'
import {addForce,editableValues,removeLoad,retarget,type Edit} from '../../../model/lecture/chalk/rig-edit.js'
import {isBeam,n,text} from '../../../model/lecture/chalk/rig-geo.js'
import type {Rig} from '../../../model/lecture/chalk/rig-solve.js'
import {forceName} from '../../../model/lecture/chalk/rig-teach.js'

export type Submit=(make:()=>Edit)=>void
function numeric(raw:string,zh:boolean){
  const v=raw.trim().replace(/−/g,'-')
  if(!/^[+-]?(?:\d*\.?\d+|\d+\.)(?:[eE][+-]?\d+)?$/.test(v)||!Number.isFinite(Number(v)))
    throw Error(text(zh)('请输入一个数。','Enter a number.'))
  return Number(v)
}
function Entry({name,unit,raw,submit,send,zh}:{name:string;unit:string;raw:number;zh:boolean;submit:Submit;send:(v:number)=>Edit}){
  const [draft,set]=useState(String(raw))
  const apply=()=>{
    const v=draft.trim()
    if(v!==String(raw))submit(()=>send(numeric(v,zh)))
  }
  return <label className="grg-field"><span>{name}</span>
    <span className="grg-number"><input aria-label={name} type="text" inputMode="decimal" value={draft}
      onChange={e=>set(e.currentTarget.value)} onBlur={apply}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
        if(e.key==='Escape')set(String(raw))
        if(e.key==='ArrowUp'||e.key==='ArrowDown'){
          e.preventDefault()
          submit(()=>send(raw+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?.1:1)))
        }
      }}/><small>{unit}</small></span>
  </label>
}
function More({r,zh,submit,select}:{r:Rig;zh:boolean;submit:Submit;select:(id:string)=>void}){
  const t=text(zh)
  const [k,choose]=useState(0),beam=r.beams[k]??r.beams[0]!
  function place(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget),read=(key:string)=>numeric(String(data.get(key)??''),zh)
    submit(()=>{
      const d=read('d'),F=read('F'),angle=read('angle')
      if(F<0)throw Error(t('请输入非负的大小。','Enter a nonnegative magnitude.'))
      const patch=addForce(r,beam,d,F,angle)
      select(patch.focus![0]!)
      return patch
    })
  }
  return <details className="grg-add"><summary>{t('再放一个力','Add a force')}</summary>
    <form onSubmit={place} className="grg-fields">
      {r.beams.length>1&&<label>{t('杆','Beam')}<select value={k} onChange={e=>choose(Number(e.target.value))}>
        {r.beams.map((b,i)=><option value={i} key={b.id}>{b.id}</option>)}</select></label>}
      {[
        ['d',t('距 '+beam.a.id,'From '+beam.a.id),r.l],
        ['F',t('力的大小','Magnitude'),r.u],
        ['angle',t('方向角','Angle'),'°'],
      ].map(([name,label,unit])=><label key={name} className="grg-field">
        <span>{label}</span>
        <span className="grg-number"><input name={name} type="text" required inputMode="decimal"
          aria-label={t('新增','New ')+label} placeholder={name==='d'?'0…'+n(beam.len,4):undefined}/><small>{unit}</small></span>
      </label>)}
      <button type="submit">{t('放到杆上','Attach')}</button>
    </form>
  </details>
}
interface ControlsProps {r:Rig;zh:boolean;selected:string;select:(id:string)=>void;submit:Submit}
export function Controls({r,zh,selected,select,submit}:ControlsProps){
  const t=text(zh),items=r.parts.filter(p=>p.kind!=='setup'&&!isBeam(p))
  const active=items.find(x=>x.id===selected)??r.selected?.p??items[0]!
  const {keys}=editableValues(active,r,zh)
  const load=r.loads.find(x=>x.id===active.id)
  const at=load&&load.a.on&&load.a.p.kind==='point'?load.a:undefined
  const where=at?editableValues(at.p,r,zh).keys:[]
  const fields=[[active.id,keys],[at?.id??'',where]] as const
  return <section className="grg-controls" aria-label={t('调整受力图','Edit forces')}>
    <div className="grg-row">
      <label>{t('调整','Edit')}<select aria-label={t('选择部件','Select part')} value={active.id}
        onChange={e=>select(e.currentTarget.value)}>{items.map(p=><option key={p.id} value={p.id}>{p.id+' · '+forceName(p,zh)}</option>)}</select></label>
      <label>{t('绕哪点','About')}<select aria-label={t('矩心','Moment centre')} value={r.origin.id}
        onChange={e=>{
          const about=e.currentTarget.value
          submit(()=>retarget(r,{about},{at:r.end,focus:[active.id]}))
        }}>{r.nodes.map(p=><option key={p.id} value={p.id}>{p.id}</option>)}</select></label>
      {load&&r.loads.length>1&&<button onClick={()=>submit(()=>removeLoad(r,active,zh))} type="button">{t('移去这个力','Remove force')}</button>}
    </div>
    <div className="grg-fields">{fields.flatMap(([id,fields])=>fields.map(f=><Entry key={id+f.k+f.v}
      name={f.name} unit={f.unit} raw={f.v} zh={zh} submit={submit}
      send={value=>({set:[{id,[f.k]:value}],focus:[active.id],at:r.end})}/>))}</div>
    {r.beams.length>0&&<More r={r} zh={zh} submit={submit} select={select}/>}
    <div className="grg-help">{t('拖圆点改位置，拖力箭头改大小和方向。向右为 0°，逆时针为正。','Drag a joint to move it, or a force to change it. Angles start to the right and increase counterclockwise.')}</div>
  </section>
}
