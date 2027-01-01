import type { CSSProperties, ReactNode } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Result } from '../../../model/lecture/chalk/chance-model.js'
import { numeric, pct, show, sum } from '../../../model/lecture/chalk/chance-mass.js'
import { count, readable } from '../../../model/lecture/chalk/chance-report.js'

export interface SpaceProps extends ChalkViewProps {
  a:Result
  at:number
  selected:number|undefined
  choose:(id:string,i?:number)=>void
}

function pointState({a,at,hidden}:SpaceProps,i:number) {
  if(!at||hidden)return
  if(a.hit[i])return 'hit'
  if(a.op==='conditional'&&a.keep[i])return 'given'
  if(at>=2&&a.op==='conditional'&&a.keep[i]===false)return 'out'
}
function Pick({p,id,i,label,state,style,children,className}:{p:SpaceProps;id:string;i?:number;label:string;state?:string|undefined;style?:CSSProperties;children:ReactNode;className?:string}){
  const active=!p.hidden&&!!p.scene.focus?.includes(id)
  return <button type="button" style={style} className={'ch-pick '+(className??'')} aria-label={label}
    data-chalk-id={id} data-state={state} data-focus={active} data-cell={!p.hidden&&i!==undefined&&p.selected===i}
    onClick={()=>p.choose(id,i)}>{children}</button>
}

function Pairs(p:SpaceProps){
  const t=p.a.pair!
  const {a,b,pa,pb,kind,supplied}=t
  const label=kind==='both'?a.name+' ∩ '+b.name:kind==='aGivenB'?a.name+' | '+b.name:b.name+' | '+a.name
  return <div className="ch-given ch-wrap">
    {pa&&<span data-chalk-id={a.id}>P({a.name}) = <b>{pct(pa)}</b></span>}
    {pb&&<span data-chalk-id={b.id}>P({b.name}) = <b>{pct(pb)}</b></span>}
    <span data-chalk-id={t.id}>{supplied?<>P({label}) = <b>{pct(supplied)}</b></>:a.name+(p.zh?' 与 ':' and ')+b.name+(p.zh?' 独立':' are independent')}</span>
  </div>
}

function Points(p:SpaceProps){
  const a=p.a
  return <>
    {a.pair&&<Pairs {...p}/>}
    {(!a.pair||p.at>0)&&<div className="ch-points">
      {a.atoms.map((t,i)=>{
        const value=a.mode==='uniform'?'':!p.at&&a.asProbability?pct(t.mass):count(a,t.mass)
        return <Pick key={t.id} p={p} id={t.part} i={i} label={t.name+' '+value} state={pointState(p,i)}>
          <strong>{t.name}</strong>{value&&<span>{value}</span>}
        </Pick>
      })}
    </div>}
    {!a.pair&&p.scene.parts.some(e=>e.kind==='event'&&e.members)&&<div className="ch-wrap ch-given">
      {a.events.filter(e=>e.kind==='event'&&p.scene.parts.some(r=>r.id===e.id&&r.members)&&[a.target.id,a.given?.id].includes(e.id)).map(e=>
        <span key={e.id} data-chalk-id={e.id}><b>{e.name}</b>{' = {'+a.atoms.filter((_,i)=>e.mask[i]).map(t=>t.name).join(', ')+'}'}</span>
      )}
    </div>}
  </>
}

