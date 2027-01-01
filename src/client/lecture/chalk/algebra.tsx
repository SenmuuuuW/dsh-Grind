import {useMemo,useState} from 'react'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import {preview,type Patch} from '../../../model/lecture/chalk/algebra-edit.js'
import {pair} from '../../../model/lecture/chalk/algebra-format.js'
import {lesson} from '../../../model/lecture/chalk/algebra-solve.js'
import {Heading,type Board,type Selection} from './algebra-parts.js'
import {MatrixBoard} from './algebra-grid.js'
import {Result} from './algebra-result.js'
import {Controls} from './algebra-controls.js'
import {style} from './algebra-style.js'

function Surface(props:ChalkViewProps&{l:Board['l']}){
  const {l,edit,hidden,zh,scene,narrow,pick}=props,t=pair(zh)
  const [selection,choose]=useState<Selection>()
  const [problem,alert]=useState('')
  function send(make:()=>Patch){
    if(!edit||hidden)return
    try{
      const p=make()
      lesson(preview(scene,p))
      alert('');choose(undefined);edit(p)
    }catch(e){
      alert(e instanceof Error?e.message:t('请检查行号和倍数。','Check the row numbers and factor.'))
    }
  }
  const select=(row:number,col:number)=>{
    if(!hidden)choose({row,col})
    pick?.(l.rows[row]!.id)
  }
  const cfg:Board={...props,selection,select,send}
  return <div className={'ga-board'+(narrow?' ga-narrow':'')}>
    <style>{style}</style>
    <Heading {...cfg}/>
    <MatrixBoard {...cfg}/>
    {!hidden&&<Result {...cfg}/>}
    {!hidden&&edit&&<Controls {...cfg}/>}
    {!hidden&&edit&&problem&&<div className="ga-issue" role="alert">{problem}</div>}
  </div>
}
export function View(props:ChalkViewProps){
  const l=useMemo(()=>lesson(props.scene),[props.scene])
  const key=[props.scene.id,l.at,l.rows.length,l.n,Number(l.system),Number(props.hidden)].join('-')
  return <Surface key={key} l={l} {...props}/>
}
