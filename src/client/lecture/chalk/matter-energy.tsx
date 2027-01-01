import { Fragment, useState } from 'react'
import { energy, type Energy, type Term, termText, sumText } from '../../../model/lecture/chalk/matter-energy.js'
import { signed } from '../../../model/lecture/chalk/matter-formula.js'
import { Name, Scalar, type Props } from './matter-common.js'

type Pair={text:string;cancel:boolean}
function reductions(b:Energy,side:'left'|'right') {
  const cancel=new Map<string,number>()
  if(b.at===b.end)for(const t of b.net.cancelled)cancel.set(t.name,t.n)
  return b.rows.map(r=>{
    const steps:Pair[]=[]
    for(const t of r[side]) {
      const n=Math.min(cancel.get(t.name)??0,t.n)
      if(n){
        steps.push({text:termText({...t,n}),cancel:true})
        cancel.set(t.name,(cancel.get(t.name)??0)-n)
      }
      if(t.n>n)steps.push({text:termText({...t,n:t.n-n}),cancel:false})
    }
    return steps
  })
}
function Terms({items}:{items:Pair[]}){
  return <>{!items.length?'∅':items.map((item,i)=><Fragment key={i}>{i?' + ':''}{item.cancel?<del>{item.text}</del>:item.text}</Fragment>)}</>
}

function ChangeBar({a,b,axis,id}:{a:number;b:number;axis:(v:number)=>number;id:string}){
  const start=axis(a),end=axis(b),distance=Math.abs(end-start),dir=b>a?1:-1
  const color=b>a?'var(--m-hot)':b<a?'var(--m-blue)':'var(--m-ink)'
  const tip=Math.min(6,distance/3)
  return <svg viewBox="0 0 300 28" preserveAspectRatio="none" width="100%" height="28" aria-hidden="true" data-matter-step={id}>
    <path d={'M'+axis(0)+' 0v28'} fill="none" stroke="var(--m-soft)" strokeDasharray="2 3"/>
    <path d={'M'+start+' 0V14H'+end+'V28'} fill="none" stroke="var(--m-dim)" strokeDasharray="2 3" strokeWidth="1"/>
    <line x1={start} y1="14" x2={end-dir*tip} y2="14" stroke={color} strokeWidth="4" strokeLinecap="round"/>
    <circle cx={start} cy="14" r="3.7" fill="var(--m-bg)" stroke={color} strokeWidth="2"/>
    {distance>7?<path d={'M'+end+' 14l'+(-dir*tip*1.6)+' -6v12Z'} fill={color}/>:<circle cx={end} cy="14" r="2.6" fill={color}/>}
  </svg>
}
function Written({terms}:{terms:Term[]}){return <>{sumText(terms)}</>}

