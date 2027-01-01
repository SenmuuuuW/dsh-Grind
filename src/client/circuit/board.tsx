/** 一张板书只折叠导师的改线记录。学生的改动留在 Workpad，翻步或回板书即丢弃。 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { drawnOnly } from '../../model/circuit/drawn.js'
import { nodeOf, rewired } from '../../model/circuit/lesson.js'
import { num, units } from '../../model/circuit/plan.js'
import { solveDC } from '../../model/circuit/solve.js'
import { stepActions, type Segment } from '../../model/lecture/types.js'
import type { Item } from '../lecture/fold.js'
import type { LecturePlayer } from '../lecture/player.js'
import { TurnBar, TurnNote, useTrying } from '../lecture/views/guess.js'
import type { Turn } from '../lecture/views/guess.js'
import { useLocale } from '../text.js'
import { Line } from '../ui/words.js'
import { Junction } from './junction.js'
import { Drawing } from './drawing.js'
import { Workpad, edgeValue } from './workpad.js'

type Sheet = Extract<Item,{kind:'schematic'}>

/** A regular end-of-part question needs the same concealment as a guess.
 * Do not expose a live solution through the bulbs, accessible text or edit UI. */
function pending(segment:Segment|undefined) {
  if(!segment||segment.reply!==undefined)return false
  const ask=segment.steps.at(-1)?.do
  if(ask?.type!=='ask')return false
  const q=ask.question
  // Only a direct request to read an already displayed measurement is exempt.
  const marked=/(?:图上|表上|图中|表中|屏上|已经?|当前).{0,5}(?:标出|标明|标注|显示|给出)|\b(?:read|report)\b.{0,22}\b(?:marked|shown|displayed)\b/i.test(q)
  if(marked&&!/改|换|假|如果|闭合|断开|合闸|分闸|合上|接入|取下|之后|开关|重新|算|推|预测|比较|\b(?:if|after|change|switch|predict|calculate)\b/i.test(q)&&
      /读(?!数)|照着|照抄|\b(?:read|report)\b/i.test(q))return false
  return /电流|电压|电位|压降|功率|等效电阻|总电阻|电表|读数|示数|亮暗|亮度|更亮|最亮|更暗|发光|哪.*亮|哪.*灭|怎么接|接法|接错|回路|串联|并联/.test(q)||
    /(?:灯|L\d+|谁).{0,12}[亮暗灭]|(?:多少|几|更?多|更?少|[0-9])\s*(?:[微毫千]?安|[毫千]?伏|[毫千]?瓦|[千兆]?欧|[μmk]?[VAW]\b|Ω)/i.test(q)||
    /\b(?:current|voltage|power|resistance|brightness|brighter|lights? up|(?:L\d+|bulb|lamp) (?:light|lit|brighter|dimmer)|(?:volt|am)?meters?|wiring|will light|dimmer|glows?|(?:milli|micro|kilo)?(?:volts?|amp(?:ere)?s?|watts?|ohms?))\b/i.test(q)
}

