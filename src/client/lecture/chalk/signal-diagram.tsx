import type { KeyboardEvent } from 'react'
import type { Part } from '../../../model/lecture/chalk/types.js'
import { args, gates, sampling, sources } from '../../../model/lecture/chalk/signal-network.js'
import { brief, connection, fmt } from '../../../model/lecture/chalk/signal-read.js'
import { weight, type Trace } from '../../../model/lecture/chalk/signal-solve.js'

export const ink='var(--chalk-ink)',dim='var(--chalk-sub)',line='var(--chalk-line)',paper='var(--chalk-paper)'
export const blue='var(--chalk-blue)',hot='var(--chalk-hot)',green='var(--chalk-green)'
export const hue=(p:Part)=>p.kind==='clock'?green:sources.includes(p.kind)?ink:blue
export const alias=(p:Part,t:Trace,max=6)=>p.id.length>max||/[^\x00-\x7F]/.test(p.id)&&p.id.length>3?
  `${p.id.slice(0,2)}…${t.parts.indexOf(p)+1}`:p.id
export function selectProps(p:Part,t:Trace,zh:boolean,hide:boolean,select:(s:string)=>void){
  const value=hide&&!sources.includes(p.kind)?'':' · '+fmt(t.atWire(p.id))
  return {
    role:'button',tabIndex:0,'data-chalk-id':p.id,
    'aria-label':`${p.id} · ${brief(p,zh)} · ${connection(p,zh)}${value}`,
    onClick:()=>select(p.id),
    onKeyDown:(e:KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(p.id)}},
    style:{cursor:'pointer'},
  }
}
interface Item {p:Part;x:number;y:number;r:number;layer:number}
interface Link {from:Item;to:Item;port:number;back:boolean}
function arrange(t:Trace,w:number){
  const delayed=(p:Part)=>sampling(p)||['delay','integral','lag'].includes(p.kind)||
    p.kind==='filter'&&(p.b as number[])[0]===0
  function depends(a:Part,id:string,seen=new Set<string>()):boolean{
    if(a.id===id)return true
    if(seen.has(a.id))return false
    seen.add(a.id)
    return args(a).some(k=>depends(t.byId.get(k)!,id,seen))
  }
  const items=t.parts.map(p=>({p,x:0,y:0,r:25,layer:0}))
  const index=new Map(items.map(i=>[i.p.id,i]))
  const wires:Link[]=[]
  for(const to of items)args(to.p).forEach((k,port)=>{
    const from=index.get(k)!
    wires.push({from,to,port,back:delayed(from.p)&&depends(from.p,to.p.id)})
  })
  for(let i=0;i<items.length;i++)for(const {from,to,back} of wires){
    if(!back)to.layer=Math.max(to.layer,from.layer+1)
  }
  const layers=Math.max(...items.map(x=>x.layer))+1
  const columns=Array.from({length:layers},(_,j)=>items.filter(x=>x.layer===j))
  // Preserve semantics at two-input symbols such as D and CLK, even when authored in reverse order.
  for(const column of columns){
    const outgoing=(p:Item)=>wires.find(v=>v.from===p&&!v.back)
    column.sort((a,b)=>{
      const v=outgoing(a),u=outgoing(b)
      return v&&u&&v.to===u.to?v.port-u.port:0
    })
  }
  const count=Math.max(...columns.map(col=>col.length))
  const width=Math.max(w,layers*65+8)
  const height=Math.max(88,count*70)
  const gap=width/layers
  for(const col of columns)col.forEach((p,j)=>{
    p.x=gap*(p.layer+.5)
    p.y=height*(j+.5)/col.length+8
    p.r=['sum','mul','conv','compare'].includes(p.p.kind)?17:
      Math.min(gap*.30,sources.includes(p.p.kind)?25:30)
  })
  // Long connections get a free horizontal track. Never run through an unrelated block.
  const reserved:number[]=[]
  const bypass=new Map<Link,number>()
  const clear=(y:number,start:number,end:number)=>y>=6&&y<=height-4&&!reserved.some(v=>Math.abs(y-v)<7)&&
    items.every(p=>p.layer<=start||p.layer>=end||y<=p.y-41||y>=p.y+23)
  for(const wire of wires){
    const {from,to,back}=wire
    if(back||to.layer-from.layer<=1)continue
    const ys=Array.from({length:Math.ceil(height/5)},(_,i)=>i*5)
    const track=[from.y,...ys.sort((a,b)=>Math.abs(a-from.y)-Math.abs(b-from.y))]
      .find(y=>clear(y,from.layer,to.layer))
    bypass.set(wire,track??height+reserved.filter(y=>y>=height).length*13+8)
    reserved.push(bypass.get(wire)!)
  }
  const returns=wires.filter(v=>v.back)
  const base=Math.max(height,...reserved.map(v=>v+4))
  return {items,wires,width,height:base,returns,bypass,h:base+returns.length*22+3,gap}
}
function block(p:Part,r:number,zh:boolean,net:Trace){
  const kind=p.kind
  const label=(s:string,x=0,y=5)=><text x={x} y={y} fill="currentColor" stroke="none" fontSize="13" textAnchor="middle" fontWeight="600">{s}</text>
  if(sources.includes(kind)){
    const data=net.wire.get(p.id) as number[]
    const lo=Math.min(0,...data),hi=Math.max(kind==='clock'||kind==='pulse'||kind==='bits'?1:0,...data)
    const ox=Math.min(r-5,16),y=(v:number)=>6-12*(v-lo)/(hi-lo||1)
    const dense=data.length>18,stepped=['clock','pulse','bits','step'].includes(kind)
    const glyph=kind==='step'?'M-14 6H-6V-6H14':kind==='pulse'?'M-14 6H-7V-6H7V6H14':dense?stepped?'M-14 6h5V-6h7V6h8V-6h8':'M-14 0 Q-7 -14 0 0 T14 0':
      data.map((v,i)=>{const x=ox*(2*(i+.5)/data.length-1)
        return kind==='seq'?`M${x} ${y(0)}V${y(v)}`:i===0?`M${-ox} ${y(v)}`:
          stepped?`H${x}V${y(v)}`:`L${x} ${y(v)}`}).join('')+(stepped?'H'+ox:'')
    return <><rect x={-r} y="-15" width={2*r} height="30" rx="7" fill="currentColor" fillOpacity=".045" strokeOpacity=".3"/>
      <path d={glyph} fill="none" strokeWidth="2"/></>
  }
  if(kind==='sum'||kind==='mul'||kind==='conv'||kind==='compare'){
    return <><circle r={r}/>{label(kind==='sum'?'Σ':kind==='mul'?'×':kind==='compare'?'≥':'∗')}</>
  }
  if(kind==='not')return <><path d={`M${-r} -16L${r-8} 0L${-r} 16Z`}/><circle cx={r-4} r="4"/></>
  if(gates.includes(kind)){
    const inv=['nand','nor','xnor'].includes(kind),xor=['xor','xnor'].includes(kind),x=r-(inv?8:0)
    const and=kind.endsWith('and'),a=-r+(xor?5:0)
    return <>
      <path d={and?`M${-r} -16H${x-17}a17 16 0 0 1 0 32H${-r}Z`:
        `M${a} -16Q${x-12} -16 ${x} 0 Q${x-12} 16 ${a} 16Q${a+13} 0 ${a} -16Z`}/>
      {xor&&<path d={`M${-r} -16Q${-r+13} 0 ${-r} 16`} fill="none"/>}
      {inv&&<circle cx={r-4} r="4"/>}
      {label(and?'&':xor?'=1':'≥1',xor?3:0)}
    </>
  }
  if(kind==='gain'){
    const g=fmt(p.gain as number,3)
    return <><path d={`M${-r} -18V18L${r} 0Z`}/>{label(g.length<=3?g:'K',-r*.42)}</>
  }
  if(sampling(p)){
    const shift=p.edge==='fall'?6:0
    return <><rect x={-r+shift} y="-18" width={2*r-shift} height="36" rx="3"/>
      <path d={`M${-r+shift} 3l8 6 -8 6`} fill="none"/>
      {p.edge==='fall'&&<circle cx={-r+3} cy="9" r="3"/>}
      {label(kind==='dff'?'D':'S',-r+shift+10,-4)}
      {label(kind==='dff'?'Q':'H',r-10,5)}
    </>
  }
  const text=kind==='lag'?'G(s)':kind==='integral'?'∫':brief(p,zh)
  return <><rect x={-r} y="-16" width={2*r} height="32" rx="4"/>
    {label(text.length>6?'f(x)':text)}</>
}
interface Sketch {
  net:Trace;w:number;zh:boolean;hidden:boolean;active:string;select:(id:string)=>void
}
export function Diagram({net,w,zh,hidden,active,select}:Sketch){
  const {items,wires,width,height,returns,bypass,h,gap}=arrange(net,w)
  if(net.parts.length===1)return null
  return <div style={{overflowX:'auto'}}>
    <svg width={width} height={h} style={{display:'block',fontFamily:'inherit'}} role="group" aria-label={zh?'信号接线':'Signal flow'}>
      {wires.map((wire,j)=>{
        const {from,to,port,back}=wire
        const lit=[from.p.id,to.p.id].includes(active)
        const tint=lit?blue:dim,x=from.x+from.r,y=from.y
        const count=args(to.p).length
        const sum=to.p.kind==='sum'
        const label=sum?(weight(to.p,port)<0?'−':'+'):undefined
        const delta=count===1?0:(2*port/(count-1)-1)*(count>2?12:9)
        const target=to.x-to.r,cy=to.y+delta
        const circular=['sum','mul','conv','compare'].includes(to.p.kind)
        const right=target+(circular?to.r-Math.sqrt(to.r**2-delta**2):
          ['or','xor','nor','xnor'].includes(to.p.kind)?(['xor','xnor'].includes(to.p.kind)?9:4):0)
        const split=(col:number)=>{
          const list=wires.filter(v=>!v.back&&(v.from.layer===col||v.to.layer===col+1))
          return (col+1)*gap+Math.max(-5,Math.min(5,(list.indexOf(wire)-(list.length-1)/2)*5))
        }
        const a=split(from.layer),b=split(to.layer-1),by=bypass.get(wire)
        const yBack=height+returns.indexOf(wire)*22+12
        const end=back&&sum?to.x:target-10
        const path=back?`M${x} ${y} h9 V${yBack} H${end} V${sum?to.y+to.r:cy}${sum?'':' H'+right}`:
          `M${x} ${y} H${a}${by!==undefined?' V'+by+' H'+b:''} V${cy} H${right}`
        const direction=back&&sum?`M${to.x} ${to.y+to.r}l-4 7h8Z`:`M${right} ${cy}l-6 -3.4v6.8Z`
        return <g key={j} opacity={lit?1:.7} strokeLinejoin="round">
          <path d={path} fill="none" stroke={paper} strokeWidth="4.5"/>
          <path d={path} fill="none" stroke={tint} strokeWidth={lit?1.8:1.45} strokeDasharray={back?'5 3':undefined}/>
          <path d={direction} fill={tint}/>
          {label&&<text x={back?to.x+9:target-7} y={back?to.y+to.r+13:cy-4}
            fontWeight="700" fontSize="14" fill={hot} textAnchor="middle">{label}</text>}
        </g>
      })}
      {items.map(({p,x,y,r})=><g key={p.id} {...selectProps(p,net,zh,hidden,select)}
        transform={`translate(${x} ${y})`} color={p.id===active?blue:hue(p)}>
        <rect x={-r-4} y="-36" width={r*2+8} height="56" fill="transparent"/>
        <text y="-23" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight={p.id===active?700:500}>{alias(p,net)}</text>
        <g fill={paper} stroke="currentColor" strokeWidth={p.id===active?2.2:1.6} strokeLinejoin="round" strokeLinecap="round">
          {block(p,r,zh,net)}
        </g>
      </g>)}
    </svg>
  </div>
}