function Grid(p:SpaceProps) {
  const {a,zh,at}=p
  const dots=a.mode==='uniform',tree=a.mode==='tree'
  const cellWidth=dots?31:a.asProbability?70:54
  const value=(i:number,j:number)=>{
    const t=a.atoms[i*a.cols.length+j]!
    if(dots)return ''
    if(tree&&!at){
      const spec=p.scene.parts.find(r=>r.id===a.rows[i]!.id)!
      const r=a.branches[i]!
      return r.units?show(r.units[j]!):spec.hit!==undefined&&j>0?'–':pct(r.rates[j]!)
    }
    return !at&&a.asProbability?pct(t.mass):count(a,t.mass)
  }
  const state=(id:string)=>{
    if(!at)return
    if(id===a.given?.id&&!a.negateGiven&&a.op==='conditional')return 'given'
    if(id===a.target.id&&!a.negate)return 'hit'
  }
  return <>
    {tree&&<small>{!at&&a.branches.every(r=>!!r.units)?zh?'来源占比 · 各组原有数量':'Source share · counts within each source':!at?(zh?'各来源的占比和各自组内的比例':'Source shares and within-source rates')
      :a.expected?(zh?'折算期望数':'Expected counts'):(zh?'每格占整体的概率':'Joint probabilities')}</small>}
    <div className="ch-scroll"><table className="ch-grid" style={{minWidth:(dots?42:tree?86:58)+(cellWidth+3)*a.cols.length}}
      aria-label={dots?zh?'等可能结果':'Equally likely outcomes':zh?'交叉表':'Contingency table'}>
      <thead><tr>
        <th scope="col" className="ch-dots">{dots?zh?'行 / 列':'Row / Col':tree?zh?'来源':'Source':'Ω'}</th>
        {a.cols.map(c=><th scope="col" key={c.id}><Pick p={p} id={c.id} label={c.name} state={state(c.id)}>{c.name}</Pick></th>)}
      </tr></thead>
      <tbody>{a.rows.map((r,i)=>{
        const prior=tree&&!at?p.scene.parts.find(t=>t.id===r.id)?.rest?zh?'其余':'Rest':pct(a.branches[i]!.prior):''
        return <tr key={r.id}>
          <th scope="row"><Pick p={p} id={r.id} label={r.name+' '+prior} state={state(r.id)}>{r.name}{prior&&<strong style={{display:'block'}}>{prior}</strong>}</Pick></th>
          {a.cols.map((c,j)=>{
            const k=i*a.cols.length+j,t=a.atoms[k]!,data=value(i,j)
            return <td key={c.id}>
              <Pick p={p} id={r.id} i={k} state={pointState(p,k)} label={t.name+' '+data}>
                {dots?<i className="ch-square" aria-hidden="true"/>:data}
              </Pick>
            </td>
          })}
        </tr>
      })}</tbody>
    </table></div>
    {dots&&<small>{p.scene.parts.some(t=>t.axis)?zh?'甲是第 1 次，乙是第 2 次。各格等可能。':'A is the first trial, B the second. Each cell is equally likely.':zh?'每一格都是一种等可能的结果。':'Each cell is an equally likely outcome.'}</small>}
  </>
}
function Tree(p:SpaceProps){
  const {a,at,zh}=p
  const isSource=a.target.kind==='row',c=isSource?a.given:a.target
  let j=a.cols.findIndex(t=>t.id===c?.id)
  if(j<0||a.cols.length!==2||a.branches.length>8)return <Grid {...p}/>
  if(isSource?a.negateGiven:a.negate)j=1-j
  const specs=a.branches.map(r=>p.scene.parts.find(t=>t.id===r.id)!)
  if(!at&&(j!==0||specs.some(r=>r.rates||r.units)))return <Grid {...p}/>
  const focused=a.cols[j]!
  const rightMass=!!at
  const width=rightMass?'minmax(31px,14%) minmax(0,1fr) 16px minmax(0,1fr) 16px minmax(0,1fr)'
    :'minmax(31px,16%) minmax(0,1fr) 30px minmax(0,1fr)'
  const n=a.branches.length
  return <div className="ch-tree" style={{gridTemplateColumns:width}}>
    <div className="ch-head" style={{gridColumn:2}}>{zh?'来源占比':'Source share'}</div>
    <div className="ch-head" style={{gridColumn:4}}>{zh?'组内 · ':'Within · '}{focused.name}</div>
    {rightMass&&<div className="ch-head" style={{gridColumn:6}}>{zh?'占整体':'Of all'}</div>}
    <div className="ch-stem" style={{gridColumn:1,gridRow:'2 / span '+n}}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {a.branches.map((r,i)=>{
          const y=(i+.5)*100/n
          return <path key={r.id} d={'M32 50 C72 50 48 '+y+' 98 '+y} stroke="currentColor" strokeWidth={1.15} opacity=".68" fill="none" vectorEffect="non-scaling-stroke"/>
        })}
      </svg>
      <span className="ch-origin">Ω</span>
    </div>
    {a.branches.map((r,i)=>{
      const v=!at&&specs[i]!.rest?zh?'余下':'Rest':pct(r.prior)
      const k=i*2+j,amount=a.atoms[k]!.mass,share=r.units?show(r.units[j]!)+' / '+show(sum(r.units)):readable(r.rates[j]!),state=pointState(p,k)
      const row=i+2
      return <div key={r.id} style={{display:'contents'}}>
        <Pick p={p} id={r.id} label={r.name+' '+v} style={{gridRow:row,gridColumn:2}}
          state={at>=2&&a.op==='conditional'&&a.given?.kind==='row'?(a.keep[k]?'given':'out'):undefined}>
          {r.name}<strong>{v}</strong></Pick>
        <span className="ch-edge" aria-hidden="true" style={{gridRow:row,gridColumn:3}}>{rightMass?'×':'→'}</span>
        <Pick p={p} id={focused.id} i={k} label={focused.name+' | '+r.name+' '+share} style={{gridRow:row,gridColumn:4}}>
          {share}</Pick>
        {rightMass&&<>
          <span className="ch-edge" aria-hidden="true" style={{gridRow:row,gridColumn:5}}>=</span>
          <Pick p={p} id={r.id} i={k} className="ch-br-mass" label={a.atoms[k]!.name+' '+pct(amount)}
            state={state} style={{gridColumn:6,gridRow:row}}>
            <strong>{readable(amount)}</strong><span className="ch-mass-mark" style={{width:'calc((100% - 10px) * '+numeric(amount)+')'}}/>
          </Pick>
        </>}
      </div>
    })}
  </div>
}

