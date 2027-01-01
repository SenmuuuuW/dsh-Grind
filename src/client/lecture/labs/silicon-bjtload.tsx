import {npn,npnName,vSat,yLimit} from '../../../model/lecture/labs/silicon-bjtload.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {niceTop} from '../../../model/lecture/physics/controls.js'
import {Arrow,Drag,Guide,Pin,PlaceOnAxis,Tag,blue,muted,paper,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {Label,Tap} from './step-paper.js'
import {Axes,Ground,Junction,Resistor,Wire,axes,layout,navy,type Layout} from './devices-paper.js'
import {Grain,Wafer} from './silicon-paper.js'

type Point=ReturnType<typeof npn>
function Section({a,w,uid,hide,zh}:{a:Point;w:number;uid:string;hide:boolean;zh:boolean}){
  const x=w*.7,span=.26*w,path=x+.81*span,grain=uid+'-emitter'
  const width=1.6+2.1*a.ic/a.cap
  return <g {...spot('section',zh?'集电区、基区和发射区':'Collector, base and emitter')}>
    <Tag x={x+span/2} y={20} color={navy} strong size={17}>NPN</Tag>
    <Wafer uid={uid} x={x} y={37} w={span} h={120} depth={6}>
      <Grain id={grain} pitch={6} tilt={-32}/>
      <rect x={x+1} y={38} width={span-2} height={53} fill={teal} fillOpacity={.15}/>
      <rect x={x+1} y={91} width={span-2} height={26} fill={warm} fillOpacity={.23}/>
      <rect x={x+1} y={117} width={span-2} height={39} fill={blue} fillOpacity={.16}/>
      <rect x={x+1} y={117} width={span-2} height={39} fill={`url(#${grain})`}/>
      <Wire d={`M${x} 91h${span}M${x} 117h${span}`} width={1.5}/>
      {['C · n','B · p','E · n⁺'].map((word,i)=><Tag key={word} x={x+span*.35} y={[70,109,142][i]!}
        size={16} color={navy} strong>{word}</Tag>)}
      {!hide&&!!a.ib&&<g {...spot('current',`IC + IB = IE = ${fmt(a.ie,5)} mA`)}>
        <Wire d={`M${path} 44V145`} width={width} tone={blue}/>
        <Arrow x1={path} y1={54} x2={path} y2={84} color={blue} width={width}/>
        <Arrow x1={w-4} y1={104} x2={path} y2={104} color={warm} width={2.1}/>
        <Arrow x1={path} y1={123} x2={path} y2={151} color={blue} width={width}/>
        <Junction x={path} y={104} tone={blue}/>
      </g>}
    </Wafer>
  </g>
}

function Circuit({a,w,uid,trying,zh}:{a:Point;w:number;uid:string;trying:boolean;zh:boolean}){
  const b=w*.46,c=w*.563,rs=w*.394,track=b-48,pin=17+track*a.ib/100
  const hide=waitingForMark(useMark()),gain=a.beta===100?50:100
  const supply=`VCC ${fmt(a.vcc)} V`,res=`RC ${fmt(a.rc)} kΩ`,ib=`IB ${fmt(a.ib,4)} μA`
  return <g>
    <Label x={w*.145} y={20} text={supply} width={w*.28} size={17} tone={navy} id="supply" strong/>
    <Label x={w*.465} y={20} text={res} width={w*.324} size={17} tone={navy} strong/>
    <Wire d={`M17 41H${c}V77L${b} 98M${b} 113L${c} 141v10`}/>
    <Junction x={17} y={41}/>
    <Resistor x={rs} y={41} w={w*.286} name="rc" label={res} setting={a.rc} min={.5} max={10} hide={!trying}/>
    <g {...spot('transistor',zh?'NPN 发射极箭头向外':'NPN emitter arrow points out')}>
      <Wire d={`M${b} 80v55`} width={4.7}/>
      <Arrow x1={b+3} x2={c-3} y1={116} y2={138} color={navy} width={3.6}/>
      <Tag x={b-10} y={92} size={16} color={navy}>B</Tag>
      <Tag x={c+12} y={76} size={16} color={navy}>C</Tag>
      <Tag x={c+14} y={146} size={16} color={navy}>E</Tag>
      <Ground x={c} y={151}/>
    </g>
    <Label x={w*.199} y={81} text={ib} width={w*.384} size={18} tone={warm} id="ib" strong/>
    <Wire d={`M17 106H${b}`} width={2.1}/>
    {a.ib>0&&<Arrow x1={b-24} y1={106} x2={b-3} y2={106} color={warm} width={2.6}/>}
    <Pin id="base" x={pin} y={106} r={7} word={ib} color={warm}/>
    <Label x={w*.215} y={154} size={18} text={`β = ${fmt(a.beta)}`} width={w*.36} id="beta" tone={blue}/>
    {trying&&<>
      <Drag cx={pin} cy={106} r={21} control="ib" at="end" fixed value={x=>100*(x-17)/track}/>
      <Wire d={`M${w*.215-27} 159h54`} tone={blue} width={1.8}/>
      <Tap x={w*.215} y={149} w={105} h={38} control="beta" value={gain} at="keep" label={`β = ${gain}`}/>
    </>}
    <Section a={a} w={w} uid={uid} hide={hide} zh={zh}/>
    {!hide&&<>
      <Label x={w*.25} y={193} width={w*.48} size={18} text={`βIB = ${fmt(a.demand,4)} mA`} id="demand" tone={warm} strong/>
      <Label x={w*.755} y={193} width={w*.46} size={18} text={`VCE = ${fmt(a.vce,4)} V`} id="vce" tone={blue} strong/>
    </>}
  </g>
}

function LoadLine({a,box,upper,volts,zh}:{a:Point;box:Layout;upper:number;volts:number;zh:boolean}){
  const m=useMark(),hide=waitingForMark(m)
  const axis=axes({...box,top:box.w===400?240:66},0,volts,0,upper)
  const {l,r,u,b,X,Y,dy}=axis,x=X(a.vce),y=Y(a.ic),k=X(vSat),cap=Y(a.cap),want=Y(a.demand)
  const above=a.demand>upper
  const label=hide?'VCE(sat) = 0.2 V':(zh?'上限 ':'Limit ')+fmt(a.cap,4)+' mA'
  return <g>
    <Axes axis={axis} xTicks={[0,volts]} yTicks={[0,upper/2,upper]} xTitle="VCE (V)" yTitle="IC (mA)" subtitle={label} tone={navy}/>
    {!hide&&<>
      <g {...spot('curve',zh?'负载线，电源电压等于电阻压降加 VCE':'Load line, VCC = IC RC + VCE')}>
        <Guide x={l} y={Y(a.vcc/a.rc)} u={k} v={cap} color={muted}/>
        <Guide x={k} y={cap} u={k} v={b} color={muted}/>
        <Wire d={`M${k} ${cap}L${X(a.vcc)} ${b}`} tone={teal} width={3.4}/>
        <circle cx={k} cy={cap} r={4.8} fill={paper} stroke={teal} strokeWidth={2.1}/>
      </g>
      <Guide x={x} y={b} u={x} v={y} color={blue}/>
      {above?<g {...spot('above',`βIB = ${fmt(a.demand,4)} mA`)}>
        <Tag x={r-32} y={u+19} size={16} color={warm} anchor="end" strong>{`βIB ${fmt(a.demand,4)} mA`}</Tag>
        <Arrow x1={r-16} x2={r-16} y1={u+26} y2={u} width={2.5} color={warm}/>
      </g>:<Guide x={l} y={want} u={r} v={want} color={warm} width={2.7} dash={a.region==='sat'}/>}
      {a.region==='sat'&&<g {...spot('limit',label)}>
        <Guide x={x} y={y} u={r} v={y} color={blue} width={1.8}/>
        <Wire d={`M${r-24} ${above?u+26:want}h8V${y}h-8`} tone={warm} width={2.2}/>
      </g>}
      <Pin id="operating" x={x} y={y} r={7.5} word={`VCE ${fmt(a.vce,4)} V · IC ${fmt(a.ic,5)} mA`}/>
    </>}
    {m?.value!==undefined&&<g {...spot('guess',m.describe(m.value))}>
      <Guide x={l} y={Y(m.value)} u={r} v={Y(m.value)} color={blue} width={2.3}/>
      <circle cx={r} cy={Y(m.value)} r={9} data-mark="" stroke={blue} strokeWidth={2.5} strokeDasharray="5 4" fill={paper}/>
    </g>}
    {m?.phase==='done'&&<circle cx={x} cy={y} r={7} data-answer="" fill={blue} stroke={paper} strokeWidth={2}/>}
    <PlaceOnAxis x={l-8} y={u-7} width={r-l+16} height={b-u+14} zero={b} unit={-dy} vertical/>
  </g>
}

export function BjtLoad(props:SceneProps){
  const {p,t,zh,uid,trying,compact,counterpart}=props,box=layout(props),{w,h}=box
  const m=useMark(),hide=waitingForMark(m),a=npn(p,hide?6:t)
  // 先猜和揭晓保留整把尺。极强驱动时把超出量程的估算移到箭头旁，保住负载线的斜率。
  const limit=Math.max(yLimit(p),counterpart?yLimit(counterpart):0)
  const load=Math.max(a.vcc/a.rc,counterpart?counterpart.vcc!/counterpart.rc!:0)
  const upper=m?limit:Math.min(limit,niceTop(4*load))
  return <g>
    <g transform={compact?'translate(0 0)':'translate(0 44)'}>
      <Circuit a={a} w={box.cw} uid={uid} trying={!!trying} zh={zh}/>
    </g>
    <LoadLine a={a} box={box} upper={upper} volts={Math.max(a.vcc,counterpart?.vcc??0)} zh={zh}/>
    <Label x={w*.235} y={h-11} size={18} strong tone={hide?navy:a.region==='off'?muted:a.region==='active'?teal:warm}
      text={hide?(m?.choice?(zh?'集电极电流':'Collector current'):(zh?'标在纵轴上':'Mark the y-axis')):npnName(a.region,zh)} width={w*.45} id="region"/>
    <Label x={w*.73} y={h-11} size={18} strong tone={blue} text={`IC = ${hide?'?':fmt(a.ic,5)} mA`} width={w*.49} id="output"/>
  </g>
}
