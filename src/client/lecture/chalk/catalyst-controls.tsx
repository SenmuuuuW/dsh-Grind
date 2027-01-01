import { useState } from 'react'
import type { CSSProperties } from 'react'
import { solve } from '../../../model/lecture/chalk/catalyst-state.js'
import type { Scene, Unit } from '../../../model/lecture/chalk/catalyst-state.js'
import { num, rateSuffix, unitName } from '../../../model/lecture/chalk/catalyst-reading.js'
import type { Change, Part, Revise } from '../../../model/lecture/chalk/types.js'
import { blue, font, hot, ink, line, mix, paper, quiet, row, snap, sub } from './catalyst-style.js'
import type { Props } from './catalyst-style.js'

type Input='kf'|'kr'|'initial'|'factor'|'time'
type Patch=Omit<Revise,'type'|'target'>
const box:CSSProperties={...font,border:'1px solid '+line,borderRadius:7,background:paper,color:ink,
  padding:'6px 9px',minHeight:34,maxWidth:'100%',boxSizing:'border-box'}
const values=(s:Scene)=>({kf:s.kf,kr:s.kr,factor:s.factor,initial:s.initial===undefined?undefined:s.initial*100,time:s.duration})
const keys:Input[]=['kf','kr','factor','initial','time']
function labels(s:Scene,zh:boolean):Record<Input,string>{
  return {kf:(zh?'正向 k₊':'Forward k₊')+rateSuffix(s,zh),kr:(zh?'逆向 k₋':'Reverse k₋')+rateSuffix(s,zh),
    factor:zh?'共同倍数':'Both rates ×',initial:(zh?'起初 ':'Initial ')+s.to+' %',
    time:(zh?'观察时间 · ':'Duration · ')+unitName(s.clock,zh)}
}
function fields(s:Scene,change:Partial<Record<Input,number>>,u?:Unit):Patch{
  const set:Change[]=[],add:Part[]=[]
  const rates:Change={id:s.r.id}
  if(change.kf!==undefined)rates.kf=change.kf
  if(change.kr!==undefined)rates.kr=change.kr
  if(u&&!s.unit)rates.unit=u
  // A measured energy profile or a specified K fixes the ratio. Let students
  // speed the pair up together rather than break the given equilibrium.
  if((s.energies||s.r.K!==undefined)&&s.K){
    if(change.kf!==undefined&&change.kr===undefined&&s.kr)rates.kr=change.kf/s.K
    if(change.kr!==undefined&&change.kf===undefined&&s.kf)rates.kf=change.kr*s.K
  }
  if(Object.keys(rates).length>1)set.push(rates)
  let route=s.cat?.id??'route'
  if(change.factor!==undefined){
    if(s.cat)set.push({id:s.cat.id,factor:change.factor})
    else{
      while([s.r,s.mix,s.energies].some(t=>t?.id===route))route+='_'
      add.push({id:route,kind:'catalyst',of:s.r.id,factor:change.factor})
    }
  }
  let id=s.mix?.id??'mix'
  if(!s.mix)while([s.r,s.cat,s.energies].some(t=>t?.id===id))id+='_'
  const m:Change={id}
  if(change.initial!==undefined)m.initial=change.initial/100
  if(change.time!==undefined)m.time=change.time
  if(u&&!s.clock&&(s.mix||m.initial!==undefined||m.time!==undefined))m.unit=u
  if(Object.keys(m).length>1){
    if(s.mix)set.push(m)
    else add.push({kind:'mixture',of:s.r.id,...m})
  }
  const focus=s.mix||add.some(p=>p.kind==='mixture')?id:change.factor!==undefined?route:s.r.id
  const result:Patch={set,focus:[focus]}
  if(add.length)result.add=add
  return result
}
function limits(input:Input,value:number,s:Scene){
  if(input==='initial')return {min:0,max:100,step:1}
  if(input==='factor')return {min:s.energies&&s.profile.peak>s.profile.via?1.01:1,max:Math.min(1e6,Math.max(8,value*3)),step:.01}
  const hi=Math.min(1e8,value===0?1:value*2)
  const lo=input==='time'?0:Math.max(1e-12,value*.1)
  return {min:lo,max:hi,step:(hi-lo)/200}
}

