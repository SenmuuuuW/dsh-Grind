/** The live answer often scrolls an earlier illustration out of view. Bring
 * the answered state to the same spot as the reason, without changing the
 * pre-question drawing, saved lesson or the tutor's reference object. */
import type { Group,Item } from '../fold.js'
import type { Beat } from '../order.js'
import {inspect,revise} from '../../../model/lecture/chalk/state.js'
import {requestedOnTrace} from '../../../model/lecture/chalk/circuit-spoken.js'
import {statedCoulomb} from '../../../model/lecture/chalk/electric-input.js'
import {pureElectric} from '../../../model/lecture/chalk/electric-study.js'
import {probeAt} from '../../../model/lecture/chalk/motion-calc.js'
import type {Chalk} from '../../../model/lecture/chalk/types.js'
import {questionSplit,splitLoad,switchQuestion,switchedAnswer,loadQuestion,loadAnswer} from './current-change.js'
import {solve} from '../../../model/lecture/chalk/circuit-solve.js'
import {finishAt,withholdResult} from './withheld.js'

/** Show the total at the existing probe only. A different position or a
 * hypothetical charge needs its own calculation, never this snapshot. */
export function revealedField(scene:Chalk,q:string,spoken:string) {
  if(scene.domain!=='motion'||scene.guess||/假如|如果|换|改|挪|移|再放|拿走|去掉|增|减|翻倍|变成|另一个|若|what if|suppose|move|change|instead/i.test(q))return
  const probes=scene.parts.filter(p=>p.kind==='probe')
  const p=probes[0]
  if(probes.length!==1||!p||p.stage!==3||!pureElectric(scene,p))return
  const E=probeAt(scene,p).E
  if(!/(?:总|合|净)(?:电场|场强)|(?:total|resultant|net) (?:electric )?field/i.test(q)&&
    !(!E.x&&!E.y&&/抵消|零点|zero field|cancel/i.test(q)))return
  if(/(?:[+-]?\d+\.?\d*|[.，。]\d+)\s*(?:[cmμ]?m\b|厘米|毫米|米)/i.test(q))return
  const k=statedCoulomb(spoken)
  if(k===null||k!==undefined&&p.k!==undefined&&k!==p.k)return
  const mark=revise(scene,{set:[{id:p.id,stage:2,...(k===undefined?{}:{k})}]})
  return mark.ok?mark.scene:undefined
}
type Drawing=Extract<Item,{kind:'chalk'}>
function singleDiagram(items:readonly Item[]) {
  const drawings=items.filter(i=>i.crossed===undefined&&
    (i.kind==='chalk'||i.kind==='scene'||i.kind==='physics'||i.kind==='diagram'))
  const item=drawings[0]
  return drawings.length===1&&(item?.kind==='scene'||item?.kind==='chalk'&&!item.action.guess)?item:undefined
}

/** Keep the live drawing next to the question or the equation being
 * explained. Move its keyed DOM node only, never the saved lesson. */
export function alongside(items:readonly Item[],active:number,beat?:Beat) {
  const note=items.at(-1)
  if(!note||note.beat!==active)return items
  const picture=singleDiagram(items)
  if(!picture||note===picture||items.at(-2)===picture)return items
  const ask=note.kind==='ask'&&note.reply===undefined
  const together=beat?.step.beside
  const sameStep=(note.kind==='derive'||note.kind==='term')&&(
    picture.kind==='chalk'&&picture.moves.some(m=>m.beat===active)||
    together?.type==='show'&&together.target===picture.action.id)
  if(!ask&&!sameStep)return items
  return [...items.slice(0,-1).filter(i=>i!==picture),picture,note]
}
export function answeredPicture(groups:readonly Group[],index:number,beats:readonly Beat[],topic=''):Drawing|undefined {
  const card=answerDrawing(groups,index,beats,topic)
  return card?.kind==='chalk'?card:undefined
}
export function answerDrawing(groups:readonly Group[],index:number,beats:readonly Beat[],topic=''):Drawing|undefined {
  const group=groups[index]
  const at=group&&beats[group.beat]?.segment.anchor
  if(!group||group.instant===undefined||!at)return
  const question=beats.find(b=>b.key===at)
  if(!question||question.step.do?.type!=='ask'||question.segment.reply===undefined)return
  const before=groups.slice(0,index).findLast(g=>g.segmentId===question.segment.id)
  if(!before||!before.items.some(i=>i.kind==='ask'&&beats[i.beat]?.key===at))return
  const item=singleDiagram(before.items)
  if(!item)return
  if(item.kind!=='chalk')return
  let snap=inspect(item.action)
  for(const move of item.moves){
    if(!snap.ok||move.beat>=group.beat)return
    snap=revise(snap.scene,move.action)
  }
  if(!snap.ok)return
  if(snap.scene.domain==='motion'){
    const field=revealedField(snap.scene,question.step.do.question,
      question.segment.steps.slice(0,question.index+1).map(s=>s.say).join('\n'))
    if(field)return {...item,action:field,at:group.key,beat:group.beat,moves:[]}
  }
  if(!withholdResult({...question,segment:{...question.segment,reply:undefined}},snap.resolved,snap.study.prediction))return
  if(question.segment.kind==='lesson'&&snap.scene.domain==='circuit'){
    const ask=question.step.do
    if(switchQuestion(snap.resolved,ask.question)){
      const action=switchedAnswer(snap.scene,snap.resolved,ask,group.instant)
      return action?{...item,action,at:group.key,beat:group.beat,moves:[]}:undefined
    }
    if(loadQuestion(snap.resolved,ask.question)){
      const action=loadAnswer(snap.scene,snap.resolved,ask,group.instant)
      return action?{...item,action,at:group.key,beat:group.beat,moves:[]}:undefined
    }
    const divides=questionSplit(ask.question+' '+(ask.options??[]).join(' '))
    if(divides&&/如果|换[成为掉]|假设|改[成为]|断开|闭合|拿掉|加上|再接|翻倍|变[为成]|假如|若把|what if|replace|suppose|disconnect|instead|remove|changed? to|double|switch (?:off|on)/i.test(ask.question))return
    const split=divides&&splitLoad(solve(snap.resolved))
    if(split){
      const answer=revise(snap.scene,{focus:[split.src.id,...split.branches]})
      if(answer.ok)return {...item,action:answer.scene,at:group.key,beat:group.beat,moves:[]}
    }
    const move=requestedOnTrace(snap.resolved,topic)
    const mark=move&&revise(snap.scene,move)
    if(mark?.ok)return {...item,action:mark.scene,at:group.key,beat:group.beat,moves:[]}
  }
  const to=finishAt(question,snap.resolved,snap.study.end??0)
  const action=to===undefined?snap.scene:{...snap.scene,at:to}
  return {...item,action,at:group.key,beat:group.beat,moves:[]}
}
