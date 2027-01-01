import {attempt} from '../../../model/lecture/chalk/algebra-edit.js'
import {pair,resultText,substitution,val,variable} from '../../../model/lecture/chalk/algebra-format.js'
import {approx,num,pretty,zero} from '../../../model/lecture/chalk/algebra-q.js'
import {instantiate,testValues} from '../../../model/lecture/chalk/algebra-solve.js'
import {Formula,RowName,type Board} from './algebra-parts.js'

function Values(cfg:Board){
  const {l,zh,send,edit}=cfg,t=pair(zh),s=l.solution!
  if(!edit||!s.free.length||s.kind!=='infinite')return null
  return <div className="ga-params">
    <span>{t('自由变量可取任意实数，拖一组数试试。','Free variables can take any real value. Try a sample.')}</span>
    {s.free.map((j,index)=>{
      const value=l.values?.[j]??zero,v=approx(value)
      return <label key={j}>
        <span><Formula s={variable(l.names[j]!,true)+' = '+val(value,true)}/></span>
        <input aria-label={t('自由变量 ','Free variable ')+l.names[j]} type="range"
          min={Math.min(-5,v)} max={Math.max(5,v)} step={.5}
          value={v} aria-valuetext={pretty(value)}
          onChange={e=>{
            const k=num(e.currentTarget.value)
            const vals=s.free.map((j,i)=>i===index?k:l.values?.[j]??zero)
            send(()=>attempt(l,instantiate(s,vals)))
          }}/>
      </label>
    })}
    {l.values&&<div className="ga-run">
      {l.names.map((name,i)=><Formula key={name} s={variable(name,true)+' = '+val(l.values![i]!,true)}/>)}
    </div>}
  </div>
}
function Verdict(cfg:Board){
  const {l,zh}=cfg,t=pair(zh),s=l.solution!
  if(s.kind==='none'){
    const i=s.inconsistent
    return <div className="ga-finish ga-issue" data-chalk-id={l.rows[i]!.id}>
      <RowName i={i}/><Formula s={'0\\;\\ne\\;'+val(l.now[i]![l.n]!,true)}/>
      <span>{t('左右矛盾','Contradiction')}</span>
    </div>
  }
  if(s.kind==='rank')return <div className="ga-finish">
    {s.rank>0?t('主元所在列','Pivot columns'):t('没有主元','No pivots')}
    {s.pivots.map((j,i)=><span key={j} data-chalk-id={l.rows[i]!.id} className="ga-key">{l.names[j]}</span>)}
  </div>
  if(s.kind==='unique'&&!cfg.narrow&&l.n<=4&&l.mode!=='echelon'&&
     l.now.every(row=>row.reduce((n,v)=>n+pretty(v).length,0)<20))return null
  return <>
    <div className="ga-finish">
      {s.pivots.map((j,i)=><span key={j} data-chalk-id={l.rows[i]!.id} className="ga-fit">
        <Formula s={resultText(l,j,true)}/>
      </span>)}
      {s.free.length>0&&<span className="ga-param-label">
        <Formula s={s.free.map(j=>variable(l.names[j]!,true)).join(',\\;')}/>
        {t(' 自由取值',' free')}
      </span>}
    </div>
    <Values {...cfg}/>
  </>
}
export function Result(cfg:Board){
  const {l,zh,hidden,edit}=cfg,t=pair(zh)
  if(hidden)return null
  const showSolution=l.finished&&!!l.solution
  const solved=showSolution&&l.solution?.kind==='unique'
  const values=l.values??(solved?l.solution!.origin:undefined)
  const checks=l.trialCheck??(values?testValues(l,values):undefined)
  if(!showSolution&&!checks)return null
  return <>
    {showSolution&&<Verdict {...cfg}/>}
    {checks&&values&&<div className="ga-verify" data-chalk-id={l.trial?.id??l.rows[0]!.id}>
      <div className="ga-soft">
        {t('代回原式','Check against the original equations')}
        {l.trial&&(!showSolution||l.solution?.kind!=='infinite'||!edit)&&<span className="ga-run"><Formula s={'('+values.map(v=>val(v,true)).join(',')+')'}/></span>}
      </div>
      {checks.map((c,i)=>{
        const lhs=substitution(l.original[i]!,values,true),left=val(c.lhs,true),right=val(c.rhs,true)
        const expression=(lhs===left&&!c.ok?'':lhs+' = ')+left+(c.ok?'':'\\;\\ne '+right)
        return <div key={i} data-chalk-id={l.rows[i]!.id} className={'ga-check'+(c.ok?'':' ga-issue')}>
          <RowName i={i}/>
          <span className="ga-fit"><Formula s={expression}/></span>
          {c.ok&&<span className="ga-good">{t('相等','Equal')}</span>}
          {!c.ok&&<span>{t('不等','Unequal')}</span>}
        </div>
      })}
    </div>}
  </>
}
