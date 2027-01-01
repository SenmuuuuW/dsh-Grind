import type { SceneProps } from './paper.js'
import { Tag, blue, faint, ink, muted, seq, spot, teal, useMark, waitingForMark, warm } from './paper.js'
import { cycleAt } from '../../../model/lecture/labs/bioenergetics-cycle.js'
import { Carbon, Letter, Print, Rail, keyline, mix, navy, shade, shaft, smooth, wash } from './bioenergetics-ink.js'

type Point = { x:number;y:number }
type Turn = ReturnType<typeof cycleAt>
const sixth=Math.PI/3

/** 一枚菱形只跟随一个碳。点的局部排布方便数数，不是结构式或碳原子编号。 */
function layout(w:number,h:number){
  const cx=w*.327, cy=h*.446, rx=w*.216, ry=h*.207, d=Math.min(24,h*.064)
  const center=(step:number):Point=>({x:cx+rx*Math.sin(sixth*(step-2)),y:cy-ry*Math.cos(sixth*(step-2))})
  const tray=w*.827
  const landing=(i:number):Point=>i===6?{x:tray,y:h*.365}:{x:tray+(.5-i)*w*.157,y:h*.61}
  const relative=(i:number,stage:number):Point=>{
    if(stage<2&&i>=4) return {x:i-4.5,y:0}
    // 先保留两行草酰乙酸，乙酰碳从上方接入。依次移走下排两颗，剩余两排整体居中。
    const rows=stage===2||stage===3?3:2
    return {x:i<4?.5-i%2:i-4.5,y:i>=4?-(rows-1)/2:stage>=4?.5:(rows-1)/2-Math.floor(i/2)}
  }
  const locate=(i:number,stage:number,link:boolean):Point=>{
    if((i===6&&stage>=1)||(i<2&&stage>=i+3))return landing(i)
    const pos=stage<2?center(i<4?1:2):center(stage)
    const local=relative(i,stage)
    const middle=link&&stage===0&&i>=4?-.5:0
    return {x:pos.x+d*(local.x+middle),y:pos.y+d*local.y}
  }
  return {cx,cy,rx,ry,tray,center,landing,d,locate}
}
type Layout = ReturnType<typeof layout>

function orbit(a:Turn,g:Layout,uid:string){
  const {cx,cy,rx,ry,center}=g
  const f=Math.max(1,a.stage+smooth(a.t-a.stage))
  const degree=(f-1)/6
  const path=`M${cx-rx} ${cy}a${rx} ${ry} 0 1 1 ${rx*2} 0a${rx} ${ry} 0 1 1 ${-rx*2} 0`
  return <g>
    <path d={path} fill="none" stroke={wash} strokeWidth={16}/>
    <path d={path} fill="none" stroke={shade(uid)} strokeWidth={11} opacity=".35"/>
    {seq(6).map(i=>{
      const from=center(i+1),to=center(i+2),arrow=center(i+1.5)
      const r=(i-.5)*sixth
      const angle=Math.atan2(ry*Math.sin(r),rx*Math.cos(r))*180/Math.PI
      const color=degree*6>=i+.5?keyline:muted
      return <g key={i}>
        <path d={`M${from.x} ${from.y}A${rx} ${ry} 0 0 1 ${to.x} ${to.y}`}
          fill="none" stroke={keyline} pathLength="1" strokeDasharray={`${Math.min(1,Math.max(0,f-i-1))} 1`} strokeWidth={3}/>
        <path transform={`translate(${arrow.x} ${arrow.y}) rotate(${angle})`} d="M-5 -6L7 0 -5 6 -2 0Z" fill={color}/>
        {Math.abs(f-i-1)>.47&&!(i===0&&f>=6.53)&&!(i===1&&a.t<2)&&<circle cx={from.x} cy={from.y} r={3.6} stroke={color} fill="var(--lab-paper)" strokeWidth={1.7}/>}
      </g>
    })}
  </g>
}

