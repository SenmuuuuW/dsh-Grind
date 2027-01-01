import {memo} from 'react'
import {tex} from '../../ui/tex.js'
import {opText,pair,r,val} from '../../../model/lecture/chalk/algebra-format.js'
import {nonzero,pretty,type Q} from '../../../model/lecture/chalk/algebra-q.js'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import type {Patch} from '../../../model/lecture/chalk/algebra-edit.js'
import type {Lesson} from '../../../model/lecture/chalk/algebra-solve.js'

export interface Selection {row:number;col:number}
export interface Board extends ChalkViewProps {
  l:Lesson
  selection:Selection|undefined
  select:(i:number,j:number)=>void
  send:(patch:()=>Patch)=>void
}
/** Only internal renderers produce formulae. Names are single validated
 * letters with numeric subscripts. The original input never becomes TeX. */
export const Formula=memo(function Formula({s}:{s:string}){
  return <span className="ga-tex" dangerouslySetInnerHTML={{__html:tex(s)}}/>
})
export function NumberText({v}:{v:Q}){
  return v.d===1n?<>{pretty(v)}</>:<Formula s={val(v,true).replace('frac','dfrac')}/>
}
export function RowName({i}:{i:number}){return <span className="ga-row-name">R<sub>{i+1}</sub></span>}

export function Heading({l,zh,hidden,asked,pick}:Board){
  const t=pair(zh),quiz=hidden?l.prediction:undefined
  const step=hidden?quiz?.step:l.step
  if(!hidden&&l.finished&&l.solution){
    const label=l.solution.kind==='rank'?t('数主元','Count the pivots'):
      l.solution.kind==='unique'?t('唯一解','One solution'):
      l.solution.kind==='infinite'?t('无穷多解','Infinitely many solutions'):t('无解','No solution')
    return <div className="ga-heading">
      <span className={l.solution.kind==='none'?'ga-issue':''}>{label}</span>
      <span className="ga-run"><Formula s={`\\operatorname{rank}(A) = ${l.solution.rank}`}/>
        {l.solution.kind==='none'&&<Formula s={`\\operatorname{rank}([A|b]) = ${l.solution.augmented}`}/>}
      </span>
    </div>
  }
  if(!step)return <div className="ga-heading">
    <span>{l.system?t('增广矩阵','Augmented matrix'):t('原矩阵','Original matrix')}</span>
    <span className="ga-soft">{l.system?t('竖线右边是常数','Constants are on the right'):`${l.rows.length} × ${l.n}`}</span>
  </div>
  const {op}=step,id=op.id??l.rows[op.row]!.id
  const cleared=nonzero(step.before[op.row]![op.col]!)&&!nonzero(step.after[op.row]![op.col]!)
  const label=asked?'':hidden?t('先试一下','Predict'):op.kind==='swap'?t('交换两行','Swap rows'):
    op.kind==='scale'?t('整行数乘','Scale the row'):
    op.phase==='back'&&l.system?t('回代','Back substitution'):
    cleared&&op.col<l.n?l.system?t('消去 ','Clear ')+l.names[op.col]:t(`R${op.row+1} 第 ${op.col+1} 项归零`,`Clear R${op.row+1}, col ${op.col+1}`):
    t('行相加','Add a multiple')
  return <div className="ga-heading">
    <span data-chalk-id={id} onClick={()=>pick?.(id)} className="ga-run ga-op" aria-label={opText(op)}>
      <Formula s={opText(op,true)}/>
    </span>
    <span className="ga-soft">{label}</span>
  </div>
}

export const selectLabel=(l:Lesson,i:number,j:number,zh:boolean)=>
  r(i)+' · '+(j===l.n?pair(zh)('右侧常数','Right-hand side'):l.system?l.names[j]:pair(zh)(`第 ${j+1} 列`,`Column ${j+1}`))
