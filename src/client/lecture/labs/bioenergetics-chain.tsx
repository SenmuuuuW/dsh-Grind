import type { SceneProps } from './paper.js'
import { Arrow, Tag, blue, faint, ink, muted, seq, spot, teal, useMark, waitingForMark, warm } from './paper.js'
import { fmt } from '../../../model/lecture/labs/lab-kit.js'
import { FLOW_IN, FLOW_OUT, WATER, chainAt } from '../../../model/lecture/labs/bioenergetics-chain.js'
import { Electron, Letter, Print, Proton, Rail, Ticket, azure, keyline, mix, navy, shaft, slate, smooth } from './bioenergetics-ink.js'
import { Bilayer, Complex, Synthase } from './bioenergetics-membrane.js'

type Batch=ReturnType<typeof chainAt>
type XY=[number,number]
function position(w:number,h:number) {
  const s=Math.min(h/355,w/395), y=h*.464
  const I=w*.12, III=w*.358, IV=w*.607, V=w*.86
  const top=h*.23, before=h*.593, rim=V+s*20
  const Q=(I+III)/2, cyt=(III+IV)/2
  const port={I:I-23*s,III:III-23*s,IV:IV+22*s}
  return {I,III,IV,V,Q,cyt,y,s,w,h,top,before,rim,port}
}
type Layout=ReturnType<typeof position>
const between=(x:number,lo:number,hi:number)=>smooth((x-lo)/(hi-lo))
const along=([x,y]:XY,[u,v]:XY,q:number):XY=>[mix(x,u,q),mix(y,v,q)]
const quench=(t:number,q:number)=>t<q?'#a7cafa':blue

function pumps(a:Batch,g:Layout,waiting:boolean){
  const {I,III,IV,V,port,top,before,rim,w,h,s}=g
  const show=(num:number)=>waiting?'':num?'+'+num:'0'
  const lane=(x:number,active:boolean,key:string,down=false)=><g data-flow={key} opacity={active?1:.36}>
    <Arrow x1={x} y1={down?top+14:before} x2={x} y2={down?before:top+14} color={navy} width={5.7}/>
    <Arrow x1={x} y1={down?top+14:before} x2={x} y2={down?before:top+14} color="#ff9787" width={3.5}/>
  </g>
  return <g>
    {!a.viaII&&lane(port.I,a.t>=.25,'I')}
    {lane(port.III,a.t>=2.25,'III')}
    {lane(port.IV,a.t>=4.5,'IV')}
    {a.t>=WATER&&a.progress>0&&lane(rim,true,'return',true)}
    <Tag x={I+4} y={h*.333} strong size={16.5} color={warm}>{show(a.first)}</Tag>
    <Tag x={III+4} y={h*.333} strong size={16.5} color={warm}>{show(a.third)}</Tag>
    <Tag x={IV-3} y={h*.333} strong size={16.5} color={warm}>{show(a.fourth)}</Tag>
    <Tag x={V} y={h*.333} strong size={16.5} color={warm}>{a.t>WATER?(a.back?'−'+a.back:'0'):''}</Tag>
    {a.path.map(({site,index,start,arrive},i)=>{
      if(a.t<start)return null
      const x=port[site], endX=g[site]+(index-(site==='IV'?.5:1.5))*21*s
      const flow=between(a.t,start,arrive), returnIndex=a.path.length-i-1
      const back=Math.max(0,Math.min(1,a.progress-returnIndex))
      const slot:XY=[w*.259+returnIndex*19.5*s,h*.702]
      const at:XY=[endX,top], edge:XY=[rim,top], below:XY=[rim,before], exit:XY=[w*.505,h*.615]
      let xy:XY
      if(a.t<arrive)xy=[mix(x,endX,between(flow,.55,1)),mix(before,top,flow)]
      else if(!back)xy=at
      else if(back<FLOW_IN)xy=along(at,edge,between(back,0,FLOW_IN))
      else if(back<FLOW_OUT)xy=along(edge,below,between(back,FLOW_IN,FLOW_OUT))
      else if(back<.86)xy=along(below,exit,between(back,FLOW_OUT,.86))
      else xy=along(exit,slot,between(back,.86,1))
      return <g key={i} data-pump={site} data-side={back>=FLOW_OUT?'matrix':back>0?'return':a.t>=arrive?'ims':'out'}>
        <Proton x={xy[0]} y={xy[1]} r={9.4*s}/>
      </g>
    })}
  </g>
}

