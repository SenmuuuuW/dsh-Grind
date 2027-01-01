import {bitsOf,hexByte,linesAt,wireState,writeAt,type BusFrame} from '../../../model/lecture/labs/sysarch-iic.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {Drag,teal,blue,ink,warm,paper,muted,spot,type SceneProps} from './paper.js'
import {navy,line,Keycap} from './c01-ink.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {GuessRail,useSheet} from './sysarch-sheet.js'

function OpenDrain({a,w,zh,locked}:{a:BusFrame;w:number;zh:boolean;locked:boolean}){
  const small=w===400,y=small?49:39,x=w/2,pin=small?109:166,space=pin-22
  const tone=a.sda?navy:a.device?teal:blue
  const next=a.match?a.address===119?118:a.address+1:a.address
  const action=a.match?zh?'改为地址不匹配':'Make addresses differ':zh?'让器件地址匹配':'Match target address'
  return <g>
    <g {...spot('pullup',zh?'SDA 上拉电阻':'SDA pull-up resistor')}>
      <path d={`M${x-10} ${y-34}h20M${x} ${y-34}v5l-6 2 12 4 -12 4 12 4 -12 4 6 2V${y}`}
        stroke={navy} strokeWidth={2} fill="none"/>
      <Txt x={x+17} y={y-20} w={45} align="start" text="VDD" c={muted} size={15}/>
      <circle cx={x} cy={y} r={3.8} fill={tone}/>
    </g>
    <path d={`M${pin} ${y}H${w-pin}`} stroke={tone} strokeWidth={3}/>
    {[a.master,a.device].map((pull,i)=>{
      const xx=i?w-pin:pin,tx=i?w-(pin-9)/2:(pin-9)/2,c=i?teal:blue,d=i?-1:1
      const title=i?zh?'器件':'Target':zh?'主机发往':'Write to'
      const state=pull?zh?'拉低':'Pull low':zh?'松开':'Release'
      const value=hexByte(i?a.target:a.address)
      return <g key={i} {...spot(i?'target':'controller',title+' '+value+' · '+state)}>
        <Txt x={tx} y={y-19} w={space} size={16} text={title} c={muted}/>
        <Txt x={tx} y={y+5} w={space} size={19} bold text={value} c={c}/>
        <Txt x={tx} y={y+30} w={space} size={17} bold={pull} text={state} c={pull?c:muted}/>
        <path d={`M${xx} ${y}v6M${xx} ${y+25}v7m-10 0h20m-17 4h14m-10 4h6`}
          stroke={navy} fill="none" strokeWidth={2.1}/>
        <path d={`M${xx} ${y+25}l${pull?0:14*d} ${pull?-19:-14}`} stroke={pull?c:navy} strokeWidth={3.3}/>
        {[6,25].map(v=><circle key={v} cx={xx} cy={y+v} r={3.4} stroke={pull?c:navy} strokeWidth={1.9} fill={pull?c:paper}/>)}
        {i===1&&!locked&&<>
          <path d={`M${tx-20} ${y+10}h40`} stroke={teal} strokeWidth={1.8}/>
          <Tap x={tx} y={y-3} w={space} h={48} control="target" value={next} at="keep" label={action}/>
        </>}
      </g>
    })}
    <Txt x={x} y={y+23} w={w-2*pin-34} text={`SDA = ${a.sda}`} c={tone} id="sda" size={19} bold/>
    <Txt x={x} y={y+44} w={w-2*pin-29} text={wireState(a,zh)} c={navy} id="state" size={16}/>
  </g>
}

