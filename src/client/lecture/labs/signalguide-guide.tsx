import {principles,qualitative,related} from '../../../model/lecture/labs/signalguide-guide.js'
import {sine} from '../../../model/lecture/labs/signalguide-half.js'
import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import {Arrow,blue,Drag,Guide,muted,paper,Pin,poly,spot,teal,warm,type SceneProps} from './paper.js'
import {Junction,layout,navy,Wire} from './devices-paper.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {ACSource,AmpCircuit,Diode,Grip,R,SeriesCircuit} from './signalguide-circuit.js'
import {Feedback,Polarity} from './signalguide-loop.js'
import {driveTime,IdealCharacteristic,Transfer} from './signalguide-curves.js'
import {Scope} from './signalguide-scope.js'

type State=ReturnType<typeof qualitative>
type Point=[number,number]
const sub=['','₁','₂','₃','₄']
/** The AC terminals are the left and right corners. Each directed edge runs
 * from anode to cathode. Both half-cycles exit via the upper DC terminal. */
const left:Point=[36,95],right:Point=[196,95],top:Point=[116,21],bottom:Point=[116,169]
const edges:[Point,Point][]=[[left,top],[bottom,right],[right,top],[bottom,left]]
function Bridge({a,zh}:{a:State;zh:boolean}){
  const c=a.pos?blue:warm,tone=a.on?teal:navy
  const leg=(j:number)=>a.pair===j?c:navy
  return <g data-wiring="bridge" data-pair={a.pair}>
    <Wire d="M116 21H267V169H116" tone={tone} width={a.on?3.1:2.3}/>
    <Wire d="M36 95H196" tone={a.on?c:navy}/>
    {edges.map(([[x,y],[u,v]],j)=>{
      const name='D'+sub[j+1],n=j<2?1:2,on=a.pair===n
      const tilt=Math.atan2(v-y,u-x)*180/Math.PI
      const dx=(x+u)/2,dy=(y+v)/2
      const label=name+(on?(zh?' 导通':' conducting'):(zh?' 截止':' off'))
      return <g key={j} data-leg={j+1} data-live={on} {...spot('leg-'+j,label)}>
        <Wire d={`M${x} ${y}L${u} ${v}`} tone={leg(n)} width={on?3.5:2.1}/>
        <Diode x={dx} y={dy} r={10} angle={tilt} id={'diode'+j} name={label} c={leg(n)}/>
        {on&&<Arrow x1={x+(u-x)*.09} y1={y+(v-y)*.09} x2={x+(u-x)*.32} y2={y+(v-y)*.32} width={3.1} color={c}/>}
        <Txt x={dx+(dx<116?-23:23)} y={dy+(dy<95?-10:21)} w={32} text={name} c={leg(n)} size={17} bold={on}/>
        <Tap x={dx} y={dy} w={40} h={40} control="time" value={n===1?1:5} at="keep"
          label={name+(n===1?(zh?' 接正半周':' positive lobe'):(zh?' 接负半周':' negative lobe'))}/>
      </g>
    })}
    <ACSource x={116} y={95} r={19}/>
    {[left,right,top,bottom].map(([x,y],i)=><Junction key={i} x={x} y={y} tone={i<2&&a.on?c:tone}/>)}
    <Txt x={16} y={100} text="A" w={22} c={navy} bold/>
    <Txt x={215} y={100} text="B" w={22} c={navy} bold/>
    {!a.zero&&[0,1].map(i=><Txt key={i} x={i?147:85} y={87} text={a.pos===!i?'+':'−'} w={21} bold c={c} size={19}/>)}
    <R x={267} y={95} vertical name="R" id="load" c={tone}/>
    <Txt x={243} y={100} w={22} text="R" c={navy} size={17}/>
    <Txt x={298} y={43} w={22} text="+" c={tone} bold/>
    <Txt x={298} y={155} w={22} text="−" c={tone} bold/>
    <Txt x={298} y={101} w={35} text="uₒ" c={tone} bold size={20}/>
    {a.on&&<g {...spot('current',zh?'负载电流向下':'Load current down')} data-load="down">
      <Arrow x1={181} y1={21} x2={211} y2={21} color={tone} width={3.3}/>
      <Arrow x1={267} y1={28} x2={267} y2={61} color={tone} width={3.3}/>
      <Arrow x1={211} y1={169} x2={181} y2={169} color={tone} width={3.3}/>
    </g>}
  </g>
}

/** No voltage knee, current scale or part number is implied. The reverse
 * leakage is exaggerated on purpose and labeled at the plotted branch. */
