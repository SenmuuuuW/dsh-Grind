import { useState } from 'react'
import { balance, rowText, type Row, type Species } from '../../../model/lecture/chalk/matter-balance.js'
import { signed } from '../../../model/lecture/chalk/matter-formula.js'
import { Name, Scalar, type Props } from './matter-common.js'

/** Common unit width on both sides. At large counts the bars encode magnitude; signs stay explicit. */
function Amount({n,max,right,charge}:{n:number;max:number;right:boolean;charge:boolean}){
  return <span className={'me-amount'+(right?' is-right':'')}>
    <b style={{flex:'0 0 '+((String(max).length+(charge?1:0))*.69)+'em'}}>{charge?signed(n):n}</b>
    <span aria-hidden="true" className="me-dots">
      {max<=10?Array.from({length:max},(_,i)=><i key={i} className={i<Math.abs(n)?'full':''}/>)
        :<span style={{width:(Math.abs(n)/max*100)+'%'}}/>}
    </span>
  </span>
}
function countText(s:Species,r:Row) {
  const k=r.symbol==='q'?s.formula.charge:s.formula.atoms.get(r.symbol)??0
  return k===0?'':s.n+' × '+(k<0?'('+k+')':k)
}
export function Equation({scene,edit,pick,zh,hidden}:Props){
  const b=balance(scene)
  const [active,setActive]=useState<string>()
  const chosen=(edit&&b.species.find(s=>s.id===active))||b.species.find(s=>scene.focus?.includes(s.id))||b.species[0]!
  const select=(id:string)=>{setActive(id);pick?.(id)}
  const highlight=hidden?undefined:b.selected
  const change=(n:number)=>edit?.({set:[{id:chosen.id,n}],focus:[chosen.id],at:b.end})
  const sideLabel=(side:string)=>side==='left'?(zh?'左边':'Left'):(zh?'右边':'Right')
  const same=zh?'相同':'equal',diff=zh?'相差':'difference'
  const term=(side:Species['side'])=>{
    const terms=b.species.filter(x=>x.side===side)
    return <div className="me-side">
      {!terms.length&&<span>…</span>}
      {terms.map((s,i)=>{
        const label=sideLabel(side)+' '+s.formula.text+(zh?' 系数 ':' coefficient ')+s.n
        const count=highlight&&countText(s,highlight)
        const isCurrent=edit?chosen.id===s.id:!hidden&&scene.focus?.includes(s.id)
        return <span className="me-unit" key={s.id}>
          {!!i&&<span className="me-plus">+</span>}
          <button type="button" data-chalk-id={s.id} aria-label={label} aria-pressed={!!isCurrent}
            className={'me-term'+(highlight&&!count?' no-atom':'')} onClick={()=>select(s.id)}>
            <span>{(s.n!==1||edit)&&<b>{s.n}</b>}{s.formula.text}</span>
            {count&&!single&&<small>{count}</small>}
          </button>
        </span>
      })}
    </div>
  }
  const coefficient=zh?'系数':'coefficient'
  const single=b.species.length===1
  return <>
    <div className={'me-equation'+(single?' me-single':'')}>{single?term(chosen.side):<>{term('left')}<span className="me-direction">{b.arrow}</span>{term('right')}</>}</div>
    {hidden?<div className="mat-note">{zh?'先看化学式里的下标，前面没写系数按 1 算。':'Keep subscripts fixed. An omitted coefficient means 1.'}</div>
      :b.at>0&&<>
      {single?<div className="me-inventory">{b.rows.map(r=><div key={r.symbol} className={highlight===r?'current':''}>
        <b>{r.symbol==='q'?(zh?'净电荷':'Charge'):r.symbol}</b>
        <span>{countText(chosen,r)} = <strong>{r.contributions[0]}</strong></span>
      </div>)}</div>:<div className="me-rows">
        <div className="me-header">
          <span>{sideLabel('left')}</span>
          <span><Name zh={zh} cn="计数" en="Counts"/></span>
          <span>{sideLabel('right')}</span>
        </div>
        {b.rows.map((r,i)=>{
          const max=Math.max(Math.abs(r.left),Math.abs(r.right),1)
          const charge=r.symbol==='q'
          const isCurrent=highlight===r
          const label=rowText(r,zh)+(r.delta===0?' '+same:' '+diff+' '+signed(r.delta))
          const row=<>
            <Amount n={r.left} max={max} right={false} charge={charge}/>
            <span className="me-element"><b>{charge?(zh?'净电荷':'Charge'):r.symbol}</b><span>{!b.both?'…':r.delta===0?'=':'≠'}</span></span>
            <Amount n={r.right} max={max} right charge={charge}/>
          </>
          const cls='me-row'+(b.both&&r.delta!==0?' me-unbalanced':'')+(isCurrent?' current':'')+(highlight&&!isCurrent?' other':'')
          if(!edit)return <div key={r.symbol} className={cls} aria-label={label}>{row}</div>
          return <button type="button" key={r.symbol} className={cls} aria-label={label}
            onClick={()=>edit({at:isCurrent?b.end:i+1,focus:[]})}>{row}</button>
        })}
      </div>}
      {!single&&b.rows.some(r=>Math.max(Math.abs(r.left),Math.abs(r.right))>10)&&<div className="mat-note">
        {zh?'同一行用同一把尺。条长按数量的绝对值画。':'Within each row, bars show magnitudes on the same scale.'}</div>}
      </>}
    {edit&&!hidden&&<div className="mat-editor">
      <label>{chosen.formula.text} {coefficient}
        <Scalar key={chosen.id} zh={zh} label={chosen.formula.text+' '+coefficient} value={chosen.n}
          min={1} max={1e6} change={change}/>
      </label>
      {!single&&<small>{zh?'点化学式换物质，点一行看每份贡献。':'Select a formula to edit it or a row to see each contribution.'}</small>}
    </div>}
  </>
}