function SourceWords({a,w,zh}:{a:BusFrame;w:number;zh:boolean}){
  const y=w===400?158:126,gap=w===400?68:58
  return <g>
    {[bitsOf(a.address,7),bitsOf(a.data)].map((s,j)=>{
      const l=w===400?100:144,dx=(w-l-8)/8,yy=y+gap*j
      return <g key={j}>
        <Txt x={l/2} y={yy-7} w={l-9} text={j?zh?'待写数据':'Data':zh?'七位地址':'7-bit addr.'} size={16} c={muted}/>
        <Txt x={l/2} y={yy+16} w={l-7} text={hexByte(j?a.data:a.address)} c={navy} size={18} bold/>
        {[...s].map((v,i)=><Keycap key={i} x={l+(i+.5)*dx} y={yy} w={dx-4} h={31} value={v} size={17}
          kind={v==='1'?'tint':'plain'} tone={j?teal:blue}/>)}
      </g>
    })}
    <Txt x={w/2} y={y+gap+48} w={w-12} c={navy} text={zh?'最高位先发 · 方向位写 0':'MSB first · Write bit 0'}/>
  </g>
}

// 直接采样两端下拉开关的线与结果。一行一个字节；换行处接着同一个时钟下降沿。
function trace(a:BusFrame,key:'scl'|'sda',from:number,to:number,X:(q:number)=>number,hi:number,lo:number){
  const level=(q:number)=>linesAt(a,q)[key]?hi:lo
  let current=level(from),d=`M${X(from)} ${current}`
  for(let k=from+1;k<=to;k++){
    const next=level(k)
    if(next!==current){d+=`H${X(k)}V${next}`;current=next}
  }
  return d+`H${X(to)}`
}

function Word({w,a,zh,y,row,locked}:{w:number;a:BusFrame;zh:boolean;y:number;row:number;locked:boolean}){
  const small=w===400,l=small?54:79,dx=(w-l-12)/120,X=(q:number)=>l+(q-row*90)*dx
  const start=row?102:0,limit=row||!a.match?a.end:102,to=Math.min(limit,a.q)
  const present=to>=start,word=row?a.payload:a.wire
  const probe=row?a.dataAck:a.addrAck,label=row?zh?'数据':'Data':zh?'首字节':'Addr.'
  const c=probe==='NACK'?warm:teal
  const bits=a.bits.slice(row*9,(row+1)*9)
  return <g>
    <Txt x={l/2} y={y-10} w={l-2} text={word==='—'?label:word} id={row?'payload':'wire'} c={navy} size={16} bold/>
    {(['SCL','SDA'] as const).map((s,i)=><g key={s}>
      <Txt x={l/2} y={y+15+i*34} w={l-8} text={s} c={i?teal:navy} size={15} bold/>
      <path d={`M${X(start)} ${y+18+i*34}H${X(limit)}`} stroke={line} strokeDasharray="2 4" strokeWidth={1.3}/>
    </g>)}
    {bits.map(b=>{
      const done=b.sample<=a.q,active=b.i===a.slot?.i,x=X(b.sample)
      const name=b.ack?probe:b.i===7?'W0':String(b.value)
      const what=b.ack?zh?'应答':'ACK slot':b.i===7?zh?'写方向':'Write bit':b.i<7?'A'+(6-b.i):'D'+(16-b.i)
      return <g key={b.i} {...spot('pulse'+b.i,`${b.i+1} · ${what}`+(done?' · '+name:''))}>
        <rect x={X(b.rise)} y={y-3} width={4*dx} height={59} fill={b.ack?c:blue} opacity={active?.21:.055}/>
        {done&&<Txt x={b.ack?x+8:x} y={y-10} w={dx*(b.ack?16:9)} size={small&&(b.ack||b.i===7)?15:16} text={name} bold={b.ack||active} c={b.ack?c:active?blue:ink}/>}
        {!locked&&<>
          <Tap control="time" x={X(b.low+5)} y={y+27} w={10*dx} h={55} value={b.sample*a.unit}
            label={zh?`第 ${b.i+1} 拍采样 · ${what}`:`Sample pulse ${b.i+1} · ${what}`}/>
          {done&&row===1&&!b.ack&&<Tap control="data" x={x} y={y-15} w={10*dx} h={23} at="keep"
            value={a.data^(1<<(16-b.i))} label={zh?'翻转数据位 '+what:'Toggle data bit '+what}/>}
          {done&&row===1&&b.ack&&<Tap control="accept" x={x+8} y={y-15} w={10*dx+16} h={23} at="keep" value={a.accepted?0:1}
            label={a.accepted?zh?'数据改为不应答':'NACK data':zh?'应答数据':'ACK data'}/>}
        </>}
      </g>
    })}
    {present&&<g pointerEvents="none">
      <path d={trace(a,'scl',start,to,X,y,y+18)} stroke={navy} strokeWidth={2.3} fill="none"/>
      <path d={trace(a,'sda',start,to,X,y+34,y+52)} stroke={teal} strokeWidth={2.5} fill="none"/>
      {bits.map(b=>b.sample<=a.q&&<circle key={b.i} cx={X(b.sample)} cy={y+(b.value?34:52)} r={3.6}
        stroke={paper} strokeWidth={1.4} fill={b.ack?c:teal}/>)}
      {(!row&&a.q>=6)&&<g {...spot('start',zh?'S · 起始':'S · START')}>
        <path d={`M${X(6)} ${y-4}v61`} stroke={warm} strokeWidth={1.6} strokeDasharray="3 3"/>
        <Txt x={X(6)} y={y-10} w={21} text="S" c={warm} bold/>
      </g>}
      {a.q>=a.stopAt&&limit===a.end&&<g {...spot('stop',zh?'P · 停止':'P · STOP')}>
        <path d={`M${X(a.stopAt)} ${y-4}v61`} stroke={warm} strokeWidth={1.6} strokeDasharray="3 3"/>
        <Txt x={X(a.stopAt)} y={y-10} w={18} text="P" c={warm} bold/>
      </g>}
    </g>}
  </g>
}

