import {niceTop} from '../../../model/lecture/physics/controls.js'
import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import {dynamic,pitot,speedAtHead,sweepEnd,type Pitot} from '../../../model/lecture/labs/mechanisms-pitot.js'
import {Arrow,blue,Drag,Guide,muted,paper,poly,seq,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {Txt} from './p18-ink.js'
import {Tap,Threshold} from './step-paper.js'
import {Engraving,Grip,navy,num,ochre,paint,signed,wash} from './mechanisms-paper.js'

interface Device {
  s:Pitot;props:SceneProps;hide:boolean;edit:boolean
  width:number;wall:number;front:number;left:number;right:number;nose:number
  datum:number;bottom:number;travel:number;span:number;topSpeed:number;topQ:number
}

// In plan the wall port has no lip in the stream. Its line and the
// upstream-facing port are separate up to the two manometer interfaces.
function Duct({s,props,hide,edit,width:w,wall,front,left:a,right:b,nose,topSpeed}:Device){
  const {compact,zh,uid}=props,top=32,start=23,run=front-start-39,v=s.v
  const tip=start+run*v/topSpeed,pass=top+(nose-top)*.42
  return <g data-duct="">
    <Txt x={w*.226} y={18} w={w*.42} text={`v = ${num(v,5)} m/s`} id="velocity" c={blue} size={18} bold/>
    <Txt x={w*.739} y={18} w={w*.49} text={`ρ = ${num(s.rho)} kg/m³`} id="density" c={navy} size={17}/>
    <rect x={8} y={top} width={w-16} height={wall-top} fill={wash(blue,8)}/>
    <path d={`M8 ${top}h${w-16}v-6H8ZM8 ${wall}H${a-10}v6H8ZM${a+10} ${wall}H${b-10}v6H${a+10}ZM${b+10} ${wall}H${w-8}v6H${b+10}Z`}
      fill={paint(uid,'hatch')}/>
    <path d={`M8 ${top}H${w-8}M8 ${wall}H${a-10}M${a+10} ${wall}H${b-10}M${b+10} ${wall}H${w-8}`}
      stroke={navy} strokeWidth={2.4} fill="none"/>
    {v>0&&<g data-current={v}>
      <path d={`M10 ${pass}H${front-60}Q${front-27} ${pass} ${front+4} ${pass-2}H${w-10}M10 ${wall-11}H${front-16}`}
        stroke={blue} strokeWidth={1.4} fill="none" opacity={.29}/>
      {[pass,wall-11,nose].map(y=><Arrow key={y} x1={start} y1={y} x2={tip} y2={y} color={blue} width={y===nose?3.6:2.35}/>)}
      <Arrow x1={b+9} y1={pass-2} x2={b+9+Math.min(run*.5,w-b-24)*v/topSpeed} y2={pass-2} color={blue} width={2.4}/>
      <Guide x={tip+4} y={nose} u={front-5} v={nose} color={blue} width={1.25}/>
    </g>}
    <g {...spot('wall-port',zh?'管壁静压孔':'Flush static pressure tap')}>
      {[-1,1].map(j=><path key={j} d={`M${a+j*10} ${wall}h${j*5}v5h${-j*5}`} fill={teal} stroke={teal} strokeWidth={1.8}/>)}
    </g>
    {!hide&&<g {...spot('stagnation',zh?'迎流口驻点':'Stagnation at the nose')}>
      <circle cx={front} cy={nose} r={3.6} fill={warm} stroke={paper} strokeWidth={1.25}/>
      <path d={`M${front-2} ${nose+3}l-4 7V${wall-10}h10`} fill="none" stroke={warm} strokeWidth={1.4}/>
      <Txt x={front+27} y={wall-5} w={compact?55:45} text="v = 0" size={14} c={warm} bold/>
    </g>}
    {edit&&<>
      <circle cx={tip} cy={nose} r={5.5} fill={paper} stroke={blue} strokeWidth={2.5}/>
      <Grip x={tip} y={nose} space={9}/>
      <Drag cx={tip} cy={nose} r={19} control="speed" at="end" fixed value={x=>(x-start)*topSpeed/run}
        label={zh?'左右拖来流箭头设定流速':'Drag the upstream arrow horizontally to set the speed'}/>
    </>}
  </g>
}

function Gauge({s,props,hide,edit,width:w,wall,front,left:a,right:b,nose,datum:y,bottom,travel,span}:Device){
  const {zh,compact,p}=props,k=travel/span,L=y-k*s.up,H=y-k*s.down,m=w/2
  const radius=compact?18:25,bend=bottom-radius
  const bridge=`V${bend}Q${a} ${bottom} ${a+radius} ${bottom}H${b-radius}Q${b} ${bottom} ${b} ${bend}`
  const tube=`M${a} ${wall}${bridge}V${nose+20}Q${b} ${nose} ${b-20} ${nose}H${front}`
  const heavy=`M${a} ${hide?bend:L}${bridge}V${hide?bend:H}`
  const spanLabel=num(span/8,4)
  const rho=`ρₘ = ${num(s.liquid)} kg/m³`
  return <g data-gauge="">
    <path d={tube} stroke={navy} strokeWidth={21} fill="none" strokeLinecap="butt"/>
    <path d={tube} stroke={wash(navy,22)} strokeWidth={17.3} fill="none" strokeLinecap="butt"/>
    <path d={tube} stroke={paper} strokeWidth={14.5} fill="none" strokeLinecap="butt"/>
    <path d={tube} stroke={wash(blue,18)} strokeWidth={12.8} fill="none" strokeLinecap="butt"/>
    <path d={`M${a-8.6} ${wall}v22`} fill="none" stroke={teal} strokeWidth={3.1}/>
    <path d={`M${front} ${nose-8.4}H${b-20}Q${b+8.4} ${nose-8.4} ${b+8.4} ${nose+20}V${wall+22}M${front} ${nose+8.4}h12`}
      stroke={warm} strokeWidth={3.1} fill="none" {...spot('pitot-port',zh?'开口正对来流':'Nose faces the oncoming flow','line')}/>
    <path d={heavy} stroke={navy} opacity={.93} strokeWidth={13} fill="none" strokeLinecap="butt"/>
    <path d={heavy} stroke={paper} opacity={.32} strokeWidth={2.6} transform="translate(-3 0)" fill="none" strokeLinecap="butt"/>
    <Txt x={m} y={wall+23} w={b-a-30} text={hide?'h = ?':`h = ${num(s.head)} mm`} c={ochre} id="head" bold size={17}/>
    <Txt x={hide?m:w*.7} y={bottom+28} w={hide?w-20:w*.57} text={rho} c={navy} size={16} id="liquid"/>
    {hide?[a,b].map(cx=><g key={cx}>
      <rect x={cx-8} y={y-travel*.48} width={16} height={travel*.96} rx={4} fill={paper}/>
      <Txt x={cx} y={y+6} text="?" w={20} size={20} bold c={muted}/>
    </g>):<g data-answer="" data-gap={s.head} data-scale={k}>
      <Guide x={12} y={y} u={w-12} v={y} width={1.2} color={muted}/>
      {seq(9).map(i=><path key={i} d={`M${a+11} ${y+(i-4)*travel/8}h${i%4===0?10:5}`} stroke={navy} strokeWidth={1.6}/>)}
      <Txt x={w*.196} y={bottom+28} w={w*.37} size={15} text={zh?`每格 ${spanLabel} mm`:`${spanLabel} mm/div`} c={muted}/>
      <path d={`M${a+10} ${L}H${m+6}M${b-10} ${H}H${m-6}`} stroke={ochre} strokeWidth={1.65} strokeDasharray="4 4" fill="none"/>
      {s.head>0&&<g>
        <Guide x={m} y={L} u={m} v={H} width={2.3} color={ochre} dash={false}/>
        <Arrow x1={m} x2={m} y1={y} y2={L} color={ochre} width={2.2}/>
        <Arrow x1={m} x2={m} y1={y} y2={H} color={ochre} width={2.2}/>
      </g>}
      {([a,b] as const).map((x,i)=><g key={x} data-side={i?'total':'static'} data-level={i?H:L}>
        <path d={`M${x-7} ${i?H:L}h14`} stroke={paper} strokeWidth={5}/>
        <path d={`M${x-7} ${i?H:L}h14`} stroke={i?warm:teal} strokeWidth={2.8}/>
        <Txt x={i?w-a*.46:a*.46} y={y+24} w={a-20} text={`${signed(i?s.down:s.up,4)} mm`}
          id={i?'right':'left'} c={i?warm:teal} size={15} bold/>
      </g>)}
      {edit&&<>
        <circle cx={a} cy={L} r={5.5} fill={paper} stroke={teal} strokeWidth={2.2}/>
        <Grip x={a} y={L} c={teal} space={9} vertical/>
        <Drag cx={a} cy={L} r={19} control="speed" at="end" fixed value={(_,v)=>speedAtHead(p,Math.max(0,2*(y-v)/k))??s.v}
          label={zh?'上拉左支界面，用高度差反求流速':'Lift the left interface to infer speed from the gap'}/>
      </>}
    </g>}
    {[false,true].map(total=>{
      const x=total?w-a*.46:a*.46,c=total?warm:teal
      const label=total?(zh?'总压 p₀':'Total p₀'):(zh?'静压 p':'Static p')
      const unresolved=s.q>0&&num(s.total,7)===num(s.base,7)
      const amount=total&&hide?'?':total&&unresolved?'p + Δp':`${num(total?s.total:s.base,7)} kPa`
      return <g key={label}>
        <Txt x={x} y={wall+23} w={a-17} text={label} c={c} size={16} bold/>
        <Txt x={x} y={wall+45} w={a-19} text={amount} c={c} id={total?'total':'base'} size={16} bold/>
        {edit&&!total&&<Grip x={10} y={wall+38} c={teal} space={9} vertical/>}
        {edit&&!total&&<Drag cx={x*.8} cy={wall+35} r={x*.73} fixed control="static" at="keep"
          label={zh?'上下拖动改变静压':'Drag vertically to change static pressure'} value={(_,v)=>s.base+(wall+35-v)*Math.max(1,s.base/60)}/>}
      </g>
    })}
  </g>
}

function Curve({s,props,edit,topSpeed,topQ}:Device){
  const {compact,zh}=props,lo=compact?51:405,hi=compact?374:615,top=compact?284:91,bottom=compact?358:246
  const X=(v:number)=>lo+(hi-lo)*v/topSpeed,Y=(q:number)=>bottom-(bottom-top)*q/topQ
  const x=X(s.v),y=Y(s.q),c=(lo+hi)/2
  const line=poly(60,u=>[X(u*topSpeed),Y(dynamic(u*topSpeed,s.rho))])
  const read=`p₀ − p = ${num(s.q,6)} kPa`
  const rail=props.rulers?.find(r=>r.key==='speed')
  return <g data-curve="" data-speed={s.v} data-pressure={s.q}>
    {!compact&&<Txt x={c} y={24} w={255} size={17} text={zh?'总压 − 静压 = 动压':'Total − static = dynamic'} c={navy} bold/>}
    <Txt x={compact?256:c} y={compact?268:52} w={compact?256:247} text={read} size={compact?18:20} c={blue} bold id="dynamic"/>
    <Txt x={compact?61:410} y={compact?268:77} w={107} text="Δp / kPa" c={muted} size={15}/>
    <Txt x={compact?291:552} y={bottom+(compact?31:49)} w={96} text="v / (m/s)" c={muted} size={15}/>
    {[0,.5,1].map(u=><g key={u}>
      <Guide x={lo} y={Y(u*topQ)} u={hi} v={Y(u*topQ)} dash={u!==0} width={u?1.25:1.8} color={u?muted:navy}/>
      <Guide x={X(u*topSpeed)} y={top} u={X(u*topSpeed)} v={bottom+5} dash={u!==0} width={u?1.1:1.8} color={u?muted:navy}/>
      <Txt x={lo-9} y={Y(u*topQ)+5} align="end" w={compact?39:46} text={num(u*topQ)} c={navy} size={15}/>
      <Txt x={X(u*topSpeed)} y={bottom+23} w={41} text={num(u*topSpeed)} c={navy} size={15}/>
    </g>)}
    <polyline points={line} stroke={blue} strokeOpacity={.45} strokeWidth={2.4} fill="none" strokeDasharray="5 5"/>
    <polyline points={poly(42,u=>[X(u*s.v),Y(dynamic(u*s.v,s.rho))])} stroke={blue} strokeWidth={3.4} fill="none" {...spot('path','Δp ∝ v²','line')}/>
    {s.v>0&&<path d={`M${lo} ${y}H${x}V${bottom}`} fill="none" stroke={blue} strokeWidth={1.7} strokeDasharray="4 4"/>}
    <circle cx={x} cy={y} r={6.5} fill={blue} stroke={paper} strokeWidth={2.35}/>
    {edit&&<>
      {[0,.5,1].filter(u=>!rail||u*topSpeed>=rail.min&&u*topSpeed<=rail.max).map(u=><Tap key={u} x={X(u*topSpeed)} y={bottom+18} w={38} h={28} control="speed" value={u*topSpeed} at="end"
        label={`${num(u*topSpeed)} m/s`}/>)}
      {s.target>0&&<Drag cx={x} cy={y} r={19} fixed control="time" value={v=>sweepEnd*clamp((v-lo)/(hi-lo)*topSpeed/s.target)}
        label={zh?'沿曲线从零拖到目标流速':'Trace the curve from rest to the target speed'}/>}
    </>}
    {!compact&&<Txt x={c} y={316} w={257} text={zh?'同种流体，Δp ∝ v²':'Fixed density · Δp ∝ v²'} c={blue} size={16} bold/>}
  </g>
}

function Blind({compact,zh}:SceneProps){
  const cx=compact?200:500,y=compact?277:47,dy=compact?48:89
  return <g data-question="">
    <Txt x={cx} y={y} w={compact?379:267} text={zh?'同一股来流，两个开口朝哪儿？':'Which way does each port face?'} c={navy} bold size={18}/>
    {[0,1].map(i=><g key={i} transform={`translate(${cx} ${y+(i+1)*dy})`}>
      <Txt x={compact?-97:-70} y={4} w={compact?150:119} text={i?(zh?'迎流口':'Impact port'):(zh?'管壁静压孔':'Wall tap')} c={i?warm:teal} bold size={16}/>
      <g transform={`translate(${compact?68:66} 0)`}>
        <Arrow x1={-67} y1={-7} x2={i?-22:45} y2={-7} color={blue} width={2.5}/>
        <path d={i?'M-14 -15H51M-14 1H51':'M-64 5H-16V22M0 22V5H55'} fill="none" stroke={i?warm:teal} strokeWidth={3}/>
      </g>
    </g>)}
  </g>
}

export function PitotHead(props:SceneProps){
  const {compact,zh,uid,p,t,counterpart}=props,mark=useMark(),hide=waitingForMark(mark)
  // The shell starts a prediction at t=0. Show the GIVEN target speed
  // during that phase while withholding both levels and the total pressure.
  const s=pitot(p,hide?sweepEnd:t)
  if(!s)return <Threshold w={compact?400:640} h={compact?400:320} value={p.liquid!} bound={p.density!} goal="above"
    label={zh?'下方测压液必须更重':'The gauge liquid must be denser'} now={`ρₘ = ${num(p.liquid!)} kg/m³`}
    rule={`ρₘ > ${num(p.density!)} kg/m³`} adjust={zh?'增大测压液密度或减小来流密度':'Increase the gauge density or lower the stream density'}/>
  const peer=counterpart?pitot(counterpart,sweepEnd):null
  const target=Math.max(s.target,peer?.target??0)
  const rail=Math.max(target,props.rulers?.find(c=>c.key==='speed')?.max??0)
  // The lesson changes from 2 to 4 m/s. A newly centered editing ruler
  // must not silently change the plot between these two frames.
  const range=props.trying&&!props.paired?rail:target
  const topSpeed=rail>0&&rail<.5?niceTop(rail):range<=4?4:niceTop(rail)
  const topQ=niceTop(dynamic(topSpeed,Math.max(s.rho,peer?.rho??0)))
  const gap=Math.max(pitot(p,sweepEnd)!.head,peer?.head??0)
  // Keep the original 10 mm divisions over 0–4 m/s in the water example.
  // Off-scale readings get a labelled ruler, fixed for the full sweep.
  const capacity=Math.max(pitot({...p,speed:topSpeed},sweepEnd)!.head,
    counterpart?pitot({...counterpart,speed:topSpeed},sweepEnd)?.head??0:0)
  const standard=capacity<2?niceTop(capacity*1.1):80
  // As the chosen speed or density takes us beyond the glass, expand
  // the ruler continuously. An increasing gap must never look smaller.
  const usable=.85*standard
  const span=gap<=usable?standard:gap/(1-.15*Math.exp((usable-gap)/(.15*standard)))
  const width=compact?400:354,left=compact?108:99,right=width-left
  const wall=compact?90:108,nose=(wall+32)/2,front=width*.526
  const device={props,s,width,wall,nose,front,left,right,datum:compact?161:198,bottom:compact?217:280,
    travel:compact?70:104,span,topSpeed,topQ,edit:!mark&&!(props.paired&&!props.trying),hide}
  return <g>
    <Engraving uid={uid}/>
    <Duct {...device}/>
    <Gauge {...device}/>
    {hide?<Blind {...props}/>:<Curve {...device}/>}
  </g>
}
