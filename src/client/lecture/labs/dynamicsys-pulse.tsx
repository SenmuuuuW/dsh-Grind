import {pulseAt,pulseBound,pulseEnd,pulseGraph,type Pulse} from '../../../model/lecture/labs/dynamicsys-pulse.js'
import {Drag,Guide,Pin,Tag,blue,faint,muted,paper,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {navy} from './devices-paper.js'
import {Label,Tap} from './step-paper.js'
import {num,TimeGrip,VerticalMark} from './dynamicsys-paper.js'

type Board={scene:SceneProps;s:Pulse;hide:boolean;end:number}
const pos=teal,neg=warm
const second=(t:number)=>`${num(t)} s`
const move=(v:number)=>Math.round(v*100)/100
function Handle({x,y,k,value}:{x:number;y:number;k:string;value:(px:number)=>number}){
  return <g>
    <circle cx={x} cy={y} r={6.5} stroke={blue} strokeWidth={2.5} fill={paper}/>
    <Drag cx={x} cy={y} r={20} control={k} fixed value={value}/>
  </g>
}
function Original({scene}:{scene:SceneProps}){
  const {p,trying}=scene,d=p.span!,b=p.beta!,X=(t:number)=>129+t*58,mid=30,up=mid-18,down=mid+18*b
  const outside=b>0&&d*58<18+10*num(b).length
  const mark=outside?X(2*d)+52:X(1.5*d)
  return <g {...spot('original',`h(τ) · d = ${second(d)} · β = ${num(b)}`)}>
    <Label x={54} y={22} width={99} size={18} strong text="h(τ)  s⁻¹" tone={navy}/>
    <Label x={54} y={48} width={104} size={17} text={`d = ${second(d)}`} tone={blue}/>
    <Guide x={114} u={382} y={mid} v={mid} color={muted} dash={false}/>
    <rect x={X(0)} y={up} width={d*58} height={mid-up} fill={pos} fillOpacity={.15}/>
    <rect x={X(d)} y={mid} width={d*58} height={down-mid} fill={neg} fillOpacity={.15}/>
    <path d={`M${X(0)} ${mid}V${up}H${X(d)}V${mid}`} stroke={pos} strokeWidth={2.4} fill="none"/>
    {!!b&&<path d={`M${X(d)} ${mid}V${down}H${X(2*d)}V${mid}`} stroke={neg} strokeWidth={2.4} fill="none"/>}
    <Tag x={X(0)} y={50} color={muted} size={16}>0</Tag>
    <Tag x={X(d/2)} y={26} color={pos} size={16} strong>+1</Tag>
    {outside&&<Guide x={X(2*d)} u={X(2*d)+16} y={down} v={down} color={neg} width={1.5}/>}
    <Label x={mark} y={outside?Math.max(46,down+1):b<.85?down+16:(mid+down)/2+5} width={82} tone={neg} size={16} strong text={b?'−'+num(b):'0'}/>
    <Tag x={383} y={22} size={18} color={muted}>τ</Tag>
    {trying&&<Handle k="span" x={X(d)} y={mid} value={x=>(x-129)/58}/>}
  </g>
}
function Gap({scene,s,hide,end}:Board){
  const {p,counterpart,zh,trying,uid}=scene,a=p.width!,b=p.beta!
  const start=-2*Math.max(p.span!,counterpart?.span??0)
  const dx=354/(end-start),X=(u:number)=>22+(u-start)*dx
  const base=164,positive=base-29,negative=base+29*b
  const grain=uid+'-pulse'
  const ticks=Array.from({length:13},(_,i)=>i-4).filter(v=>v>=start&&v<=end&&(dx>=39||v%2===0))
  return <g>
    <defs>
      {['plus','minus'].map((key,i)=><pattern key={key} id={grain+key} patternUnits="userSpaceOnUse" width={6} height={6} patternTransform={`rotate(${i?38:-38})`}>
        <path d="M0 0V6" stroke={i?neg:pos} strokeWidth={2.6}/>
      </pattern>)}
    </defs>
    <Label x={62} y={78} width={116} text="x(τ)  V" size={17} strong tone={blue}/>
    <Label x={185} y={78} width={116} text={`a = ${second(a)}`} size={17} tone={blue} strong id="windowWidth"/>
    <Label x={320} y={78} width={138} text={`t = ${second(s.t)}`} size={19} tone={navy} id="time" strong/>
    {ticks.map(v=><g key={v}>
      <Guide x={X(v)} y={106} u={X(v)} v={208} color={faint}/>
      <Tag x={X(v)} y={225} size={16} color={muted}>{num(v)}</Tag>
    </g>)}
    <g {...spot('pulse',`x(τ) = 1 V · 0 ≤ τ < ${second(a)}`)}>
      <rect x={X(0)} y={89} width={a*dx} height={119} fill={blue} fillOpacity={.075}/>
      <rect x={X(0)} y={89} width={a*dx} height={17} fill={blue} fillOpacity={.15}/>
      <Guide x={14} u={386} y={106} v={106} color={muted} dash={false}/>
      <path d={`M14 106H${X(0)}V89H${X(a)}V106H386`} stroke={blue} strokeWidth={2.6} fill="none"/>
      <Tag x={X(a/2)} y={103} size={16} color={blue} strong>1</Tag>
      {[0,a].map(edge=><Guide key={edge} x={X(edge)} u={X(edge)} y={106} v={209} color={blue} width={1.8}/>)}
      {trying&&<Handle x={X(a)} y={89} k="width" value={x=>(x-X(0))/dx}/>}
    </g>
    <Tag x={59} y={128} size={18} color={navy} strong>h(t−τ)</Tag>
    <Tag x={355} y={128} size={16} color={muted}>τ (s)</Tag>
    <Guide x={14} u={386} y={base} v={base} color={muted} dash={false}/>
    {hide?<Tag x={200} y={171} color={muted} size={24} strong>?</Tag>:<g data-result="">
      {(['positive','negative'] as const).map((part,i)=>{
        const {from,to,start:lo,end:hi,length}=s[part]
        const height=i?negative:positive,color=i?neg:pos,id=i?'minus':'plus'
        const top=Math.min(base,height),h=Math.abs(height-base)
        if(!h)return null
        return <g key={part}>
          <rect x={X(from)} y={top} width={X(to)-X(from)} height={h} fill={color} fillOpacity={.07}/>
          {hi>lo&&<g {...spot(id+'Area',`${second(length)} · ${num(i?s.minus:s.plus)} V`)}>
            <rect x={X(lo)} y={top} width={X(hi)-X(lo)} height={h} fill={color} fillOpacity={.19}/>
            <rect x={X(lo)} y={top} width={X(hi)-X(lo)} height={h} fill={`url(#${grain+id})`}/>
          </g>}
          <path d={`M${X(from)} ${base}V${height}H${X(to)}V${base}`} stroke={color} strokeWidth={2.7} fill="none" {...spot(id+'Lobe',`h(t−τ) = ${i?num(-b):'+1'} s⁻¹`,'line')}/>
          {h>=18&&<Tag x={X((from+to)/2)} y={top+h/2+6} size={19} color={color} strong>{i?'−':'+'}</Tag>}
        </g>
      })}
      <Pin x={X(s.t)} y={base} id="front" word={`τ = t = ${second(s.t)}`} color={navy} r={4.4}/>
      {trying&&<TimeGrip x={X(s.t)} y={base} label={zh?'移动反折后的 h':'Shift the reversed impulse response'} read={x=>move((x-X(0))/dx)}/>}
    </g>}
    <Label x={101} y={250} width={189} tone={pos} size={17} strong id="positive"
      text={(zh?'正贡献  ':'Positive  ')+(hide?'?':(s.plus?'+':'')+num(s.plus)+' V')}/>
    <Label x={295} y={250} width={193} tone={neg} size={17} strong id="negative"
      text={(zh?'负贡献  ':'Negative  ')+(hide?'?':num(s.minus)+' V')}/>
  </g>
}

function Result({scene,s,hide,end}:Board){
  const {p,zh,compact,trying,counterpart}=scene
  const bound=Math.max(pulseBound(p),counterpart?pulseBound(counterpart):0)
  const l=compact?52:448,r=compact?376:620,z=compact?331:151,height=compact?36:85
  const X=(v:number)=>l+v*(r-l)/end,Y=(v:number)=>z-v*height/bound
  const px=X(p.probe!),top=z-height,down=z+height
  const step=Math.max(1,Math.ceil(48*end/(r-l)))
  const times=[...Array.from({length:Math.ceil(end/step)},(_,i)=>i*step).filter(v=>X(end)-X(v)>48),end]
  const linkX=compact?75:516,linkY=compact?277:303
  const path=pulseGraph(p,s.t).map(({t,y})=>`${X(t)},${Y(y)}`).join(' ')
  return <g>
    <Label x={linkX} y={linkY} width={compact?142:205} size={16} tone={blue} id="probe"
      text={`${trying?(zh?'定位':'Go to'):(zh?'观察':'Probe')} ${second(p.probe!)}`}/>
    {trying&&<Tap x={linkX} y={linkY-6} h={32} w={136} control="time" at="keep" value={p.probe!} label={`${zh?'定位':'Go to'} ${second(p.probe!)}`}/>}
    <Label x={compact?267:518} y={compact?277:31} width={compact?225:207} size={20} strong tone={navy} id="output" text={`y(t) = ${hide?'?':num(s.y)} V`}/>
    {times.map(v=><g key={v}>
      <Guide x={X(v)} u={X(v)} y={top} v={down} color={faint}/>
      <Tag x={v===end?Math.min(X(v),compact?374:614):X(v)} y={down+25} size={16} color={muted}>{num(v)}</Tag>
    </g>)}
    <Tag x={l-26} y={down+25} size={16} color={muted}>t (s)</Tag>
    {[-bound,0,bound].map(v=><g key={v}>
      <Label x={l-26} y={Y(v)+5} width={45} text={num(v)} tone={muted} size={16}/>
      <Guide x={l} u={r} y={Y(v)} v={Y(v)} color={v?faint:muted} dash={v!==0}/>
    </g>)}
    <Guide x={px} u={px} y={top-3} v={down+2} color={blue} width={2}/>
    {!hide&&<g data-result="">
      <polyline points={path} stroke={navy} strokeWidth={3.2} fill="none" {...spot('trace','y(t)','line')}/>
      <Guide x={X(s.t)} y={z} u={X(s.t)} v={Y(s.y)} color={s.y<0?neg:pos} width={2.4} dash={false}/>
      <Pin x={X(s.t)} y={Y(s.y)} color={s.y<0?neg:pos} id="current" word={`y(${num(s.t)}) = ${num(s.y)} V`}/>
    </g>}
    <VerticalMark x={px} left={l} right={r} top={top} bottom={down} Y={Y} answer={pulseAt(p,p.probe!).y}/>
  </g>
}

export function PulseConv(scene:SceneProps){
  const {p,t,compact,counterpart}=scene,hide=waitingForMark(useMark())
  const s=pulseAt(p,hide?p.probe!:t),end=Math.max(pulseEnd(p),counterpart?pulseEnd(counterpart):0)
  const board={scene,s,hide,end}
  return <g>
    <g transform={compact?undefined:'translate(0 29)'}><Original scene={scene}/><Gap {...board}/></g>
    {!compact&&<Guide x={396} u={396} y={12} v={304} color={faint} dash={false}/>}
    <Result {...board}/>
  </g>
}
