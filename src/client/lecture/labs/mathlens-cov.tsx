import {covarianceAt} from '../../../model/lecture/labs/mathlens-cov.js'
import {blue,Drag,faint,muted,paper,seq,spot,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Hatch,ochre,print,Txt} from './p18-ink.js'
import {space} from './plot-paper.js'
import {Tap} from './step-paper.js'
import {coral,Knob,plum,Prediction,Screen,val} from './mathlens-ink.js'

function fraction(v:number){
  if(v===0||v===1)return String(v)
  for(let d=2;d<=36;d++){
    const n=Math.round(v*d)
    if(n/d===v)return n+'/'+d
  }
  return '≈ '+val(v,4)
}

export function ZeroCov({p,t,zh,uid,compact}:SceneProps){
  const mark=useMark(),waiting=waitingForMark(mark),a=covarianceAt(p,waiting?0:t)
  const {w,h}=space(compact),left=18,cell=(w*.74-left)/3,all=w*.819,bar=w*.139
  const y=69,bottom=h-150,H=bottom-y,level=(v:number)=>bottom-H*v
  const full=level(2/3),centre=left+cell*1.5,knob=level(a.middle)
  const one=`url(#${uid}-one)`,zero=`url(#${uid}-zero)`
  const contribution=fraction(a.part)
  const approx=contribution.startsWith('≈')
  const term=contribution.replace('≈ ','')
  const title=waiting?(zh?'起点  Y = B':'Start  Y = B'):
    (zh?'改用 X² 的概率 ':'P(use X²) = ')+val(a.percent)+'%'
  const summary=a.independent?(zh?'每列中 Y = 1 都占 2/3  ·  独立':'All columns give 2/3  ·  Independent'):
    `P(Y=1 | X=${val(a.x)}) ${a.x===0?'<':'>'} 2/3   ·   ${zh?'不独立':'Dependent'}`
  function column(x:number,width:number,share:number,i?:number){
    const u=x+width/2,b=level(share),key=i===undefined?'all':String(i)
    const label=i===undefined?(zh?'总体':'All'):'X = '+val(i)
    const selected=i!==undefined&&a.x===i
    const added=b<full,tone=added?blue:coral
    return <g key={key}>
      <Txt x={u} y={y-18} w={width-2} size={18} bold c={selected?plum:print} text={label} id={'x-'+key}/>
      <rect x={x} y={y} width={width} height={b-y} fill={zero}/>
      <rect x={x} y={b} width={width} height={bottom-b} fill={one}
        {...spot('one-'+key,label+(zh?' 中 Y = 1 的部分':' with Y = 1'))}/>
      <rect x={x} y={y} width={width} height={H} fill="none" stroke={print} strokeWidth={1.5}/>
      {b>y&&b<bottom&&<path d={`M${x} ${b}h${width}`} stroke={print} strokeWidth={2.2}/>}
      {!waiting&&Math.abs(b-full)>15&&i!==undefined&&<g transform={`translate(${x+width*.23} ${full}) scale(1 ${added?-1:1})`}>
        <path d={`M0 4V${Math.abs(b-full)-5}l-5 -7m5 7l5 -7`} stroke={paper} strokeWidth={5} fill="none"/>
        <path d={`M0 4V${Math.abs(b-full)-5}l-5 -7m5 7l5 -7`} stroke={tone} strokeWidth={2.8} fill="none"/>
      </g>}
      {selected&&<>
        <rect x={x+2} y={y-1} width={width-4} height={H+2} fill="none" stroke={paper} strokeWidth={6}/>
        <rect x={x+2} y={y-1} width={width-4} height={H+2} fill="none" stroke={plum} strokeWidth={3.3}/>
        <path d={`M${u} ${bottom+11}l-7 -9h14Z`} fill={plum}/>
      </>}
      {!waiting&&<Txt x={u} y={h-114} w={width-4} size={21} bold c={selected?plum:blue}
        text={fraction(share)} id={'share-'+key} word={`P(Y = 1${i===undefined?'':' | X = '+val(i)}) = ${fraction(share)}`}/>}
      {!mark&&i!==undefined&&<Tap x={u} y={(y+bottom)/2} w={width-3} h={H+59} at="keep"
        label={(zh?'选中 ':'Select ')+label} control="column" value={i}/>}
    </g>
  }
  return <g data-mathlens="zerocov">
    <Screen id={uid+'-one'}/><Hatch id={uid+'-zero'} c={ochre} step={8} tilt={36}/>
    {[one,zero].map((fill,i)=>{
      const x=left+i*w*.219
      return <g key={i}>
        <rect x={x} y={8} width={18} height={15} stroke={i===0?blue:ochre} fill={fill}/>
        <Txt x={x+24} y={22} w={w*.14} size={17} c={i===0?blue:ochre} align="start" text={'Y = '+(1-i)} bold/>
      </g>
    })}
    <Txt x={w*.73} y={22} w={w*.49} c={print} size={17} text={title} id="mix" bold/>
    {seq(3).map(i=>column(left+i*cell,cell,i===1?a.middle:a.outer,i-1))}
    <path d={`M${w*.78} ${y-26}V${waiting?bottom+6:bottom+28}`} stroke={faint} strokeWidth={1.5}/>
    {column(all,bar,2/3)}
    {!waiting&&<>
      <path d={`M${left-6} ${full}H${all+bar+6}`} stroke={paper} strokeWidth={3.8} pointerEvents="none"/>
      <path d={`M${left-6} ${full}H${all+bar+6}`} stroke={muted} strokeDasharray="5 4" strokeWidth={2} pointerEvents="none"
        {...spot('marginal',zh?'总体中 Y = 1 的比例是三分之二':'Two thirds have Y = 1 overall','line')}/>
      <Knob x={centre} y={knob} c={plum}/>
      <Drag cx={centre} cy={knob} control="mix" r={21} at="end" value={(_,py)=>100-150*(bottom-py)/H}
        label={zh?'拖动中列分界，改变使用 X² 的概率':'Move the middle boundary to change the chance of using X²'}/>
    </>}
    {waiting&&<Txt x={w/2} y={h-111} w={w-34} size={18} text={zh?'三列等宽，X 取各值的概率都是 1/3':'Equal columns, each X has probability 1/3'} c={muted}/>}
    {mark?<Prediction w={w} h={h} answer={100*a.given}/>:<>
      <path d={`M14 ${h-92}H${w-14}`} stroke={faint} strokeWidth={1.5}/>
      <Txt x={w/2} y={h-59} w={w-24} size={19} c={print} id="covariance" bold
        text={approx?`Cov(X,Y) = −m + m = 0   (m ≈ ${term})`:`E[X] = 0,  Cov(X,Y) = −${term} + ${term} = 0`}/>
      <Txt x={w/2} y={h-21} w={w-24} size={19} c={plum} id="independent" bold
        text={summary}/>
    </>}
  </g>
}
