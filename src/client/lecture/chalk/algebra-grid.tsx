import {useRef,useState,type PointerEvent} from 'react'
import {action} from '../../../model/lecture/chalk/algebra-edit.js'
import {calculation,equationText,pair,r,variable} from '../../../model/lecture/chalk/algebra-format.js'
import {eq,nonzero,pretty,type Q} from '../../../model/lecture/chalk/algebra-q.js'
import {contradiction,type Step} from '../../../model/lecture/chalk/algebra-rows.js'
import {column} from '../../../model/lecture/chalk/algebra-teach.js'
import {Formula,NumberText,RowName,selectLabel,type Board} from './algebra-parts.js'

function Grip({i,cfg,over}:{i:number;cfg:Board;over:(i:number|undefined)=>void}){
  const {l,edit,hidden,select,zh,send}=cfg,drag=useRef<{id:number;to:number}>()
  const t=pair(zh)
  if(hidden||!edit||l.rows.length<2)return <RowName i={i}/>
  function move(e:PointerEvent<HTMLButtonElement>){
    if(!drag.current||drag.current.id!==e.pointerId)return
    const rows=e.currentTarget.closest('tbody')?.querySelectorAll('tr')
    if(!rows)return
    const j=[...rows].findIndex(row=>{
      const b=row.getBoundingClientRect()
      return e.clientY>=b.top&&e.clientY<=b.bottom
    })
    const to=j<0?i:j
    drag.current.to=to;over(to===i?undefined:to)
  }
  const swap=(to:number)=>send(()=>action(l,'swap',i,to,0))
  return <button type="button" className="ga-grip" aria-label={t('拖动换行 ','Drag to swap ')+r(i)}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return
      drag.current={id:e.pointerId,to:i}
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={move}
    onPointerUp={e=>{
      if(!drag.current||drag.current.id!==e.pointerId)return
      move(e)
      const {to}=drag.current
      drag.current=undefined;over(undefined)
      if(to!==i)swap(to)
    }}
    onLostPointerCapture={()=>{drag.current=undefined;over(undefined)}}
    onClick={e=>{if(!e.detail)select(i,cfg.selection?.col??0)}}
    onKeyDown={e=>{
      if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault();e.stopPropagation()
      const j=i+(e.key==='ArrowUp'?-1:1)
      if(j>=0&&j<l.rows.length)swap(j)
    }}>
    <svg viewBox="0 0 10 18" width={9} height={17} aria-hidden="true">
      {[4,9,14].map(y=><g key={y} fill="currentColor"><circle cx="3" cy={y} r="1.25"/><circle cx="7" cy={y} r="1.25"/></g>)}
    </svg>
    <RowName i={i}/>
  </button>
}

function Eq({cfg,row}:{cfg:Board;row:Q[]}){
  return <span className="ga-equation" aria-label={equationText(row,cfg.l.names)}>
    <Formula s={equationText(row,cfg.l.names,true)}/>
  </span>
}
function Evidence({cfg,compact,row,step,old}:{cfg:Board;compact:boolean;row:number;step:Step|undefined;old:boolean}){
  const {l,zh,hidden}=cfg,t=pair(zh)
  if(!l.system||!compact||l.finished&&!hidden&&!cfg.selection)return null
  const prior=step&&old&&step.before[row],current=(hidden?step?.before??l.original:l.now)[row]!
  return <div className="ga-eq-stack">
    {!hidden&&prior&&<div className="ga-before">
      <span>{t('上一步','Before')}</span><RowName i={row}/><Eq cfg={cfg} row={prior}/>
    </div>}
    <div>
      {!hidden&&prior&&<span>{t('现在','Now')}</span>}
      <RowName i={row}/><Eq cfg={cfg} row={current}/>
    </div>
  </div>
}
function Maths({cfg,step}:{cfg:Board;step:Step}){
  const {l,selection,zh}=cfg,t=pair(zh),{op}=step
  const col=selection?.col??op.col
  const cols=l.system&&col!==l.n?[col,l.n]:[col]
  return <div className="ga-maths" data-chalk-id={l.rows[op.row]!.id}>
    {cols.map(j=><div key={j} className="ga-fit">
      <span>{j===l.n?t('常数','RHS'):l.system?t(column(l,j,zh)+' 列',column(l,j,zh)+' term'):column(l,j,zh)}</span>
      <Formula s={calculation(step,j,true)}/>
    </div>)}
  </div>
}

