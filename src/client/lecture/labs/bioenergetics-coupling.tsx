import type { SceneProps } from './paper.js'
import { Arrow, Drag, Guide, Pin, PlaceOnAxis, Tag, blue, faint, ink, muted, paper, spot, teal, useMark, waitingForMark, warm } from './paper.js'
import { coupling, direction, signed } from '../../../model/lecture/labs/bioenergetics-transfer.js'
import { Phosphate, Print, Ticket, keyline, mix, navy, shade, shaft, slate, smooth, violet } from './bioenergetics-ink.js'

/** 只表示供体与受体的关系，糖的图标不代表结构式。 */
function Exchange({a,w,y,zh,id}:{a:ReturnType<typeof coupling>;w:number;y:number;zh:boolean;id:string}){
  const left=w*.22, right=w*.8
  const running=a.linked&&a.done&&a.net!==0, reverse=running&&a.net>0
  const q=running ? reverse?1-smooth(a.t-5):smooth(a.t-5) : 0
  const from=left+57,to=right-45
  const substrate=a.glucose?(zh?'葡萄糖':'Glucose'):'X'
  const product=a.glucose?'G6P':'X–P'
  const going=running&&(a.t>5&&a.t<6)
  const state=a.linked?(zh?'磷酸基转移':'Transfer'):(zh?'各自进行':'Separate')
  const x=mix(from,to,q)
  return <g transform={`translate(0 ${y})`}>
    <g {...spot('donor',q>0?'ADP':'ATP')}>
      <path d={`M${left-19} 0H${left+33}`} stroke={keyline} strokeWidth={4}/>
      <Ticket x={left-27} y={0} w={53} h={29} text={q>0?'ADP':'ATP'} fill={q>0?slate:'#ffd05f'} id={id}/>
      <Phosphate x={left+10} y={0}/><Phosphate x={left+33} y={0}/>
    </g>
    <g {...spot('substrate',q===1?product:substrate)}>
      <path transform={`translate(${right} 0)`} d="M-23 -8Q-25 -13 -14 -18L-4 -22Q2 -25 9 -20L21 -14Q25 -11 23 -3L21 10Q19 15 11 18L0 22Q-6 23 -13 17L-22 11Q-25 8 -23 -8Z" fill={violet} stroke={navy} strokeWidth={2.5}/>
      <path transform={`translate(${right} 0)`} d="M-22 8Q6 14 22 -11L20 10Q19 15 1 21Q-4 23 -22 8Z" fill={shade(id)}/>
      <path d={`M${right-17} -8q0 -4 14 -9`} stroke="#fff" strokeWidth={3} fill="none"/>
      {q===1&&<path d={`M${to+7} 0H${right-21}`} stroke={keyline} strokeWidth={3}/>}
      <Tag x={right} y={43} size={16} strong>{q===1?product:substrate}</Tag>
    </g>
    {a.linked?<g>
      {!a.done&&<Guide x={from+15} y={0} u={to-12} v={0} color={muted} width={1.6}/>}
      {!going&&running&&<Arrow x1={reverse?to-12:from+15} x2={reverse?from+15:to-12} y1={0} y2={0} width={2.4} color={keyline} dashed/>}
      {a.done&&a.net===0&&<Tag x={(from+to)/2} y={6} strong size={24}>⇌</Tag>}
    </g>:<Guide x={(from+to)/2} y={-17} u={(from+to)/2} v={17} color={muted} width={2.4}/>}
    <Tag x={left} y={43} color={muted} size={16}>{a.glucose?'ΔG°′':'ΔG'}</Tag>
    <Tag x={w*.5} y={43} size={16} color={muted}>{state}</Tag>
    <g {...spot('transferred',zh?'ATP 的末端磷酸基':'Terminal phosphoryl group')}>
      <Phosphate x={x} y={-Math.sin(Math.PI*q)*20}/>
    </g>
  </g>
}