/** Q 携带一对电子。III 与 IV 之间的两个电子依次通过细胞色素 c。 */
function carriers(a:Batch,g:Layout,uid:string){
  const {I,III,IV,Q,cyt,y,s,h}=g,t=a.t
  const low=y+19.5*s, high=h*.348
  const qx=Q+Math.min(22,(III-I)*.105)*(2*between(t,1.5,2.25)-1)
  const a1:XY=[III+14*s,high],a2:XY=[IV-14*s,high]
  const cytochrome=(n:number)=>between(t,3.25+n*.625,3.875+n*.625)
  const q=cytochrome(0)+cytochrome(1)
  const moving=t>=3.25&&t<4.5
  // 电子先横移至复合体边缘再转弯。避免经过 III、IV 的罗马数字。
  const bend=(bottom:XY,top:XY,side:number,u:number):XY=>{
    const x=top[0]+side*13*s
    return u<.31?along(bottom,[x,low],between(u,0,.31)):
      u<.78?along([x,low],[x,high],between(u,.31,.78)):along([x,high],top,between(u,.78,1))
  }
  const bead=(n:number):XY=>{
    const dx=(n-.5)*17*s
    const start:XY=[I-dx,h*.654],entry:XY=[I-dx,low],pair:XY=[qx-dx,low]
    const iii:XY=[III-dx,low],iv:XY=[IV-dx,low]
    if(t<.7)return along(start,entry,between(t,0,.7))
    if(t<1.5)return along(entry,pair,between(t,.8,1.5))
    if(t<2.25)return pair
    if(t<2.8)return along(pair,iii,between(t,2.25,2.8))
    if(t<3.25+n*.625) {
      const u=between(t,2.8+n*.67,3.25+n*.625)
      return bend(iii,a1,1,u)
    }
    if(t<3.875+n*.625)return along(a1,a2,cytochrome(n))
    if(t<4.45+n*.625){
      const u=between(t,3.875+n*.625,4.45+n*.625)
      return bend(iv,a2,-1,1-u)
    }
    return along(iv,[IV-dx,h*.687],between(t,5.07,WATER))
  }
  return <g data-transfers="">
    <path d={`M${I+19*s} ${low}H${III-20*s}`} opacity=".79" fill="none" stroke="#f1f5fc" strokeWidth={6.5}/>
    <path d={`M${I} ${h*.653}V${low}H${III}Q${a1[0]+25} ${low} ${a1[0]} ${high}H${a2[0]}Q${a2[0]-23} ${low} ${IV} ${low}V${h*.68}`}
      fill="none" stroke={blue} strokeWidth={2.2} strokeDasharray="3 5" opacity=".8"/>
    <Arrow x1={Q-5} x2={III-18*s} y1={low} y2={low} color={quench(t,1.5)} width={2.8}/>
    <Arrow x1={cyt-14} x2={cyt+14} y1={high} y2={high} color={quench(t,3.25)} width={2.8}/>
    <Ticket x={qx} y={y-7*s} h={23*s} w={27*s} size={15.5*s} fill={t>1.25&&t<2.8?azure:slate} text="Q" id={uid}/>
    <Tag x={cyt} y={h*.304} size={14.5} color={blue} strong>Cyt c</Tag>
    {moving&&<ellipse cx={mix(a1[0],a2[0],q%1)} cy={high} rx={14*s} ry={11*s} stroke={navy} fill={slate} strokeWidth={1.6}/>}
    {t<WATER&&[0,1].map(i=>{
      const [x,y]=bead(i)
      return <Electron key={i} x={x} y={y} r={7.25*s}/>
    })}
  </g>
}

function acceptor(a:Batch,g:Layout,zh:boolean){
  const {IV,h,s}=g
  const end=h*.69
  const q=between(a.t,4.55,WATER)
  return <g {...spot('chemical',a.water?'H₂O':'½ O₂')} data-acceptor={a.water?'water':'oxygen'}>
    {a.water?<g transform={`translate(${IV} ${end})`}>
      <circle r={13*s} fill="#e3d0fc" stroke={navy} strokeWidth={2}/>
      <Letter size={14}>O</Letter>
      {[-1,1].map(n=><g key={n} transform={`translate(${n*16*s} ${12*s})`}>
        <circle r={8.8*s} fill="#ffd4c2" stroke={navy} strokeWidth={1.5}/><Letter size={11}>H</Letter>
      </g>)}
    </g>:<g>
      <g opacity={1-between(q,.55,.94)}>
        <Tag x={IV} y={end+7} size={17} color={keyline} strong>½ O₂</Tag>
      </g>
      {a.t>=4&&[-1,1].map(n=><g key={n} data-chemical="">
        <Proton x={IV+n*mix(39,14,q)*s} y={end+mix(7,14,q)} r={9*s}/>
      </g>)}
    </g>}
    {a.t>=4&&!a.water&&<Tag x={IV} y={h*.778} color={muted} size={14.5}>{zh?'成水另用':'To water'}</Tag>}
  </g>
}

