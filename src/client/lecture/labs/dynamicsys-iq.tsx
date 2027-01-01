import {iqAt,points,project,receive,symbolClock,symbolTime,voltage,type IQ,type SymbolState} from '../../../model/lecture/labs/dynamicsys-iq.js'
import {Arrow,Drag,Guide,Pin,Tag,blue,faint,muted,paper,seq,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {navy} from './devices-paper.js'
import {Label,Options,Scale} from './step-paper.js'
import {num} from './dynamicsys-paper.js'

type Board={scene:SceneProps;s:SymbolState;hide:boolean}
const origin=107,step=27
const X=(i:number)=>origin+i*step,Y=(q:number)=>origin-q*step
const path=(z:number,at:(v:number)=>string)=>{
  const count=Math.max(1,Math.ceil(z*120))
  return seq(count+1).map(j=>at(j===count?z:j*z/count)).join(' ')
}
function Plane({scene,s,hide}:Board){
  const {zh,trying}=scene,{estimate:v,sent}=s,d=hide?undefined:s.decision
  const x=X(v.i),y=Y(v.q)
  const locus=path(s.z,t=>{
    const a=project(s.received,t)
    return `${X(a.i)},${Y(a.q)}`
  })
  return <g>
    {d&&d.candidates.map(pt=><rect key={pt.k} x={pt.i>0?origin:14} y={pt.q>0?14:origin} width={93} height={93} rx={4}
      fill={teal} fillOpacity={pt===d.chosen?.12:.045}/>)}
    {[-1,1].map(a=><g key={a}>
      <Guide x={X(a)} y={22} u={X(a)} v={192} color={faint}/>
      <Guide x={18} y={Y(a)} u={196} v={Y(a)} color={faint}/>
    </g>)}
    <Arrow x1={8} y1={origin} x2={200} y2={origin} color={navy} width={1.8}/>
    <Arrow x1={origin} y1={200} x2={origin} y2={6} color={navy} width={1.8}/>
    <Tag x={211} y={113} color={navy} size={18} strong>I</Tag>
    <Tag x={126} y={19} color={navy} size={18} strong>Q</Tag>
    {!hide&&<g data-result="">
      <Guide x={origin} y={y} u={x} v={y} color={warm}/>
      <Guide x={x} y={origin} u={x} v={y} color={warm}/>
      <polyline points={locus} fill="none" stroke={warm} strokeWidth={2.2} {...spot('locus',zh?'两路累计投影':'Running I and Q projections','line')}/>
      {d&&d.candidates.map(pt=><path key={pt.k} d={`M${x} ${y}L${X(pt.i)} ${Y(pt.q)}`}
        stroke={teal} strokeWidth={2.2} strokeDasharray={pt===d.chosen?undefined:'3 3'}/>)}
    </g>}
    {points.map(pt=>{
      const tx=pt===sent,on=pt===d?.chosen,near=!!d?.candidates.includes(pt)
      return <g key={pt.k} {...spot('ideal'+pt.k,`${pt.bits} · (${num(pt.i)}, ${num(pt.q)}) V`)}>
        <Tag x={pt.i>0?188:26} y={pt.q>0?18:211} color={near?teal:tx?blue:muted} size={18} strong={tx||near}>{pt.bits}</Tag>
        {near&&<circle cx={X(pt.i)} cy={Y(pt.q)} r={13} stroke={teal} strokeWidth={on?3:2.2} strokeDasharray={on?undefined:'4 3'} fill="none"/>}
        {tx?<rect x={X(pt.i)-7.5} y={Y(pt.q)-7.5} width={15} height={15} rx={1} stroke={blue} fill={paper} strokeWidth={3}/>:
          <circle cx={X(pt.i)} cy={Y(pt.q)} r={5.5} fill={near?teal:navy} stroke={paper} strokeWidth={1.8}/>}
      </g>
    })}
    {!hide&&<g data-result="">
      <Pin id="received" word={`(${num(v.i,6)}, ${num(v.q,6)}) V`} x={x} y={y} color={warm} r={6}/>
      {d&&trying&&<Drag cx={x} cy={y} r={23} control="di" fixed at="end"
        label={zh?'接收点，左右改 I，上下改 Q':'Receive point. Left and right adjust I, up and down adjust Q'}
        value={px=>(px-origin)/step-sent.i} vertical={{control:'dq',value:(_,py)=>(origin-py)/step-sent.q}}/>}
    </g>}
  </g>
}

function Readout({scene,s,hide}:Board){
  const {trying,zh,p}=scene,d=hide?undefined:s.decision
  const tx=s.sent,est=s.estimate
  const changed=!d||!d.errors?(zh?'两位都保留':'Both bits kept'):d.errors===2?(zh?'两位都改变':'Both bits changed'):
    zh?`只改变 ${d.changes[0]?'I':'Q'} 位`:`${d.changes[0]?'I':'Q'} bit changed`
  const status=hide?(zh?'末端再判':'Decide at the end'):!d?(zh?'还在积分':'Integrating…'):
    d.candidates.length===1?changed:
      (zh?`${d.candidates.length} 点等距，平局位取 0`:`${d.candidates.length} tied · use bit 0`)
  const pending=!hide&&!d
  const out=d?String(d.errors):'?'
  const progress=Math.min(99,Math.floor(s.z*100))
  const result=pending?(zh?`已收 ${progress}%`:`${progress}% received`):(zh?`错 ${out} 位`:`${out} bit error${out==='1'?'':'s'}`)
  const decision=pending?(zh?'待判决':'Pending'):`${zh?'判为':'Decode'} ${d?.chosen.bits??'?'}`
  return <g>
    <rect x={235} y={10} width={13} height={13} rx={1} stroke={blue} fill={paper} strokeWidth={2.8}/>
    <Label x={318} y={23} width={134} tone={blue} text={`${zh?'发送':'Send'} ${tx.bits}`} size={20} id="sent" strong/>
    {trying?<Options x={224} y={47} w={172} items={points.map(pt=>pt.bits)} control="symbol" selected={p.symbol!}/>:
      <Label x={308} y={49} width={171} tone={blue} size={17} text={`(I, Q) = (${num(tx.i)}, ${num(tx.q)}) V`} id="txIQ"/>}
    <circle cx={242} cy={74} r={6} fill={warm}/>
    <Label x={319} y={80} width={138} tone={warm} text={zh?'累计投影':'Projections'} size={18} strong/>
    {([['I',est.i],['Q',est.q]] as const).map(([axis,value],i)=>
      <Label key={axis} x={309} y={103+22*i} width={164} size={18} text={`${axis}(t) = ${hide?'?':num(value)} V`} id={'projection'+axis} tone={navy}/>)}
    <circle cx={241} cy={148} r={8} fill="none" stroke={teal} strokeWidth={2.6}/>
    <Label x={321} y={155} width={140} tone={teal} text={decision} size={19} strong id="bits"/>
    <Label x={309} y={180} width={174} tone={muted} size={16} text={status} id="nearest"/>
    <Label x={309} y={205} width={174} tone={navy} size={19} strong id="output" text={result}/>
  </g>
}

function Waves({scene,s,hide}:Board){
  const {compact,trying,zh,counterpart}=scene
  const l=compact?42:427,r=compact?376:617
  const tx=compact?260:92,rx=compact?302:190
  const X=(z:number)=>l+z*(r-l)
  const amp=(v:IQ)=>Math.hypot(v.i,v.q)
  const peak=hide?Math.SQRT2:Math.max(Math.SQRT2,amp(s.received),counterpart?amp(receive(counterpart).received):0)
  const scale=(compact?17:31)/peak
  const graph=(iq:IQ,y:number,z:number)=>path(z,f=>`${X(f)},${y-scale*voltage(iq,f)}`)
  const z=hide?1:s.z,time=symbolClock(z)
  const top=compact?239:54,down=compact?320:224
  return <g>
    <Label x={compact?68:520} y={compact?231:21} width={compact?130:204} size={17} tone={navy} text={time} id="symbolTime" strong/>
    {[0,.25,.5,.75,1].map(f=><g key={f}>
      <Guide x={X(f)} y={top} u={X(f)} v={down} color={faint}/>
      <Tag x={X(f)} y={down+(compact?20:23)} size={16} color={muted}>{f===1?'1 ms':f}</Tag>
    </g>)}
    <Guide x={X(z)} u={X(z)} y={top} v={compact?down:126} color={navy} dash={false}/>
    {!compact&&<Guide x={X(z)} u={X(z)} y={151} v={down} color={navy} dash={false}/>}
    {([['s',s.sent,tx,s.tx,blue],['r',s.received,rx,s.rx,warm]] as const).map(([id,iq,y,v,color],index)=>
      <g key={id}>
        <Guide x={l} u={r} y={y} v={y} color={muted} dash={false}/>
        <Tag x={l-20} y={y+6} size={16} color={color} strong>{index?(zh?'收':'Rx'):(zh?'发':'Tx')}</Tag>
        <Label x={compact?198+index*132:520} y={compact?231:47+index*97} width={compact?128:210} tone={color} size={17}
          text={`${id}(t) = ${hide?(index?'?':num(s.sent.i)):num(v)} V`} id={id+'Now'}/>
        {!index&&<polyline points={graph(iq,y,1)} stroke={color} strokeOpacity={hide?1:.24} strokeWidth={2} fill="none" {...spot('carrier','s(t)','line')}/>}
        {hide?index?<Tag x={(l+r)/2} y={y+6} color={warm} size={20} strong>?</Tag>:null:
          <g data-result="">
            <polyline points={graph(iq,y,z)} stroke={color} strokeWidth={2.5} fill="none" {...spot(id+'Trace',id+'(t)','line')}/>
            <Pin x={X(z)} y={y-v*scale} id={id+'Point'} color={color} r={4.2} word={`${id}(t) = ${num(v,6)} V`}/>
          </g>}
      </g>)}
    {trying&&<g>
      <circle cx={X(z)} cy={rx-s.rx*scale} r={7} fill="none" stroke={warm} strokeWidth={2}/>
      <Drag cx={X(z)} cy={rx-s.rx*scale} r={21} fixed control="time" label={zh?'沿符号移动积分上限':'Move the integration limit'} value={x=>(x-l)*symbolTime/(r-l)}/>
    </g>}
  </g>
}
function Outcome({scene,s,hide}:Board){
  const {compact,zh}=scene,mark=useMark(),w=compact?400:640,d=s.decision
  const y=compact?368:280
  if(mark)return <g>
    <Label x={compact?59:145} y={y+10} width={compact?110:212} tone={navy} text={zh?'误比特数':'Bit errors'} size={18} strong/>
    <g transform={compact?'translate(104 0)':'translate(206 0)'}>
      <Scale w={compact?288:350} y={y} n={3} start={0} answer={!hide&&mark.phase==='done'&&d?d.errors:-1}/>
    </g>
  </g>
  if(!d)return <g>
    <Guide x={42} u={w-42} y={y-9} v={y-9} color={faint} width={4} dash={false}/>
    <Guide x={42} u={42+(w-84)*s.z} y={y-9} v={y-9} color={warm} width={4} dash={false}/>
    <Label x={w/2} y={y+17} width={w-12} text={zh?'积满 1 ms，再选最近的星座点':'Integrate for 1 ms, then pick the nearest point'} size={17} tone={navy}/>
  </g>
  return <g>
    <Label x={w*.17} y={y+12} width={w*.3} size={17} tone={navy} text={zh?'逐位核对':'Check bits'}/>
    {['I','Q'].map((key,i)=><Label key={key} x={w*(.49+.34*i)} y={y+12} width={w*.31} size={20} strong id={key+'Bit'}
      tone={d.changes[i]?warm:teal} text={`${key}  ${s.sent.bits[i]} → ${d.chosen.bits[i]}`}/>)}
  </g>
}

export function IQDecision(scene:SceneProps){
  const hide=waitingForMark(useMark()),s=iqAt(scene.p,hide?0:scene.t),board={scene,s,hide}
  return <g>
    <g transform={scene.compact?undefined:'translate(0 18)'}><Plane {...board}/><Readout {...board}/></g>
    <Waves {...board}/>
    <Outcome {...board}/>
  </g>
}
