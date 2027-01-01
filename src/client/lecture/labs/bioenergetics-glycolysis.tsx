import type { SceneProps } from './paper.js'
import { Tag, blue, faint, ink, muted, seq, spot, teal, useMark, waitingForMark, warm } from './paper.js'
import { glycolysisAt } from '../../../model/lecture/labs/bioenergetics-transfer.js'
import { Carbon, Counter, Phosphate, Print, Rail, Ticket, azure, keyline, mix, shaft, slate, smooth, wash } from './bioenergetics-ink.js'

type Sugar = ReturnType<typeof glycolysisAt>
type Position = { x:number; y:number }
function branch(x:number,y:number,sign:number,d:number,gap:number,opened:number) {
  const mid=x+gap*sign*opened
  const cy=y+sign*1.5*d*(1-opened)
  // 第三个碳外的一枚 P 来自前半段。另一端的 P 在两条支路氧化时由游离磷酸提供。
  const at=(index:number):Position=>({x:mid+sign*(index===1?-1:1)*d*.315, y:cy+sign*(index-1)*d})
  return {mid,cy,at}
}
function Branch({a,x,y,sign,gap,d,opened,wait,zh,id}:{a:Sugar; x:number; y:number; sign:number; gap:number; d:number; opened:number; wait:boolean; zh:boolean; id:string}){
  const {mid,cy,at}=branch(x,y,sign,d,gap,opened)
  const start=at(0),end=at(2),outer=at(3),inner=at(-1)
  const before=sign===-1?0:1,t=a.t
  const load=smooth(t-before)
  const pick=smooth(t-3)
  const payout=smooth(t-4),finish=smooth(t-5)
  const r=Math.min(11.8,d*.404)
  const angle=sign*9
  const grant=t>=4&&t<6
  const leaving=t<5?payout:finish
  const depot={x:mid,y:y+2.9*d}
  const pos=(from:Position,to:Position,p:number,bend:number):Position=>({
    x:mix(from.x,to.x,p)+Math.sin(p*Math.PI)*bend,y:mix(from.y,to.y,p),
  })
  const source={x:x+sign*Math.max(d*1.85,Math.min(85,gap)),y:y+sign*.55*d}
  const old=t<5?pos(source,outer,load,sign*d*.5):pos(outer,depot,finish,sign*d)
  const added=t<4?pos({x:mid-sign*d*.95,y:cy-sign*d*2.45},inner,pick,0):pos(inner,depot,payout,-sign*d*.95)
  const text=zh?'一条三碳支路':'One three-carbon branch'
  return <g>
    <g {...(opened===1?spot(id+'-triose',text):{})}>
      <polyline points={seq(3).map(i=>at(i).x+','+at(i).y).join(' ')} fill="none" stroke={keyline} strokeWidth={4}/>
      {load===1&&t<=5&&<path d={`M${end.x} ${end.y}L${outer.x} ${outer.y}`} stroke={keyline} strokeWidth={3}/>}
      {pick===1&&t<=4&&<path d={`M${start.x} ${start.y}L${inner.x} ${inner.y}`} stroke={keyline} strokeWidth={3}/>}
      {seq(3).map(i=><Carbon key={i} {...at(i)} r={r}/>)}
    </g>
    {!wait&&t>=before&&t<before+1&&<g transform={`rotate(${angle} ${source.x} ${source.y})`}>
      <Ticket {...source} w={40} h={22} text={load<.2?'ATP':'ADP'} size={13} fill={load<.2?'#ffc042':slate}/>
    </g>}
    {grant&&<g opacity={Math.sin(Math.PI*leaving)**.5}>
      <Ticket {...depot} w={42} h={21} text={leaving<.84?'ADP':'ATP'} size={13} fill={leaving<.84?slate:'#ffc042'}/>
    </g>}
    {t>before+.1&&t<5.86&&<Phosphate {...old} r={r*1.07}/>}
    {t>3&&t<4.86&&<Phosphate {...added} r={r*1.07} free={t<3.8}/>}
    {t>3&&t<4&&<g opacity={Math.sin(Math.PI*pick)**.45}>
      <Ticket x={mid} y={cy+mix(1.66*d,3.32*d,pick)} text="NADH" size={12} w={50} h={22} fill={azure}/>
    </g>}
  </g>
}