export function Iic({p,t,zh,compact}:SceneProps){
  const {w,h,time,mark,hide}=useSheet(compact,t),small=w===400,a=writeAt(p,time)
  const y=small?137:113,gap=small?98:86,lower=a.q>=102&&a.match
  const l=small?54:79,dx=(w-l-12)/120,cx=l+dx*(a.q-(lower?90:0)),cy=y+(lower?gap:0)
  return <g>
    <OpenDrain {...{a,w,zh}} locked={!!mark}/>
    {hide?<SourceWords {...{a,w,zh}}/>:<>
      <Word {...{w,a,zh,y}} row={0} locked={!!mark}/>
      {a.match?<Word {...{w,a,zh}} y={y+gap} row={1} locked={!!mark}/>:<g>
        <Txt x={w/2} y={y+gap+18} w={w-18} size={19} bold c={a.samples>=9?warm:muted} id="absent"
          text={a.samples>=9?zh?'地址无人应答，到此停止':'Address NACK · Stop here':zh?'等待地址应答':'Waiting for the address response'}/>
        {a.samples>=9&&<Txt x={w/2} y={y+gap+47} w={w-20} c={muted}
          text={zh?`${hexByte(a.data)} 没有发送`:`${hexByte(a.data)} was not sent`}/>}
      </g>}
      <path pointerEvents="none" d={`M${cx} ${cy-4}v64`} stroke={ink} strokeDasharray="3 3" strokeWidth={1.6}/>
      <path d={`M${cx} ${cy+54}l-6 9h12z`} fill={navy}/>
      {!mark&&<Drag cx={cx} cy={cy+59} r={17} control="time" fixed label={zh?'沿波形回看':'Scrub both waveforms'}
        value={(px,py)=>((px-l)/dx+(py>y+gap+12&&a.match?90:0))*a.unit}/>}
    </>}
    {mark?<GuessRail w={w} h={h} answer={a.samples}/>:<>
      <Txt x={8} y={h-13} w={w*.56} text={`${a.khz} kHz · ${fmt(a.time)} μs`} c={navy} bold align="start" id="clock" size={18}/>
      <Txt x={w-8} y={h-13} w={w*.38} text={zh?`已采样 ${a.samples} 位`:`${a.samples} bits sampled`} c={ink} bold align="end" size={18} id="samples"/>
    </>}
  </g>
}
