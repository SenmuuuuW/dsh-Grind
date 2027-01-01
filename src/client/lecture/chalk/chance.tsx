import { useState } from 'react'
import type { Change, ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { end, evaluate } from '../../../model/lecture/chalk/chance-model.js'
import { message } from '../../../model/lecture/chalk/chance-mass.js'
import { sourceNote } from '../../../model/lecture/chalk/chance-report.js'
import { patchScene } from '../../../model/lecture/chalk/chance-change.js'
import { Space, type SpaceProps } from './chance-space.js'
import { Guess } from './chance-guess.js'
import { Zoom } from './chance-zoom.js'
import { Edit } from './chance-edit.js'
import { css } from './chance-style.js'

function Workbench(props:ChalkViewProps){
  const {scene,zh,hidden,pick,edit}=props
  const a=evaluate(scene)
  const [cell,select]=useState<string|undefined>()
  const [notice,note]=useState('')
  const at=hidden?0:Math.min(end,scene.at??end)
  const selected=a.atoms.findIndex(t=>t.id===cell)
  const fallback=a.atoms.findIndex((_,i)=>a.hit[i]&&a.keep[i])
  const index=selected>=0?selected:Math.max(0,fallback)
  const onSelect=(i:number)=>{select(a.atoms[i]?.id);note('')}
  const choose=(id:string,i?:number)=>{
    pick?.(id)
    if(hidden||!edit)return
    if(i!==undefined){onSelect(i);return}
    const row=a.rows.findIndex(r=>r.id===id),col=a.cols.findIndex(c=>c.id===id)
    if(row>=0)onSelect(row*a.cols.length+(a.atoms[index]?.col??0))
    else if(col>=0)onSelect((a.atoms[index]?.row??0)*a.cols.length+col)
  }
  const save=(make:()=>Change[])=>{
    if(!edit||hidden)return
    try{
      const {patch}=patchScene(scene,make())
      note('');edit({...patch,at:end,focus:[]})
    }catch(e){note(message(e))}
  }
  const p:SpaceProps={...props,a,at,choose,selected:!hidden&&edit&&a.mode!=='uniform'?index:undefined}
  return <div className="dt2-chance">
    <style>{css}</style>
    <Space {...p}/>
    {(!a.draw||at>0)&&(a.mode!=='uniform'||!a.rows.length)&&<div className="ch-note">{sourceNote(a,zh)}</div>}
    <Guess {...p}/>
    <Zoom {...p}/>
    {!hidden&&edit&&<Edit {...p} index={index} save={save} onSelect={onSelect}/>}
    {!hidden&&notice&&<div className="ch-slip" role="status">{notice}</div>}
  </div>
}

export function View(props:ChalkViewProps){
  return <Workbench key={props.scene.id} {...props}/>
}
