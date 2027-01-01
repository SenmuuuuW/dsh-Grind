import {trainPlan,trainAt,milliseconds,type Packet} from '../../../model/lecture/labs/sysarch-packets.js'
import {niceTop,digits} from '../../../model/lecture/physics/controls.js'
import {Drag,teal,blue,ink,warm,paper,muted,seq,spot,type SceneProps} from './paper.js'
import {navy,line,tint,Pointer} from './c01-ink.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {GuessRail,useSheet} from './sysarch-sheet.js'

type Train=ReturnType<typeof trainAt>
type X=(t:number)=>number
const paint=[blue,teal,warm,navy,'var(--lab-ochre)','var(--lab-green)']

// 线宽表明占用的发送时间。左边界是首比特，右边界是尾比特。两者都经过同一段传播时间。
function Band({packet:b,from,to,y,z,X,time,hop,uid,zh}:{
  packet:Packet;from:[number,number];to:[number,number];y:number;z:number;X:X;time:number;hop:number;uid:string;zh:boolean
}){
  if(time<=from[0])return null
  const [x1,x2]=from.map(X) as [number,number],[u1,u2]=to.map(X) as [number,number]
  const c=paint[b.id-1]!,id=uid+'link'+hop+'p'+b.id
  const points=`${x1},${y} ${u1},${z} ${u2},${z} ${x2},${y}`
  const mid=(y+z)/2,start=(x1+u1)/2,end=(x2+u2)/2
  const width=end-start,canLabel=width>=19&&X(time)>(start+end)/2+10
  const travel=to[0]-from[0],pos=(t:number)=>Math.max(0,Math.min(1,(time-t)/travel))
  const here=travel>0&&time<to[1]&&time>from[0]
  const word=zh?`第 ${hop} 跳 · 第 ${b.id} 包`:`Link ${hop} · Packet ${b.id}`
  return <g {...spot(`hop${hop}p${b.id}`,word)}>
    <defs><pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform={`rotate(${b.id%2?32:-28})`}>
      {b.id%3===0?<circle cx={2} cy={2} r={1.25} fill={c}/>:<path d="M1 0V7" stroke={c} strokeWidth={1.2}/>}
    </pattern></defs>
    <polygon points={points} fill={tint(c,15)}/>
    <polygon points={points} fill={`url(#${id})`} opacity=".28"/>
    <path d={`M${x1} ${y}L${u1} ${z}H${u2}M${x1} ${y}H${x2}`} fill="none" stroke={c} strokeWidth={2.2}/>
    <path d={`M${x2} ${y}L${u2} ${z}`} stroke={c} strokeWidth={2.1} strokeDasharray="3 3"/>
    {canLabel&&<Txt x={(start+end)/2} y={mid+5} w={width-4} text={String(b.id)} size={16} bold c={c}/>}
    {here&&<path d={`M${X(time)} ${y+(z-y)*pos(from[1])}V${y+(z-y)*pos(from[0])}`}
      fill="none" strokeWidth={5.2} stroke={c} strokeLinecap="butt"/>}
  </g>
}

