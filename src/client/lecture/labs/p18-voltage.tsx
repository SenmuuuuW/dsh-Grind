import {opening,voltageAxis} from '../../../model/lecture/labs/crossover.js'
import {Guide,Pin,Drag,Arrow,poly,spot,blue,teal,warm,ink,muted,faint,PlaceOnAxis,useMark,
  waitingForMark,type SceneProps} from './paper.js'
import {plane,space,clean,Clipped} from './plot-paper.js'
import {Txt,Trace} from './p18-ink.js'

export function Voltage({p,t,zh,compact,counterpart}:SceneProps){
  const {w,h}=space(compact),a=opening(p,t),mark=useMark(),wait=waitingForMark(mark)
  const axis=voltageAxis(p),b=counterpart?voltageAxis(counterpart):axis
  const low=Math.min(b.min,axis.min),high=Math.max(b.max,axis.max)
  const g=plane(w,h,0,2*a.width,low,high,{left:54,right:51,top:64,bottom:compact?185:151})
  const {X,Y}=g,mid=X(a.width)
  const word=(zh?'膜电位 ':'Voltage ')+(wait?'?':a.v.toFixed(1))+' mV'
  const peak=(q:typeof a)=>Math.max(Math.abs(q.eb-q.ea)*q.ga,Math.abs(q.volts(q.width)-q.eb)*q.gb)
  const max=Math.max(peak(a),counterpart?peak(opening(counterpart,t)):0)
  const x=compact?175:302,len=compact?108:207,unit=len/(max||1)
  const baseline=compact?301:236,row=compact?38:32
  const sum=a.na+a.k,almost=!!max&&Math.abs(sum)<1e-12*max
  const trend=almost||!sum?zh?'平稳':'Flat':sum>0?zh?'下降':'Fall':zh?'上升':'Rise'
  const current=(v:number)=>v>0?'+'+clean(v,3):clean(v,3)
  // 两个反转电位接近或重合时，两条线仍在真实高度，只把标注引开。
  const diff=Y(a.eb)-Y(a.ea),dy=Math.max(0,22-Math.abs(diff))*(diff<0?-1:1)/2
  const baseY=(Y(a.ea)+Y(a.eb))/2
  const lift=dy?Math.min(g.b-14,Math.max(g.t+14,baseY))-baseY:0
  return <g>
    <Txt x={w/2} y={22} w={w-20} text={wait?word:word+'  ·  '+trend} c={blue} bold size={19} id="membrane"/>
    {[0,1].map(i=><Txt key={i} x={X(a.width*(i+.5))} y={48} w={(g.r-g.l)*.48} size={16}
      text={i?zh?'钠通道关':'Na closed':zh?'钠通道开':'Na open'}
      c={!wait&&a.open===!i?blue:muted} bold={!wait&&a.open===!i}/>)}
    {!wait&&<rect x={a.open?g.l:mid} y={g.t} width={mid-g.l} height={g.b-g.t} fill={blue} opacity={.055}/>}
    {[low,...(Y(0)>g.t+20&&Y(0)<g.b-20?[0]:[]),high].map(v=><g key={v}>
      <Guide x={g.l} u={g.r} y={Y(v)} v={Y(v)} color={v?faint:muted} dash={!!v}/>
      <Txt x={g.l-10} y={Y(v)+5} w={40} text={clean(v,5)} size={15} c={muted} align="end"/>
    </g>)}
    <Guide x={g.l} y={g.t} u={g.l} v={g.b} color={muted} dash={false}/>
    <Guide x={mid} y={g.t} u={mid} v={g.b} color={warm} width={2}/>
    {[0,a.width,2*a.width].map(v=><Txt key={v} x={X(v)} y={g.b+27} w={89} c={muted}
      text={clean(v,6)+(v?' ms':'')} size={15}/>)}
    <Guide x={g.l} u={g.r} y={Y(a.ea)} v={Y(a.ea)} color={warm}/>
    {a.ea!==a.eb&&<Guide x={g.l} u={g.r} y={Y(a.eb)} v={Y(a.eb)} color={teal}/>}
    {!!dy&&<g>
      <Guide x={g.r} u={g.r+10} y={Y(a.ea)} v={Y(a.ea)+lift-dy} color={warm} dash={false}/>
      <Guide x={g.r} u={g.r+10} y={Y(a.eb)} v={Y(a.eb)+lift+dy} color={teal} dash={false}/>
    </g>}
    <Txt x={g.r+28} y={Y(a.ea)+lift-dy+5} w={44} c={warm} text="Eₙₐ" size={17} id="ena" word={'Eₙₐ = '+a.ea+' mV'}/>
    <Txt x={g.r+28} y={Y(a.eb)+lift+dy+5} w={44} c={teal} text="Eₖ" size={17} id="ek" word={'Eₖ = '+a.eb+' mV'}/>
    {wait?<g>
      <Pin x={g.l} y={Y(a.eb)} color={muted} id="initial" word={'V₀ = '+a.eb+' mV'}/>
      <Txt x={w/2} y={g.b+63} w={w-20} c={ink} text={zh?'在竖虚线上标出关闭前的电压':'Mark V just before closure on the vertical'} size={17}/>
      {mark?.phase==='place'&&<Txt x={w/2} y={g.b+96} w={w-24} size={16} c={muted}
        text={zh?'点选高度，或用上下方向键微调':'Tap a height or adjust with ↑ and ↓'}/>}
    </g>:<g>
      <Clipped g={g}>
        {[0,1].map(i=>{
          const start=i*a.width,dt=Math.max(0,Math.min(a.ms-start,a.width))
          if(!dt)return null
          const tau=i?(a.gb?a.cap/a.gb:Infinity):(a.tau??Infinity)
          return <Trace key={i} points={poly(160,f=>{
            const ms=start+f*Math.min(dt,30*tau)
            return [X(ms),Y(a.volts(ms))]
          })+` ${X(start+dt)},${Y(a.volts(start+dt))}`} width={3} id={'interval'+i}
          name={i?zh?'关钠后':'After closure':zh?'钠通道开启期':'Na open interval'}/>
        })}
      </Clipped>
      <Guide x={X(a.ms)} y={Y(a.v)} u={X(a.ms)} v={g.b} color={blue}/>
      <circle data-answer={!mark||mark.phase==='done'?'':undefined} cx={X(a.ms)} cy={Y(a.v)} fill={blue} r={6.5} {...spot('voltage',word)}/>
      <Drag cx={X(a.ms)} cy={Y(a.v)} control="time" value={x=>3*g.u(x)/a.width} label={zh?'时间':'Time'}/>
      <Txt x={x-len*.66} y={baseline-24} w={len*.87} c={muted} size={15} text={zh?'流入 −':'In −'}/>
      <Txt x={x+len*.66} y={baseline-24} w={len*.87} c={muted} size={15} text={zh?'+ 流出':'+ Out'}/>
      <Txt x={w-12} y={baseline-24} w={w-x-len-16} c={muted} size={15} align="end" text="µA/cm²"/>
      <rect x={x-4} width={8} y={baseline-15} height={row*2+30} fill={muted} opacity={.2} rx={3}/>
      {[a.na,a.k,sum].map((v,i)=>{
        const y=baseline+row*i,c=[warm,teal,blue][i]!,name=['Na⁺','K⁺',zh?'净流':'Net'][i]!
        const value=i===2&&almost&&sum?'≈ 0':current(v)
        return <g key={i} {...spot(['Na','K','net'][i]!,name+'  '+current(v)+' µA/cm²')}>
          <Txt x={10} y={y+5} w={x-len-15} text={name} c={c} align="start" bold={i===2} size={17}/>
          <Guide x={x-len} u={x+len} y={y} v={y} color={faint} dash={false}/>
          <Guide x={x} u={x} y={y-9} v={y+9} color={muted} dash={false}/>
          <Arrow x1={x} x2={x+v*unit} y1={y} y2={y} color={c} width={i===2?4.2:3.4}/>
          <Txt x={w-12} y={y+5} w={w-x-len-20} align="end" text={value} size={16} c={c} bold={i===2}/>
        </g>
      })}
      <Txt x={x} y={baseline-24} size={15} c={muted} text={zh?'膜':'Membrane'} w={len*.67}/>
    </g>}
    {mark?.value!==undefined&&<circle data-mark="" cx={mid} cy={Y(mark.value)} r={11} fill="none" stroke={warm}
      strokeWidth={2.7} strokeDasharray="5 3" {...spot('guess',mark.describe(mark.value))}/>}
    <PlaceOnAxis x={g.l} y={g.t} width={g.r-g.l} height={g.b-g.t} zero={Y(0)} unit={-g.sy} vertical/>
  </g>
}
