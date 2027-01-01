/** 题图只读。解析和动手只在出示答案以后挂载，退出动手仍是同一道题的同一步。 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import { drawnOnly } from '../../model/circuit/drawn.js'
import { copyCircuit } from '../../model/circuit/plan.js'
import { ExperimentQuestion } from './experiment.js'
import type { Circuit } from '../../model/circuit/plan.js'
import { solveDC } from '../../model/circuit/solve.js'
import { reading } from '../../model/circuit/steps.js'
import { useLocale } from '../text.js'
import { Line } from '../ui/words.js'
import { StillFigure } from '../lecture/views/still.js'
import type { Pictured } from '../../model/course/figure.js'
import { Drawing } from './drawing.js'
import { Workpad } from './workpad.js'

function Explanation({d,compact}:{d:Circuit;compact:boolean}){
  const zh=useLocale()==='zh'
  const [at,step]=useState(0)
  const [open,expand]=useState(!compact)
  const [explore,enter]=useState(false)
  const s=solveDC(d)
  if(!s.ok)return <div className="dt2-dc"><Drawing circuit={d}/><p role="alert">{s.issue[zh?0:1]}</p></div>
  const rows=reading(d,s,zh)
  const row=rows[at]!
  const temp=open?row.lifted:undefined
  if(explore)return <Workpad original={d} close={()=>enter(false)} back={zh?'回到原题':'Back to question'}/>
  return <div className="dt2-dc" data-dc-mode="explain">
    <Drawing circuit={temp?.circuit??d} result={open?(temp?.result??s):undefined} emphasis={open?row.parts:[]} pins={open?row.pins:[]} paths={open} running={open}/>
    {open&&<div className="dt2-dc-why" aria-live="polite" data-dc-step={at+1}>
      <div className="dt2-dc-row">
        <strong>{row.title}</strong>
        {rows.length>1&&<span className="dt2-dc-counter">{at+1} / {rows.length}</span>}
      </div>
      {row.tex&&<div className="dt2-dc-eq"><Line text={'$'+row.tex+'$'}/></div>}
      <p>{row.text}</p>
    </div>}
    <div className="dt2-dc-row dt2-dc-foot">
      <div className="dt2-dc-row">
        {!open?<button type="button" className="dt2-dc-btn" onClick={()=>expand(true)}>{zh?'沿图看解法':'Trace the solution'}</button>:
          rows.length>1&&<>
            <button type="button" className="dt2-dc-btn" disabled={!at} onClick={()=>step(at-1)}>{zh?'上一步':'Back'}</button>
            {at<rows.length-1?<button type="button" className="dt2-dc-btn dt2-dc-next" onClick={()=>step(at+1)}>{zh?'下一步':'Next step'}</button>:
              <button type="button" className="dt2-dc-btn" onClick={()=>step(0)}>{zh?'从头看':'Start over'}</button>}
          </>}
        {open&&compact&&<button type="button" className="dt2-dc-btn" onClick={()=>expand(false)}>{zh?'收起':'Collapse'}</button>}
      </div>
      <button type="button" className="dt2-dc-btn" onClick={()=>enter(true)}>{zh?'自己试试':'Experiment'}</button>
    </div>
  </div>
}

export function QuestionFigure({circuit,lab,figure,answered=true,compact=false}:Pictured&{answered?:boolean;compact?:boolean}):ReactNode{
  if(figure)return <StillFigure figure={figure} answered={answered}/>
  if(lab)return <ExperimentQuestion lab={lab} answered={answered}/>
  if(!circuit)return null
  if(!answered||drawnOnly(circuit))return <div className="dt2-dc" data-dc-mode="question"><Drawing circuit={copyCircuit(circuit,!answered)}/></div>
  return <Explanation key={JSON.stringify(circuit)} d={circuit} compact={compact}/>
}