// 高速入口有时在整段时间轴上占不到一个像素。主图保留线性刻度，只在
// 第一跳已经结束的空白区另画一把注明范围的尺子，不移动路由器的收齐时刻。
function Burst({a,y,left,right,X,zh,locked}:{
  a:Train;y:number;left:number;right:number;X:X;zh:boolean;locked:boolean
}){
  const x=Math.max(X(a.last.full)+24,left+(right-left)*.28),span=right-x
  if(X(a.inMs)-left>=4||span<185)return null
  const width=(span-15)/a.packets.length
  const title=zh?'源端连续发送 · 放大':'Source burst · zoom'
  return <g {...spot('burst',title+' · 0–'+milliseconds(a.last.sent))}>
    <rect x={x} y={y+3} width={span} height={55} rx={5} fill={paper} stroke={line} strokeWidth={1.5}/>
    <Txt x={x+span/2} y={y+18} w={span-10} c={navy} size={15} bold text={title}/>
    {a.packets.map((b,i)=>{
      const l=x+7+i*width,c=paint[i]!
      const fraction=Math.max(0,Math.min(1,(a.time-b.start)/(b.sent-b.start)))
      return <g key={i}>
        <rect x={l} y={y+22} width={width} height={18} fill="none" stroke={c} strokeWidth={1.5}/>
        <rect x={l} y={y+22} width={width*fraction} height={18} fill={tint(c,26)}/>
        <Txt x={l+width/2} y={y+36} w={width-3} c={fraction?c:muted} text={String(b.id)} size={15} bold/>
        {!locked&&<Tap x={l+width/2} y={y+31} w={width} h={25} control="time" value={b.sent}
          label={zh?`源端发完第 ${b.id} 包`:`Source finishes packet ${b.id}`}/>}
      </g>
    })}
    <Txt x={x+7} y={y+55} align="start" w={26} text="0" size={14} c={muted}/>
    <Txt x={right-7} y={y+55} align="end" w={span-44} text={milliseconds(a.last.sent)} size={14} c={muted}/>
  </g>
}

function Queue({a,y,z,X,zh}:{a:Train;y:number;z:number;X:X;zh:boolean}){
  return <g>{a.packets.map((b,i)=>{
    if(a.time<b.full)return null
    const color=paint[i]!,start=X(b.full),now=X(Math.min(a.time,b.send))
    // 越早到的分组占用越靠近出口的线，避免相邻等待段交叉。
    const lane=z-(i+1)*(z-y)/(a.packets.length+1)
    const word=zh?`第 ${b.id} 包已等 ${milliseconds(Math.min(b.wait,a.time-b.full))}`:
      `Packet ${b.id} waited ${milliseconds(Math.min(b.wait,a.time-b.full))}`
    return <g key={i} {...spot('wait'+b.id,word)}>
      <circle cx={start} cy={y} r={3.8} fill={color} stroke={paper} strokeWidth={1.3}/>
      <path d={`M${start} ${y}V${lane}`} stroke={color} strokeWidth={1.8}/>
      {b.wait>0&&<>
        <path d={`M${start} ${lane}H${now}`} stroke={color} strokeOpacity=".2" strokeWidth={6}/>
        <path d={`M${start} ${lane}H${now}`} stroke={color} strokeDasharray="3 3" strokeWidth={2.4}/>
      </>}
      {a.time>=b.send?<Pointer x={now} y={lane} u={now} v={z-2} tone={color} width={2.2} head={6}/>:
        <circle cx={now} cy={lane} r={4.2} fill={paper} stroke={color} strokeWidth={2.2}/>}
    </g>
  })}</g>
}