function stateClass(cfg:Board,v:Q,i:number,j:number,step:Step|undefined){
  const {l,selection,hidden}=cfg,op=step?.op
  const selected=selection?.row===i&&selection.col===j
  const classes=[selected?'ga-selection':'']
  if(hidden){
    if(l.prediction?.row===i&&l.prediction?.col===j)classes.push('ga-question')
    return classes.join(' ')
  }
  if(l.finished&&l.solution){
    if(l.solution.pivots[i]===j)classes.push('ga-pivot')
    if(l.solution.inconsistent===i&&j===l.n)classes.push('ga-fail')
    return classes.join(' ')
  }
  if(step&&op){
    if(!eq(step.before[i]![j]!,v))classes.push('ga-changed')
    if(i===op.from&&j===op.col&&op.kind==='add'&&nonzero(v))classes.push('ga-pivot')
    if(i===op.row&&j===op.col)classes.push('ga-answer')
    if(i===op.row&&j===l.n&&j!==op.col)classes.push('ga-rhs')
    if(op.kind==='swap'&&i===op.from&&j===op.col)classes.push('ga-answer')
  }
  return classes.join(' ')
}

export function MatrixBoard(cfg:Board){
  const {l,zh,hidden,selection,narrow}=cfg,t=pair(zh)
  const [over,indicate]=useState<number>()
  const step=hidden?l.prediction?.step:l.step
  const rows=hidden?step?.before??l.original:l.now
  const op=step?.op
  const old=op?(op.kind==='swap'?[op.row,op.from]:[op.row]):[]
  const focus=selection?.row??op?.row??l.scene.focus?.map(id=>l.rows.findIndex(a=>a.id===id)).find(i=>i>=0)??0
  const compact=narrow||l.n>4||l.system&&rows.some(row=>equationText(row,l.names).length>27)
  const side=l.system&&!compact
  const labels=[...l.names,...l.system?[t('常数','RHS')]:[]]
  const before=!hidden&&(!compact||!l.system)?step:undefined
  return <>
    <div className="ga-overflow">
      <table className={'ga-table'+(l.n>4?' ga-dense':'')} aria-label={l.system?t('等式与增广矩阵','Equations and augmented matrix'):t('系数矩阵','Coefficient matrix')}>
        <thead>
          <tr>
            <th></th>
            {side&&<th className="ga-eq-head">{t('等式','Equations')}</th>}
            {labels.map((name,j)=><th key={j} scope="col" className={!hidden&&l.finished&&l.solution?.kind==='infinite'&&l.solution.free.includes(j)?'ga-free':''}>
              {j===l.n?name:<Formula s={variable(name,true)}/>}
            </th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row,i)=>{
            const title=l.rows[i]!.id
            const target=!hidden&&old.includes(i)
            const status=hidden?'':contradiction(row,l.n)?'ga-negative':target?'ga-target':
              op?.from===i?'ga-source':focus===i&&selection?'ga-active':''
            return <tr key={title} data-chalk-id={title} data-ga-row={i} className={status+(over===i?' ga-over':'')}>
              <th scope="row"><Grip i={i} cfg={cfg} over={indicate}/></th>
              {side&&<td className="ga-eq"><Eq cfg={cfg} row={row}/></td>}
              {row.map((v,j)=>{
                const cls=(j===0?' ga-left':'')+(j===row.length-1?' ga-right':'')+(j===l.n?' ga-divider':'')
                return <td key={j} className={'ga-n'+cls}>
                  <button key={l.at} type="button" className={stateClass(cfg,v,i,j,step)}
                    aria-label={selectLabel(l,i,j,zh)+' · '+pretty(v)}
                    aria-pressed={selection?.row===i&&selection.col===j}
                    onClick={()=>cfg.select(i,j)}><NumberText v={v}/></button>
                </td>
              })}
            </tr>
          })}
        </tbody>
        {before&&<tfoot>
          {old.map(i=><tr key={i} data-chalk-id={l.rows[i]!.id}>
            <th scope="row"><span>{t('上一步','Before')}</span><RowName i={i}/></th>
            {side&&<td className="ga-eq"><Eq cfg={cfg} row={before.before[i]!}/></td>}
            {before.before[i]!.map((v,j)=><td key={j} className={j===l.n?'ga-divider':''}><NumberText v={v}/></td>)}
          </tr>)}
        </tfoot>}
      </table>
    </div>
    <Evidence cfg={cfg} compact={compact} row={focus} step={step} old={old.includes(focus)}/>
    {!hidden&&step&&<Maths cfg={cfg} step={step}/>}
  </>
}
