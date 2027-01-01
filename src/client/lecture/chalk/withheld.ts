/** A teacher may end with an ordinary question rather than an inline guess.
 * Keep the givens visible, but hold the calculated result until that question
 * is answered or skipped. Only look inside the drawing's own segment. */
import {questionSplit,totalMentioned,switchQuestion,loadQuestion} from './current-change.js'
import { solve } from '../../../model/lecture/chalk/circuit-solve.js'
import type { Beat } from '../../../model/lecture/order.js'
import type { Chalk,Reading } from '../../../model/lecture/chalk/types.js'

export function withholdResult(beat:Beat|undefined,scene:Chalk,out:Reading|undefined):boolean {
  if(!beat||scene.guess)return false
  const next=beat.segment.steps[beat.index+1]?.do
  if(scene.domain==='rig'&&scene.at===0&&next?.type==='chalk'&&next.domain==='rig'&&next.guess)return true
  if(beat.segment.reply!==undefined)return false
  const ask=beat.segment.steps.at(-1)?.do
  if(ask?.type!=='ask')return false
  const q=ask.question
  const context=q+' '+(ask.options??[]).join(' ')
  if(switchQuestion(scene,q)||loadQuestion(scene,q))return true
  // Seeing the circuit is necessary even when the result is still a question.
  const reading=/(?:直接|照着|从图上)(?:读出|读|看读数)|已(?:经)?标(?:出|明)的|read (?:off |out )?(?:the )?(?:marked|displayed)/i.test(q)
  const predict=/先?猜|预[测判]|估计|算一?算|求出|predict|guess|calculate/i.test(q)
  if(!predict&&(reading||scene.domain!=='circuit'&&/看(?:着|上面|这里|刚才|一下)*(?:这张)?图|根据(?:左|右|上|下|这张)?图|读图|看读数|as shown|read (?:it |the .+ )?from the (?:plot|figure|graph)/i.test(q)))return false
  const kind=(k:string)=>scene.parts.some(p=>p.kind===k)
  // Keep the wiring and nominal values visible. A live meter can reveal
  // the outcome while the learner is still working out the loaded network.
  if(scene.domain==='circuit'&&(kind('voltmeter')||kind('ammeter'))&&
     /接法|怎么接|如何接|接得对|接错|接到哪|接在哪|接在谁|串联还是并联|并联还是串联|(?:等效|合起来|合成|总|整段|这一段).{0,10}(?:电阻|阻值)|(?:电阻|阻值).{0,6}(?:多少|几[千兆]?欧)|(?:equivalent|combined|total|effective) resistance|how (?:should|do).{0,24}connect|in series or (?:in )?parallel/i.test(q))return true
  if(scene.domain==='circuit'&&(kind('voltmeter')||kind('ammeter'))&&
     /读数|示数|表针|哪(?:支|股|条|个).*电流|meter.*(?:shows?|reads?|current|voltage)|(?:current|voltage).*meter/i.test(q)&&
     !/如果改|若改|换成|改成|instead|replace/i.test(q))return true
  if(scene.domain==='circuit'&&kind('resistor')&&questionSplit(context))return true
  if(scene.domain==='circuit'&&kind('capacitor')&&/更像哪|变化最快|开头.{0,6}最快|先快后慢|越来越慢|先慢后快|哪条曲线|which curve|fastest|more slowly/i.test(context))return true
  if(scene.domain==='solid'&&kind('slice')&&/切面|剖面|截面|切到|切下|截到|切出|过孔|碰到|穿过|相交|面积|边形|slice|cut |section|intersect|hole|bore/i.test(q))return true
  if(scene.domain==='math'&&scene.parts.filter(p=>p.kind==='probe').length>1&&/间距|相差|竖条.{0,6}高|高多少|gap|vertical distance/i.test(q))return true
  if(scene.domain==='math'&&kind('integral')&&/面积|积分值|面积和|area|integral/i.test(q))return true
  if(scene.domain==='quantum'&&/概率|几率|百分之几|probability|chance|likelihood/i.test(q))return true
  if(scene.domain==='signal'&&kind('conv')&&/卷积|[yY]\s*[\[(]|输出|[乘加]起来|乘积|总和|convolution|sample|sum|output/i.test(q))return true
  if(scene.domain==='motion'&&kind('ray')&&/出射|射出|出去|射向|传播方向|折射角|反射|平行|emerge|emergent|refract|reflect|outgoing/i.test(q))return true
  if(scene.domain==='motion'&&kind('clock')&&/速度|速率|多快|位移|多远|路程|加速|减速|匀速|停下|velocity|speed|how far|displacement|accelerat/i.test(context)&&
    !/改为|改成|换成|如果改|instead|if we change|replace/i.test(q))return true
  if(scene.domain==='graph'&&/最[短快少]|会先|第.{1,3}个访问|先访问|能到达|shortest|fastest|visit first|reachable/i.test(q))return true
  if(!out||out.label.length<2||!q.includes(out.label))return false
  // A question about a different condition may need the original reading.
  return !/改为|改成|换成|如果改|instead|if we change|replace/i.test(q)
}

const timeIn=(s:string)=>new Set(Array.from(s.matchAll(/(?:第|到|在|t\s*=\s*|at |after )\s*(\d+(?:\.\d+)?)\s*(?:秒|s\b)/gi),m=>Number(m[1])))
const outgoing=/(?:出射|射出|出去|emerge|emergent|outgoing)/i

/** Some questions leave only the next outcome open. A number on the same
 * frame, an inline guess, or an ambiguous time must stay completely covered. */
export function previewOf(beat:Beat|undefined,s:Chalk){
  if(!beat||s.guess||beat.segment.reply!==undefined)return
  const a=beat.segment.steps.at(-1)?.do
  if(a?.type!=='ask')return
  if(switchQuestion(s,a.question)||loadQuestion(s,a.question))return
  if(s.domain==='circuit'&&questionSplit(a.question+' '+(a.options??[]).join(' '))){
    const given=beat.segment.steps.slice(0,beat.index+1).map(step=>step.say).join(' ')
    return totalMentioned(s,given+(beat.step.do?.type==='ask'?' '+a.question:''))?'total':'split'
  }
  if(s.domain==='signal'&&s.parts.some(p=>p.kind==='conv')&&
      /各自相乘|相乘再|乘积.{0,6}(和|加)|同一列|每列|逐列|multiply.{1,18}(?:add|sum)/i.test(a.question))return 'pairs'
  if(s.domain!=='motion'||s.at===undefined)return
  const layers=s.parts.filter(p=>p.kind==='layer')
  if(s.parts.some(p=>p.kind==='ray')&&layers.length>=2&&outgoing.test(a.question)&&s.at<layers.length)return 'firstFace'
  const clock=s.parts.find(p=>p.kind==='clock')
  if(typeof clock?.duration!=='number')return
  const times=timeIn(a.question)
  if(times.size!==1)return
  const time=[...times][0]!
  if(time<=clock.duration&&clock.duration*s.at/Number(clock.steps??120)<time-1e-8)return 'elapsed'
}

/** Reveal at the stated instant, never at an unrelated end of the clock. */
export function finishAt(beat:Beat|undefined,s:Chalk,end:number){
  if(!beat||s.guess||beat.segment.reply===undefined||s.domain!=='motion'||s.at===undefined||s.at>=end)return
  const a=beat.segment.steps.at(-1)?.do
  if(a?.type!=='ask'||/如果|改成|换成|假设|what if|suppose/i.test(a.question))return
  if(s.parts.some(p=>p.kind==='ray')&&outgoing.test(a.question)&&s.at===end-1)return end
  const clock=s.parts.find(p=>p.kind==='clock')
  if(typeof clock?.duration!=='number')return
  const times=timeIn(a.question)
  if(times.size!==1)return
  const at=[...times][0]!*end/clock.duration
  if(at>=s.at&&at<=end&&Math.abs(Math.round(at)-at)<1e-8)return Math.round(at)
}

/** State inputs and connections first. A classroom answer, transfer
 * characteristic or explicit output reading always keeps the full view. */
export function amplifierDetail(beat:Beat|undefined,s:Chalk):'wiring'|'pins'|undefined{
  if(!beat||s.domain!=='circuit'||s.guess||s.track||!s.parts.some(p=>p.kind==='opamp')||beat.segment.kind==='answer')return
  const step=beat.step
  if(step.do?.type==='derive'||step.do?.type==='ask')return
  const words=step.say
  if(/输出(?:电压|端电压)?(?:为|[是到等于约达被]|经过计算|只能输出|就是|变成|落在|电压为|大约|[：:=])|(?:输出|增益).{0,9}(?:饱和|削顶|传输|曲线|随|波形)|斜率|[VU]_\{?(?:o|out)\}?\s*=|output (?:is|clips|will|reaches|saturat)|transfer (?:function|curve)|slope/i.test(words))return
  if(step.do?.type==='table'&&/先|第一步|分.+步|接下来|first|steps/i.test(words))return 'wiring'
  if(/同(?:一)?电位|电位相等|虚短|虚地|V_?-\s*=\s*V_?\+|virtual (?:short|ground)|same potential/i.test(words))return 'pins'
  if(/接地|接到|接回|送回|接法|负反馈|接线|摆上|从哪里接|wired|grounded|connect(?:ion|ed)?|negative feedback/i.test(words))return 'wiring'
}

const numbersIn=(text:string)=>(text.replace(/−/g,'-').match(/\d+(?:\.\d+)?/g)??[]).map(Number)
/** A circuit goes up with its given values. Its solved voltages, currents and
 * flow arrows wait until the lesson works one of them out, so the picture never
 * answers what the next steps are about to calculate. */
export function unsolvedYet(beats:readonly Beat[],beat:number,active:number,scene:Chalk):boolean {
  const own=beats[beat]
  if(scene.domain!=='circuit'||own?.step.do?.type!=='chalk'||own.step.do.id!==scene.id)return false
  // The tutor pointed at a part, asked for one quantity or put in a meter.
  if(scene.focus?.length||scene.guess||scene.track||scene.at!==undefined||scene.parts.some(p=>p.find!==undefined||p.kind==='voltmeter'||p.kind==='ammeter'||p.kind==='port'||p.kind==='opamp'||p.kind==='capacitor'))return false
  const s=solve(scene)
  const given=new Set(scene.parts.flatMap(p=>typeof p.value==='number'?[Math.abs(p.value)]:[]))
  const found=[...s.potential.values(),...[...s.branch.values()].flatMap(({v,i})=>[v,i])].map(Math.abs)
    .filter(n=>n>1e-9&&![...given].some(g=>Math.abs(g-n)<=.004*n))
  if(!found.length)return false
  // Milliamps are written as 2, not 0.002.
  const values=found.flatMap(n=>n<.1?[n,n*1e3]:[n])
  const last=beats[active]
  for(const {segment,step,part} of beats.slice(beat,Math.max(beat,active)+1)){
    if(part!==own.part&&part===last?.part)return false
    if(step.do?.type==='show'&&step.do.target===scene.id)return false
    const words=segment.id===own.segment.id||part===own.part?step.say+' '+(step===own.step?'':JSON.stringify(step.do??'')):''
    if(numbersIn(words).some(k=>values.some(n=>Math.abs(k-n)<=.006*n)))return false
  }
  return true
}