function Header({w,a,zh,locked}:{w:number;a:Train;zh:boolean;locked:boolean}){
  const small=w===400,dx=small?40:34,y=small?49:20
  const serving=a.serving?.id
  const items=[zh?`排队 ${a.waiting.length}`:`Queue ${a.waiting.length}`,serving?zh?`转发 #${serving}`:`TX #${serving}`:zh?'出口空闲':'TX idle',
    (zh?'送达 ':'At D ')+a.delivered+'/'+a.packets.length]
  return <g>
    {items.map((s,i)=><Txt key={i} x={small?65+i*135:390+i*98} y={small?18:y+5} w={small?125:92} size={16}
      text={s} c={i===0&&a.waiting.length?warm:navy} id={['queue','serving','delivered'][i]!} bold/>)}
    <Txt x={small?w-9:330} y={y+6} w={small?143:115} text={milliseconds(a.time)} size={17} c={ink} bold align="end" id="time"/>
    {a.packets.map((b,i)=>{
      const c=paint[i]!,cx=dx*(i+.6),hot=a.serving===b,waiting=a.waiting.includes(b),done=a.delivered>b.id-1
      return <g key={i} {...spot('packet'+b.id,(zh?'第 '+b.id+' 包':'Packet '+b.id)+(waiting?zh?' 排队':' queued':hot?zh?' 转发中':' transmitting':done?zh?' 已送达':' delivered':''))}>
        <rect x={cx-14} y={y-13} width={28} height={26} rx={hot?13:6} stroke={c}
          strokeDasharray={waiting?'3 3':undefined} strokeWidth={hot?2.7:1.8} fill={tint(c,hot?19:5)}/>
        <text x={cx} y={y+5.5} fontSize={16} fontWeight={650} textAnchor="middle" className="dt2-lab-bare" fill={c}>{b.id}</text>
        {done&&<path d={`M${cx+5} ${y+10}l4 4 7 -8`} stroke={c} fill="none" strokeWidth={2.6}/>}
        {!locked&&<Tap x={cx} y={y} w={dx} h={37} control="time" value={b.send}
          label={zh?`第 ${b.id} 包开始转发`:`Start forwarding packet ${b.id}`}/>}
      </g>
    })}
  </g>
}

function Given({p,w,zh}:{p:SceneProps['p'];w:number;zh:boolean}){
  const small=w===400,yp=small?169:132
  return <g>
    <Txt x={w/2} y={33} text={zh?`连续发送 ${p.count} 包 · 每包 ${p.size} B`:`${p.count} packets · ${p.size} B each`} w={w-18} c={navy} bold size={20}/>
    {seq(p.count!).map(i=>{
      const x=w/2+((p.count!-1)/2-i)*43
      return <g key={i}>
        <rect x={x-18} y={50} width={36} height={25} rx={4} fill={tint(paint[i]!,11)} stroke={paint[i]!} strokeWidth={1.8}/>
        <Txt x={x} y={69} w={30} size={16} text={String(i+1)} c={paint[i]!} bold/>
      </g>
    })}
    {[small?39:59,w/2,w-(small?39:59)].map((x,i)=><g key={i}>
      <rect x={x-30} y={yp-22} width={60} height={44} rx={i===1?6:20} fill={tint(navy,6)} stroke={navy} strokeWidth={2.2}/>
      <Txt x={x} y={yp+6} text={['S','R','D'][i]!} w={44} c={navy} size={20} bold/>
      <Txt x={x} y={yp+52} w={78} size={16} text={(zh?['源端','路由器','目的端']:['Source','Router','Sink'])[i]!}/>
    </g>)}
    {[0,1].map(i=>{
      const x=i?w/2+32:small?71:91,u=i?w-(small?71:91):w/2-32
      return <g key={i}>
        <Pointer x={x} y={yp} u={u} v={yp} tone={teal}/>
        <Txt x={(x+u)/2} y={yp-13} w={u-x-2} text={(i?p.rateOut:p.rateIn)+' Mb/s'} c={teal} bold/>
        <Txt x={(x+u)/2} y={yp+25} w={u-x-2} text={milliseconds(i?p.propOut!:p.propIn!)} c={muted}/>
      </g>
    })}
    <Txt x={w/2} y={small?282:221} w={w-20} text={zh?'R 收齐一整包，出口空闲时才能发':'R needs a whole packet and a free output'} size={18} c={navy}/>
  </g>
}

