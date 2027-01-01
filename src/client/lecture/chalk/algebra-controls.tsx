import {useState,useEffect} from 'react'
import {action,attempt,branch,move,update} from '../../../model/lecture/chalk/algebra-edit.js'
import {parseRow} from '../../../model/lecture/chalk/algebra-linear.js'
import {opText,pair,r} from '../../../model/lecture/chalk/algebra-format.js'
import {inverse,type Action} from '../../../model/lecture/chalk/algebra-rows.js'
import {num,repr} from '../../../model/lecture/chalk/algebra-q.js'
import {factor} from '../../../model/lecture/chalk/algebra-solve.js'
import {column} from '../../../model/lecture/chalk/algebra-teach.js'
import {Formula,type Board} from './algebra-parts.js'

type Mode=Action|'original'|'trial'
export function Controls({l,scene,zh,send,select,selection}:Board){
  const t=pair(zh),count=l.rows.length,next=l.steps[l.at]?.op
  const [kind,mode]=useState<Mode>(next?.kind??(count<2?'scale':'add'))
  const [source,setFrom]=useState<number>()
  const [draft,setDraft]=useState<string>()
  const row=selection?.row??next?.row??l.step?.op.row??0
  const col=selection?.col??next?.col??l.step?.op.col??0
  useEffect(()=>{setDraft(undefined)},[row,col])
  const initial=source??next?.from??l.step?.op.from??0
  const from=initial===row?(row===0?1:0):initial
  const old=kind==='original',trial=kind==='trial',swap=kind==='swap',scale=kind==='scale'
  const defaultK=next&&next.kind===kind?repr(next.k):kind==='add'?'-1':'1'
  const text=draft??(old?repr(l.original[row]![col]!):trial?l.values?.map(repr).join(', ')??'':defaultK)
  const put=(name:string,value:number,change:(i:number)=>void,other?:number)=>
    <select aria-label={name} value={value} onChange={e=>{change(Number(e.currentTarget.value));setDraft(undefined)}}>
      {l.rows.map((_,i)=><option key={i} disabled={i===other} value={i}>{r(i)}</option>)}
    </select>
  const submit=()=>send(()=>{
    if(trial)return attempt(l,parseRow(text))
    if(old)return update(l,scene,row,col,num(text))
    return action(l,kind,row,from,text)
  })
  const kinds:[Mode,string][]=[
    ['add',t('加另一行的倍数','Add a multiple')],['swap',t('交换两行','Swap rows')],
    ['scale',t('整行数乘','Scale a row')],['original',t('改原题的数','Edit givens')],['trial',t('代回验算','Test a solution')],
  ]
  const field=trial?t('候选解','Candidate'):old?t('原题的数','Original value'):t('倍数','Factor')
  const changeRow=(i:number)=>select(i,col)
  const prev=l.steps[Math.min(l.at,l.steps.length)-1]
  return <div className="ga-tools">
    <div className="ga-options">
      <select aria-label={t('选择操作','Operation')} value={kind}
        onChange={e=>{mode(e.currentTarget.value as Mode);setDraft(undefined)}}>
        {kinds.filter(([v])=>!(v==='trial'&&!l.system||(v==='swap'||v==='add')&&count<2))
          .map(([value,title])=><option key={value} value={value}>{title}</option>)}
      </select>
      {l.at>0&&<button type="button" onClick={()=>send(()=>move(l,l.at-1))}>{t('退一步','Back')}</button>}
      {prev&&<button className="ga-undo" type="button" onClick={()=>send(()=>branch(l,inverse(prev.op)))}
        title={opText(inverse(prev.op))}>{t('反着做','Invert')} <Formula s={opText(inverse(prev.op),true)}/></button>}
    </div>
    <div className="ga-entry">
      {!trial&&put(t('目标行','Target row'),row,changeRow)}
      {!trial&&!old&&<span>{swap?'↔':'←'}</span>}
      {old&&<select value={col} aria-label={t('原题列','Original column')} onChange={e=>{
        const j=+e.currentTarget.value
        select(row,j);setDraft(undefined)
      }}>{l.original[row]!.map((_,j)=><option key={j} value={j}>{column(l,j,zh)}</option>)}</select>}
      {trial&&<span className="ga-soft">{l.names.join(', ')}</span>}
      {kind==='add'&&<span>{r(row)} + (</span>}
      {!swap&&<>
        <input type="text" autoComplete="off" aria-label={field} value={text} size={trial?13:5}
          placeholder={trial?t('按列输入','In order'):field}
          onChange={e=>setDraft(e.currentTarget.value)}
          onKeyDown={e=>{
            e.stopPropagation()
            if(e.key==='Enter'){e.preventDefault();submit()}
            if(e.key==='Escape')setDraft(undefined)
          }}/>
        {!old&&!trial&&<span>{scale?'×':') ×'}</span>}
      </>}
      {scale&&<span>{r(row)}</span>}
      {(kind==='add'||swap)&&put(t('来源行','Source row'),from,setFrom,row)}
      <button className="ga-go" type="button" onClick={submit}>
        {trial?t('验算','Check'):old?t('重算','Recompute'):t('执行','Apply')}
      </button>
    </div>
    {kind==='add'&&<div className="ga-options">
      <span className="ga-soft">{t('点矩阵选位置，拖行号可换行。','Pick an entry. Drag a row label to swap.')}</span>
      <button type="button" onClick={()=>send(()=>{
        const k=factor(l.now[row]!,l.now[from]!,col)
        return action(l,'add',row,from,repr(k))
      })}>{t(`消掉 ${r(row)} 的${column(l,col,zh)}`,`Clear ${r(row)} · ${column(l,col,zh)}`)}</button>
    </div>}
    {old&&<div className="ga-soft">{t('改原题后，会从第一步重新计算。','Changing a given recomputes all steps.')}</div>}
    {scale&&<div className="ga-soft">{t('可以输入分数，整行不能乘 0。','Fractions are allowed. The factor must be nonzero.')}</div>}
  </div>
}