function Stock(p:SpaceProps){
  const {a,zh,at}=p,d=a.draw!
  const replacement=d.replace?zh?'每次放回':'With replacement':zh?'不放回':'Without replacement'
  return <>
    <div className="ch-wrap" data-chalk-id={d.id}>
      <b>{replacement}</b>
      {a.rows.map((r,i)=>{
        const name=r.name.replace(/^(?:第 1 次|First) · /,'')
        const n=d.stock[i]!
        const ink=/红|red/i.test(name)?'var(--chalk-hot)':/白|white/i.test(name)?'#fff':/黑|black/i.test(name)?'#252b38'
          :/绿|green/i.test(name)?'var(--chalk-green)':/黄|yellow/i.test(name)?'#e9bc43':/紫|purple/i.test(name)?'#9475cb':'var(--chalk-blue)'
        return <span key={r.id} data-chalk-id={r.id}>
          {name} <b>{show(n)}</b>
          {!at&&n.n<=16n&&<span style={{display:'flex',gap:4,flexWrap:'wrap',maxWidth:145,marginBlock:6}} aria-hidden="true">
            {Array.from({length:Number(n.n)},(_,k)=><i style={{backgroundColor:ink,width:13,height:13,borderRadius:'50%',border:'1px solid var(--chalk-sub)'}} key={k}/>)}
          </span>}
        </span>
      })}
    </div>
    {at>0&&<Grid {...p}/>}
  </>
}

function Definitions({a,scene,zh}:SpaceProps){
  if(a.draw||!a.rows.length)return null
  const parts=scene.parts.filter(p=>p.kind==='event'&&(p.id===a.target.id||p.id===a.given?.id))
  if(!parts.length)return null
  const labels=[...a.rows,...a.cols,...a.atoms]
  return <div className="ch-wrap ch-given">
    {parts.map(p=>{
      const e=a.events.find(event=>event.id===p.id)!
      const members=Array.isArray(p.members)?p.members.map(x=>labels.find(l=>l.id===x)?.name).join(', '):undefined
      const role=p.id===a.target.id?zh?'要找':'Target':a.op==='conditional'?zh?'已知':'Given':zh?'另一个事件':'Other'
      return <span key={p.id} data-chalk-id={p.id}>
        <small>{role} </small><b>{(e.id===a.target.id?a.negate:a.negateGiven)?'¬':''}{e.name}</b>{members!==undefined&&' · '+e.name+' = {'+members+'}'}
      </span>
    })}
  </div>
}

export function Space(p:SpaceProps) {
  if(p.a.draw)return <Stock {...p}/>
  return <>
    <Definitions {...p}/>
    {p.a.mode==='tree'?<Tree {...p}/>:p.a.rows.length?<Grid {...p}/>:<Points {...p}/>}
  </>
}