function atom(i:number,a:Turn,g:Layout,id:string){
  const from=g.locate(i,a.stage,a.link), to=g.locate(i,Math.min(7,a.stage+1),a.link)
  const depart=i===6?1:i<2?i+3:Infinity
  const q=smooth(a.t-a.stage)
  const release=smooth(2*(a.t-depart)+1)
  const ejected=a.t>=depart
  const {d}=g
  // 第一枚放到远端，第二枚放在近端。先降到收集行，再向右平移，避免经过标题或旧的 CO₂。
  const leaving=depart===a.stage+1
  const x=mix(from.x,to.x,leaving&&i===0?q**1.5:q)
  const y=mix(from.y,to.y,leaving?Math.sin(q*Math.PI/2):q)
  const r=mix(d*.458,9,release)
  return <g key={i} data-origin={i===6?'pyruvate':i>=4?'acetyl':'oxaloacetate'} data-released={ejected||undefined}
    {...spot(id+'-carbon-'+i,ejected?'CO₂':i>=4&&i<6?'◆ C':'C')}>
    {release>0&&<g opacity={release}>
      {[-1,1].map(side=><g key={side} transform={`translate(${x+side*(r+9.6)} ${y})`}>
        <path d={`M${-side*10} -2h${side*5}M${-side*10} 2h${side*5}`} stroke={keyline} strokeWidth={1.8}/>
        <circle r={7.7} fill="#e8ddff" stroke={navy} strokeWidth={1.7}/>
        <Letter size={11.5}>O</Letter>
      </g>)}
    </g>}
    <Carbon x={x} y={y} r={r} marked={i===4||i===5}/>
    {ejected&&<Letter x={x} y={y} size={12} color="white">C</Letter>}
  </g>
}

export function Cycle({p,t,uid,zh,compact,pairHeight,focus}:SceneProps){
  const wait=waitingForMark(useMark())
  const a=cycleAt(p,wait?0:t)
  const w=compact?400:640,h=pairHeight??(compact?400:320)
  const g=layout(w,h),{cx,cy,tray}=g
  const pre=a.stage<2
  const label=a.label[zh?0:1]
  const short=compact&&!zh&&a.stage===3?'α-KG':label
  const count=(pre?a.inPath-4:a.inPath)+'C'
  const totals=[['co2','CO₂',a.co2,warm],['nadh','NADH',a.nadh,blue],['fad','FADH₂',a.fad,teal],['gtp','GTP',a.gtp,shaft]] as const
  return <g data-energy="cycle">
    <Print id={uid}/>
    <Tag x={15} y={28} anchor="start" size={18} strong>{zh?'第一圈':'Turn 1'}</Tag>
    <Rail control="entry" n={p.entry!} x={w*.468} y={34} span={w*.36} label={zh?'起点':'Start'}
      values={zh?['乙酰辅酶 A','丙酮酸']:['Acetyl-CoA','Pyruvate']}/>
    {orbit(a,g,uid)}
    <path d={`M${w*.652} ${h*.18}V${h*.701}M${w*.696} ${h*.452}H${w*.96}`} stroke={faint} strokeWidth={1.5}/>
    <Tag x={tray} y={h*.277} strong color={focus==='fromLink'?warm:ink} size={16}>{zh?'入环前':'Before cycle'}</Tag>
    <Tag x={tray} y={h*.53} strong color={focus==='fromCycle'?warm:ink} size={16}>{zh?'环内':'In the cycle'}</Tag>
    {!a.link&&<Tag x={tray} y={h*.365+5} color={muted} size={15}>{zh?'未计入':'Omitted'}</Tag>}
    {a.link&&a.t<=0&&<Tag x={tray} y={h*.365+6} color={muted} size={18}>{wait?'?':'—'}</Tag>}
    {a.t<=2&&<Tag x={tray} y={h*.61+6} color={muted} size={18}>{wait?'?':'—'}</Tag>}
    <g {...spot('skeleton',label+' '+count)}>
      <Tag x={cx} y={cy-3} color={keyline} strong size={compact&&!zh?14.8:17}>{short}</Tag>
      <Tag x={cx} y={cy+21} color={focus==='skeleton'?blue:ink} strong size={18}>{count}</Tag>
    </g>
    {pre&&<g opacity={1-smooth(a.t-1)}>
      <Tag x={g.center(1).x} y={cy+4} color={keyline} size={15} strong>{zh?'草酰乙酸':'OAA'}</Tag>
      <Tag x={g.center(1).x} y={cy+25} size={16} strong>4C</Tag>
    </g>}
    {seq(a.link?7:6).map(i=>atom(i,a,g,uid))}
    <path d={`M16 ${h*.754}H${w-16}`} stroke={faint} strokeWidth={1.5}/>
    <g data-result={!wait&&a.stage===7?a.co2:undefined}>
      {totals.map(([key,label,n,hue],i)=>{
        const x=w*(i+.5)/4
        return <g key={key} {...spot('total-'+key,label+' '+(wait?'?':n))} data-total={key}>
          {focus===key&&<path d={`M${x-w*.088} ${h*.754}h${w*.176}`} stroke={hue} strokeWidth={3.4}/>}
          <Tag x={x} y={h*.85} size={17} color={hue} strong>{label}</Tag>
          <Tag x={x} y={h*.948} size={24} color={wait?muted:ink} strong>{wait?'?':n}</Tag>
        </g>
      })}
    </g>
  </g>
}