function Control({s,k,value,label,change,zh}:{
  s:Scene;k:Input;value:number;label:string;change:(v:number)=>boolean;zh:boolean
}){
  // Hold the scale while dragging. The displayed tutor value can be finer
  // than the slider step. The text field always accepts the original value.
  const [scale,setScale]=useState(()=>limits(k,value,s))
  const [draft,setDraft]=useState<string>()
  const [bad,setBad]=useState(false)
  const commit=()=>{
    if(draft===undefined)return
    const n=Number(draft)
    if(draft===''||!Number.isFinite(n)||!change(n)){setBad(true);return}
    setBad(false);setDraft(undefined);setScale(limits(k,n,s))
  }
  const slider={...scale,max:Math.max(value,scale.max),min:Math.min(value,scale.min)}
  return <div style={{display:'grid',gap:4,minWidth:0}}>
    <div style={{...row,gap:4,justifyContent:'space-between'}}>
      <span style={{...quiet,overflowWrap:'anywhere'}}>{label}</span>
      <input type="number" step="any" aria-label={label} aria-invalid={bad}
        value={draft??Number(value.toPrecision(12))} style={{...box,width:'8em',padding:'4px 6px',minHeight:30}}
        onChange={e=>{setDraft(e.currentTarget.value);setBad(false)}} onBlur={commit}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
          if(e.key==='Escape'){setDraft(undefined);setBad(false)}}}/>
    </div>
    <input type="range" {...slider} aria-label={(zh?'调节':'Adjust ')+label} value={value}
      aria-valuetext={num(value)} style={{width:'100%',minHeight:26,margin:0,accentColor:blue,cursor:'pointer'}}
      onChange={e=>{const v=snap(e.currentTarget.valueAsNumber);if(change(v)){setDraft(undefined);setBad(false)}}}/>
    {bad&&<span style={{...quiet,color:hot}}>{zh?'请检查这个数。':'Check this value.'}</span>}
  </div>
}
export function Controls({s,p}:Props){
  const {zh,edit}=p
  const [error,show]=useState('')
  const [draft,setDraft]=useState<Partial<Record<Input,string>>>({})
  const [unit,choose]=useState<Unit|''>('')
  if(!edit||p.hidden)return null
  const give=(patch:Patch)=>{
    try{
      const parts=[...p.scene.parts.map(t=>({...t,...patch.set?.find(c=>c.id===t.id)})),...patch.add??[]]
      const next=solve({...p.scene,parts,at:undefined})
      const at=next.end===s.end?s.at:next.end
      show('');edit({...patch,at});return true
    }catch(e){
      show(zh?'请核对比例、速率和能级。正逆速率都要大于 0，共同倍数至少为 1，初始占比为 0% 到 100%。':
        e instanceof Error?e.message:'Check the data.');return false
    }
  }
  const cat=s.cat
  const side=(name:Scene['side'],label:string)=>cat&&<button type="button" aria-pressed={s.side===name}
    style={{...box,cursor:'pointer',background:s.side===name?mix(blue,11):paper,borderColor:s.side===name?blue:line,
      color:s.side===name?blue:ink}}
    onClick={()=>give({set:[{id:cat.id,side:name}],focus:[cat.id]})}>{label}</button>
  const names=labels(s,zh),given=values(s)
  const missing=keys.filter(k=>given[k]===undefined&&(k!=='factor'||cat))
  const fixed=!!(s.energies||s.r.K!==undefined)&&!!s.K
  const panel:CSSProperties={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(195px,100%),1fr))',gap:'9px 18px'}
  return <div style={{borderTop:'1px solid '+line,marginTop:10,paddingTop:10}}>
    {cat&&<div style={{...row,gap:6,marginBottom:12}}>
      {side('forward',zh?'正向看':'Forward')}{side('reverse',zh?'逆向看':'Reverse')}{side('both',zh?'两边看':'Both')}
      {!s.K&&!s.energies&&<label style={{...row,...quiet,gap:4}}>{zh?'产物能级':'Product'}
        <select aria-label={zh?'产物能级':'Product level'} value={s.order} style={box}
          onChange={e=>give({set:[{id:s.r.id,order:e.currentTarget.value}],focus:[cat.id]})}>
          <option value="down">{zh?'更低':'Lower'}</option>
          <option value="same">{zh?'等高':'Same'}</option>
          <option value="up">{zh?'更高':'Higher'}</option>
        </select>
      </label>}
    </div>}
    {fixed&&s.kf&&s.kr&&<p style={quiet}>{zh?'给定的平衡常数保持不动，两个速率常数按相同比例调节。':
      'The stated equilibrium stays fixed. The two rates change proportionally.'}</p>}
    <div style={panel}>
      {keys.map(k=>given[k]===undefined||k==='factor'&&s.energies&&s.profile.via===s.profile.peak?null:
        <Control key={k} k={k} s={s} zh={zh} value={given[k]!} label={names[k]}
          change={x=>give(fields(s,{[k]:x}))}/>)}
    </div>
    {missing.length>0&&<details style={{...quiet,marginTop:6}}>
      <summary style={{cursor:'pointer',color:blue,paddingBlock:5}}>{cat?(zh?'填上条件，比较同一时刻':'Enter the data to compare at the same time'):(zh?'补上已知条件':'Add known conditions')}</summary>
      <div style={panel}>
        {missing.map(k=><label key={k} style={{...row,gap:5,overflowWrap:'anywhere',justifyContent:'space-between'}}>{names[k]}
          <input type="number" step="any" style={{...box,width:'8em'}} value={draft[k]??''}
            onChange={e=>setDraft({...draft,[k]:e.currentTarget.value})}/>
        </label>)}
        {!s.unit&&!s.clock&&<label style={{...row,gap:5}}>{zh?'共同时间单位':'Time unit'}
          <select style={box} value={unit} onChange={e=>choose(e.currentTarget.value as Unit|'')}>
            <option value="">{zh?'沿用题设':'As given'}</option>
            {['ms','s','min','h'].map(v=><option key={v}>{v}</option>)}
          </select>
        </label>}
        <button type="button" style={{...box,cursor:'pointer',color:blue}}
          onClick={()=>{
            const filled=missing.filter(k=>draft[k])
            if(!filled.length){show(zh?'先填入已知的数值。':'Enter a known value first.');return}
            const change=Object.fromEntries(filled.map(k=>[k,Number(draft[k])]))
            if(give(fields(s,change,unit||s.unit||s.clock)))setDraft({})
          }}>{zh?'代入':'Apply'}</button>
      </div>
    </details>}
    {!cat&&<details style={{...quiet,marginTop:6}}>
      <summary style={{cursor:'pointer',color:blue,paddingBlock:5}}>{zh?'加入催化条件':'Add a catalyst condition'}</summary>
      <label>{names.factor} <input type="number" min={1} step="any" style={{...box,width:'7em'}} value={draft.factor??''}
        onChange={e=>setDraft({...draft,factor:e.currentTarget.value})}/></label>{' '}
      <button type="button" style={{...box,cursor:'pointer',color:blue}} disabled={!draft.factor}
        onClick={()=>{if(draft.factor&&give(fields(s,{factor:Number(draft.factor)})))setDraft({})}}>{zh?'比较':'Compare'}</button>
    </details>}
    {error&&<div role="status" style={{...quiet,color:hot}}>{error}</div>}
  </div>
}
