import {niceTop} from '../../../model/lecture/physics/controls.js'
import {bufferAt,bufferFrame,equivalent,pairAt} from '../../../model/lecture/labs/biomol-buffer.js'
import {signed} from '../../../model/lecture/labs/biomol-curve.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {blue,Drag,faint,Guide,ink,muted,paper,poly,spot,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Dot,ochre,print,Trace,Txt} from './p18-ink.js'
import {HorizontalGuess} from './drive-paper.js'
import {axes,coral,Cursor,Dots,Grid,Proton,violet} from './biomol-paper.js'

type State=ReturnType<typeof bufferFrame>
const colorA=teal
type Reading=(name:string,n:number,unit?:string,kind?:'ph'|'shift'|'beta')=>{text:string;word:string}

/** 讲课时只缩短标签。圈选、自己试和对比沿用原读数，接近等量或极小扰动时保留细节。 */
function labels(waiting:boolean,brief:boolean):Reading{
  return (name,n,unit='',kind)=>{
    const exact=kind==='shift'?signed(n,5):fmt(n,kind==='beta'?3:5)
    const word=name+(kind==='ph'?' = ':'  ')+(waiting?'?':exact)+unit
    const size=Math.abs(n)
    if(waiting||!brief||size<.01)return {text:word,word}
    const number=size.toFixed(size<.1?3:2)
    if(Number(number)===size)return {text:word,word}
    const sign=n<0?'−':kind==='shift'?'+':''
    return {text:name+' ≈ '+sign+number+unit,word}
  }
}

/** A 代表共轭基团。两种标记的主体相同，只在结合质子和电荷上有别。 */
function PairGlyph({x,y,acid,uid}:{x:number;y:number;acid:boolean;uid:string}){
  const c=acid?violet:colorA
  return <g transform={`translate(${x} ${y})`} {...spot(acid?'acid-icon':'base-icon',acid?'HA':'A⁻')}>
    <path d="M-17-5Q-15-18-3-17C6-20 20-8 17 3S4 23-6 17Q-21 14-17-5Z" fill={paper} stroke={print} strokeWidth={2.4}/>
    <path d="M-17-5Q-15-18-3-17C6-20 20-8 17 3S4 23-6 17Q-21 14-17-5Z" fill={c} fillOpacity={.27}/>
    <path d="M-17 3Q-3 18 17 0Q14 24-6 17Q-15 15-17 3" fill={`url(#${uid}-ink)`}/>
    <path d="M-13-5q2-7 9-8" fill="none" stroke={paper} strokeWidth={2.9} strokeLinecap="round"/>
    <Txt x={-1} y={6} w={19} text="A" size={17} c={print} bold/>
    {acid?<g>
      <path d="M-9-14l-3-7" stroke={print} strokeWidth={2}/>
      <circle cx={-14} cy={-22} r={10.4} fill={coral} stroke={print} strokeWidth={1.45}/>
      <Txt x={-14} y={-17} text="H" w={14} size={14} c={paper} bold/>
    </g>:<Proton x={15} y={-15} sign={-1}/>}
  </g>
}

function Split({a,total,w,y,zh,uid,waiting,read}:{
  a:State;total:number;w:number;y:number;zh:boolean;uid:string;waiting:boolean;read:Reading
}){
  const x=60,width=w-2*x
  const start=x+width*a.before.ha/total,current=x+width*a.ha/total
  return <g transform={`translate(0 ${y})`}>
    <PairGlyph x={32} y={4} uid={uid} acid/>
    <PairGlyph x={w-34} y={4} uid={uid} acid={false}/>
    <g strokeLinecap="butt" {...spot('before',zh?'起始酸碱比':'Initial pair ratio')}>
      <path d={`M${x} -19H${start}`} stroke={violet} strokeWidth={6}/>
      <path d={`M${start} -19H${w-x}`} stroke={colorA} strokeWidth={6}/>
      <path d={`M${start} -26v14`} stroke={print} strokeWidth={2}/>
    </g>
    <rect x={x} y={4} width={width} height={17} fill={faint} opacity={.45}/>
    {!waiting&&<g strokeLinecap="butt" {...spot('balance',zh?'共轭对组成':'Composition of the pair')}>
      <path d={`M${x} 12.5H${current}`} stroke={violet} strokeWidth={17}/>
      <path d={`M${current} 12.5H${w-x}`} stroke={colorA} strokeWidth={17}/>
      <rect x={x} y={13} width={current-x} height={8} fill={`url(#${uid}-dots)`}/>
      <Guide x={start} y={-12} u={current} v={2} width={1.6} color={print}/>
      <path d={`M${current} 2v21`} stroke={paper} strokeWidth={2.3}/>
      <path d={`M${current-4} 27l4-5 4 5Z`} fill={print}/>
    </g>}
    <Txt x={w*.25} y={47} w={w*.48} size={16} c={violet} {...read('HA',a.ha,' mM')} bold id="ha"/>
    <Txt x={w*.75} y={47} w={w*.48} size={16} c={colorA} {...read('A⁻',a.base,' mM')} bold id="base"/>
  </g>
}

