import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { trialEdit } from '../../../model/lecture/chalk/trial.js'
import { inspect, manual, revise, validPrediction } from '../../../model/lecture/chalk/state.js'
import type { Revision, Snapshot } from '../../../model/lecture/chalk/state.js'
import type { Chalk, ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Item } from '../fold.js'
import type { LecturePlayer } from '../player.js'
import { useLocale } from '../text.js'
import { TurnBar, TurnNote, useTrying, type Turn } from '../views/guess.js'
import { useProgress } from '../views/progress.js'
import { clockText } from '../../../model/lecture/chalk/moment.js'
import { playhead } from '../../../model/lecture/chalk/track.js'
import { whatIf } from '../../../model/lecture/chalk/prepare.js'
import { changes, Parameter, Prediction, Scrub, Rewrite } from './controls.js'
import { Track } from './track.js'
import { coveredReads } from '../../../model/lecture/chalk/kit-said.js'
import { amplifierDetail, previewOf, unsolvedYet, withholdResult } from './withheld.js'
import { currentChange } from './current-change.js'
import { renderers } from './registry.js'

type Drawing = Extract<Item,{kind:'chalk'}>
type Good = Extract<Snapshot,{ok:true}>
function difference(left:Good,right:Good,zh:boolean) {
  const currents=currentChange(left.resolved,right.resolved,zh)
  if(currents)return currents
  const a=left.study.prediction,b=right.study.prediction
  if(!a||!b||a.label!==b.label||a.unit!==b.unit||a.value===b.value||a.choices||b.choices||
    a.label.length>22||/[?？]$/.test(a.label))return
  for(const digits of [5,8,12]){
    const values=[a.value,b.value].map(v=>String(Number(v.toPrecision(digits))))
    if(values[0]!==values[1])return [a.label,values[0],'→',values[1],a.unit].filter(Boolean).join(' ')
  }
}
interface Props {
  item:Drawing; width:number; player:LecturePlayer; frozen:boolean; turn:Turn
}
// Pointing at a component cannot replace the two states being compared.
function pointing(item:Drawing,a:Drawing['moves'][number]['action']) {
  return (item.action.domain==='circuit'||item.action.domain==='graph')&&!!a.focus&&Object.keys(a).every(k=>['type','target','focus'].includes(k))
}
function comparison(item:Drawing) {
  const a=item.moves.findLast(m=>!pointing(item,m.action))?.action
  return a?.compare===true
}
function unfold(item:Drawing,zh:boolean) {
  let current=inspect(item.action,zh)
  let before:Good|undefined
  for(const move of item.moves) {
    if(!current.ok)break
    if(!pointing(item,move.action)||!before)before=current
    current=revise(current.scene,move.action,zh)
  }
  return {current,before}
}

export function ChalkCard(props:Props):ReactNode {
  const zh=useLocale()==='zh'
  const {item}=props
  const {current,before}=useMemo(()=>unfold(item,zh),[item,zh])
  if(!current.ok)return <div className="dt2-chalk-quiet" role="status">{zh?'这一步的条件还不完整。':'This step needs more information. '}{current.issues[0]}</div>
  const beat=item.moves.at(-1)?.beat??item.beat
  return <Workbench key={item.at+'-'+beat+'-'+item.moves.length} {...props} current={current} before={before} zh={zh} beat={beat}/>
}

function Picture({scene,...props}:ChalkViewProps) {
  const box=useRef<HTMLDivElement>(null)
  const View=renderers[scene.domain]
  // Use board-local numeric spot keys. Part ids can be non-ASCII and must never become selectors.
  useLayoutEffect(()=>{
    const root=box.current
    if(!root)return
    const attach=()=>{
      for(const el of root.querySelectorAll<HTMLElement>('[data-chalk-id]')){
        const i=scene.parts.findIndex(p=>p.id===el.dataset.chalkId)
        if(i<0)continue
        const label=el.getAttribute('aria-label')||el.querySelector('title')?.textContent||el.textContent?.trim()||scene.parts[i]!.id
        el.dataset.spot='ck'+i
        el.dataset.name=label.slice(0,280)
      }
    }
    attach()
    if(typeof MutationObserver==='undefined')return
    const updates=new MutationObserver(attach)
    updates.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','data-chalk-id']})
    return ()=>updates.disconnect()
  },[scene])
  return <div ref={box} className="dt2-chalk-paper">
    {View?<View key={scene.domain} scene={scene} {...props}/>:<p>{props.zh?'请用新版课堂打开这张图。':'Open this drawing with the updated player.'}</p>}
  </div>
}

