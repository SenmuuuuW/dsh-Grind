import { useState } from 'react'
import type { Change } from '../../../model/lecture/chalk/types.js'
import { literal, numeric, pct, read, type Mass } from '../../../model/lecture/chalk/chance-mass.js'
import { membership, prior, rates, replaceProbability, select, single, swap } from '../../../model/lecture/chalk/chance-change.js'
import type { Operation } from '../../../model/lecture/chalk/chance-shape.js'
import { RuleControl } from './chance-rules.js'
import type { SpaceProps } from './chance-space.js'

type Apply=(make:()=>Change[])=>void
interface EditProps extends SpaceProps {save:Apply;index:number;onSelect:(i:number)=>void}

function Question({a,zh,save}:EditProps) {
  const ids=a.events
  const target=a.target.id,other=a.given?.id
  const operations:[Operation,string][]=[
    ['conditional',zh?'条件概率':'Conditional'],['event',zh?'单个事件':'One event'],
    ['joint',zh?'交集':'Intersection'],['union',zh?'并集':'Union'],['independent',zh?'检验独立性':'Test independence'],
  ]
  const update=(op:Operation,x:string,y?:string,neg=false,negGiven=false)=>save(()=>[select(a,op,x,y,neg,negGiven)])
  const options=ids.map(e=><option key={e.id} value={e.id}>{e.name}</option>)
  return <>
    <div className="ch-pair">
      <b>{zh?'换个问法':'Ask another way'}</b>
      <select aria-label={zh?'运算':'Operation'} value={a.op}
        onChange={e=>update(e.target.value as Operation,target,other??ids.find(t=>t.id!==target)?.id??target,a.negate,a.negateGiven)}>
        {operations.map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
    </div>
    <div className="ch-choice" style={{marginTop:5}}>
      <label>
        <span className="ch-caption">{zh?'要找':'Target'}</span>
        <select value={target} onChange={e=>update(a.op,e.target.value,other,false,a.negateGiven)}>{options}</select>
      </label>
      <button type="button" aria-label={zh?'反过来问':'Reverse the question'} className="ch-trigger"
        onClick={()=>save(()=>[swap(a)])} disabled={!other||a.op==='event'}>{zh?'对调':'Swap'}</button>
      <label>
        <span className="ch-caption">{a.op==='conditional'||a.op==='event'?zh?'已知':'Given':zh?'另一个事件':'Other event'}</span>
        <select value={a.op==='event'?'':other} onChange={e=>{
          const next=e.target.value
          update(next?a.op==='event'?'conditional':a.op:'event',target,next||other,a.negate,false)
        }}>
          <option value="">{zh?'全部':'All'}</option>{options}
        </select>
      </label>
    </div>
    <div className="ch-pair" style={{marginTop:6}}>
      <button type="button" aria-pressed={a.negate} onClick={()=>update(a.op,target,other,!a.negate,a.negateGiven)}>
        {zh?'求补集':'Complement target'}
      </button>
      {other&&a.op!=='event'&&<button type="button" aria-pressed={a.negateGiven} onClick={()=>update(a.op,target,other,a.negate,!a.negateGiven)}>
        {a.op==='conditional'?zh?'条件取反':'Invert condition':zh?'第二项取反':'Invert second'}
      </button>}
    </div>
  </>
}

type Mode='count'|'probability'|'weight'
interface FieldProps {
  title:string;zh:boolean;mode:Mode;q:Mass
  save:Apply;commit:(value:Mass)=>Change[]
}
function Field({title,zh,mode,q,save,commit}:FieldProps){
  const [typing,type]=useState<string|undefined>()
  const prob=mode==='probability'
  const carry=literal(q)
  const current=prob&&!pct(q).startsWith('≈')&&!pct(q).startsWith('<')?pct(q):String(carry)
  const display=typing??current
  const apply=(s:string)=>{
    type(undefined)
    save(()=>commit(read(s,title,mode)))
  }
  const amount=prob?numeric(q)*100:numeric(q)
  const [upper,setUpper]=useState(()=>Math.min(1e12,Math.max(10,Math.ceil(amount*2))))
  return <div className="ch-revise">
    <div className="ch-pair">
      <b>{title}</b>
      <div className="ch-wrap">
        <input type="text" aria-label={title} inputMode="text" value={display} spellCheck={false}
          onChange={e=>type(e.target.value)} onKeyDown={e=>{
            e.stopPropagation()
            if(e.key==='Enter'){e.preventDefault();apply(display)}
            else if(e.key==='Escape')type(undefined)
          }}/>
        <button type="button" onClick={()=>apply(display)}>{zh?'应用':'Apply'}</button>
      </div>
    </div>
    <div className="ch-wrap">
      <small>0</small>
      <input type="range" aria-label={title+(zh?' 滑块':' slider')} min={0} max={prob?100:Math.max(upper,amount)}
        step={mode==='count'?1:'any'} value={amount} aria-valuetext={current}
        onPointerDown={e=>{e.stopPropagation();setUpper(Math.max(upper,amount))}}
        onChange={e=>{
          const val=e.currentTarget.valueAsNumber
          apply(prob?String(Number(val.toFixed(2)))+'%':String(Number(val.toFixed(4))))
        }}/>
      <small>{prob?'100%':String(Math.max(upper,amount))}</small>
    </div>
  </div>
}
function Paired({a,zh,save}:EditProps){
  const pair=a.pair!
  const supplied=[...pair.pa?[{id:pair.a.id,key:'prob',label:'P('+pair.a.name+')',q:pair.pa}]:[],
    ...pair.pb?[{id:pair.b.id,key:'prob',label:'P('+pair.b.name+')',q:pair.pb}]:[],
    ...pair.supplied?[{id:pair.id,key:pair.kind,label:pair.kind==='both'?'P('+pair.a.name+' ∩ '+pair.b.name+')'
      :'P('+(pair.kind==='aGivenB'?pair.a.name+' | '+pair.b.name:pair.b.name+' | '+pair.a.name)+')',q:pair.supplied}]:[]]
  const [choice,set]=useState(0)
  const current=supplied[choice]??supplied[0]!
  return <div className="ch-revise">
    <select aria-label={zh?'选择已知量':'Known value'} value={choice} onChange={e=>set(Number(e.target.value))}>
      {supplied.map((item,i)=><option key={item.id} value={i}>{item.label}</option>)}
    </select>
    <Field key={current.id} q={current.q} mode="probability" zh={zh} save={save} title={current.label}
      commit={q=>[{id:current.id,[current.key]:literal(q)}]}/>
  </div>
}
function Balance({items,current,choose,zh}:{items:{id:string;name:string}[];current:string;choose:(id:string)=>void;zh:boolean}){
  if(!items.length)return null
  return <div className="ch-wrap" style={{marginTop:6}}>
    <small>{zh?'由这一项补差额，合计保持 100%':'Adjust the following to keep 100% in total'}</small>
    {items.length===1?<b>{items[0]!.name}</b>:
      <select aria-label={zh?'补差额':'Balance with'} value={current} onChange={e=>choose(e.target.value)}>
        {items.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select>}
  </div>
}

function Branch({a,scene,index,zh,save}:EditProps){
  const t=a.atoms[index]!
  const src=a.branches[t.row!]!
  const row=scene.parts.find(p=>p.id===src.id)!
  const remaining=scene.parts.find(p=>p.kind==='row'&&p.rest)
  const [otherRow,selectRow]=useState(''),[otherCol,selectCol]=useState('')
  const options=a.rows.filter(r=>r.id!==src.id&&(!remaining||src.id===remaining.id||remaining.id===r.id))
  const chosen=options.find(r=>r.id===otherRow)??options.at(-1)
  const col=a.cols[t.col!]!,others=a.cols.filter(c=>c.id!==col.id)
  const balance=others.find(c=>c.id===otherCol)??others.at(-1)
  return <>
    {src.units?<Field key={t.id} title={src.name+' · '+col.name} mode="count" q={src.units[t.col!]!} save={save} zh={zh}
      commit={v=>[single(row,'units',v,t.col)]}/>:balance&&<>
      <Field key={t.id} title={col.name+' | '+src.name} mode="probability" q={src.rates[t.col!]!} save={save} zh={zh}
        commit={v=>[row.hit!==undefined?single(row,'hit',t.col===0?v:{n:v.d-v.n,d:v.d})
          :rates(row,t.col!,v,a.cols.findIndex(c=>c.id===balance.id))]}/>
      <Balance zh={zh} items={others} current={balance.id} choose={selectCol}/>
    </>}
    {chosen&&<>
      <Field key={src.id} title={src.name+(zh?' · 来源占比':' · Prior')} mode="probability" q={src.prior} save={save} zh={zh}
        commit={v=>prior(a,scene,src.id,v,chosen.id)}/>
      <Balance zh={zh} items={options} current={chosen.id} choose={selectRow}/>
    </>}
  </>
}

function RawData(p:EditProps){
  const {a,save,index,scene,zh}=p
  const [peer,setPeer]=useState('')
  const atom=a.atoms[index]!,part=scene.parts.find(t=>t.id===atom.part)!
  if(a.draw){
    const d=a.draw
    const source=a.rows[atom.row!]!
    return <>
      <div className="ch-wrap ch-revise">
        <span className="ch-caption">{zh?'第 1 次取出后':'After the first draw'}</span>
        {[false,true].map(v=><button key={String(v)} type="button" aria-pressed={d.replace===v}
          onClick={()=>save(()=>[{id:d.id,replace:v}])}>{v?zh?'放回':'Put it back':zh?'不放回':'Keep it out'}</button>)}
      </div>
      <Field key={source.id} title={source.name.replace(/^(?:第 1 次|First) · /,'')+(zh?' · 原有数量':' · Initial count')}
        mode="count" q={d.stock[atom.row!]!} zh={zh} save={save}
        commit={q=>[{id:source.id,stock:literal(q)}]}/>
    </>
  }
  if(a.mode==='tree')return <Branch {...p}/>
  if(a.mode==='joint'){
    const others=a.atoms.filter(t=>t.id!==atom.id)
    const item=others.find(t=>t.id===peer)??others.at(-1)
    if(!item)return null
    return <>
      <Field key={atom.id} title={atom.name} q={atom.mass} mode="probability" zh={zh} save={save}
        commit={q=>replaceProbability(scene,a,atom.id,q,item.id)}/>
      <Balance zh={zh} items={others} current={item.id} choose={setPeer}/>
    </>
  }
  if(a.mode!=='count'&&a.mode!=='weight')return null
  const key=a.rows.length?'counts':a.mode
  return <Field key={atom.id} title={atom.name+(a.mode==='count'?zh?' · 频数':' · Count':zh?' · 权重':' · Weight')}
    q={atom.mass} mode={a.mode} zh={zh} save={save} commit={q=>[single(part,key,q,atom.col)]}/>
}
function Cells(p:EditProps){
  const {a,index,zh,onSelect,save}=p
  const events=a.events.filter(e=>!a.rows.length&&e.kind==='event'&&p.scene.parts.some(t=>t.id===e.id&&t.members))
  if(a.mode==='uniform'&&!events.length)return null
  const atom=a.atoms[index]!
  return <div className="ch-revise">
    <div className="ch-wrap">
      <span className="ch-caption">{zh?'点图中一格，或选择':'Select a cell or choose'}</span>
      <select value={index} aria-label={zh?'选中一格':'Select a cell'} onChange={e=>onSelect(Number(e.target.value))}>
        {a.atoms.map((t,i)=><option key={t.id} value={i}>{t.name}</option>)}
      </select>
    </div>
    <RawData {...p}/>
    {!!events.length&&<div className="ch-revise">
      <small>{atom.name}{zh?' 属于哪些事件？':' belongs to which events?'}</small>
      <div className="ch-wrap">
        {events.map(e=><button type="button" aria-pressed={e.mask[index]} key={e.id}
          onClick={()=>save(()=>[membership(a,e.id,index)])}>{e.mask[index]?'✓ ':''}{e.name}</button>)}
      </div>
    </div>}
  </div>
}

export function Edit(p:EditProps){
  return <div className="ch-edit">
    <Question {...p}/>
    {p.scene.parts.filter(r=>r.axis&&[p.a.target.id,p.a.given?.id].includes(r.id)).map(r=><RuleControl key={r.id} part={r} {...p}/>)}
    {p.a.pair?<Paired {...p}/>:<Cells {...p}/>}
  </div>
}