export function Coupling({p,t,uid,zh,compact,pairHeight,focus}:SceneProps){
  const mark=useMark(),wait=waitingForMark(mark)
  const a=coupling(p,wait?0:t)
  const w=compact?400:640,h=pairHeight??(compact?400:320)
  const first=h*.4,second=h*.59,last=h*.79,zero=w/2,unit=(w-70)/160
  const X=(v:number)=>zero+v*unit
  const flow=wait?0:smooth((a.t-2.6)/1.4)
  const start=a.linked?a.cost*flow:0
  const show= a.done && !wait
  const result=a.slope===0?ink:a.slope<0?teal:warm
  const pos=X(mark?.value??0)
  const size=compact?16:17
  const row=(key:string,label:string,y:number,v:string,hue:string)=><g {...spot(key,label+' '+v)}>
    <Tag x={18} y={y-17} anchor="start" size={size} color={focus===key?hue:ink} strong>{label}</Tag>
    <Tag x={w-18} y={y-17} anchor="end" size={compact&&v.length>22?13.6:size} color={hue} strong>{v}</Tag>
    <Guide x={X(-80)} y={y} u={X(80)} v={y} color={faint} dash={false}/>
  </g>
  const input=(key:string,v:number,y:number,offset:number,hue:string)=>
    <g>
      <path d={`M${X(offset)} ${y-5}v10`} stroke={hue} strokeWidth={2}/>
      <Arrow x1={X(offset)} y1={y} x2={X(offset+v)} y2={y} color={hue} width={focus===key?6:4}/>
      <Pin x={X(offset+v)} y={y} id={key+'-tip'} word={signed(v)+' kJ/mol'} color={hue} r={5.2} outline/>
      {!wait&&<Drag cx={X(offset+v)} cy={y} control={key} fixed r={25} value={x=>(x-zero)/unit-offset} at={a.t<4?'keep':'end'}/>}
    </g>
  return <g data-energy="coupling">
    <Print id={uid}/>
    <Exchange a={a} w={w} y={h*.125} zh={zh} id={uid}/>
    <path d={`M${zero} ${first-8}V${last+10}`} stroke={muted} strokeWidth={1.5} strokeDasharray="3 5"/>
    {row('cost',zh?'磷酸化':'Phosphorylation',first,signed(a.cost)+' kJ/mol',blue)}
    {row('hydrolysis',zh?'ATP 水解':'ATP hydrolysis',second,signed(a.hydrolysis)+' kJ/mol',shaft)}
    {row('net',a.linked?(zh?'偶联后':'Coupled'):(zh?'只看目标':'Target alone'),last,show?signed(a.net)+' kJ/mol':'?',show?result:muted)}
    {a.linked&&flow>0&&<g opacity={flow}>
      <Guide x={X(a.cost)} y={first+6} u={X(a.cost)} v={second-5} color={blue}/>
      {show&&<Guide x={X(a.net)} y={second+6} u={X(a.net)} v={last-5} color={result}/>}
    </g>}
    {input('cost',a.cost,first,0,blue)}
    {input('hydrolysis',a.hydrolysis,second,start,shaft)}
    {show&&<g data-result={signed(a.net)}>
      <Arrow x1={zero} y1={last} x2={X(a.net)} y2={last} width={5} color={result}/>
      <circle data-answer="" cx={X(a.net)} cy={last} r={5} stroke={paper} strokeWidth={2} fill={result}/>
    </g>}
    {[-80,-40,0,40,80].map(n=><g key={n}>
      <path d={`M${X(n)} ${last+4}v5`} stroke={muted} strokeWidth={1.4}/>
      <Tag x={X(n)} y={last+26} color={muted} size={15}>{signed(n)}</Tag>
    </g>)}
    {mark&&!mark.choice&&(mark.set||mark.value!==undefined)&&<g data-mark="">
      <Guide x={pos} y={last-15} u={pos} v={last+12} width={2.8} color={warm}/>
      <path d={`M${pos-6} ${last-18}h12l-6 8Z`} fill={warm}/>
    </g>}
    <Tag x={zero} y={h-9} size={compact?16:18} color={show?result:muted} strong>
      {show?direction(a.net,zh):wait&&!mark?.choice?(zh?'在下方刻度上标出你的预测':'Mark your prediction on the lower scale'):
        a.t<3?(zh?'向右为正，向左为负':'Positive to the right · negative to the left'):a.linked?(zh?'平移箭头，长度不变':'Shift without changing length'):(zh?'两支箭头各从零出发':'Both arrows start at zero')}</Tag>
    <PlaceOnAxis x={12} y={last-29} width={w-24} height={60} zero={zero} unit={unit}/>
  </g>
}