export function Chain({p,t,uid,zh,compact,pairHeight,focus}:SceneProps){
  const wait=waitingForMark(useMark())
  const a=chainAt(p,wait?0:t)
  const w=compact?400:640,h=pairHeight??(compact?400:320)
  const g=position(w,h),{I,III,IV,V,y,s}=g
  const donor=a.viaII?(a.t<1.5?zh?'琥珀酸':'Succinate':zh?'延胡索酸':'Fumarate'):(a.t<1.5?'NADH':'NAD⁺')
  const ledger=[['out',zh?'向外 H⁺':'Out H⁺',a.out,warm],['back',zh?'已回流 H⁺':'Returned H⁺',a.back,teal],
    ['angle',zh?'c₈ 转角':'c₈ angle',fmt(a.angle,1)+'°',shaft]] as const
  return <g data-energy="chain">
    <Print id={uid}/>
    <Rail x={I} y={compact?33:30} span={III-I} control="donor" values={zh?['NADH','琥珀酸']:['NADH','Succinate']} n={p.donor!} label={zh?'电子来源':'Donor'}/>
    {compact&&!zh?<g>
      <Tag x={w*.55} y={17} size={14} strong>Planned</Tag>
      <Tag x={w*.55} y={34} size={14} strong>return</Tag>
    </g>:<Tag x={w*.54} y={26} size={15} strong>{zh?'计划回流':'Planned return'}</Tag>}
    <Rail x={w*(compact?.66:.635)} y={compact?33:30} span={w*(compact?.28:.3)} control="back" values={seq(7).map(String)} n={p.back!} label={zh?'计划回流':'Planned return'}/>
    <rect x={5} y={h*.185} width={w-10} height={h*.091} rx={16} fill="#ff8a7d" opacity={.022+a.outside*.017}/>
    <Tag x={12} y={h*.171} anchor="start" strong size={compact?15:16}>{zh?'膜间隙 · [H⁺] 高':'Intermembrane space · high [H⁺]'}</Tag>
    <Tag x={w-12} y={h*.171} anchor="end" size={compact?15:16} strong color={warm}>{zh?'本批留在外侧 ':'Outside '} {wait?'?':a.outside} H⁺</Tag>
    <Bilayer w={w} cy={y} h={h*.129} id={uid}/>
    <Complex x={I} y={y} s={s} id={uid} site={a.viaII?'II':'I'} active={a.t<1.5}/>
    <Complex x={III} y={y} s={s} id={uid} site="III" active={a.t>=2.25&&a.t<3.5}/>
    <Complex x={IV} y={y} s={s} id={uid} site="IV" active={a.t>=4&&a.t<WATER}/>
    <Synthase x={V} y={y} s={s} id={uid} angle={a.angle}/>
    <Tag x={I} y={h*.718} size={16} color={blue} strong>{donor}</Tag>
    <Tag x={V} y={h*.768} size={15} color={shaft} strong>{zh?'ATP 合酶':'ATP synthase'}</Tag>
    <Tag x={12} y={h*.782} anchor="start" size={compact?15:16} strong>{zh?'基质 · [H⁺] 低':'Matrix · low [H⁺]'}</Tag>
    {pumps(a,g,wait)}
    {carriers(a,g,uid)}
    {acceptor(a,g,zh)}
    <path d={`M14 ${h*.81}H${w-14}`} stroke={faint} strokeWidth={1.5}/>
    <g data-result={!wait&&a.water?a.out:undefined}>
      {ledger.map(([key,label,n,hue],i)=>{
        const x=w*(i+.5)/3
        return <g key={key} {...spot(key,label+' '+(wait?'?':n))}>
          {focus===key&&<path d={`M${x-w*.11} ${h*.81}h${w*.22}`} stroke={hue} strokeWidth={3.5}/>}
          <Tag x={x} y={h*.879} color={hue} size={16} strong>{label}</Tag>
          <Tag x={x} y={h*.966} size={23} color={wait?muted:ink} strong>{wait?'?':n}</Tag>
        </g>
      })}
    </g>
  </g>
}
