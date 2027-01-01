import {convolution,folding,indexed,indices,outputs,signed,type Folding} from '../../../model/lecture/labs/dynamicsys-fold.js'
import {Drag,Guide,Pin,Tag,blue,faint,muted,paper,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {navy} from './devices-paper.js'
import {Label,Tap,ramp} from './step-paper.js'
import {VerticalMark} from './dynamicsys-paper.js'

type Board={scene:SceneProps;s:Folding;hide:boolean}
const X=(k:number)=>177+k*48
const K=[-2,-1,...outputs]
const row=167,base=95
const factor=(n:number)=>n<0?`(${signed(n)})`:String(n)

function Inputs({scene,s,hide}:Board){
  const {zh,trying}=scene
  const aligned=s.stage==='align'
  // 先把三张签分到不同高度，再绕 k=0 对折，同一时刻不会有两个数压在一起。
  const lane=ramp(Math.min(s.flip*4,(1-s.flip)*4,1))
  const mirror=1-2*ramp(Math.max(0,Math.min(1,2*s.flip-.5)))
  const shift=s.stage==='slide'?s.n-1+ramp(s.slide):s.n
  const focus=aligned||s.stage==='slide'?s.n:s.goal
  const label=hide?(zh?'原序列':'Input sequences'):indexed(s,zh)
  const y=hide?'?':s.done?signed(s.sum):'…'
  return <g>
    <Label x={115} y={23} width={220} text={label} size={19} tone={navy} strong id="phase"/>
    <Label x={314} y={23} width={148} text={`y[${focus}] = ${y}`} size={21} strong tone={teal} id="output"/>
    <Tag x={33} y={49} size={17} color={muted}>k</Tag>
    {K.map(k=>{
      const part=aligned&&k>=0&&k<=2&&s.n-k>=0&&s.n-k<=2
      const used=part&&k<s.count
      return <g key={k}>
        {part&&<rect x={X(k)-21} y={57} width={42} height={170} rx={10} fill={teal} fillOpacity={used?.11:.05}/>}
        <Tag x={X(k)} y={49} size={17} color={k===0?navy:muted} strong={k===0}>{signed(k)}</Tag>
        <Guide x={X(k)} u={X(k)} y={55} v={part?211:192} color={used?teal:k===0?muted:faint} width={used?2:1.4}/>
      </g>
    })}
    <Tag x={33} y={base+5} size={18} color={blue} strong>x[k]</Tag>
    <Guide x={X(-2)-16} u={X(4)+14} y={base} v={base} color={blue} dash={false}/>
    {K.map(k=>{
      const a=s.x[k]
      if(a===undefined)return <circle key={k} cx={X(k)} cy={base} r={3.4} fill={paper} stroke={muted} strokeWidth={1.6}/>
      const tip=base-5.6*a
      return <g key={k} {...spot('x'+k,`x[${k}] = ${signed(a)}`)}>
        <path d={`M${X(k)} ${base}V${tip}`} fill="none" stroke={blue} strokeWidth={3.2}/>
        <circle cx={X(k)} cy={tip} r={5.6} fill={a?blue:paper} stroke={a?paper:blue} strokeWidth={1.6}/>
        <Tag x={X(k)} y={tip+(a<0?20:-9)} size={18} color={blue} strong>{signed(a)}</Tag>
        {trying&&<Drag control={'x'+k} cx={X(k)} cy={tip} fixed r={22} value={(_,py)=>a+(tip-py)/11}/>}
      </g>
    })}
    <Label x={33} y={row+6} width={63} text={aligned?'h[j]':'h'} size={17} tone={warm} strong/>
    <Guide x={X(-2)-18} u={X(4)+17} y={row} v={row} color={warm} dash={false}/>
    {aligned&&K.map(k=>s.h[s.n-k]===undefined&&<Tag key={k} x={X(k)} y={row+6} size={17} color={muted}>0</Tag>)}
    {s.h.map((a,j)=>{
      const x=X(j*mirror+shift),cy=row+j*45*lane
      const active=aligned&&s.n-j>=0&&s.n-j<s.count
      return <g key={j} {...spot('h'+j,`h[${j}] = ${signed(a)}`)}>
        <rect x={x-21} y={cy-21} width={42} height={42} rx={6} fill={paper}/>
        <rect x={x-21} y={cy-21} width={42} height={42} rx={6} fill={warm} fillOpacity={active?.14:.04} stroke={warm} strokeWidth={active?2.5:1.5}/>
        <Tag x={x} y={cy-4} color={warm} size={15.5}>h[{j}]</Tag>
        <Tag x={x} y={cy+16} color={navy} size={19} strong>{signed(a)}</Tag>
        {trying&&<Drag control={'h'+j} cx={x} cy={cy} r={22} fixed value={(_,py)=>a+(cy-py)/14}/>}
      </g>
    })}
    {aligned&&<Products s={s} zh={zh}/>}
    {!aligned&&s.stage!=='flip'&&<Label x={199} y={238} width={377} tone={muted} size={18}
      text={hide?(zh?'标出下图所选位置的高度':'Mark the height at the selected index'):s.stage==='slide'?(zh?'移到整数列后再相乘':'Multiply only at integer positions'):(zh?'h[0] 留在原点，另外两项移到左侧':'Keep h[0] at zero. Flip the other two left.')}/>}
  </g>
}
function Products({s,zh}:{s:Folding;zh:boolean}){
  const terms=indices.slice(0,s.count).map(k=>factor(s.x[k]!)+'·'+factor(s.h[s.n-k]??0))
  const equation=terms.length?terms.join(' + ')+` = ${signed(s.sum)}`:(zh?'先看 k = 0，再逐列相乘':'Start at k = 0 and multiply down each column')
  return <g data-result="">
    <Label x={74} y={222} width={132} text={zh?'逐列相乘':'Products'} tone={teal} size={17} strong id="columns"/>
    {indices.map(k=><g key={k}>
      {k<s.count?<g {...spot('product'+k,`x[${k}] × h[${s.n-k}] = ${signed(s.terms[k]!)}`)}>
        <path d={`M${X(k)} 193v8m-4 -4 4 4 4 -4`} stroke={teal} strokeWidth={2} fill="none"/>
        <Tag x={X(k)} y={222} color={teal} strong size={19}>{signed(s.terms[k]!)}</Tag>
      </g>:<circle cx={X(k)} cy={216} r={5} stroke={muted} fill={paper} strokeWidth={1.5}/>}
    </g>)}
    <Label x={344} y={222} width={93} text={`${s.count} / 3`} tone={muted} size={17} id="count"/>
    <Label x={199} y={258} width={384} text={equation} tone={s.done?teal:navy} size={19} strong={!!s.count} id="arithmetic"/>
  </g>
}
function Output({scene,s,hide}:Board){
  const {compact,trying,counterpart,zh}=scene
  const bound=Math.max(s.bound,counterpart?convolution(counterpart).bound:0)
  const zero=compact?326:153,r=compact?32:77,l=compact?84:453,step=compact?68:40
  const X=(j:number)=>l+j*step,Y=(v:number)=>zero-v*r/bound
  const bottom=compact?392:281
  const visible=hide?-1:s.n-(s.done?0:1)
  const target=s.goal,cursor=s.stage==='align'||s.stage==='slide'?s.n:target
  return <g>
    {!compact&&<Label x={522} y={33} width={214} text={zh?'卷积和  y[n]':'Convolution  y[n]'} tone={teal} size={19} strong/>}
    <Tag x={l-(compact?54:35)} y={zero+6} size={17} color={teal} strong>{compact?'y[n]':'y'}</Tag>
    <Tag x={l-(compact?54:35)} y={bottom} size={17} color={navy} strong>n</Tag>
    {[-bound,bound].map(v=><g key={v}>
      <Guide x={l-20} u={X(4)+19} y={Y(v)} v={Y(v)} color={faint}/>
      <Tag x={l-(compact?53:38)} y={Y(v)+5} size={16} color={muted}>{signed(v)}</Tag>
    </g>)}
    <Guide x={l-20} u={X(4)+19} y={zero} v={zero} color={navy} dash={false}/>
    {outputs.map(j=>{
      const x=X(j),here=cursor===j,v=s.y[j]!,tip=Y(v)
      return <g key={j}>
        <Guide x={x} u={x} y={zero-r} v={zero+r} color={here?teal:faint} dash={!here}/>
        {j<=visible&&<g data-result="">
          <path d={`M${x} ${zero}V${tip}`} stroke={teal} strokeWidth={here?4:2.6}/>
          <Pin id={'sum'+j} word={`y[${j}] = ${signed(v)}`} x={x} y={tip} r={here?6:4.6} color={teal}/>
          <Tag x={compact?x+23:x} y={compact?tip+5:59} color={teal} size={17} strong>{signed(v)}</Tag>
        </g>}
        {here&&<rect x={x-16} y={bottom-19} width={32} height={24} rx={10} stroke={teal} fill={teal} fillOpacity={.08} strokeWidth={2}/>}
        <Tag x={x} y={bottom} size={17} color={here?teal:navy} strong={here}>{j}</Tag>
        {trying&&<Tap x={x} y={bottom-15} w={step-2} h={44} control="n" label={`${zh?'计算':'Compute'} y[${j}]`} value={j}/>}
      </g>
    })}
    <VerticalMark x={X(target)} left={l-18} right={X(4)+18} top={zero-r} bottom={zero+r} Y={Y} answer={s.y[target]!}/>
  </g>
}
export function FoldSum(scene:SceneProps){
  const hide=waitingForMark(useMark()),s=folding(scene.p,hide?0:scene.t)
  const board={scene,s,hide}
  return <g>
    <g transform={scene.compact?undefined:'translate(0 14)'}><Inputs {...board}/></g>
    {!scene.compact&&<Guide x={397} u={397} y={10} v={309} color={faint} dash={false}/>}
    <Output {...board}/>
  </g>
}