/** 保留共同起点，停在最后一帧也能认出哪两个三碳片段配成一组。 */
function Fork({x,y,gap,d,open}:{x:number;y:number;gap:number;d:number;open:number}){
  const y0=y-3.03*d
  return <g transform={`translate(${x} ${y0})`} opacity={smooth((open-.55)/.45)} data-fork="">
    {[-1,1].map(sign=><g key={sign} transform={`scale(${sign},1)`}>
      <path d={`M14 0H${gap-12}Q${gap} 0 ${gap} ${.4*d}`} stroke={keyline} strokeWidth={2} opacity=".75" fill="none"/>
      <path d={`M${gap-4.4} ${.32*d}h8.8l-4.4 6Z`} fill={keyline}/>
    </g>)}
    <rect x={-17} y={-10.5} width={34} height={21} rx={10.5} fill={wash} stroke={keyline} strokeWidth={1.25}/>
    <Tag x={0} y={4.8} size={14.5} strong color={keyline}>6C</Tag>
  </g>
}

export function Glycolysis({p,t,zh,uid,compact,pairHeight,focus}: SceneProps) {
  const wait=waitingForMark(useMark())
  const a=glycolysisAt(p,wait?0:t)
  const w=compact?400:640,h=pairHeight??(compact?400:320)
  const lane=(w-16)/a.n,gap=Math.min(w*.17,lane*.255)
  const cy=h*.46,d=Math.min(h*.056,24)
  const opened=smooth(a.t-2)
  const label=zh?'葡萄糖分子数':'Glucose molecules'
  const stage=a.label[zh?0:1]
  const atoms=a.stage<3?6:3
  const dim=compact?15:16
  const net=a.net===0?'0':a.net<0?'−'+Math.abs(a.net):'+'+a.net
  const items=[
    {key:'spent',label:zh?'投入 ATP':'ATP spent',n:a.used,value:String(a.used),hue:ink},
    {key:'made',label:zh?'生成 ATP':'ATP made',n:a.made,value:String(a.made),hue:shaft},
    {key:'net',label:zh?'净得 ATP':'Net ATP',n:a.net,value:net,hue:a.net<0?warm:teal},
    {key:'nadh',label:'NADH',n:a.nadh,value:String(a.nadh),hue:blue},
  ]
  return <g data-energy="glycolysis">
    <Print id={uid}/>
    <Tag x={16} y={28} anchor="start" size={18} strong>{zh?'葡萄糖':'Glucose'} × {a.n}</Tag>
    <Rail control="glucose" x={w-155} y={34} span={116} start={1} values={['1','2','3']} n={a.n} label={label}/>
    <Tag x={w/2} y={h*.18+4} color={blue} size={compact?17:18} strong>{stage} · {a.branches} × {atoms}C</Tag>
    {seq(a.n).map(i=>{
      const x=8+lane*(i+.5)
      const ends=[-1,1].map(s=>branch(x,cy,s,d,gap,opened).at(0))
      return <g key={i} data-glucose={i+1}>
        {i>0&&<path d={`M${x-lane*.5} ${cy-d*3}v${d*6}`} stroke={faint} strokeDasharray="3 7" strokeWidth={1.5}/>}
        {opened>.55&&<Fork x={x} y={cy} gap={gap} d={d} open={opened}/>}
        {opened<.28&&<path d={`M${ends[0]!.x} ${ends[0]!.y}L${ends[1]!.x} ${ends[1]!.y}`} strokeWidth={4} stroke={keyline} opacity={1-opened/.28}/>}
        {[-1,1].map(s=><Branch key={s} a={a} x={x} y={cy} sign={s} gap={gap} d={d} opened={opened} wait={wait} zh={zh} id={`chain${i}-${s}`}/>)}
      </g>
    })}
    <path d={`M14 ${h*.7}H${w-14}`} stroke={faint} strokeWidth={1.5}/>
    {items.map((row,i)=>{
      const x=w*(i+.5)/4
      const active=focus===row.key
      return <g key={row.key} {...spot('tally-'+row.key,row.label+' '+(wait?'?':row.value))}>
        {active&&<path d={`M${x-w*.095} ${h*.7}h${w*.19}`} stroke={row.hue} strokeWidth={3.4}/>}
        <Tag x={x} y={h*.7+24} strong={active} color={row.hue} size={dim}>{row.label}</Tag>
        <Tag x={x} y={h*.7+53} strong color={wait?muted:row.hue} size={23}>{wait?'?':row.value}</Tag>
        {!wait&&(row.key==='net'
          ?<Tag x={x} y={h*.945+4} size={dim} color={muted}>{a.made} − {a.used}</Tag>
          :<Counter x={x} y={h*.945} kind={row.key==='nadh'?'NADH':'ATP'} n={row.n} size={compact?10:12}/>)}
      </g>
    })}
  </g>
}