export const equationStyle=`
.dt2-matter .me-equation{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);
 gap:clamp(5px,1.4cqi,13px);align-items:center;margin:7px auto clamp(13px,3cqi,25px);text-align:center;
 font-size:clamp(18px,4.35cqi,28px);font-weight:500;line-height:1.3}
.dt2-matter .me-equation.me-single{display:flex;justify-content:center}
.dt2-matter .me-inventory{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;align-items:baseline}
.dt2-matter .me-inventory>div{display:flex;flex-direction:column;text-align:center;padding:6px 12px;border-radius:7px;gap:4px}
.dt2-matter .me-inventory .current{background:var(--m-sky)}
.dt2-matter .me-inventory b{font-size:22px}
.dt2-matter .me-inventory strong{color:var(--m-blue)}
.dt2-matter .me-unit{display:flex;align-items:center;justify-content:center;max-width:100%}
.dt2-matter .me-side{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:3px 0}
.dt2-matter .me-side:first-child{justify-content:flex-end}
.dt2-matter .me-side .me-term{display:flex;flex-direction:column;align-items:center;justify-content:center;
 padding:.15em .21em;font-family:inherit;max-width:100%;min-height:38px;overflow-wrap:anywhere}
.dt2-matter .me-term b{font-weight:700;color:var(--m-blue);padding-inline-end:.05em}
.dt2-matter .me-side .me-term small{margin-top:3px;color:var(--m-blue)}
.dt2-matter .me-side .me-term.no-atom,.dt2-matter .me-plus{color:var(--m-dim)}
.dt2-matter .me-plus{font-size:.85em;font-weight:400}
.dt2-matter .me-direction{font-size:1.34em;font-weight:400}
.dt2-matter .me-rows{max-width:650px;margin:auto;display:grid;gap:4px}
.dt2-matter .me-header,.dt2-matter .me-row{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) clamp(80px,14cqi,102px) minmax(0,1fr);width:100%}
.dt2-matter .me-header{padding:0 9px 5px;font-size:12px;color:var(--m-dim);border-bottom:1px solid var(--m-line)}
.dt2-matter .me-header>span:nth-child(2){text-align:center;white-space:nowrap}
.dt2-matter .me-header>span:last-child{text-align:right}
.dt2-matter .me-row{--tone:var(--m-blue);padding:6px 8px;font-size:clamp(15px,3.5cqi,18px);border:1px solid transparent;border-radius:8px;
 background:transparent;min-height:40px}
.dt2-matter .me-row.current{background:var(--m-sky)}
.dt2-matter .me-row.other{color:var(--m-dim);--tone:var(--m-dim)}
.dt2-matter .me-row.me-unbalanced:not(.other){--tone:var(--m-hot)}
.dt2-matter .me-amount{display:flex;gap:6px;align-items:center;text-align:start;min-width:0}
.dt2-matter .me-amount b{font-weight:550;max-width:65%;font-size:inherit;overflow-wrap:anywhere}
.dt2-matter .me-amount.is-right{flex-direction:row-reverse;text-align:end}
.dt2-matter .me-dots{flex:1;min-width:0;display:flex;flex-direction:row-reverse;
 gap:clamp(1px,.55cqi,6px);align-items:center;padding-inline:2px}
.dt2-matter .me-amount.is-right .me-dots{flex-direction:row}
.dt2-matter .me-dots i{display:block;flex:0 1 clamp(10px,2.25cqi,17px);aspect-ratio:1;border-radius:50%;
 border:1px dashed var(--m-soft)}
.dt2-matter .me-dots .full{background:var(--tone);border:0;box-shadow:inset 0 -2px 0 #10285430}
.dt2-matter .me-dots>span{display:block;height:8px;background:var(--tone);border-radius:3px}
.dt2-matter .me-element{display:flex;justify-content:center;gap:8px;align-items:center}
.dt2-matter .me-element span{color:var(--tone);font-size:20px;font-weight:600}
.dt2-matter .me-element b{font-weight:620}
@container (width < 430px){
 .dt2-matter .me-side .me-term{padding-inline:.1em}
 .dt2-matter .me-element{gap:4px}
 .dt2-matter .me-element b{font-size:14px}
 .dt2-matter .me-row,.dt2-matter .me-header{padding-inline:4px}
 .dt2-matter .me-amount{gap:4px}
 .dt2-matter .me-header .mat-en{display:none}
}
`
