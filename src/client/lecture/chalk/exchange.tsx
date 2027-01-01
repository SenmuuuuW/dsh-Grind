import { useMemo, useState } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { key } from '../../../model/lecture/chalk/exchange-input.js'
import { compute, frame, type Schedule } from '../../../model/lecture/chalk/exchange-model.js'
import { revise, type Patch } from '../../../model/lecture/chalk/exchange-change.js'
import { distributionNote, equilibriumValue } from '../../../model/lecture/chalk/exchange-report.js'
import { reason } from '../../../model/lecture/chalk/exchange-number.js'
import { color, theme, useWidth, type Props } from './exchange-shared.js'
import { controls, Editor } from './exchange-edit.js'
import { Matrix, Prediction } from './exchange-table.js'
import { Ribbon } from './exchange-ribbon.js'
import { Trend } from './exchange-trend.js'

function Board({input,a}:{input:ChalkViewProps;a:Schedule}){
  const {scene,zh,hidden,narrow,pick}=input
  const {host,width}=useWidth(narrow)
  const edit=hidden?undefined:input.edit
  const [matrix,toggle]=useState(false),[warning,warn]=useState('')
  const [family,setFamily]=useState(0)
  const [mark,selectLocal]=useState<{left:string;right:string;active:string}>()
  const group=family<a.result.groups.length?family:0
  const f=frame(a,hidden?0:scene.at,group)
  const manual=mark?a.states.find(s=>s.id===mark.active):undefined
  const byFocus=a.moves.find(e=>scene.focus?.includes(e.id))
  const wanted=manual?.index??a.states.find(s=>scene.focus?.includes(s.id))?.index??a.target
  const match=byFocus??a.moves.find(e=>e.from===wanted&&e.rate.n>0n&&f.src[e.from]!.n>0n)??
    a.moves.find(e=>e.to===wanted&&e.rate.n>0n&&f.src[e.from]!.n>0n)??
    a.moves.find(e=>e.from===wanted)??a.moves.find(e=>e.to===wanted)??a.moves[0]
  const src=a.states.find(s=>s.id===mark?.left)?.index??match?.from??wanted
  const other=a.states.find(s=>s.id===mark?.right)?.index??match?.to
  const dst=other!==undefined&&other!==src?other:src===0?1:0
  const set=(i:number,j:number,k:number)=>{
    selectLocal({left:a.states[i]!.id,right:a.states[j]!.id,active:a.states[k]!.id})
    warn('')
  }
  const select=(i:number,j:number)=>{
    if(hidden)return
    set(i,j,j)
    pick?.(a.byPair.get(key(i,j))?.id??a.states[i]!.id)
  }
  const choose=(i:number)=>{
    if(hidden)return
    const edge=a.moves.find(e=>e.from===i&&e.rate.n>0n)
    set(i,edge?.to??(i===0?1:0),i)
    pick?.(a.states[i]!.id)
  }
  function apply(patch:Patch){
    if(!edit)return
    try{
      if(patch.at!==undefined){edit(patch);return}
      const {next}=revise(scene,patch)
      const changed=compute(next)
      const end=changed.end
      const at=f.at===0||f.at===a.end||f.at>end?end:f.at
      warn('')
      edit({...patch,at})
    }catch(err){warn(reason(err))}
  }
  const p:Props={...input,edit,a,f,width,selected:wanted,src,dst,select,choose,apply}
  const inputs=hidden||f.phase==='inputs'
  const table=inputs||!edit&&matrix
  return <div ref={host} className="dt2-exchange">
    <style>{theme+(edit?controls:'')}</style>
    {!inputs&&a.onlySteady&&a.result.groups.length>1&&<div className="ex-row">
      {a.result.groups.map((_,i)=><button key={i} type="button" className="ex-variant"
        onClick={()=>setFamily(i)} aria-pressed={i===group}>{(zh?'平稳解 ':'Solution ')+(i+1)}</button>)}
    </div>}
    {table?<Matrix {...p}/>:<Ribbon {...p}/>}
    {!inputs&&a.onlySteady&&<div className="ex-row">
      {a.states.map(({id,index:i})=><span key={id} style={{color:color(i)}}>{equilibriumValue(a,f.src[i]!,i)}</span>)}
    </div>}
    {!hidden&&!a.onlySteady&&(edit||!table&&f.shown>0&&a.steps>=2)&&<Trend {...p}/>}
    <Prediction {...p}/>
    <div className="ex-foot">
      {!edit&&!inputs&&<button type="button" className="ex-link" onClick={()=>toggle(!matrix)}>
        {matrix?(zh?'看转移量':'Transfers'):(zh?'看转移表':'Matrix')}
      </button>}
      {!hidden&&<span className="ex-label">{distributionNote(a,zh)}</span>}
    </div>
    {edit&&<Editor p={p} warning={warn}/>}
    {edit&&warning&&<div role="status" className="ex-error">{warning}</div>}
  </div>
}
export function View(props:ChalkViewProps){
  const result=useMemo(()=>{
    try{return compute(props.scene)}catch(err){return reason(err)}
  },[props.scene.parts])
  if(typeof result==='string'||props.scene.at!==undefined&&(props.scene.at<0||props.scene.at>result.end||!Number.isInteger(props.scene.at)))
    return <div role="status">{typeof result==='string'&&!props.hidden?result:props.zh?'请核对条件和期数。':'Check the transfers and step.'}</div>
  const key=props.scene.id+(props.edit?'-edit':'-'+props.scene.at)
  return <Board key={key} input={props} a={result}/>
}
