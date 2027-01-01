import {aminoAt,aminoFrame,aminoTypes,chargeAt,ionStops} from '../../../model/lecture/labs/biomol-amino.js'
import {share,signed} from '../../../model/lecture/labs/biomol-curve.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {blue,Drag,faint,Guide,ink,muted,paper,poly,seq,spot,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Dot,ochre,print,Trace,Txt} from './p18-ink.js'
import {VerticalGuess} from './drive-paper.js'
import {ActionWord,axes,coral,Cursor,Dots,Grid,ionColor,Proton} from './biomol-paper.js'

type State=ReturnType<typeof aminoAt>
/** 只标一种代表式，不从宏观常数推断同电荷异构体的数量和比例。 */
function Structure({a,x,y,zh,waiting}:{a:State;x:number;y:number;zh:boolean;waiting:boolean}){
  const label=waiting?(zh?'酸端代表式':'Acidic limit'):
    (a.tie?(zh?'主型之一':'One of two'):(zh?'主要形态':'Main form'))+'  z = '+signed(a.charge)
  const gly=a.side==='H'
  return <g transform={`translate(${x} ${y})`} {...spot('formula',label)}>
    <g stroke={ink} fill="none" strokeWidth={2.45} strokeLinecap="round">
      <path d="M-41 0H-16 M0-15V-29 M15 0H37"/>
      {/* Asp、Lys 的键对着侧链首个 CH₂，不能落在缩写中央的羧基或下标上。 */}
      <path d={gly?'M0 16V31':'M-10 12L-36 31'}/>
      <path d="M57-11l11-19 M62-8l11-19 M61 6l9 8"/>
    </g>
    <Txt x={0} y={7} text="C" w={21} size={21} bold c={ink}/>
    <Txt x={0} y={-35} text="H" w={22} size={18} c={ink}/>
    <Txt x={48} y={7} text="C" w={20} size={20} bold/>
    <Txt x={76} y={-33} text="O" w={20} size={20} bold c={print}/>
    <Txt x={-54} y={7} text="N" w={20} size={20} bold c={print}/>
    <Txt x={-78} y={7} text={a.amino?'H₃':'H₂'} w={31} size={19} bold c={a.amino?coral:ink}/>
    {a.amino&&<Proton x={-47} y={-15}/>}
    <Txt x={78} y={28} text="O" w={19} size={19} bold c={print}/>
    {a.carboxyl?<Txt x={95} y={28} text="H" w={20} size={18} bold c={coral}/>:<Proton x={90} y={3} sign={-1}/>}
    <Txt x={gly?0:a.side.startsWith('(')?-48:-42} y={52} w={129} align={gly?'middle':'start'}
      text={a.side} size={18} c={gly?ink:print} bold id="side"/>
    <Txt x={0} y={78} text={label} size={15.5} bold w={191} c={waiting?muted:ionColor(a.charge)}/>
  </g>
}
function Mixture({a,x,y,w,dy,uid,waiting,zh}:{
  a:State;x:number;y:number;w:number;dy:number;uid:string;waiting:boolean;zh:boolean
}){
  const space=w-100
  return <g transform={`translate(${x} ${y})`}>
    <Txt text={zh?'电荷态占比':'Charge fractions'} x={w/2} y={-22} w={w} size={15} c={muted}/>
    <Dots id={uid+'-bars'} color={paper} size={3.4}/>
    {a.forms.map(({charge,part},i)=>{
      const c=ionColor(charge),v=waiting?'?':share(part),row=i*dy
      const title=`z = ${signed(charge)}   ${v}`
      return <g key={i} transform={`translate(0 ${row})`} {...spot('form-'+i,title)}>
        <Txt x={15} y={5} w={32} text={signed(charge)} bold c={c} size={16.5}/>
        <rect x={34} y={-6} width={space} height={12} rx={3} fill={faint} opacity={.65}/>
        {!waiting&&<g>
          <rect x={34} y={-6} width={part*space} height={12} rx={Math.min(3,part*space/2)} fill={c}/>
          <rect x={34} y={0} width={part*space} height={6} fill={`url(#${uid}-bars)`}/>
        </g>}
        <Txt x={w} y={5} text={v} w={63} align="end" c={c} bold size={15.5}/>
      </g>
    })}
  </g>
}
export function AminoCharge({p,t,zh,uid,compact,counterpart}:SceneProps){
  const marker=useMark(),waiting=waitingForMark(marker),a=aminoFrame(p,waiting?0:t),acid=a.acid
  const target=aminoAt(p.amino!,p.ph!),other=aminoTypes[counterpart?.amino??p.amino!]!
  const hi=Math.max(acid.initial,other.initial),lo=Math.min(acid.initial-acid.pk.length,other.initial-other.pk.length)
  const g=compact?axes(42,207,315,108,14,hi,lo):axes(350,68,250,165,14,hi,lo)
  const {X,Y}=g
  const ph=waiting?target.ph:a.ph
  const curve=poly(210,f=>[X(f*14),Y(chargeAt(p.amino!,f*14))])
  const pos=ionStops(p),left=compact?8:309,slot=(compact?384:324)/pos.length
  const shown=waiting?'?':signed(a.net,4)
  return <>
    <Txt x={compact?64:144} y={25} text={acid.name[zh?0:1]} size={18} w={compact?123:240} c={print} bold id="acid"/>
    <Txt x={compact?186:374} y={25} text={`pH ${fmt(ph,6)}`} size={18} w={compact?114:154} c={ochre} bold id="ph"/>
    <Txt x={compact?321:540} y={25} text={`z̄ = ${shown}`} size={18} w={compact?148:180} c={print} bold id="output"/>
    <Structure a={a} x={compact?103:145} y={compact?91:88} zh={zh} waiting={waiting}/>
    <Mixture a={a} x={compact?210:16} y={compact?78:207} w={compact?182:260}
      dy={compact?86/(a.forms.length-1):92/(a.forms.length-1)} uid={uid} waiting={waiting} zh={zh}/>
    <Grid g={g} xt={[0,2,4,6,8,10,12,14]} yt={seq(hi-lo+1).map(i=>lo+i)} yf={n=>signed(n)} xWidth={28}/>
    <Txt x={g.right+24} y={g.bottom+21} w={28} text="pH" c={muted} size={15}/>
    {acid.pk.map(v=><Guide key={v} x={X(v)} u={X(v)} y={g.y} v={g.bottom} color={faint} width={1.55}/>)}
    {!waiting&&<>
      <Trace points={curve} id="curve" name={zh?'平均电荷随 pH 变化':'Mean charge versus pH'} c={blue} width={2.95}/>
      <Dot x={X(acid.pi)} y={Y(0)} c={teal} r={5.3} open id="pi" name={'pI ≈ '+fmt(acid.pi,4)}/>
      <Cursor g={g} input={a.ph} value={a.net} label={`pH ${fmt(ph,6)} · z̄ = ${shown}`}/>
      <Drag cx={X(a.ph)} cy={Y(a.net)} control="ph" at="end" value={g.unX} r={21} label={zh?'沿曲线改变 pH':'Change pH on the curve'}/>
    </>}
    <VerticalGuess x={X(target.ph)} y={g.y} h={g.h} zero={g.zero} unit={g.unit} value={target.net}/>
    {pos.map(([key,cn,en,v],i)=>{
      const label=key==='pi'?'pI '+(waiting?'?':'≈ '+fmt(v,3)):(zh?cn:en)+' '+v.toFixed(2)
      const x=left+slot*(i+.5),y=compact?377:294
      return waiting?<Txt key={key} x={x} y={y} w={slot-3} text={label} size={15.5} c={muted}/>:
        <ActionWord key={key} x={x} y={y} w={slot} value={v} control="ph" active={v===ph} label={label} c={key==='pi'?teal:blue}/>
    })}
  </>
}
