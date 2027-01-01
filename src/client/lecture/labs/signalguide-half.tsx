import {diodeState,halfCycle} from '../../../model/lecture/labs/signalguide-half.js'
import {blue,muted,teal,warm,useMark,waitingForMark,type SceneProps} from './paper.js'
import {layout,navy} from './devices-paper.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {Scope} from './signalguide-scope.js'
import {SeriesCircuit,val,volts} from './signalguide-circuit.js'

export function HalfRect(props:SceneProps){
  const {zh,p,t,compact,counterpart}=props,box=layout(props),m=useMark(),hide=waitingForMark(m)
  const b=halfCycle(p),time=hide?1.5:t,a=b.at(time)
  const rail=Math.max(b.vp,counterpart?.vp??0),edit=!m&&!(props.paired&&!props.trying)
  const stamp=a.ms!==null?'t = '+val(a.ms)+' ms':'θ = '+val(a.phase)+'°'
  const top=compact?23:50,cx=compact?200:159
  const info=diodeState(a,zh)
  const color=hide?navy:a.live?teal:a.edge?warm:muted
  const width=compact?194:150
  const readD=props.focus==='vd'||(a.current===null&&props.focus!=='current')
  const detail=readD?'uD = '+volts(a.vd):a.current===null?(zh?'未给负载 R':'R unknown'):'i = '+val(a.current)+' mA'
  const source='Vp = '+volts(b.vp)+(b.hz?' · '+val(b.hz)+' Hz':'')
  const compare=zh?'在正峰的竖线上标输出':'Mark Vo on the positive crest line'
  return <g>
    <Txt x={cx} y={compact?16:27} text={source} c={blue} w={compact?370:301} size={17} bold id="source"/>
    <g transform={`translate(${cx-158} ${top})`}>
      <SeriesCircuit on={a.live} zh={zh} hide={hide} edit={edit} rl={b.rl} drop={b.drop} span={Math.min(5,Math.max(1,b.drop,b.vp))}/>
    </g>
    {!compact&&<Txt x={510} y={22} w={247} text={stamp} c={muted} size={16} id="time"/>}
    {hide?<Txt x={cx} y={compact?209:247} w={width*2-6} text={zh?'取电阻上端电位减下端电位':'Measure top minus bottom across R'} c={navy} size={16}/>:
      <g data-answer="">
        <Txt x={cx-width/2} y={compact?209:245} w={width-8} text={info} c={color} bold size={17} id="state"/>
        <Txt x={cx+width/2} y={compact?209:245} w={width-8} text={detail} size={17} c={navy} id={readD?'vd':'current'}/>
      </g>}
    <Scope box={box} compact={!!compact} zh={zh} kind="half" fit={b} at={time} rail={rail} canDrag={edit}/>
    {hide?<Txt x={box.w/2} y={box.h-10} w={box.w-18} c={blue} bold text={m?.choice?'Vo = ?':compare} size={17}/>:
      <g data-answer="">
        {!compact&&[1.5,4.5].map((v,j)=>{
          const word=(zh?['正峰','负峰']:['Positive peak','Negative peak'])[j]!,x=85+j*146
          return <g key={j}>
            <Txt x={x} y={291} text={word} w={135} c={v===time?blue:muted} bold={v===time} size={17}/>
            {v===time&&<path d={`M${x-23} 297h46`} stroke={blue} strokeWidth={2}/>}
            <Tap x={x} y={286} control="time" value={v} at="keep" w={138} label={word}/>
          </g>
        })}
        {[[(zh?'导通角 ':'On ')+val(b.angle)+'°','angle'],[(zh?'平均 ':'Mean ')+volts(b.avg),'avg'],
          [(zh?'有效 ':'RMS ')+volts(b.rms),'rms']].map(([line,key],i)=>{
          const w=compact?132:106
          return <Txt key={key} x={(compact?2:320)+(i+.5)*w} y={compact?392:291} w={w-4} size={16} text={line!} c={i===0?warm:navy} id={key!}/>
        })}
      </g>}
  </g>
}
