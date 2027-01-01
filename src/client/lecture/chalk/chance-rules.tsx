import type { Change, Part } from '../../../model/lecture/chalk/types.js'
import { axisTitle, comparison, parseRule, quantitative, type Axis, type Test } from '../../../model/lecture/chalk/chance-rule.js'
import type { SpaceProps } from './chance-space.js'

interface TestProps extends SpaceProps {
  part:Part
  save:(make:()=>Change[])=>void
}
export function RuleControl({a,part,zh,save}:TestProps) {
  const {axis,test,cut}=parseRule(part)
  const coin=!!part.coin
  const axes:Axis[]=a.rows.length?(coin?['either','both','one','first','second','pair']:['either','both','one','first','second','sum','pair']):['single']
  const tests:Test[]=axis==='pair'?['same','different']:coin?['eq']:['eq','ge','gt','le','lt','even','odd','prime']
  const title=part.id===a.given?.id?(zh?'条件':'Condition'):(zh?'要找':'Target')
  const name=a.events.find(e=>e.id===part.id)!.name
  const limit=(a.rows.length||a.atoms.length)*(axis==='sum'?2:1)
  const update=(patch:Omit<Change,'id'>)=>save(()=>[{...patch,id:part.id}])
  const axisChanged=(v:Axis)=>{
    const t=v==='pair'?'same':axis==='pair'?'eq':test
    update({axis:v,test:t,...t==='eq'&&coin?{cut:cut===2?2:1}:{}})
  }
  return <div className="ch-revise">
    <div className="ch-pair">
      <b>{title} · {name}</b>
      <div className="ch-wrap">
        {axes.length>1&&<select aria-label={title+(zh?'的范围':' scope')} value={axis} onChange={e=>axisChanged(e.target.value as Axis)}>
          {axes.map(k=><option key={k} value={k}>{axisTitle(k,zh)}</option>)}
        </select>}
        {tests.length>1&&<select aria-label={title+(zh?'的比较':' comparison')} value={test} onChange={e=>update({test:e.target.value})}>
          {tests.map(k=><option value={k} key={k}>{comparison(k,zh)}</option>)}
        </select>}
        {coin&&axis!=='pair'&&<select aria-label={title+(zh?'朝上面':' face')} value={cut} onChange={e=>update({cut:Number(e.target.value)})}>
          <option value={1}>{zh?'正面':'Heads'}</option><option value={2}>{zh?'反面':'Tails'}</option>
        </select>}
      </div>
    </div>
    {!coin&&quantitative(test)&&<div className="ch-wrap">
      <small>0</small>
      <input type="range" min={0} max={Math.max(limit+1,cut)} step={1} value={cut} aria-label={title+(zh?'点数':' value')}
        onPointerDown={e=>e.stopPropagation()} onChange={e=>update({cut:e.currentTarget.valueAsNumber})}/>
      <small>{Math.max(limit+1,cut)}</small>
    </div>}
  </div>
}