export function EnergyView({scene,zh,hidden,edit,pick}:Props) {
  const b=energy(scene)
  const [active,set]=useState<string>()
  const chosen=(edit&&b.rows.find(r=>r.id===active))||b.rows.find(r=>scene.focus?.includes(r.id))||b.rows[0]!
  const values=[0,...b.visible.map(r=>r.after)],min=Math.min(...values),max=Math.max(...values)
  const axis=(v:number)=>max===min?150:10+(v-min)/(max-min)*280
  const left=reductions(b,'left'),right=reductions(b,'right')
  const title=b.symbol+(b.unit?' · '+b.unit:'')
  const ending=b.at===b.end
  const show=!hidden&&b.at>0
  const label=zh?'第 '+(b.rows.indexOf(chosen)+1)+' 步':'Step '+(b.rows.indexOf(chosen)+1)
  const change=(field:string,value:number)=>edit?.({set:[{id:chosen.id,[field]:value}],at:b.end,focus:[chosen.id]})
  return <>
    <div className="mg-head">
      <span>{b.tracked?<Name zh={zh} cn="收支" en="Budget"/>:<Name zh={zh} cn="自由能变化" en="Gibbs energy"/>}</span>
      <strong>{title}</strong>
    </div>
    {b.rows.map((r,i)=>{
      const reading=signed(r.delta)
      const visible=show&&i<b.visible.length
      const muted=show&&!visible
      const selected=!hidden&&(edit?chosen.id===r.id:scene.focus?.includes(r.id))
      return <button key={r.id} type="button" data-chalk-id={r.id}
        className={'mg-step'+(muted?' later':'')} aria-pressed={!!selected}
        onClick={()=>{set(r.id);pick?.(r.id)}}>
        <span className="mg-idx">{i+1}</span>
        <span className="mg-eq">
          {hidden?<><Written terms={r.left}/> → <Written terms={r.right}/></>
            :<><Terms items={left[i]!}/> → <Terms items={right[i]!}/></>}
        </span>
        <span className="mg-amount">{hidden&&b.tracked?'':reading}</span>
        {visible&&<span className="mg-trace">
          <ChangeBar a={r.before} b={r.after} axis={axis} id={r.id}/>
          <span>{signed(r.before)} → {signed(r.after)}</span>
        </span>}
      </button>
    })}
    {show&&ending&&<div className="mg-final">
      <span>{zh?'合计':'Net'}</span>
      <span>{b.net.left.length||b.net.right.length?b.net.text:zh?'各项相消':'All terms cancel'}</span>
      <strong>{signed(b.total)}</strong>
    </div>}
    {show&&ending&&b.net.cancelled.length>0&&<div className="mat-note">{zh?'划掉的项在两边数量相同。':'Crossed-out terms have equal counts on both sides.'}</div>}
    {show&&<div className="mat-note">{b.tracked?(zh?'只列收支项，不代表完整反应。':'Only tracked items are listed, not complete reactions.')
      :(zh?'横向长度按变化量画。同一基准下相加，不表示反应速率。':'Lengths indicate changes on a common basis, not rates.')}</div>}
    {edit&&!hidden&&<div className="mat-editor">
      {!b.tracked&&<label>{label} {b.symbol}
        <Scalar key={chosen.id+'base'} zh={zh} label={label+' '+b.symbol} value={chosen.base}
          min={-1e6} max={1e6} precision={6} change={n=>change('dg',n)}/>
      </label>}
      <label>{b.tracked?label:''} {zh?'倍率':'Factor'}
        <Scalar key={chosen.id+'k'} zh={zh} label={label+(zh?' 倍率':' factor')} value={chosen.factor}
          min={-100} max={100} skipZero change={n=>change('factor',n)}/>
      </label>
      <button type="button" className="mat-btn" onClick={()=>change('factor',-chosen.factor)}>
        {zh?'反过来算':'Reverse step'}
      </button>
      <small>{zh?'点一行改原式。负倍率会交换两边。':'Select an original step. Negative factors reverse both sides.'}</small>
    </div>}
  </>
}

export const energyStyle=`
.dt2-matter .mg-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;
 padding:4px 7px 9px;margin-bottom:3px;color:var(--m-dim);border-bottom:1px solid var(--m-line)}
.dt2-matter .mg-head strong{font-weight:570;color:var(--m-ink)}
.dt2-matter .mg-step,.dt2-matter .mg-final{width:100%;display:grid;align-items:baseline;
 grid-template-columns:24px minmax(0,1fr) auto;gap:2px 10px;text-align:left;
 padding:10px 9px;font-size:clamp(14px,2.6cqi,18px)}
.dt2-matter .mg-idx{font-size:13px;color:var(--m-dim);text-align:center}
.dt2-matter .mg-step.later{color:var(--m-dim)}
.dt2-matter .mg-step del{text-decoration-color:var(--m-hot);text-decoration-thickness:1.7px;color:var(--m-dim)}
.dt2-matter .mg-amount{font-weight:600;max-width:10ch;text-align:right}
.dt2-matter .mg-trace{grid-column:2/-1;display:grid;grid-template-columns:minmax(0,1fr) 28%;gap:8px;
 align-items:center;font-size:13px;text-align:right;color:var(--m-dim)}
.dt2-matter .mg-trace svg{width:100%;max-width:100%;height:28px}
.dt2-matter .mg-final{border-top:1px solid var(--m-line);margin-top:4px;grid-template-columns:auto minmax(0,1fr) auto}
.dt2-matter .mg-final>span:first-child{font-size:13px;color:var(--m-dim)}
.dt2-matter .mg-final strong{color:var(--m-blue);font-size:1.12em}
@container (width < 480px){
 .dt2-matter .mg-step,.dt2-matter .mg-final{padding:8px 4px;gap:3px 6px}
 .dt2-matter .mg-step{grid-template-columns:15px minmax(0,1fr) auto}
 .dt2-matter .mg-head .mat-en{display:none}
 .dt2-matter .mg-trace{grid-template-columns:minmax(0,1fr) 34%;font-size:12px}
}
`
