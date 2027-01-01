import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import {crank,crankPoint,crankScale,crankTime,cycle} from '../../../model/lecture/labs/mechanisms-crank.js'
import {Arrow,blue,Drag,faint,Guide,muted,paper,Pin,poly,seq,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {axes,layout,Prediction} from './devices-paper.js'
import {Txt} from './p18-ink.js'
import {Tap,Threshold} from './step-paper.js'
import {ArcArrow,Bearings,Dimension,Engraving,Grip,halo,Journal,navy,num,ochre,paint,signed,wash} from './mechanisms-paper.js'

type Position=NonNullable<ReturnType<typeof crank>>
type At={s:Position;props:SceneProps;hide:boolean;edit:boolean}

function Wheel({x,y,r,uid,angle}:{x:number;y:number;r:number;uid:string;angle:number}){
  return <g transform={`translate(${x} ${y})`} data-crank-wheel="">
    <circle r={r} fill={wash(navy,5)} stroke={navy} strokeWidth={1.6}/>
    <circle r={r-3} fill={paint(uid,'dots')} stroke={navy} strokeWidth={3} strokeOpacity={.25}/>
    <g transform={`rotate(${-angle})`}>
      {r>21&&seq(6).map(i=><g key={i} transform={`rotate(${30+i*60})`}>
        <path d={`M${.25*r} ${-.09*r}L${.73*r} ${-.29*r}A${.8*r} ${.8*r} 0 0 1 ${.73*r} ${.29*r}L${.25*r} ${.09*r}Z`}
          fill={paper} stroke={navy} strokeOpacity={.45} strokeWidth={1.25} strokeLinejoin="round"/>
        <circle cx={.895*r} r={1.6} fill={navy}/>
      </g>)}
      <path d={`M0 -9L${r-8} -6v12L0 9Z`} fill={paint(uid,'blue')} stroke={navy} strokeWidth={2}/>
    </g>
    <ArcArrow x={0} y={0} r={r+5} start={117} angle={53} c={blue}/>
  </g>
}

const snapTurn=(time:number)=>{
  const nearest=Math.round(time/2)*2
  return Math.abs(nearest-time)<.045?nearest:clamp(time,0,cycle)
}

function Linkage({s,props,hide,edit}:At){
  const {r,l,x,ax,ay,deg,hx,hy,arm,push,dead}=s
  const {compact,uid,zh,counterpart}=props
  const w=compact?400:375,cy=compact?99:134,top=compact?19:26,base=compact?190:248
  const rr=Math.max(r,counterpart?.radius??0),ll=Math.max(l,counterpart?.rod??0)
  const k=Math.min((w-113)/(ll+2*rr),(compact?54:76)/rr)
  const ox=22+rr*k,R=k*r,bx=ox+x*k,px=ox+ax*k,py=cy-ay*k
  const start=ox+(l-r)*k,end=ox+(l+r)*k,footX=ox+hx*k,footY=cy-hy*k
  const barLength=l*k,rodAngle=Math.atan2(ay,s.run)*180/Math.PI
  const distanceY=base-22,angleLabel=`θ = ${num(deg)}°`
  const peer=counterpart?crank(counterpart,0):null
  const limit=(key:string)=>props.rulers?.find(c=>c.key===key)?.max??0
  const F=66*push/Math.max(push,peer?.push??0,limit('push'),1)
  // |dx/dθ| ≤ r(1 + r/L). Keep the available arrow length and the
  // upper rpm fixed across a trial, including the other side of a pair.
  const rpm=Math.max(s.rpm,peer?.rpm??0,limit('rpm'))
  const reach=(q:Position)=>q.r*(1+q.r/q.l)
  const room=Math.min(82,start-6,peer?ox+(peer.l-peer.r)*k-6:Infinity)
  const bound=rpm*Math.PI/30*Math.max(reach(s),peer?reach(peer):0)
  const vLength=s.velocity*(limit('rpm')?room/bound:Math.min(.15,room/bound))
  const turn=(u:number,v:number)=>{
    const a=Math.atan2(cy-v,u-ox)
    return snapTurn((a<0?a+2*Math.PI:a)*cycle/(2*Math.PI))
  }
  return <g data-linkage="">
    <Txt x={8} y={top} align="start" w={w*.41} c={navy} bold text={`r ${num(r)} · L ${num(l)} mm`} id="dimensions"/>
    {!hide&&<Txt x={w*.575} y={top} w={w*.25} c={ochre} text={(zh?'杆压 ':'Rod ')+num(s.thrust,4)+' N'} id="thrust" size={16} bold/>}
    <Txt x={w-9} y={top} align="end" w={w*.25} c={blue} bold text={angleLabel} id="angle"/>
    <Bearings x={start-22} y={cy} w={end-start+44} uid={uid}/>
    <Wheel x={ox} y={cy} r={R+8} uid={uid} angle={deg}/>
    <Guide x={Math.max(1,ox-R-18)} u={w-8} y={cy} v={cy} color={muted} width={1}/>
    <Journal x={ox} y={cy} r={10}/>
    {!hide&&<g data-answer="">
      <g transform={`translate(${bx} ${cy})`} {...spot('block',zh?'只能沿导轨平移的滑块':'Slider constrained by the straight guide')}>
        <rect x={-20} y={-19.5} width={40} height={39} fill={paint(uid,'alloy')} stroke={navy} strokeWidth={2.2} rx={3}/>
        {[-1,1].map(side=><path key={side} d={`M-17 ${15*side}h34m-32 ${-3*side}h30`} stroke={teal} strokeWidth={1.8}/>)}
      </g>
      <g transform={`translate(${px} ${py}) rotate(${rodAngle})`} {...spot('rod',zh?'定长连杆 AB':'Rigid connecting rod AB')}>
        <rect x={0} y={-6.7} width={barLength} height={13.4} fill={paint(uid,'steel')} stroke={navy} strokeWidth={2.1}/>
        <path d={`M${barLength*.13} 0H${barLength*.87}`} stroke={navy} strokeOpacity=".48" strokeWidth={1.35}/>
        {[0,barLength].map(u=><circle key={u} cx={u} r={11.3} fill={paint(uid,'steel')} stroke={navy} strokeWidth={2.1}/>)}
      </g>
      <g {...spot('arm',(zh?'力臂 OH ':'Arm OH ')+num(Math.abs(arm))+' mm','line')}>
        <Guide x={footX} y={footY} u={bx} v={cy} color={ochre} width={1.7}/>
        {Math.abs(arm)*k>1&&<>
          <path d={`M${ox} ${cy}L${footX} ${footY}`} fill="none" stroke={paper} strokeWidth={5.5}/>
          <path d={`M${ox} ${cy}L${footX} ${footY}`} fill="none" stroke={ochre} strokeWidth={3}/>
          <circle cx={footX} cy={footY} r={3.3} fill={ochre}/>
          {Math.abs(arm)*k>14&&<path transform={`translate(${footX} ${footY}) rotate(${rodAngle}) scale(1 ${Math.sign(arm)})`}
            d="M0 7H7V0" fill="none" stroke={ochre} strokeWidth={1.6}/>}
        </>}
      </g>
      <Journal x={bx} y={cy} c={teal}/>
      {push>0&&<Arrow x1={bx+22+F} y1={cy} x2={bx+22} y2={cy} width={3.2} color={warm}/>}
      <g style={halo}>
        <Txt x={Math.min(w-42,bx+56)} y={cy-46} text={`${num(push)} N`} c={warm} bold w={78} size={16} id="push"/>
      </g>
      {dead&&<circle cx={ox} cy={cy} r={6} fill={paper} stroke={navy} strokeWidth={2} strokeDasharray="3 3"/>}
      {vLength!==0&&<g {...spot('velocity-vector',signed(s.velocity)+' mm/s','line')}>
        <Arrow x1={bx} y1={cy+43} x2={bx+vLength} y2={cy+43} color={teal} width={2.4}/>
      </g>}
      <Txt x={w-46} y={distanceY-4} w={84} c={blue} id="rpm" text={`${num(s.rpm)} rpm`} size={16} bold/>
      <Guide x={ox} y={cy+12} u={ox} v={distanceY} width={1.1} color={teal}/>
      <Guide x={bx} y={cy+37} u={bx} v={distanceY} width={1.1} color={teal}/>
      <Dimension x1={ox} x2={bx} y={distanceY} c={teal}/>
      <Txt x={w*.25} y={base} w={w*.48} c={teal} bold size={18} id="x" text={`x = ${num(x)} mm`}/>
      <Txt x={w*.75} y={base} w={w*.48} c={ochre} size={16} bold id="perpendicular"
        text={dead?(zh?'死点 · 力臂为零':'Dead center · d = 0'):(zh?'力臂 ':'Arm ')+num(Math.abs(arm),4)+' mm'}/>
      {edit&&<>
        <Grip x={bx} y={cy} c={teal} space={12}/>
        <Drag cx={bx} cy={cy} control="time" fixed r={Math.min(22,barLength*.42)}
          value={u=>snapTurn(crankTime(r,l,(u-ox)/k,deg>=180))} label={zh?'左右推滑块，保持当前半圈':'Slide the block on this half-turn'}/>
      </>}
    </g>}
    <Journal x={px} y={py} r={8} c={blue}/>
    <g style={halo}>
      <Txt x={ox-12} y={cy+(ay<0?-13:23)} w={22} text="O" c={navy} size={15} bold/>
    </g>
    {hide&&<Txt x={w*.55} y={base} w={w*.83} c={blue} text={zh?'滑块销在导轨的什么位置？':'Where will the slider pin land?'}/>}
    {edit&&<Drag cx={px} cy={py} control="time" fixed r={23} value={turn} label={zh?'绕 O 转动曲柄销':'Turn the crank pin around O'}/>}
  </g>
}

function Travel({s,props,hide,edit}:At){
  const {p,compact,zh,counterpart}=props,axisY=crankScale(p)
  const bScale=counterpart?crankScale(counterpart):axisY
  const base={...layout(props),left:compact?63:434,right:compact?378:620,top:compact?238:72,bottom:compact?334:217}
  const axis=axes(base,0,360,Math.min(axisY.min,bScale.min),Math.max(axisY.max,bScale.max))
  const {X,Y,l,r,u,b}=axis,px=X(s.deg),py=Y(s.x)
  const curve=poly(144,j=>[X(j*360),Y(crankPoint(s.r,s.l,j*cycle).x)])
  const m=useMark()
  return <g data-travel="">
    <Txt x={l-12} y={u-21} w={92} text="x (mm)" size={16} c={navy} bold/>
    <Txt x={r} y={u-21} align="end" w={r-l-36} c={hide?blue:muted} size={16} text={hide?(m?.choice?'x = ?':zh?'在 90° 标 x':'Mark x at 90°'):
      (s.deg===90||s.deg===270)?'x − L = '+signed(s.x-s.l)+' mm':(zh?'行程中点 ':'Midstroke ')+num(s.l)+' mm'}/>
    {[s.l+s.r,s.l,s.l-s.r].map((d,j)=><g key={j}>
      <Guide x={l} u={r} y={Y(d)} v={Y(d)} color={j===1?muted:faint} width={j===1?1.5:1}/>
      <Txt x={l-6} y={Y(d)+5} w={47} align="end" c={j===1?navy:muted} text={num(d)} size={15}/>
    </g>)}
    {[0,90,180,270,360].map((a,i)=><g key={a}>
      <Guide x={X(a)} u={X(a)} y={u} v={b} color={faint} dash={i%2===1}/>
      <Txt x={X(a)} y={b+21} text={a+'°'} c={s.deg===a?blue:muted} bold={s.deg===a} w={42} size={14.5}/>
      {edit&&<Tap x={X(a)} y={b+16} w={43} h={32} label={a+'°'} control="time" value={a/45}/>}
    </g>)}
    <Guide x={px} u={px} y={u} v={b} width={2} color={blue}/>
    {!hide&&<g data-answer="">
      <polyline fill="none" stroke={teal} strokeWidth={3} strokeLinejoin="round" points={curve}
        {...spot('curve',zh?'真实滑块位置':'Slider position','line')}/>
      <Guide x={l} y={py} u={px} v={py} color={teal}/>
      {(s.deg===90||s.deg===270)&&<path d={`M${px-9} ${Y(s.l)}h-6V${py}h6`} stroke={ochre} strokeWidth={1.9} fill="none"/>}
      <Pin x={px} y={py} id="position" word={num(s.x)+' mm'} r={6.2} color={teal}/>
      {edit&&<Drag control="time" cx={px} cy={py} r={16} fixed value={x=>snapTurn(axis.value(x)/45)}
        label={zh?'沿曲线拖到指定角度':'Slide along the position curve'}/>}
    </g>}
    <Prediction axis={axis} x={X(90)} value={s.x}/>
  </g>
}

export function SliderCrank(props:SceneProps){
  const {p,t,uid,zh,compact}=props,m=useMark(),hide=waitingForMark(m)
  const s=crank(p,hide?2:t),w=compact?400:640,h=compact?400:320
  if(!s)return <Threshold w={w} h={h} label={zh?'连杆能带着滑块转完一圈吗？':'Can the crank complete a regular turn?'}
    value={p.rod!} bound={p.radius!} now={`L = ${num(p.rod!)} mm · r = ${num(p.radius!)} mm`} goal="above"
    rule={zh?'竖直时要求 L > r 才能避开退化位置':'A regular vertical pose needs L > r'}
    adjust={zh?'加长连杆，或缩短曲柄':'Lengthen the rod or shorten the crank'}/>
  const at={s,props,hide,edit:!m&&!(props.paired&&!props.trying)}
  return <g>
    <Engraving uid={uid}/>
    <Linkage {...at}/>
    <Travel {...at}/>
    {!hide&&<g data-answer="">
      <Txt x={w*.25} y={h-12} w={w*.47} c={teal} text={`v = ${signed(s.velocity)} mm/s`} bold size={17} id="velocity"/>
      <Txt x={w*.75} y={h-12} w={w*.47} c={warm} text={`M = ${signed(s.torque)} N·m`} bold size={17} id="torque"/>
    </g>}
  </g>
}