function Characteristic({a,zh,small,edit}:{a:State;zh:boolean;small:boolean;edit:boolean}){
  const x0=small?177:468,y0=small?310:186,lo=small?43:352,hi=small?365:617
  const top=small?235:52,height=y0-top,below=small?17:24
  const span=hi-x0-26,neg=x0-lo-8
  const X=(f:number)=>x0+f*(f<0?neg:span)
  const Y=(f:number)=>f<0?y0-below*Math.expm1(6*f):y0-height*Math.expm1(4*f)/Math.expm1(4)
  const z=sine(a.at),x=X(z),y=Y(z),c=z<0?warm:teal
  const branch=(dir:number)=>poly(72,u=>[X(dir*u),Y(dir*u)])
  return <g data-curve="diode">
    <Arrow x1={lo} y1={y0} x2={hi+2} y2={y0} color={navy} width={1.9}/>
    <Arrow x1={x0} y1={y0+below+15} x2={x0} y2={top-5} color={navy} width={1.9}/>
    <Txt x={x0-21} y={top+9} w={38} text="iD" c={navy} bold/>
    <Txt x={hi-3} y={y0+22} w={37} text="uD" c={navy} bold/>
    <Txt x={x0+14} y={y0+19} w={18} text="O" size={14} c={muted}/>
    <g {...spot('forward',zh?'正偏电流上升':'Forward current rises')}>
      <polyline points={branch(1)} fill="none" stroke={teal} strokeWidth={a.pos?3.5:2.4}/>
      <Txt x={(x0+hi)/2-9} y={top+22} w={span-17} text={zh?'正向':'Forward'} size={16} c={teal} bold={a.pos}/>
    </g>
    <g {...spot('reverse',zh?'击穿前反向漏电':'Leakage before breakdown')}>
      <polyline points={branch(-1)} fill="none" stroke={warm} strokeWidth={z<0?3.5:2.4}/>
      <Txt x={x0-11} y={y0-13} w={neg+12} align="end" text={zh?'反向':'Reverse'} c={warm} bold={z<0} size={16}/>
      <Txt x={small?194:485} y={y0+below+35} w={small?338:290} text={zh?'击穿前 · 反向漏电放大':'Leakage magnified before breakdown'} size={15} c={muted}/>
    </g>
    <Guide x={x} u={x} y={y} v={y0} color={c}/>
    <Guide x={x0} u={x} y={y} v={y} color={c}/>
    <Pin x={x} y={y} r={6} color={c} id="bias" word={a.state}/>
    {edit&&<>
      <Grip x={x} y={y} c={navy}/>
      <Drag cx={x} cy={y} fixed control="time" value={px=>{
        const value=clamp((px-x0)/(px<x0?neg:span),-1,1)
        return driveTime(value)
      }} label={zh?'拖过原点改变偏置':'Drag across the origin to change bias'}/>
    </>}
    <Polarity y={small?389:290} x={small?200:486} zh={zh} kind="bias" sign={a.sign}/>
  </g>
}

function Heading({a,zh,small}:{a:State;zh:boolean;small:boolean}){
  const k=related[a.mode]!,other=principles[k]![zh?0:1]
  const w=small?400:640
  const brief=['Diode I–V','Half-wave','Inverting','Negative feedback','Non-inverting','Bridge','Voltage follower','Ideal diode I–V']
  const name=(zh?'定性示意 · ':'Schematic · ')+(small&&!zh?brief[a.mode]:a.name)
  const link=small&&!zh?brief[k]:other
  return <g>
    <Txt x={small?120:169} y={20} text={name} c={navy} bold size={18} w={small?231:322} id="mode"/>
    <Txt x={w-12} y={20} text={'⇄ '+link} w={small?147:267} size={16} c={blue} align="end"/>
    <Tap x={w-(small?82:130)} y={16} w={small?160:245} h={32} control="mode" value={k} at="keep"
      label={(zh?'切换到':'Switch to ')+other}/>
  </g>
}
export function SignalGuide(props:SceneProps){
  const {zh,t,p}=props,small=!!props.compact
  const a=qualitative(p.mode!,t,zh),box=layout(props)
  const follower=a.mode===6,amp=a.mode===2||a.mode===4||follower,bias=a.mode===0||a.mode===7
  const edit=!(props.paired&&!props.trying)
  const kind=amp?(a.mode===2?'inverting':'non-inverting'):a.mode===1?'half':'bridge'
  const rule=a.mode===0?'uD = VA − VK':a.result
  const info=bias?a.state:a.mode===1?(a.on?(zh?'导通 · A → K':'On · A → K'):(zh?'截止 · 无电流':'Off · No current')):a.route
  const caption=follower?(zh?'同一刻度 · 同相等幅':'Same scale · Same phase and amplitude'):
    amp?(zh?'归一化 · 比较相位和斜率方向':'Normalized · Compare phase and slope sign'):
    a.mode===5?(zh?'uᵢ = VA − VB · 理想管':'uᵢ = VA − VB · Ideal diodes'):
    (zh?'纯电阻 · 无滤波':'Resistive load · No filter')
  return <g data-schematic={a.mode}>
    <Heading a={a} zh={zh} small={small}/>
    {a.mode===3?<Feedback small={small} zh={zh} a={a} edit={edit}/>:<>
      <g transform={`translate(${small?34:2} ${small?28:amp?38:54})`}>
        {a.mode===5?<Bridge a={a} zh={zh}/>:amp?<AmpCircuit invert={a.mode===2} follower={follower} sign={a.sign} zh={zh}/>:
          <SeriesCircuit zh={zh} dc={bias} ideal={a.mode===7} bias={a.sign} on={a.on}/>}
      </g>
      <Txt x={small?97:amp?231:168} y={small?216:amp?239:255} w={small?184:amp?188:308} text={info} c={a.on||amp?teal:muted} size={18} bold id="route"/>
      <Txt x={small?296:amp?231:168} y={small?216:amp?271:292} w={small?196:amp?194:310} text={rule} c={navy} size={18} bold id="rule"/>
      {a.mode===7?<IdealCharacteristic a={a} small={small} zh={zh} edit={edit}/>:
        a.mode===0?<Characteristic a={a} small={small} zh={zh} edit={edit}/>:<>
        <Scope box={box} zh={zh} compact={small} kind={kind} at={a.at} canDrag={edit}/>
        {amp&&<Transfer a={a} small={small} zh={zh} edit={edit}/>}
        <Txt x={small?200:496} y={small?394:293} text={caption} w={small?363:281} c={muted} size={16}/>
      </>}
    </>}
  </g>
}