function Load({q,y,w,zh}:{q:number;y:number;w:number;zh:boolean}){
  const x=36,u=w-x,X=(n:number)=>w/2+n*(u-x)/80
  return <g transform={`translate(0 ${y})`}>
    <path d={`M${x} 0H${w/2}`} stroke={coral} strokeWidth={4} strokeLinecap="round"/>
    <path d={`M${w/2} 0H${u}`} stroke={blue} strokeWidth={4} strokeLinecap="round"/>
    {[-40,-20,0,20,40].map(v=><path key={v} d={`M${X(v)} -5v10`} stroke={print} strokeWidth={1.6}/>)}
    <Txt x={x} y={24} w={71} c={coral} text={zh?'酸 −40':'Acid −40'} size={15}/>
    <Txt x={w/2} y={24} w={55} c={muted} text="0" size={15}/>
    <Txt x={u} y={24} w={71} c={blue} text={zh?'碱 +40':'Base +40'} size={15}/>
    <path d={`M${w/2} 0H${X(q)}`} stroke={ochre} strokeWidth={6}/>
    <Dot x={X(q)} y={0} r={8} c={ochre} id="load" name={'q = '+signed(q)+' mmol/L'}/>
    <Drag cx={X(q)} cy={0} control="load" at="end" value={px=>80*(px-w/2)/(u-x)} r={23}
      label={zh?'改变净碱当量，负号表示酸':'Net base equivalents, negative for acid'}/>
  </g>
}

export function BufferPair({p,t,zh,compact,uid,counterpart,trying,paired}:SceneProps){
  const mark=useMark(),waiting=waitingForMark(mark),target=bufferAt(p,p.load!)
  const a=bufferFrame(p,waiting?0:t),q=waiting?target.q:a.q
  const c=p.total!,top=niceTop(Math.LN10*Math.max(c,counterpart?.total??c)/4)
  const g=compact?axes(49,176,306,98,14,top):axes(358,93,241,148,14,top)
  const {X,Y}=g,w=compact?400:303,chartLeft=compact?5:314
  const fine=(v:number)=>v!==0&&Math.abs(v)<.01
  const read=labels(waiting,!trying&&!paired&&!counterpart&&!fine(a.change)&&!fine(a.ph-p.pka!)&&!fine(a.ha-a.base))
  const ph=read('pH',a.ph,'','ph')
  const x0=X(a.start),y0=Y(a.before.beta)
  const curve=poly(224,f=>[X(f*14),Y(pairAt(c,p.pka!,f*14).beta)])
  return <>
    <Dots id={uid+'-ink'} size={3.7}/>
    <Dots id={uid+'-dots'} color={paper} size={4}/>
    <Txt x={w*.25} y={24} text={'pH₀  '+fmt(a.start,4)} size={17} bold w={w*.46} c={print} id="start"/>
    <Txt x={w*.75} y={24} text={`C = ${fmt(c,4)} mM`} size={17} w={w*.48} c={ink} bold id="total"/>
    <Split a={a} total={c} w={w} y={compact?66:90} zh={zh} uid={uid} waiting={waiting} read={read}/>
    <Txt x={chartLeft+(compact?103:150)} y={compact?148:28} w={compact?199:286} size={16.5} c={blue} bold
      {...read(zh?'β':'β pair',a.beta,' mM/pH','beta')} id="beta"/>
    <Txt x={chartLeft+(compact?297:150)} y={compact?148:62} w={compact?174:220} {...ph}
      size={18} c={print} bold id="output"/>
    <Grid g={g} xt={[0,2,4,6,8,10,12,14]} yt={[0,top/2,top]} yf={n=>fmt(n,2)} xWidth={26}/>
    <Txt x={g.right+24} y={g.bottom+21} text="pH" c={muted} w={27} size={15}/>
    <Guide x={x0} u={x0} y={g.y} v={g.bottom} color={muted}/>
    <Trace points={curve} id="capacity" name={zh?'缓冲对局部容量随 pH 变化':'Pair capacity versus pH'} c={blue} width={2.9}/>
    <Dot x={x0} y={y0} c={muted} r={4.8} open id="origin" name={'pH₀ = '+fmt(a.start,5)}/>
    {!waiting&&<>
      <Cursor g={g} input={a.ph} value={a.beta} label={ph.word}/>
      <Drag cx={X(a.ph)} cy={Y(a.beta)} control="load" at="end" r={18} value={x=>equivalent(p,g.unX(x))}
        label={zh?'沿曲线改变净碱当量':'Move along the curve to change base equivalents'}/>
    </>}
    <HorizontalGuess x={g.x} y={g.bottom} w={g.w} zero={g.x} unit={g.w/14} value={target.ph}/>
    <Txt x={compact?96:152} y={compact?328:183} w={compact?181:261} c={print} bold size={17}
      {...read('ΔpH',a.change,'','shift')} id="change"/>
    <Txt x={compact?291:152} y={compact?328:218} w={compact?205:267} c={ochre} bold size={16.5}
      text={'q = '+signed(q,4)+' mmol/L'} id="amount"/>
    {!waiting?<Load q={q} y={compact?359:258} w={w} zh={zh}/>:
      <Txt x={w/2} y={compact?371:260} w={w-22} c={muted} text={zh?'细条保留起始比例':'The thin strip shows the initial ratio'} size={16}/>}
  </>
}
