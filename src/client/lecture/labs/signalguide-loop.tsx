import {guideTime,type qualitative} from '../../../model/lecture/labs/signalguide-guide.js'
import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import {Arrow,blue,Drag,muted,paper,Pin,spot,teal,warm} from './paper.js'
import {Junction,navy,sky,Wire} from './devices-paper.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {Grip} from './signalguide-circuit.js'

type State=ReturnType<typeof qualitative>
export function Polarity({x,y,zh,kind,sign}:{x:number;y:number;zh:boolean;kind:'bias'|'nudge'|'drive';sign:number}){
  const bias=kind!=='nudge',words=kind==='drive'?(zh?['正向','反向']:['Forward','Reverse']):bias?(zh?['正偏','反偏']:['Forward','Reverse']):
    (zh?['向上扰动','向下扰动']:['Nudge up','Nudge down'])
  return <g>{words.map((text,j)=>{
    const cx=x+(j?1:-1)*(bias?62:79),on=(j?-1:1)===sign
    return <g key={j}>
      <Txt x={cx} y={y} text={text} c={on?blue:muted} bold={on} w={bias?115:149} size={17}/>
      {on&&<path d={`M${cx-20} ${y+5}h40`} stroke={blue} strokeWidth={2.4}/>}
      <Tap x={cx} y={y-6} w={bias?117:155} h={32} control="time" at="keep" label={text} value={j?5:1}/>
    </g>
  })}</g>
}

/** An output disturbance is injected AFTER the gain. The return branch
 * samples the actual output, including that disturbance. No drawn wire is
 * a current path here. All arrows indicate signal direction. */
export function Feedback({small,zh,a,edit}:{small:boolean;zh:boolean;a:State;edit:boolean}){
  const w=small?400:640,y=small?152:126,sum=.215*w,add=.727*w,amp=.471*w,split=.857*w
  const r=small?17:19,half=small?32:46,fy=y+(small?98:81)
  const dy=a.zero?0:a.pos?-1:1
  const trend=(value:number)=>value<0?' ↑':value>0?' ↓':''
  const output='uₒ'+trend(dy),input=zh?'uᵢ 固定':'uᵢ fixed'
  const response=zh?'纠偏':'Correction',post=zh?'输出扰动':'Disturbance'
  const l=small?18:30,end=w-l
  const dY=small?64:55,slider=clamp(guideTime(a.at),1,5),pitch=small?9:6
  const handleY=dY+13+(slider-1)*pitch
  return <g data-wiring="subtractive-feedback">
    <g {...spot('input',zh?'固定输入':'Fixed input')}>
      <Txt x={(l+sum)/2-3} y={y-25} w={sum-12} text={input} c={blue} size={16} bold/>
      <Arrow x1={l} y1={y} x2={sum-r} y2={y} color={blue} width={2.7}/>
      <circle cx={l} cy={y} r={4.7} fill={paper} stroke={blue} strokeWidth={2}/>
    </g>
    <g {...spot('difference',zh?'输入减去反馈量':'Subtract the feedback from the input')} data-sum="minus">
      <circle cx={sum} cy={y} r={r} fill={paper} stroke={navy} strokeWidth={2.4}/>
      <Txt x={sum} y={y+6} w={2*r-5} text="Σ" size={19} c={navy} bold/>
      <Txt x={sum-r-11} y={y+22} w={19} text="+" c={blue} size={20} bold/>
      <Txt x={sum+20} y={y+r+14} w={24} text="−" c={teal} size={23} bold/>
      <Arrow x1={sum+r} y1={y} x2={amp-half} y2={y} color={navy} width={2.5}/>
      <Txt x={(sum+r+amp-half)/2} y={y-15} w={amp-sum-r-half+8} text={'e'+trend(-dy)} c={navy} bold size={19} id="error"/>
    </g>
    <g {...spot('gain',zh?'正增益前向通路':'Positive forward gain')}>
      <rect x={amp-half} y={y-23} width={half*2} height={46} fill={sky} stroke={navy} strokeWidth={2.4} rx={3}/>
      <Txt x={amp} y={y+6} text="A" size={22} w={50} c={navy} bold/>
      <Arrow x1={amp+half} y1={y} x2={add-r} y2={y} color={navy} width={2.6}/>
      <Txt x={(amp+half+add-r)/2} y={y+26} w={add-amp-half-r+10} text={'Ae'+trend(-dy)} c={navy} size={17} bold/>
      <Txt x={amp} y={y-42} text={response+trend(-dy)} c={navy} size={16} w={small?115:190}/>
    </g>
    <g {...spot('disturbance',post)} data-nudge={a.sign}>
      <circle cx={add} cy={y} r={r} fill={paper} stroke={warm} strokeWidth={2.5}/>
      <Wire d={`M${add-7} ${y}h14m-7 -7v14`} tone={warm}/>
      <Arrow x1={add} y1={dY+6} x2={add} y2={y-r} color={warm} width={2.7}/>
      <Txt x={add} y={dY-6} text={post+trend(dy)} c={warm} size={17} bold w={small?150:178}/>
      <Pin x={add} y={handleY} id="nudge" word={a.state} color={warm} r={6}/>
      {edit&&<>
        <Grip x={add} y={handleY} vertical c={warm}/>
        <Drag cx={add} cy={handleY} r={24} control="time" fixed label={zh?'上下拖动输出扰动':'Drag output disturbance up or down'}
          value={(_,py)=>clamp(slider+(py-handleY)/pitch,1,5)}/>
      </>}
      <Arrow x1={add+r} y1={y} x2={end} y2={y} color={warm} width={2.7}/>
      <Txt x={split+11} y={y-18} text={output} w={small?70:90} c={warm} size={19} bold id="output"/>
    </g>
    <g {...spot('feedback',zh?'输出取样后返回减号':'Output fed back to the minus input')} data-feedback="minus">
      <Wire d={`M${split} ${y}V${fy}M${amp-half} ${fy}H${sum}`} tone={teal} width={2.7}/>
      <Arrow x1={split} y1={fy} x2={amp+half} y2={fy} color={teal} width={2.7}/>
      <Arrow x1={sum} y1={fy} x2={sum} y2={y+r} color={teal} width={2.7}/>
      <Junction x={split} y={y} tone={teal}/>
      <rect x={amp-half} y={fy-19} width={half*2} height={38} fill={teal} fillOpacity={.09} stroke={teal} strokeWidth={2.4} rx={3}/>
      <Txt x={amp} y={fy+7} text="β" c={teal} w={40} size={22} bold/>
      <Txt x={(amp-half+sum)/2} y={fy+23} text={'βuₒ'+trend(dy)} c={teal} size={17} bold w={amp-half-sum+12}/>
      <Txt x={(amp+half+split)/2} y={fy-12} text={zh?'返回取样':'Feedback'} c={teal} size={16} w={split-amp-half-8}/>
    </g>
    <Txt x={small?109:146} y={small?317:273} text={a.result} c={navy} bold size={20} w={small?192:261} id="rule"/>
    <Txt x={small?302:146} y={small?317:303} text="A > 0, β > 0" c={muted} w={small?161:203} size={16}/>
    <Polarity x={small?200:459} y={small?376:288} zh={zh} kind="nudge" sign={a.sign}/>
  </g>
}
