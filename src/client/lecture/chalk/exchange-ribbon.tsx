import { key } from '../../../model/lecture/chalk/exchange-input.js'
import { moved, share } from '../../../model/lecture/chalk/exchange-model.js'
import { period } from '../../../model/lecture/chalk/exchange-report.js'
import { show, type Fraction } from '../../../model/lecture/chalk/exchange-number.js'
import { activate, color, dim, hair, ink, paper, shortName, type Props } from './exchange-shared.js'

interface Band {i:number;j:number;start:number;end:number;thick:number;amount:Fraction}
function ribbons(p:Props,y:(i:number)=>number,h:number){
  const {a,f}=p
  const top=(v:Fraction,i:number)=>y(i)-share(v,a.total)*h/2
  const left=f.src.map(top),right=f.dst.map(top)
  const strands:Band[]=[]
  for(const {index:i} of a.states)for(const {index:j} of a.states){
    const amount=f.cells[i]![j]!
    if(amount.n===0n)continue
    const thick=share(amount,a.total)*h
    strands.push({i,j,start:left[i]!,end:right[j]!,thick,amount})
    left[i]!+=thick;right[j]!+=thick
  }
  return {left:f.src.map(top),right:f.dst.map(top),strands}
}
function path(b:Band,x:number,z:number,span:number){
  const {start,end,thick}=b
  const c1=x+span*.42,c2=x+span*.58
  return 'M'+x+' '+start+' C'+c1+' '+start+' '+c2+' '+end+' '+z+' '+end+
    ' v'+thick+' C'+c2+' '+(end+thick)+' '+c1+' '+(start+thick)+' '+x+' '+(start+thick)+' Z'
}
function trace(b:Band,x:number,z:number,span:number){
  const a=b.start+b.thick/2,c=b.end+b.thick/2
  return 'M'+x+' '+a+' C'+(x+span*.42)+' '+a+' '+(x+span*.58)+' '+c+' '+z+' '+c
}
function arrow(b:Band,x:number,span:number,t:number){
  const u=1-t,delta=b.end-b.start
  const py=b.start+b.thick/2+(3*t*t*u+t*t*t)*delta
  const px=x+(.42*3*t*u*u+.58*3*t*t*u+t*t*t)*span
  const angle=Math.atan2(6*t*u*delta,span*3*(.42*u*u+.32*u*t+.42*t*t))*180/Math.PI
  return 'translate('+px+' '+py+')rotate('+angle+')'
}
export function Ribbon(p:Props) {
  const {f,a,zh,width:w,src,dst,selected,choose,select}=p
  const half=f.phase==='depart',balanced=f.phase==='balance'
  const narrow=w<485,side=narrow?Math.max(60,Math.min(80,w*.216)):Math.min(137,w*.225)
  const x=side+4,z=w-x,span=z-x
  const gap=a.states.length<4?narrow?77:85:a.states.length<6?62:52
  const vertical=gap*.86,head=30,height=head+gap*a.states.length+4
  const y=(i:number)=>head+(i+.5)*gap
  const {left,right,strands}=ribbons(p,y,vertical)
  const chosen=(b:Band)=>b.i===src&&b.j===dst
  const level=(b:Band)=>chosen(b)?3:b.j===selected?2:b.i!==b.j?1:0
  const caption=(i:number,j:number,amount:Fraction)=>
    a.states[i]!.name+' → '+a.states[j]!.name+' '+show(a.matrix[i]![j]!,true)+' · '+show(amount)
  const header=balanced?(zh?'平稳分布':'Stationary'):period(a,f.before,zh)
  const endHeader=balanced?(zh?'转一次后':'Next step'):half?(zh?'正在分配':'In transfer'):period(a,f.after,zh)
  const bandList=strands.toSorted((b,c)=>level(b)-level(c))
  const focus=a.byPair.get(key(src,dst))
  const account=moved(a,f,selected),state=a.states[selected]!
  const callouts=half&&a.states.length===2?a.moves.filter(m=>m.rate.n>0n):focus?[focus]:[]
  return <>
    <svg width={w} height={height} viewBox={'0 0 '+w+' '+height} role="group"
      aria-label={zh?'宽度表示转移量，从左向右读':'Band widths represent transferred amounts, read from left to right'}>
      <text x={side/2} y="17" textAnchor="middle" style={{fontSize:12,fill:dim}}>{header}</text>
      <text x={w-side/2} y="17" textAnchor="middle" style={{fontSize:12,fill:dim}}>{endHeader}</text>
      <path d={'M'+(x+12)+' 12H'+(z-12)+'l-6 -4m6 4l-6 4'} stroke={dim} opacity=".65" fill="none" strokeWidth="1.2"/>
      <path d={'M'+x+' '+head+'V'+(height-4)+' M'+z+' '+head+'V'+(height-4)} stroke={hair} strokeWidth="1" strokeDasharray="2 5"/>
      {bandList.map(b=>{
        const {i,j}=b,flat=i===j,tone=color(i),hot=chosen(b),name=caption(i,j,b.amount)
        const route=a.byPair.get(key(i,j)),weight=b.thick
        const stroke=flat&&!hot?.8:1.2
        return <g key={key(i,j)} data-chalk-id={route?.id} aria-label={name}
          {...activate(()=>flat?choose(i):select(i,j))}>
          <title>{name}</title>
          <path d={path(b,x,z,span)} fill={tone} fillOpacity={hot?.36:j===selected?.23:flat?.075:.12}
            stroke={tone} strokeOpacity={hot?.80:flat?.20:.38} strokeWidth={stroke}/>
          <path d={trace(b,x,z,span)} stroke={hot||weight<2?tone:'transparent'} strokeWidth={1.65} strokeDasharray={flat?'4 5':''}
            fill="none" opacity={hot?.9:.7}/>
          <path d={trace(b,x,z,span)} stroke="transparent" strokeWidth={Math.max(13,Math.min(weight,20))} fill="none"/>
          {(!flat||hot)&&<path transform={arrow(b,x,span,flat?.65:hot?.72:.79)}
            d="M-4 -4.5 L4 0 L-4 4.5 L-2.3 0 Z" stroke={paper} strokeWidth="2" paintOrder="stroke" fill={tone}/>}
          <path d={'M'+(x-2)+' '+b.start+'v'+weight+' M'+(z+2)+' '+b.end+'v'+weight}
            stroke={tone} strokeWidth="5"/>
        </g>
      })}
      {a.states.map(({id,name,index:i})=>{
        const position=y(i),title=shortName(name,side-7,14)
        const active=selected===i
        const fit=(q:Fraction)=>{
          const text=show(q)
          return text.length*7+3>side-6?show(q,false,4):text
        }
        const before=fit(f.src[i]!),after=fit(f.dst[i]!)
        const measure=(s:string)=>Math.max(12,Math.min(narrow?15:17,(side-10)/Math.max(1,s.length*.6)))
        const label=name+' '+before+(half?'':' → '+after)
        return <g key={id} data-chalk-id={id} aria-label={label} {...activate(()=>choose(i))}>
          <title>{label}</title>
          <rect x="0" y={position-23} width={side-4} height="46" fill="transparent"/>
          <rect x={w-side+4} y={position-23} width={side-4} height="46" fill="transparent"/>
          <g textAnchor="middle">
            <text x={side/2-2} y={position-5} style={{fontSize:14,fill:color(i),fontWeight:670}}>{title}</text>
            <text x={side/2-2} y={position+14} style={{fontSize:measure(before),fill:ink,fontWeight:560}}>{before}</text>
            <text x={w-side/2+1} y={position-5} style={{fontSize:14,fill:color(i),fontWeight:670}}>{title}</text>
            <text x={w-side/2+1} y={position+14} style={{fontSize:measure(after),fill:active?color(i):ink,fontWeight:active?700:540}}>
              {half?'…':after}
            </text>
          </g>
          {active&&!half&&<path d={'M'+(w-side+12)+' '+(position+20)+'h'+(side-24)} stroke={color(i)} strokeWidth="1.5"/>}
          {f.src[i]!.n===0n&&<circle r="2.6" cx={x} cy={left[i]} fill={paper} stroke={color(i)}/>}
          {f.dst[i]!.n===0n&&<circle r="2.6" cx={z} cy={right[i]} fill={paper} stroke={color(i)}/>}
        </g>
      })}
    </svg>
    {half&&callouts.length>0?<div className="ex-row">
      {callouts.map(m=><button type="button" key={m.id} className="ex-select" onClick={()=>select(m.from,m.to)}
        style={{color:color(m.from)}} aria-pressed={m.from===src&&m.to===dst}>
        {a.states[m.from]!.name+' → '+a.states[m.to]!.name+'  ·  '+show(f.src[m.from]!)+' × '+show(m.rate,true)+' → '+show(f.cells[m.from]![m.to]!)}
      </button>)}
    </div>:<div className="ex-read">
      <b style={{color:color(selected)}}>{state.name}</b>
      {zh?'   原有 ':'   started with '}{show(f.src[selected]!)}
      <span style={{color:dim}}>{zh?'  −  转出 ':'  −  sent '}</span>{show(account.sent)}
      <span style={{color:dim}}>{zh?'  +  转入 ':'  +  received '}</span>{show(account.received)}
    </div>}
    <div className="ex-label">{zh?'色带越宽，转移量越大。':'Wider bands carry larger shares.'}
      {' '}{a.probability?(zh?'总概率 ':'Total probability '):(zh?'总量 ':'Total ')}{show(a.total)}{a.measure?' '+a.measure:''}</div>
  </>
}
