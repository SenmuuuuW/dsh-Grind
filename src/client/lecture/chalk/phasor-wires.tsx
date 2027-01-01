import type { ReactNode } from 'react'
import { instantaneous, mag, pair } from '../../../model/lecture/chalk/phasor-complex.js'
import { angleAt, nominal, source, type Edge } from '../../../model/lecture/chalk/phasor-net.js'
import type { Group } from '../../../model/lecture/chalk/phasor-group.js'
import { nominalFact } from '../../../model/lecture/chalk/phasor-report.js'
import { arrow, blue, choose, color, hint, hot, ink, paper, row, span, sub, type Shared } from './phasor-ui.js'

function Label({x,y,text,tone=ink,bold=false}:{x:number;y:number;text:string;tone?:string;bold?:boolean}){
  return <text x={x} y={y+4.3} stroke="none" fill={tone} fontSize={bold?13.5:12.5}
    textAnchor="middle" fontWeight={bold?640:460}>{text}</text>
}
function joint(x:number,y:number,id?:string){
  return <g key={x+':'+y+':'+id}>
    <circle cx={x} cy={y} r="3" stroke="none" fill={ink}/>
    {id&&<>
      <rect x={x-span(id)/2-3} y={y-25} width={span(id)+6} height="17" rx="2" fill={paper} stroke="none"/>
      <Label x={x} y={y-17} text={id} tone={sub}/>
    </>}
  </g>
}
function glyph(p:Edge,flip:boolean,tone:string){
  const a=flip?-1:1
  switch(p.kind){
    case 'resistor':return <>
      <rect x="-19" y="-7" width="38" height="14" fill={paper} rx=".7"/>
      <path d="M-15 -3H15" opacity=".24" strokeWidth="1.3"/>
    </>
    case 'inductor':return <path d="M-19 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0"/>
    case 'capacitor':return <>
      <path d="M-19 0H-4M4 0H19"/>
      <path d="M-4 -12v24M4 -12v24" strokeWidth="2.6"/>
    </>
    case 'switch':return <>
      <path d={p.closed?'M-19 0H19':'M-19 0L12 -13'}/>
      {[-19,19].map(x=><circle key={x} cx={x} cy={0} r="3" fill={paper}/>)}
    </>
    case 'wire':return <path d="M-19 0H19"/>
    default:return <>
      <path d="M-19 0H-15M15 0H19"/>
      <circle r="15" fill={paper}/>
      {p.kind==='current'?<><path d={`M${-a*9} 0H${a*9}`}/>{arrow(a*9,0,flip?180:0,tone,8)}</>:
        p.kind==='source'?<path d="M-10 0Q-5 -10 0 0T10 0"/>:
        <Label x={0} y={0} text={p.kind==='port'?'Z':p.kind==='ammeter'?'A':'V'} tone={tone} bold/>}
      {(p.kind==='source'||p.kind==='port')&&<g transform={`scale(${a} 1)`} strokeWidth="1.5">
        <path d="M-28 -14h8m-4 -4v8M20 -14h8"/>
      </g>}
    </>
  }
}
function Element({d,p,x,y,flip=false}:{d:Shared;p:Edge;x:number;y:number;flip?:boolean}){
  const yes=d.active.id===p.id
  const tone=yes?(source(p)?blue:color(p)):ink
  const value=nominal(p,d.zh)
  const v=!d.hidden&&'branch' in d.state?d.state.branch.get(p.id):undefined
  const i=v?instantaneous(v.i,angleAt(d.n))*(flip?-1:1):0
  const size=Math.max(span(value)+12,span(p.id)+12,70)
  return <g {...choose(p,nominalFact(p,d.zh),d.select)} transform={`translate(${x} ${y})`} stroke={tone}>
    <rect x={-size/2} y="-36" width={size} height="72" rx="7" fill={tone} fillOpacity={yes ? .055 : 0} stroke="none"/>
    {glyph(p,flip,tone)}
    <Label x={0} y={-26} text={p.id} tone={tone} bold/>
    <Label x={0} y={26} text={value} tone={yes?tone:sub}/>
    {yes&&v&&mag(v.i)>0&&i!==0&&arrow(i>0?-25:-34,0,i>0?0:180,hot,9)}
  </g>
}
interface Box { g:Group;w:number;h:number;children:Box[] }
function measure(g:Group,zh:boolean):Box{
  if(g.kind==='one'){
    const w=Math.max(83,span(g.e.id)+25,span(nominal(g.e,zh))+16)
    return {g,w,h:80,children:[]}
  }
  const children=g.children.map(p=>measure(p,zh))
  const ws=children.map(p=>p.w),hs=children.map(p=>p.h)
  const add=(a:number,b:number)=>a+b
  const w=g.kind==='series'?ws.reduce(add,0):Math.max(...ws)+24
  const h=g.kind==='series'?Math.max(...hs):hs.reduce(add,0)
  return {g,w,h,children}
}
function Tree(props:Shared&{tree:Group}){
  const {n,zh,w,tree}=props
  const z=pair(zh),box=measure(tree,zh)
  const left=Math.max(15,span(n.high)/2+6),right=Math.max(15,span(n.low)/2+6)
  const width=Math.max(w,box.w+left+right,span(nominal(n.source,zh))+left+right+20,span(n.source.id)+left+right+18)
  const y=box.h/2+4,bottom=box.h+55,far=width-right,u=(left+far)/2
  const wires:string[]=[]
  const things:ReactNode[]=[]
  const marks:ReactNode[]=[]
  function branch(t:Box,x:number,y:number,width:number){
    if(t.g.kind==='one'){
      const p=t.g.e,c=x+width/2
      wires.push(`M${x} ${y}H${c-19}M${c+19} ${y}H${x+width}`)
      things.push(<Element d={props} p={p} x={c} y={y} flip={p.a!==t.g.a} key={p.id}/>)
      return
    }
    if(t.g.kind==='series'){
      let x0=x
      for(const [i,node] of t.children.entries()){
        const part=width*node.w/t.w
        if(i)marks.push(joint(x0,y,node.g.a))
        branch(node,x0,y,part)
        x0+=part
      }
      return
    }
    const l=x+12,r=x+width-12,top=y-t.h/2+t.children[0]!.h/2,base=y+t.h/2-t.children.at(-1)!.h/2
    wires.push(`M${x} ${y}H${l}M${r} ${y}H${x+width}M${l} ${top}V${base}M${r} ${top}V${base}`)
    let row=y-t.h/2
    const dots=new Set([y])
    for(const node of t.children){
      const cy=row+node.h/2
      dots.add(cy)
      branch(node,l,cy,r-l)
      row+=node.h
    }
    for(const cy of dots)if(cy>top&&cy<base)marks.push(joint(l,cy),joint(r,cy))
  }
  branch(box,left,y,far-left)
  wires.push(`M${left} ${y}V${bottom}H${u-19}M${u+19} ${bottom}H${far}V${y}`)
  return <svg width={width} height={bottom+40} role="group" aria-label={z('交流电路，按端点连线','AC circuit connected by terminal names')}
    style={{display:'block',fontFamily:'inherit'}} strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" fill="none" stroke={ink}>
    <path d={wires.join('')}/>
    {joint(left,y,n.high)}{joint(far,y,n.low)}
    {marks}{things}
    <Element d={props} p={n.source} x={u} y={bottom} flip={n.source.a!==n.high}/>
  </svg>
}
/** Non-series-parallel networks are laid out as labelled node rails; only a solid dot connects. */
function Rail(d:Shared){
  const {n,zh,active}=d
  const columns=n.nodes.map(name=>({name,w:Math.max(32,span(name)+16)}))
  const rail=columns.reduce((a,b)=>a+b.w,0)
  const x=(s:string)=>columns.slice(0,columns.findIndex(t=>t.name===s)).reduce((a,t)=>a+t.w,0)+columns.find(t=>t.name===s)!.w/2
  const side=Math.max(65,...n.edges.map(p=>Math.max(span(p.id),span(nominal(p,zh)))/2+12))
  const w=Math.max(d.w,rail+side*2+28),center=(rail+w)/2,far=w-14
  const h=43+n.edges.length*94
  function connection(id:string,y:number,r:number,on:boolean){
    const c=on?blue:ink
    return <g>
      <path d={`M${x(id)} ${y}H${r}`} stroke={paper} strokeWidth="8"/>
      <path d={`M${x(id)} ${y}H${r}`} stroke={c}/>
      <circle cx={x(id)} cy={y} r="3.7" fill={c} stroke="none"/>
    </g>
  }
  return <>
    <svg width={w} height={h} style={{display:'block',fontFamily:'inherit'}} fill="none" stroke={ink} strokeWidth="1.8"
      strokeLinejoin="round" role="group" aria-label={zh?'节点与支路':'Node rails and branches'}>
      {columns.map(c=>{
        const v=[active.a,active.b].includes(c.name)?blue:sub
        return <g key={c.name}>
          <Label x={x(c.name)} y={14} text={c.name} tone={v} bold/>
          <path d={`M${x(c.name)} 30V${h-8}`} stroke={v} opacity={v===blue?1:.65}/>
        </g>
      })}
      {n.edges.map((p,j)=>{
        const y=71+j*94,on=p===active
        return <g key={p.id}>
          {connection(p.a,y,center-19,on)}
          {connection(p.b,y+41,far,on)}
          <path d={`M${center+19} ${y}H${far}V${y+41}`} stroke={on?blue:ink}/>
          <Element d={d} p={p} x={center} y={y}/>
        </g>
      })}
    </svg>
  </>
}
export function Diagram(d:Shared){
  const {zh,n,hidden}=d,z=pair(zh)
  const sets=n.sources.filter(e=>e.kind!=='port')
  const test=!hidden&&'output' in d.state?d.state.test:undefined
  const rms=sets.every(p=>!p.peak)
  const title=test?z(`测阻抗 · 测试源 1 ${test}`,`Impedance test · 1 ${test}`):
    sets.length===0?z('测试端口','Test port'):rms?z('电源标的是有效值','Source marked in RMS'):
      z('源旁“峰”表示峰值','pk = peak')
  const names=sets.filter(p=>p.sine).map(p=>p.id).join(' / ')
  return <>
    <div style={{overflowX:'auto'}}>{n.tree?<Tree {...d} tree={n.tree}/>:<Rail {...d}/>}</div>
    <div style={{...hint,...row,justifyContent:'space-between'}}>
      <span>{title}{names&&` · ${names} sin`}</span>
      {!n.tree?<span>{z('实心点相连，跨线处不接','Only solid dots connect')}</span>:
        !hidden&&'output' in d.state&&<span><b style={{color:hot}}>▸</b> {z('此刻电流方向','Instantaneous current')}</span>}
    </div>
  </>
}
