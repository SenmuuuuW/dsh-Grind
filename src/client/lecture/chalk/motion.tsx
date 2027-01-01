import { useState } from 'react'
import { clockOf,n,where } from '../../../model/lecture/chalk/motion-calc.js'
import { bodyOf } from '../../../model/lecture/chalk/motion.js'
import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { Numeric } from './controls.js'
import { Forces } from './motion-force.js'
import { Field, Optics } from './motion-light.js'

const fields:Record<string,[string,string,string]>={
  m:['质量','Mass','kg'],slope:['倾角','Slope','°'],mu:['动摩擦因数','Kinetic μ',''],static:['静摩擦因数','Static μ',''],
  g:['重力加速度','Gravity','m/s²'],speed:['沿面初速','Initial velocity','m/s'],value:['大小','Magnitude','N'],angle:['角度','Angle','°'],
  fx:['水平分力','Horizontal force','N'],fy:['竖直分力','Vertical force','N'],start:['施力时刻','Start','s'],end:['撤去时刻','End','s'],
  k:['库仑常数','Coulomb constant','N·m²/C²'],x:['横坐标','Position x','m'],y:['纵坐标','Position y','m'],q:['电荷量','Charge','nC'],n:['折射率','Index',''],depth:['相对厚度','Relative thickness',''],
  duration:['观察时长','Duration','s'],ex:['电场 x','Electric field x','N/C'],ey:['电场 y','Electric field y','N/C'],bz:['磁场 z','Magnetic field z','T'],
  vx:['初速 x','Velocity x','m/s'],vy:['初速 y','Velocity y','m/s'],
}

export function View(props:ChalkViewProps) {
  const {scene:s,edit,zh,hidden}=props
  const family=where(s)
  const [selected,select]=useState('')
  const meter=s.parts.find(o=>o.kind==='probe')
  const active=meter?.stage===1&&selected?selected:s.focus?.at(-1)??selected
  const list=s.parts.filter(p=>p.kind!=='clock').concat(clockOf(s)??[])
  const p=list.find(x=>x.id===active)??list.find(x=>x.kind==='force')??list[0]!
  const mode=(id:string)=>{
    select(id)
    if(meter?.stage!==1||meter.id!==id)edit?.({focus:[id]})
  }
  const insert=(kind:'layer'|'force'|'charge')=>{
    let ix=1
    const prefix=kind==='layer'?'M':kind==='charge'?'Q':'F'
    while(s.parts.some(p=>p.id===prefix+ix))ix++
    const id=prefix+ix
    const fresh:Part=kind==='layer'?{kind,id,n:1}:kind==='force'?{kind,id,on:bodyOf(s).id,angle:90,value:1}:
      {kind,id,x:Math.max(...s.parts.map(q=>n(q,'x')))+1,y:0,q:1}
    edit?.({add:[fresh],focus:[id]})
  }
  const canDrop=p.kind==='force'||['charge','layer'].includes(p.kind)&&list.filter(o=>o.kind===p.kind).length>1
  const preset=family==='body'?'force':family==='ray'?'layer':'charge'
  const title=family==='body'?(zh?'加一支力':'Add force'):family==='ray'?(zh?'加一层':'Add layer'):(zh?'加电荷':'Add charge')
  const units=family==='body'?(zh?'力用 N · 右为正 x，上为正 y':'Forces in N · +x right, +y up'):
    family==='ray'?(zh?'平行界面 · 角度从法线量起':'Parallel layers · angles from normal'):(zh?'真空点电荷 · 位置用 m':'Point charges in vacuum · positions in m')
  return <div style={{minWidth:0}}>
    {family==='body'?<Forces {...props}/>:family==='ray'?<Optics {...props}/>:<Field {...props} pick={edit?(id)=>{mode(id);props.pick?.(id)}:props.pick}/>}
    {edit&&!hidden&&<>
      {meter?.stage!==undefined&&<div className="dt2-chalk-choices">
        {(zh?['只看位置','单看一支','看合场']:['Positions','One source','Net field']).map((label,stage)=>
          <button key={stage} type="button" className="dt2-chalk-op" aria-pressed={meter.stage===stage} onClick={()=>{
            const id=stage===1?(p.kind==='charge'?p:list.find(o=>o.kind==='charge')!).id:meter.id
            select(id)
            edit({set:[{id:meter.id,stage}],focus:[id]})
          }}>{label}</button>)}
      </div>}
      <div className="dt2-chalk-choices">
        {list.map(o=><button key={o.id} className="dt2-chalk-op" type="button" aria-pressed={p.id===o.id} onClick={()=>mode(o.id)}>{o.id}</button>)}
        <button className="dt2-chalk-op" type="button" onClick={()=>insert(preset)}>＋ {title}</button>
        {canDrop&&<button type="button" className="dt2-chalk-op" onClick={()=>edit({drop:[p.id],focus:meter?.stage===1?[list.find(c=>c.kind==='charge'&&c.id!==p.id)!.id]:[]})}>{zh?'去掉 ':'Remove '}{p.id}</button>}
      </div>
      <div className="dt2-chalk-answers" key={p.id}>{Object.keys(p).map(k=>{
        const spec=fields[k],v=p[k]
        if(!spec||typeof v!=='number')return null
        return <span key={k}>{spec[zh?0:1]} <Numeric label={p.id+' '+spec[zh?0:1]} unit={spec[2]}
          value={v} change={value=>edit({set:[{id:p.id,[k]:value}]})}/></span>
      })}</div>
      <div className="dt2-chalk-caption">{units}</div>
    </>}
  </div>
}