export function Packets({p,t,zh,uid,compact,counterpart}:SceneProps){
  const {time,w,h,mark,hide}=useSheet(compact,t),small=w===400
  const a=trainAt(p,time),left=small?75:92,right=w-31
  if(hide)return <g><Given {...{p,w,zh}}/><GuessRail w={w} h={h} answer={0} left={left} right={31}/></g>
  const max=mark?.axis.max??niceTop(Math.max(a.end,counterpart?trainPlan(counterpart).end:0))
  const dx=(right-left)/max,X=(n:number)=>left+n*dx
  const src=small?81:50,rin=small?147:112,rout=small?218:171,dst=small?284:233
  const axis=mark?h-32:dst+17,cursor=X(a.time),clip=uid+'seen'
  const rows=[src,rin,rout,dst],labels=zh?['源端','路由入','路由出','目的端']:['Source','R in','R out','D']
  const count=mark||small?4:5
  return <g>
    <Header {...{w,a,zh}} locked={!!mark}/>
    <defs><clipPath id={clip}><rect x={left-5} y={src-4} width={cursor-left+5} height={dst-src+9}/></clipPath></defs>
    {rows.map((y,i)=><g key={i}>
      <Txt x={left/2-2} y={y+5} w={left-10} text={labels[i]!} size={16} c={navy} bold/>
      <path d={`M${left} ${y}H${right}`} stroke={line} strokeWidth={1.6}/>
    </g>)}
    {[src,rout].map((y,i)=><g key={i}>
      <Txt x={left/2-2} y={y+26} w={left-8} text={(i?p.rateOut:p.rateIn)+' Mb/s'} size={15} c={teal}/>
      <Txt x={left/2-2} y={y+45} w={left-8} text={milliseconds(i?p.propOut!:p.propIn!)} size={15} c={muted}/>
    </g>)}
    <Txt x={left/2-2} y={(rin+rout)/2+6} w={left-13} size={15} text={zh?'等出口':'Wait'} c={warm}/>
    <path d={`M${left} ${axis}H${right}`} stroke={line} strokeWidth={1.7}/>
    <Txt x={left/2} y={axis+15} w={left-10} text="ms" size={16} c={muted}/>
    {seq(count+1).map(k=>{
      const value=max*k/count,x=X(value)
      return <g key={k}>
        <path d={`M${x} ${src}V${axis}`} stroke={line} strokeDasharray="1 4"/>
        <path d={`M${x} ${axis}v5`} stroke={navy} strokeWidth={1.6}/>
        {!mark&&<Txt x={x} y={axis+22} w={Math.min(51,(right-left)/count-2)} text={digits(value,5)} c={muted} size={15}/>}
      </g>
    })}
    <path d={`M${cursor} ${src-5}V${axis}`} stroke={ink} strokeDasharray="3 3" strokeWidth={1.5}/>
    <g clipPath={`url(#${clip})`}>
      {a.packets.map(b=><g key={b.id}>
        <Band packet={b} from={[b.start,b.sent]} to={[b.head,b.full]} y={src} z={rin} X={X} time={a.time} hop={1} uid={uid} zh={zh}/>
        <Band packet={b} from={[b.send,b.out]} to={[b.front,b.done]} y={rout} z={dst} X={X} time={a.time} hop={2} uid={uid} zh={zh}/>
      </g>)}
    </g>
    <Burst {...{a,y:src,left,right,X,zh}} locked={!!mark}/>
    <Queue a={a} y={rin} z={rout} X={X} zh={zh}/>
    {a.packets.map(b=>a.time>=b.done&&<circle key={b.id} cx={X(b.done)} cy={dst} r={4} fill={paint[b.id-1]} stroke={paper} strokeWidth={1.4}/>)}
    <circle cx={cursor} cy={axis} r={6.5} fill={navy} stroke={paper} strokeWidth={1.5}/>
    {mark?<GuessRail w={w} h={h} answer={a.end} left={left} right={31}/>:<>
      <Drag cx={cursor} cy={axis} r={18} control="time" fixed value={x=>(x-left)/dx}/>
      <Txt x={w/2} y={h-13} w={w-22} size={18} c={a.waited?warm:navy} bold id="lastwait"
        text={a.time<a.last.full?zh?'路由器还没收齐末包':'Last packet not yet stored':
          zh?`末包已等出口 ${milliseconds(a.waited)}`:`Last packet wait · ${milliseconds(a.waited)}`}/>
    </>}
  </g>
}
