import {useState} from 'react'
import type {Change,Revise} from '../../../model/lecture/chalk/types.js'
import {insertIdler,preview,removeIdler} from '../../../model/lecture/chalk/linkage-change.js'
import {deg,machine,pretty,type Machine,type Node} from '../../../model/lecture/chalk/linkage-machine.js'
import {pair} from '../../../model/lecture/chalk/linkage-teach.js'
import {labelOf} from '../../../model/lecture/chalk/linkage-solve.js'
import type {Drawing} from './linkage-tools.js'

type Patch=Omit<Revise,'type'|'target'>
interface Field{key:string;label:string;value:number|undefined;unit?:string}
function params(m:Machine,n:Node,zh:boolean){
  const t=pair(zh),fields:Field[]=[],u=m.length
  const add=(key:string,label:string,value:number|undefined,unit=u)=>fields.push({key,label,value,unit})
  if(n.kind==='gear'){
    if(n.z)add('teeth',t('齿数','Teeth'),n.z,'')
    else add('r',t('节圆半径','Pitch radius'),n.r)
    if(n.m!==undefined&&n.part.module!==undefined)add('module',t('模数','Module'),n.m)
    if(n.link==='mesh'&&n.part.x===undefined&&n.part.y===undefined)
      add('bearing',t('连心线方向','Bearing'),Number(n.part.bearing??0),'°')
  }else if(n.kind==='crank')add('r',t('曲柄长','Crank length'),n.r)
  else if(n.kind==='joint'){
    add('ra',n.a.id+'–'+n.id,n.ra);add('rb',n.b.id+'–'+n.id,n.rb)
  }else if(n.kind==='slider'){
    add('r',t('连杆长','Rod length'),n.r)
    add('angle',t('导轨角','Rail angle'),Number(n.part.angle??0),'°')
    add('x',t('轨道原点 x','Rail x'),Number(n.part.x??0))
    add('y',t('轨道原点 y','Rail y'),Number(n.part.y??0))
  }else if(n.kind==='pivot'){
    add('x',t('轴心 x','Pivot x'),n.p.x);add('y',t('轴心 y','Pivot y'),n.p.y)
  }else{
    add('fraction',t('分点比例','Fraction'),n.fraction,'')
    add('offset',t('法向偏移','Offset'),n.offset)
  }
  if(n===m.source){
    add('rpm',t('转速','Speed'),m.rpm,'rpm')
    add('start',t('起始角','Start angle'),m.start/deg,'°')
    add('sweep',t('总转角','Sweep'),Math.abs(m.sweep/deg),'°')
  }
  return fields
}
function partName(n:Node,zh:boolean){
  const t=pair(zh)
  const name={gear:t('齿轮','Gear'),crank:t('曲柄','Crank'),pivot:t('定铰','Pivot'),
    point:t('标记','Marker'),slider:t('滑块','Slider'),joint:t('铰点','Joint')}
  return labelOf(n)+' · '+name[n.kind]
}
export function Controls({scene,m,edit,active,select,route,zh}:Drawing){
  const [issue,flag]=useState(''),[selected,setSelected]=useState(''),[draft,write]=useState<string>()
  const [teeth,change]=useState('')
  const t=pair(zh),n=m.byId.get(active??'')??m.source
  const all=params(m,n,zh),field=all.find(f=>f.key===selected)??all[0]!
  function apply(patch:Patch|(()=>Patch)){
    try{
      const a=typeof patch==='function'?patch():patch
      machine(preview(scene,{type:'revise',target:scene.id,...a}))
      flag('');edit?.(a)
    }catch(e){flag(e instanceof Error?e.message:t('请检查条件。','Check the inputs.'))}
  }
  const set=(c:Change,at=m.at)=>apply({set:[c],focus:[c.id],at})
  const submit=()=>{
    const v=Number(draft);write(undefined)
    if(!draft?.trim()||!Number.isFinite(v)||v===field.value)return
    const patch:Change={id:n.id,[field.key]:v}
    if(field.key==='rpm'&&n.part.cw!==undefined)patch.cw=v<0
    if(field.key==='rpm'&&v===0)patch.sweep=0
    if(field.key==='rpm'&&v!==0&&m.rpm===0)patch.sweep=360
    set(patch,(field.key==='sweep'||field.key==='rpm')&&!v?0:m.at)
  }
  const turn=(sweep:number)=>set({id:m.source.id,sweep},sweep?120:0)
  const marks=route.marks.filter(mk=>mk.fraction>1e-9&&mk.fraction<1-1e-9).slice(0,3)
  const meshed=n.kind==='gear'&&(n.link==='mesh'?n:m.gears.find(g=>g.parent===n&&g.link==='mesh'))
  const canRemove=meshed&&meshed===n&&m.gears.some(g=>g.parent===n&&g.link==='mesh')&&m.output!==n
  const point=m.links.find(n=>n.kind==='point')
  const trace=scene.parts.find(p=>p.kind==='trace')
  function addTrace(){
    if(n.kind!=='joint'&&n.kind!=='slider')return
    let id='P'
    while(scene.parts.some(p=>p.id===id))id+='_'
    apply({add:[{id,kind:'point',a:n.a.id,b:n.id,fraction:.5}],
      ...trace?{set:[{id:trace.id,of:id,value:'x'}]}:{},focus:[id]})
  }
  return <div className="lk-tools">
    <div className="lk-row">
      <select aria-label={t('选择零件','Select part')} value={n.id} onChange={e=>{
        select(e.currentTarget.value);setSelected('');write(undefined);flag('')
      }}>
        {m.ordered.map(v=><option key={v.id} value={v.id}>{partName(v,zh)}</option>)}
      </select>
      <select aria-label={t('选择参数','Select field')} value={field.key} onChange={e=>{setSelected(e.currentTarget.value);write(undefined)}}>
        {all.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}
      </select>
      <label className="lk-value">
        <input type="number" step="any" aria-label={field.label} value={draft??(field.value===undefined?'':String(+field.value.toPrecision(10)))}
          placeholder={t('未给','Unset')} onChange={e=>write(e.currentTarget.value)} onBlur={submit}
          onKeyDown={e=>{e.stopPropagation();if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape')write(undefined)}}/>
        {field.unit}
      </label>
    </div>
    <div className="lk-actions">
      {(n.kind==='joint'||n.kind==='slider')&&<>
        <button type="button" onClick={()=>set({id:n.id,branch:-n.branch})}>{t('换另一种装法','Flip branch')}</button>
        {!point&&<button type="button" onClick={addTrace}>{t('跟住连杆中点','Trace midpoint')}</button>}
      </>}
      {n.kind==='gear'&&n.part.of!==undefined&&n.part.bearing===undefined&&
        <button type="button" onClick={()=>set({id:n.id,link:n.link==='mesh'?'coax':'mesh'})}>
          {n.link==='mesh'?t('改成同轴','Mount on shaft'):t('改成外啮合','Mesh externally')}
        </button>}
      {canRemove&&<button type="button" onClick={()=>apply(()=>removeIdler(m,n))}>{t('取下这只惰轮','Remove idler')}</button>}
      {m.rpm!==0&&Math.abs(Math.abs(m.sweep/deg)-360)>1e-7&&
        <button type="button" onClick={()=>turn(360)}>{t('转满 1 圈','One full turn')}</button>}
      {marks.map((mk,j)=><button key={j} type="button" onClick={()=>turn(mk.sweep)}
        title={t('把这次转动的终点设在这里','Set this as the end of the sweep')}>
        {mk.what==='dead'?t('转到死点','Dead centre'):t('转到相切','Tangency')} {pretty((m.start+m.sweep*mk.fraction)/deg,5)}°
      </button>)}
    </div>
    {meshed&&meshed.z&&meshed.parent?.z&&<div className="lk-actions">
      <label>{meshed.parent.id} → {meshed.id} &nbsp;
        <input type="number" min="3" max="360" step="1" value={teeth} onChange={e=>change(e.currentTarget.value)}
          aria-label={t('惰轮齿数','Idler teeth')} placeholder={t('齿数','Teeth')}/>
      </label>
      <button type="button" disabled={!teeth} onClick={()=>apply(()=>insertIdler(m,meshed,Number(teeth)))}>
        {t('在中间加惰轮','Insert idler')}
      </button>
    </div>}
    {issue&&<span role="alert">{issue}</span>}
  </div>
}