/** 小测和课后题上的图，还没答：只摆题设，算出来的不露。标题可能说漏嘴，也不写。 */
export function ChalkQuestion({action,width}:{action:Chalk;width:number}):ReactNode {
  const zh=useLocale()==='zh'
  const state=useMemo(()=>inspect(action,zh),[action,zh])
  if(!state.ok)return null
  return <div className="dt2-chalk" data-domain={action.domain} data-mode="question">
    <Picture scene={state.resolved} zh={zh} narrow={width<=490} hidden asked/>
  </div>
}

function snapshotAt(item:Good,frame:number,zh:boolean):Good {
  if(frame===(item.scene.at??item.study.end??0))return item
  const output=inspect({...item.scene,at:frame},zh)
  return output.ok?output:item
}

function Workbench({current,before,beat,item,player,width,turn,frozen,zh}:Props&{
  current:Good;before:Good|undefined;beat:number;zh:boolean
}) {
  const progress=useProgress(player,beat)
  const [trying,start]=useTrying(turn)
  const [mark,predict]=useState<number>()
  const [edits,save]=useState<Good[]>([])
  const [issue,report]=useState('')
  const [compare,side]=useState(comparison(item))
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const inline=!!item.action.guess&&item.beat>=0&&!item.moves.length&&turn.waiting
  const base=current.scene
  const trial=edits.at(-1)
  const playback=useSyncExternalStore(player.subscribe,player.getView,player.getView)
  const phase=playback.phase
  const held=!item.action.guess&&withholdResult(playback.beats[beat],base,current.study.prediction)
  const hidden=inline||held
  const quiet=!hidden&&!item.moves.length&&!trial&&unsolvedYet(playback.beats,item.beat,playback.active,base)
  const preview=held?previewOf(playback.beats[beat],current.resolved):undefined
  const editing=!!trial&&!hidden&&phase!=='playing'
  // Numbers nobody has worked out yet. Keep the array stable: the picture is laid out again when it changes.
  const unsaid=useMemo(()=>hidden||editing||item.action.guess?'':coveredReads(playback.beats,item.beat,playback.active,current.scene,zh).join('|'),[hidden,editing,item,playback.beats,playback.active,current,zh])
  const cover=useMemo(()=>unsaid?unsaid.split('|'):[],[unsaid])
  const [rewriting,open]=useState(false)
  const scrubbing=useRef(false)
  const paper=useRef<HTMLDivElement>(null)
  const [past,showPast]=useState(false)
  const [jump,recenter]=useState(0)
  const returnToPicture=()=>{showPast(false);recenter(n=>n+1)}
  // The phone keyboard and an expanded comparison both change the scroll anchor.
  // Reframe only on deliberate actions. A slider drag must never move the page.
  useLayoutEffect(()=>{
    if(!jump)return
    const card=paper.current,board=card?.closest<HTMLElement>('[data-dt2-wb-board]')
    if(!card||!board)return
    const move=()=>{
      const y=card.getBoundingClientRect().top-board.getBoundingClientRect().top
      if(y<0||y>(board.clientWidth<=490?16:72))board.scrollTop+=y-10
    }
    move()
    const handle=requestAnimationFrame(move)
    return ()=>cancelAnimationFrame(handle)
  },[jump])
  useLayoutEffect(()=>{
    if(phase==='playing')showPast(false)
    if(trial&&phase==='playing'){
      save([]);report('');open(false);side(comparison(item))
      scrubbing.current=false
    }
  },[trial,phase,item])
  const end=current.study.end??0
  const to=base.at??end
  const from=before?(item.moves.at(-1)?.action.at===undefined?to:before.scene.at??before.study.end??0):0
  const frame=hidden&&!preview||reduced||!end||progress>=1||player.durationOf(beat)===0?to:
    Math.round(Math.min(from,end)+(to-Math.min(from,end))*progress)
  const visible=useMemo(()=>snapshotAt(current,frame,zh),[current,frame,zh])
  const model=editing?trial:visible
  const {scene,resolved,study}=model
  const set=(patch:Revision,replace=false)=>{
    const result=manual(scene,patch,zh)
    if(!result.ok){report(result.issues[0]??'');return}
    report('')
    save(items=>[...items.slice(-64,replace&&items.length>1?-1:undefined),result])
  }
  const change=(patch:Revision)=>{scrubbing.current=false; set(patch)}
  const seek=(at:number)=>{set({at},scrubbing.current);scrubbing.current=true}
  const adjust=(text:string)=>{
    const result=whatIf(scene,text,zh)
    if(!result.ok){report(result.why);return}
    scrubbing.current=false
    report('');save(items=>[...items.slice(-64),result.state]);open(false);returnToPicture()
  }
  const activeEnd=study.end??0
  const at=scene.at??activeEnd
  const peer=editing?current:before
  const paired=!!peer&&compare&&!hidden
  const narrow=width<=490 || paired && width>=610
  const editable=editing&&!frozen
  const selected=scene.focus??[]
  const pick=(id:string)=>change({focus:selected.length===1&&selected[0]===id?[]:[id]})
  // Keep the student's mark across a reveal that only advances time or
  // points at the same objects. Never transfer it to a changed problem.
  const carry=!!turn.guess&&item.moves.length>0&&item.moves.every(({action:a})=>!a.add&&!a.set&&!a.drop&&!a.vars)
  const original=carry?inspect(item.action,zh):undefined
  const prediction=original?.ok?original.study.prediction:undefined
  const stillSame=!!prediction&&prediction.label===study.prediction?.label&&
    prediction.value===study.prediction.value&&prediction.unit===study.prediction.unit
  const proposed=hidden?mark:editing||item.moves.length&&!stillSame?undefined:turn.guess?.[0]
  const reset=()=>{returnToPicture();save([]);open(false);scrubbing.current=false;side(comparison(item));report('')}
  // On touch screens some browsers ignore touch-action on an inner SVG shape.
  // Only claim a drag that starts on a handle. Taps, pinch gestures and the
  // surrounding paper must still be available to the student.
  useLayoutEffect(()=>{
    const root=paper.current
    if(!root||!(editable||trying))return
    const drag=(event:TouchEvent)=>{
      if(!event.cancelable||event.touches.length!==1)return
      for(const node of event.composedPath()){
        if(node===root||node instanceof SVGSVGElement)return
        if(node instanceof SVGElement&&node.style.touchAction==='none'){
          event.preventDefault()
          return
        }
      }
    }
    root.addEventListener('touchmove',drag,{passive:false})
    return ()=>root.removeEventListener('touchmove',drag)
  },[editable,trying])
  const edit=turn.onAsk&&editable?trialEdit(base,scene):undefined
  const ask=edit?changes(base,scene,zh):''
  const spoken=playback.beats[beat]?.step.say??''
  const repeated=!editing&&playback.active===beat&&study.caption&&spoken.includes(study.caption)
  const speaking=playback.beats[playback.active]
  const referencing=speaking?.step.beside??speaking?.step.do
  const explained=referencing?.type==='show'&&referencing.target===scene.id?speaking:playback.beats[beat]
  // On phones keep the feedback loop next to the calculation. The transfer
  // plot stays available in exploration and whenever it is the actual subject.
  const beside=narrow&&speaking&&speaking.segment===explained?.segment&&!scene.track&&
    scene.domain==='circuit'&&scene.parts.some(p=>p.kind==='opamp')&&speaking.segment.kind==='lesson'&&
    !/曲线|特性|限幅|饱和|斜率|波形|curve|trace|saturat|slope|clip/i.test(speaking.step.say)
  const detail=!hidden&&!editing&&!paired&&!item.action.guess?(
    beside&&speaking.step.do?.type==='ask'&&/改|换|如果|改变|instead|replace|change/i.test(speaking.step.do.question)?'wiring':
    beside&&speaking.step.do?.type==='derive'?'reading':amplifierDetail(explained,scene)):undefined
  const caption=hidden||quiet||cover.length||repeated||detail?undefined:study.caption
  let other=paired?snapshotAt(peer,Math.min(peer.study.end??0,at),zh):undefined
  if(other&&scene.domain==='circuit'&&scene.focus?.length&&scene.focus.every(id=>other!.scene.parts.some(p=>p.id===id))){
    const matched=inspect({...other.scene,focus:scene.focus},zh)
    if(matched.ok)other=matched
  }
  const first=editing?(zh?'原题':'Original'):(zh?'刚才':'Before')
  const second=zh?'现在':'Now'
  const tracking=(s:Good,interactive:boolean)=>{
    const time=s.scene.track===true
    const parameter=time?playhead(s.resolved,s.study.end!,zh):s.scene.vars?.find(k=>k.name===s.scene.track)
    const out=s.study.prediction
    return !hidden&&parameter&&out&&!out.choices?<Track parameter={parameter} out={out} zh={zh} narrow={narrow} scene={s.scene}
      change={!interactive?undefined:time?value=>seek(Math.round(value/parameter.step)):value=>change({vars:s.scene.vars!.map(k=>k===parameter?{...k,value}:k)})}/>:null
  }
  const axisFirst=editable&&narrow
  const previousGraph=scene.domain==='graph'&&!hidden&&!item.action.guess?peer?.resolved:undefined
  const panel=<>{axisFirst&&tracking(model,editable)}<Picture scene={resolved} peer={other?.resolved??(editable?current.resolved:undefined)} zh={zh} narrow={narrow} hidden={hidden||quiet} cover={cover} guess={proposed}
    previousGraph={previousGraph} detail={detail} preview={preview} predict={trying&&turn.live?predict:undefined} edit={editable?change:undefined} pick={editable?pick:undefined}/>{!axisFirst&&tracking(model,editable)}</>
  const title=hidden?undefined:scene.title
  return <div ref={paper} className="dt2-chalk" data-domain={scene.domain} data-step={hidden?undefined:at}
      data-mode={held?'question':hidden?'guess':editing?'explore':'lesson'}>
    {(title||!frozen&&!hidden||scene.example)&&<div className="dt2-chalk-heading">
      <strong>{scene.example&&<span className="dt2-chalk-example">{zh?'例':'Example'}</span>}{title}</strong>
      {!frozen&&!hidden&&<button type="button" className="dt2-chalk-op dt2-chalk-mode" data-chalk-explore
        onClick={()=>{if(editing)reset();else {player.pause();save([visible]);side(false);returnToPicture()}}}>
        {editing?(zh?'↶ 回到板书':'↶ Restore'):(zh?'自己试试':'Try it')}</button>}
    </div>}
    {inline&&study.prediction&&<TurnBar invite={item.action.guess} turn={turn} trying={trying}
      ready={mark!==undefined&&validPrediction(item.action,[mark])} touched={mark!==undefined}
      onStart={start} onReset={()=>predict(undefined)} onReveal={()=>{if(mark!==undefined)turn.decide([mark])}}>
      <Prediction p={study.prediction} zh={zh} guess={mark} set={predict}/>
    </TurnBar>}
    {editable&&activeEnd>0&&<Scrub at={at} end={activeEnd} text={clockText(resolved,at,activeEnd)} seek={seek} zh={zh}/>}
    {other&&!frozen&&<div className="dt2-chalk-toggle">
      <button type="button" aria-pressed={past} className="dt2-chalk-op" onClick={()=>{if(!editable)player.pause();showPast(true)}}>{first}</button>
      <button type="button" aria-pressed={!past} className="dt2-chalk-op" onClick={()=>showPast(false)}>{second}</button>
      <span>{(editable||frame===to&&to===activeEnd)&&difference(other,model,zh)}</span>
    </div>}
    {other?<div className="dt2-chalk-trace" data-selected={frozen?undefined:past?'before':'now'}><div>
      <div className="dt2-chalk-compare">{first}</div>
      <Picture scene={other.resolved} peer={resolved} zh={zh} narrow={narrow} hidden={false}/>
      {tracking(other,false)}
      {other.study.caption&&<p className="dt2-chalk-caption">{other.study.caption}</p>}
    </div><div><div className="dt2-chalk-compare">{second}</div>
      {panel}{caption&&<p className="dt2-chalk-caption">{caption}</p>}
    </div></div>:<>{panel}{caption&&<p className="dt2-chalk-caption">{caption}</p>}</>}
    {held&&width>560&&playback.beats[playback.active]?.step.do?.type==='ask'&&preview!=='total'&&preview!=='split'&&!(base.domain==='rig'&&base.at===0)&&<p className="dt2-chalk-caption">{zh?'先看题设。答完或跳过，就能对照结果。':'Answer or skip the question to reveal the result.'}</p>}
    {!hidden&&!editing&&item.beat>=0&&(!item.moves.length||stillSame)&&turn.guess&&frame===to&&
      (base.domain!=='sightline'||frame===activeEnd)&&
      <TurnNote action={item.action} turn={turn} label={zh?'对照':'Compare'}/>}
    {editable&&<>
      {!!scene.vars?.length&&<div className="dt2-chalk-controls">{scene.vars.map(k=>
        <Parameter key={k.name} k={k} change={value=>change({vars:scene.vars!.map(other=>k===other?{...k,value}:other)})}/>)}</div>}
      {rewriting&&<Rewrite zh={zh} apply={adjust}/>}
      {issue&&<p role="status" className="dt2-chalk-issue">{issue}</p>}
      <div className="dt2-chalk-tools">
        <button type="button" className="dt2-chalk-op dt2-chalk-reset" onClick={reset}>{zh?'回到板书':'Restore'}</button>
        <button type="button" className="dt2-chalk-op" disabled={edits.length<2} onClick={()=>{scrubbing.current=false;save(edits.slice(0,-1));report('');returnToPicture()}}>{zh?'撤回':'Undo'}</button>
        <button type="button" className="dt2-chalk-op" aria-pressed={paired} onClick={()=>{side(!compare);returnToPicture()}}>{zh?'对比':'Compare'}</button>
        <button type="button" className="dt2-chalk-op" aria-expanded={rewriting} data-chalk-rewrite
          onClick={()=>{open(!rewriting);report('')}}>{zh?'用一句话改':'Edit in words'}</button>
        {ask&&<button type="button" className="dt2-chalk-op" onClick={()=>turn.onAsk?.(ask,edit)}>{zh?'按改后条件问':'Ask about my change'}</button>}
      </div>
    </>}
  </div>
}
