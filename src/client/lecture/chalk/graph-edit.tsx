import { useState } from 'react'
import type { ChalkViewProps, Part, Revise } from '../../../model/lecture/chalk/types.js'
import { checkGraph, lineName, network as networkOf, uniqueId, type Network } from '../../../model/lecture/chalk/graph-data.js'
import { frames } from '../../../model/lecture/chalk/graph-run.js'

type Patch=Omit<Revise,'type'|'target'>
interface Props extends ChalkViewProps{
  g:Network
  selected?:string|undefined
  select:(id:string)=>void
}

/** Interactive edits only go to the outer reversible working copy. Validate locally before
 * sending a mutation so a temporarily blank weight never becomes a real zero-cost edge. */
export function Edit({scene,g,zh,edit,select,selected}:Props){
  const [error,warn]=useState('')
  const [mode,setMode]=useState<'point'|'edge'|'details'>()
  const [entry,setEntry]=useState('')
  const first=g.vertices[0]!.id
  const picked=g.edges.find(e=>e.id===selected)
  const chosen=g.vertices.find(v=>v.id===selected)
  const current=(mode==='details'||!mode)?picked:undefined
  const [draft,setDraft]=useState<{a:string;b:string;w:string;directed:boolean}>()
  const ids=new Set(scene.parts.map(p=>p.id))
  const gId=()=>uniqueId(ids,'walk')
  const nextLabel=()=>uniqueId(new Set(g.vertices.map(v=>v.name)),'V')
  const walkId=g.walk?.id
  const msg=(cn:string,en:string)=>zh?cn:en
  const activate=(m:typeof mode)=>{
    setMode(m)
    setDraft(undefined);warn('');setEntry('')
  }
  const submit=(patch:Patch)=>{
    const parts=scene.parts.filter(p=>!patch.drop?.includes(p.id)).map(p=>({...p,...patch.set?.find(x=>x.id===p.id)})).concat(patch.add??[])
    const draftScene={...scene,parts,at:0}
    const errors=checkGraph(draftScene)
    if(errors.length){
      warn(errors.some(e=>e.includes('Dijkstra'))?msg('这张图有负权边。要保留它，可改用 BFS 或 DFS。','Negative edge. Keep it and switch to BFS or DFS.'):
        errors.some(e=>e.includes('distinct'))?msg('点名已经用过。','Name already taken.'):
        errors.some(e=>e.includes('holds'))?msg('画面最多容纳 32 个点、80 个对象。','Use at most 32 vertices and 80 objects.'):
        errors.join(' '))
      return false
    }
    const end=frames(networkOf(draftScene),zh).length-1
    const priorEnd=frames(g,zh).length-1
    const at=patch.at??(scene.at===undefined||scene.at===priorEnd?end:Math.min(scene.at,end))
    edit?.({focus:[],...patch,at})
    warn('')
    return true
  }
  function modify(opts:Partial<Part>){
    const fields={...opts}
    if(fields.algorithm&&!g.walk?.start&&!fields.start)fields.start=chosen?.id??first
    if(!walkId)return submit({add:[{kind:'walk',...fields,id:gId()}]})
    return submit({set:[{...fields,id:walkId}]})
  }
  function newNode(){
    const label=entry.trim()||nextLabel()
    if([...label].length>40){warn(msg('点名最多 40 个字符。','Use up to 40 characters.'));return}
    const id=uniqueId(ids,/^[\p{L}\d_-]{1,32}$/u.test(label)&&!['__proto__','prototype','constructor'].includes(label)?label:'v')
    if(submit({add:[{id,kind:'vertex',label}]})){select(id);activate(undefined)}
  }
  function delNode(id:string){
    if(g.vertices.length===1){warn(msg('至少保留 1 个点。','Leave one vertex.'));return}
    if(g.walk?.start===id||g.walk?.to===id){
      warn(msg('这是起点或终点。先把它换到别处。','Change the start or goal before deleting this vertex.'));return
    }
    const drop=scene.parts.filter(p=>p.id===id||p.kind==='edge'&&(p.from===id||p.to===id)).map(p=>p.id)
    if(submit({drop})){select('');activate(undefined)}
  }
  const a=g.vertices[current?.u??-1]?.id??chosen?.id??first
  const b=g.vertices[current?.v??-1]?.id??g.vertices.find(v=>v.id!==a)?.id??first
  const state=draft??{a,b,w:current&&g.weighted?String(current.weight):'',directed:current?.directed??g.directed}
  const patch=(obj:Partial<typeof state>)=>setDraft({...state,...obj})
  function link(){
    const {a:from,b:to,w:weight,directed}=state
    if(g.weighted&&!weight.trim()){
      warn(msg('请输入边权。','Enter the weight.'));return
    }
    if(weight.trim()&&(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(weight.trim())||!Number.isFinite(+weight))){
      warn(msg('请输入有限的数值。','Enter a finite number.'));return
    }
    const id=current?.id??uniqueId(ids,'e')
    const base={id,from,to,directed,...(weight.trim()?{weight:+weight}:{})}
    if(submit(current?{set:[base]}:{add:[{kind:'edge',...base}]})){select(id);activate(undefined)}
  }
  const optionList=g.vertices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)
  return <div className="dt2-gph-edit">
    <div className="dt2-gph-line">
      <select aria-label={msg('选择视图','Display')} value={g.view} onChange={e=>modify({view:e.target.value})}>
        <option value="graph">{msg('只看图','Graph')}</option>
        <option value="list">{msg('邻接表','List')}</option>
        <option value="matrix">{msg('邻接矩阵','Matrix')}</option>
        <option value="both">{msg('矩阵与表','Both')}</option>
      </select>
      <select aria-label={msg('选择算法','Algorithm')} value={g.algorithm} onChange={e=>modify({algorithm:e.target.value})}>
        <option value="none">{msg('不遍历','No walk')}</option>
        <option value="bfs">BFS</option>
        <option value="dfs">DFS</option>
        <option value="dijkstra">Dijkstra</option>
      </select>
      {g.algorithm!=='none'&&<label>{msg('起点','Start')}
        <select value={g.walk?.start as string} onChange={e=>modify({start:e.target.value})}>{optionList}</select>
      </label>}
    </div>
    {g.algorithm!=='none'&&<div className="dt2-gph-line">
      <label>{msg('看邻居','Neighbors')}
        <select value={g.order} onChange={e=>modify({order:e.target.value})}>
          <option value="input">{msg('按给定次序','As given')}</option>
          <option value="asc">{msg('按点名升序','Ascending')}</option>
          <option value="desc">{msg('按点名降序','Descending')}</option>
        </select>
      </label>
      {g.target>=0&&<label>{msg('终点','Goal')}
        <select value={g.vertices[g.target]!.id} onChange={e=>modify({to:e.target.value})}>{optionList}</select>
      </label>}
    </div>}
    <div className="dt2-gph-line">
      <button type="button" onClick={()=>activate(mode==='point'?undefined:'point')} aria-pressed={mode==='point'}>{msg('＋ 点','+ Vertex')}</button>
      <button type="button" onClick={()=>activate(mode==='edge'?undefined:'edge')} aria-pressed={mode==='edge'}>{msg('＋ 边','+ Edge')}</button>
      {(chosen||picked)&&<button type="button" onClick={()=>activate(mode==='details'?undefined:'details')} aria-pressed={mode==='details'}>
        {msg('改 ','Edit ')}{chosen?chosen.name:lineName(g,picked!)}
      </button>}
      {picked?.directed&&picked.u!==picked.v&&!mode&&<button type="button"
        onClick={()=>{if(submit({set:[{id:picked.id,from:g.vertices[picked.v]!.id,to:g.vertices[picked.u]!.id}]}))select('')}}>
        {msg('反转方向','Reverse edge')}
      </button>}
      {!mode&&!selected&&<span>{msg('拖动点，点边可改。','Drag a vertex or select an edge.')}</span>}
    </div>
    {mode==='point'&&<div className="dt2-gph-line">
      <label>{msg('点名','Vertex')}<input type="text" value={entry} maxLength={80} placeholder={nextLabel()} onChange={e=>setEntry(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')newNode()}}/></label>
      <button type="button" data-primary onClick={newNode}>{msg('加入','Add')}</button>
    </div>}
    {mode==='details'&&chosen&&<div className="dt2-gph-line">
      <button type="button" onClick={()=>modify({start:chosen.id})}>{msg('作为起点','Set start')}</button>
      {g.algorithm!=='none'&&<button type="button" onClick={()=>modify({to:chosen.id})}>{msg('作为终点','Set goal')}</button>}
      <button type="button" onClick={()=>delNode(chosen.id)}>{msg('删除点及相连的边','Delete vertex and incident edges')}</button>
    </div>}
    {(mode==='edge'||mode==='details'&&picked)&&<>
      <div className="dt2-gph-line">
        <label>{msg('从','From')}<select value={state.a} onChange={e=>patch({a:e.target.value})}>{optionList}</select></label>
        <label>{msg('到','To')}<select value={state.b} onChange={e=>patch({b:e.target.value})}>{optionList}</select></label>
        <label>{msg('有向','Directed')}<input type="checkbox" checked={state.directed} onChange={e=>patch({directed:e.target.checked})}/></label>
      </div>
      <div className="dt2-gph-line">
        <label>{msg('权重','Weight')}<input type="text" inputMode="decimal" value={state.w} placeholder={g.weighted?'':msg('选填','optional')} onChange={e=>patch({w:e.target.value})}/>{g.unit}</label>
        <button type="button" data-primary onClick={link}>{current?msg('更新','Update'):msg('连边','Connect')}</button>
        {current&&<button type="button" onClick={()=>{if(submit({drop:[current.id]})){select('');activate(undefined)}}}>{msg('删边','Delete edge')}</button>}
      </div>
    </>}
    {error&&<div role="status">{error}</div>}
  </div>
}