function pendingCircuit(item:Sheet,view:ReturnType<LecturePlayer['getView']>) {
  // foldBoard copies a recalled drawing with beat -1. Its inherited moves
  // can be older than the question, but its board key belongs to the new part.
  const id=item.at.split(':')[0]
  const first=item.beat<0?view.beats.findIndex(b=>b.segment.id===id):item.beat
  const owner=view.beats[first]?.segment
  if((!item.action.guess||item.beat<0)&&pending(owner))return true
  const active=view.beats[view.active]?.segment
  if(!active||active===owner||!pending(active))return false
  // A scroll back to the same unmodified circuit must not reveal the answer.
  // Keep other drawings and earlier, deliberately different conditions visible.
  let shared=false
  for(const step of active.steps)for(const a of stepActions(step)){
    if((a.type!=='show'&&a.type!=='rewire')||a.target!==item.action.id)continue
    if(a.type==='rewire'&&(a.change||a.circuit))return false
    shared=true
  }
  if(!shared)return false
  const frame=active.frame
  const end=frame?view.beats.findIndex(b=>b.segment.id===frame.segmentId&&b.index===frame.step):view.active
  const drawn=Math.max(first,item.moves.at(-1)?.beat??-1)
  if(drawn<0||drawn>end)return false
  // A newer lesson may have replaced this id's wiring before the hand went up.
  return !view.beats.slice(drawn+1,end+1).some(b=>(b.segment.kind==='lesson'||b.segment.correction)&&
    stepActions(b.step).some(a=>a.type==='rewire'&&a.target===item.action.id&&(a.change||a.circuit)))
}
/** 只画接线的那种：没有读数，也就没有“自己试试”。正在讲的那几样涂亮；接法变了就涂亮新添的。 */
function WiringCard({item,action}:{item:Sheet;action:Sheet['action']}):ReactNode{
  const {circuit:d,trace,label}=action
  const last=item.moves.at(-1)
  const before=last&&item.moves.slice(0,-1).reduce((now,m)=>rewired(now,m.action),item.action).circuit
  const fresh=last?.action.circuit&&!last.action.trace?d.parts.filter(p=>!before!.parts.some(q=>q.id===p.id&&q.kind===p.kind)).map(p=>p.id):[]
  return <div className="dt2-dc" data-dc-mode="wiring">
    {label&&<strong><Line text={label}/></strong>}
    <Drawing circuit={d} emphasis={fresh.length?fresh:trace?.split('-')??[]} along={!fresh.length} pins={[]}/>
  </div>
}
export function SchematicCard({item,player,turn}:{item:Sheet;player:LecturePlayer;turn:Turn}):ReactNode{
  const action=item.moves.reduce((d,m)=>rewired(d,m.action),item.action)
  return drawnOnly(action.circuit)?<WiringCard item={item} action={action}/>:<SolvedCard item={item} player={player} turn={turn} action={action}/>
}
function SolvedCard({item,player,turn,action}:{item:Sheet;player:LecturePlayer;turn:Turn;action:Sheet['action']}):ReactNode{
  const zh=useLocale()==='zh'
  const {trace,circuit:d}=action
  const [trying,start]=useTrying(turn)
  const [mine,guess]=useState('')
  const [explore,enter]=useState<{resume:boolean;first?:string|undefined;junction?:string|undefined}>()
  const view=player.getView()
  const {phase,active}=view
  const ready=!!mine.trim()&&Number.isFinite(Number(mine))
  const s=solveDC(d)
  const p=d.parts.find(q=>q.id===trace)
  const notes=(d.nodes??[]).filter(q=>trace==='nodes'||trace===q.name)
  const now=turn.waiting
  const reveal=()=>{if(ready)turn.decide([Number(mine)])}
  const junction=nodeOf(d,trace)
  const begin=(first?:string,at=junction)=>{
    const resume=phase==='playing'
    if(resume)player.pause()
    enter({first,resume,junction:at})
  }
  useEffect(()=>{enter(undefined)},[active,item.moves.length])
  useEffect(()=>{if(phase==='playing')enter(undefined)},[phase])
  useEffect(()=>{if(!now)guess('')},[now])
  if(!s.ok)return <p role="alert">{s.issue[zh?0:1]}</p>
  if(!now&&pendingCircuit(item,view)){
    // Highlight the component being calculated, never its live readings.
    // Remove the cue when we reach the question or move to another diagram.
    const line=view.beats[active]?.step
    const focus=line?.do?.type==='derive'&&line.accent?.type==='rewire'&&line.accent.target===action.id&&
      line.accent.trace===p?.id&&p?.kind==='resistor'? [p.id]:[]
    return <div className="dt2-dc" data-dc-mode="question">
      <Drawing circuit={d} emphasis={focus} pins={[]} paths={false} running={false}/>
    </div>
  }
  if(explore&&!now)return <Workpad original={d} focus={p?.id} first={explore.first} junction={explore.junction}
    back={zh?'回到板书':'Back to the board'} close={()=>{
      enter(undefined)
      if(explore.resume&&player.getView().phase==='paused')player.play()
    }}/>
  const unit=d.find?units[d.find.quantity]:''
  const label=d.find?.id??''
  const guessLabel=zh?`你填了 ${turn.guess?.[0]} ${unit}。`:`You marked ${turn.guess?.[0]} ${unit}. `
  const caption=notes.length?notes.map(n=>n.name+' · '+num(s.volts[n.at]!)+' V').join('　'):
    p?p.id+' · '+edgeValue(p,s,zh):(zh?'总电流 ':'Supply ')+num(s.total)+' A'
  const question=d.find&&{current:zh?'电流':'current',voltage:zh?'电压':'voltage',power:zh?'功率':'power'}[d.find.quantity]
  return <div className="dt2-dc" data-dc-mode={now?'predict':'board'}>
    {action.label&&<strong><Line text={action.label}/></strong>}
    <Drawing circuit={d} result={now?undefined:s} emphasis={!now&&p?[p.id]:[]}
      pins={now?[]:notes.map(q=>q.at)} paths={!now} running={phase==='playing'} {...(now?{}:{select:begin,inspect:(at:string)=>begin(undefined,at),watch:junction})}/>
    {now?<TurnBar invite={action.guess} turn={turn} trying={trying} ready={ready} touched={!!mine}
        onStart={start} onReset={()=>guess('')} onReveal={reveal}>
      <label className="dt2-dc-guess">{label} · {question}
        <input type="number" step="any" value={mine} onChange={e=>guess(e.currentTarget.value)}
          onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();e.preventDefault();reveal()}}}/>
        {unit}
      </label>
    </TurnBar>:<>
      {junction&&<Junction d={d} s={s} at={junction}/>}
      <div className="dt2-dc-row dt2-dc-foot">
        {!junction&&(!turn.guess||!!item.moves.length)&&<strong className="dt2-dc-value" data-dc-trace={trace??'path'}>{caption}</strong>}
        <button type="button" className="dt2-dc-btn" style={{marginInlineStart:'auto'}} onClick={()=>begin()}>{zh?'自己试试':'Experiment'}</button>
      </div>
      {!!turn.guess&&!item.moves.length&&<TurnNote action={action} turn={turn} label={guessLabel}/>}
    </>}
  </div>
}
