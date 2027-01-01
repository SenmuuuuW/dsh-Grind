/** Reconstruct a two-terminal series/parallel drawing from the netlist.
 * Reduction here is only for layout. The solver always sees every original branch. */
import type { ReactNode } from 'react'
import { nominal, supply } from '../../../model/lecture/chalk/circuit-net.js'
import type { Edge } from '../../../model/lecture/chalk/circuit-net.js'
import { Component, Joint, Ground, Paper, Label, ink } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'

interface Group {
  a:string;b:string;w:number;h:number
  kind:'one'|'serial'|'split'
  p?:Edge
  children:Group[]
}

export const spanOf=(text:string)=>Array.from(text).reduce((s,c)=>s+(/[A-ZΩ]/.test(c)?10:/[\u4e00-\u9fff]/.test(c)?14:8),0)
const turn=(g:Group):Group=>({...g,a:g.b,b:g.a,children:[...g.children].reverse().map(turn)})
const forward=(g:Group,a:string)=>g.a===a?g:turn(g)
function join(first:Group,second:Group,kind:'serial'|'split'):Group {
  const list=[first,second].flatMap(g=>g.kind===kind?g.children:[g])
  const width=list.map(x=>x.w),height=list.map(x=>x.h)
  const sum=(xs:number[])=>xs.reduce((s,x)=>s+x,0)
  const w=kind==='serial'?sum(width):Math.max(...width)+28
  const h=kind==='serial'?Math.max(...height):sum(height)
  return {kind,a:first.a,b:second.b,w,h,children:list}
}
const inlineRow=48
function reduce(parts:Edge[],from:string,to:string,zh:boolean,rowHeight:number):Group|undefined{
  const pool:Group[]=parts.map(p=>({kind:'one',p,a:p.a,b:p.b,
    w:Math.max(92,spanOf(nominal(p,zh))+30,spanOf(p.id)+34),h:rowHeight,children:[]}))
  while(pool.length>1){
    let pair:Group[]|undefined
    for(const m of pool){
      const other=pool.find(q=>m!==q&&(m.a===q.a&&m.b===q.b||m.a===q.b&&m.b===q.a))
      if(other){pair=[m,other];break}
    }
    if(pair){
      const [one,two]=pair as [Group,Group]
      pool.splice(pool.indexOf(two),1)
      pool[pool.indexOf(one)]=join(one,forward(two,one.a),'split')
      continue
    }
    const nodes=[...new Set(pool.flatMap(g=>[g.a,g.b]))].filter(k=>k!==from&&k!==to)
    const pivot=nodes.find(k=>pool.filter(g=>g.a===k||g.b===k).length===2)
    if(!pivot)return
    const [one,two]=pool.filter(g=>g.a===pivot||g.b===pivot) as [Group,Group]
    const l=one.b===pivot?one:turn(one),r=forward(two,pivot)
    if(l.a===r.b)return
    pool.splice(pool.indexOf(two),1)
    pool[pool.indexOf(one)]=join(l,r,'serial')
  }
  const tree=pool[0]
  if(!tree||!(tree.a===from&&tree.b===to||tree.a===to&&tree.b===from))return
  return forward(tree,from)
}

function branch(d:DiagramProps,g:Group,x:number,y:number,w:number,marks:ReactNode[],wires:ReactNode[],elements:ReactNode[]){
  const add=(path:string)=>wires.push(<path key={wires.length} d={path}/>)
  if(g.p){
    const u=x+w/2
    add(`M${x} ${y}H${u-20}M${u+20} ${y}H${x+w}`)
    elements.push(<Component d={d} p={g.p} key={g.p.id} place={g.h===inlineRow&&nominal(g.p,d.zh)?'inline':'normal'} x={u} y={y} flip={g.p.a!==g.a}/>)
    return
  }
  if(g.kind==='serial'){
    let start=x
    for(const [i,q] of g.children.entries()){
      const width=q.w*w/g.w
      branch(d,q,start,y,width,marks,wires,elements)
      if(i)marks.push(<Joint key={marks.length} x={start} y={y} name={q.a} above/>)
      start+=width
    }
  }else{
    const l=x+14,r=x+w-14
    const top=y-g.h/2+g.children[0]!.h/2,bottom=y+g.h/2-g.children.at(-1)!.h/2
    add(`M${x} ${y}H${l}M${r} ${y}H${x+w}M${l} ${top}V${bottom}M${r} ${top}V${bottom}`)
    const dots=new Set([y])
    let start=y-g.h/2
    for(const q of g.children){
      const center=start+q.h/2
      branch(d,q,l,center,r-l,marks,wires,elements)
      if(center!==top&&center!==bottom)dots.add(center)
      start+=q.h
    }
    for(const v of dots)marks.push(<g key={marks.length}><Joint x={l} y={v}/><Joint x={r} y={v}/></g>)
  }
}

export function standard(d:DiagramProps):ReactNode{
  const {s,zh,narrow}=d,{edges,nodes,ground}=s.net
  if(nodes.some(x=>spanOf(x)>26))return
  const sources=edges.filter(p=>supply(p)||p.kind==='current')
  let src=sources.length===1?sources[0]:undefined
  if(!sources.length)src=s.net.cap
  if(!src||spanOf(src.id)>68)return
  const from=src.b===ground?src.a:src.a===ground?src.b:src.a
  const to=src.a===from?src.b:src.a
  const loads=edges.filter(e=>e!==src)
  // The bypass needs three rows. Put the short name and value together
  // above each component so the upper path stays visible beside the quiz.
  const sw=loads.find(p=>p.kind==='switch')
  const across=(p:Edge,q:Edge)=>p.a===q.a&&p.b===q.b||p.a===q.b&&p.b===q.a
  const bypass=narrow&&src.kind==='source'&&!!sw&&loads.length===4&&nodes.length===3&&
    !across(sw,src)&&loads.some(p=>across(p,src!))&&loads.some(p=>p!==sw&&across(p,sw))&&
    loads.every(p=>(p===sw||p.kind==='resistor')&&spanOf(p.id+' · '+nominal(p,zh))<=92)
  // Three branches at a meter (load, shunt and probe) would otherwise
  // push the top path off a phone when the question appears. Use the same
  // compact positions before and after the answer, at the original scale.
  const metered=narrow&&src.kind==='source'&&nodes.length<=3&&nodes.every(n=>spanOf(n)<=12)&&
    loads.some(p=>p.kind==='voltmeter'&&loads.filter(q=>across(p,q)).length>=3)&&
    loads.every(p=>p.kind==='voltmeter'?spanOf(p.id)<=50:p.kind==='resistor'&&spanOf(p.id+' · '+nominal(p,zh))<=86)
  const inline=bypass||metered
  const compact=inline||d.compact
  const shape=reduce(loads,from,to,zh,inline?inlineRow:compact?75:85)
  if(!shape)return
  const x=36,w=Math.max(bypass?266:narrow?249:301,shape.w)
  if(narrow&&w>334||w>575)return
  const width=w+x+22
  const y=shape.h/2+(metered?11:inline?8:3)
  // Keep room for source labels if a parallel branch runs down the left edge.
  const row=shape.kind==='serial'?shape.children[0]!:shape
  const leftClear=row.kind==='one'&&Math.max(spanOf(src.id),spanOf(nominal(src,zh)))<66
  const cy=compact?Math.max(y+59,leftClear?0:shape.h+16):shape.h+30
  const bottom=compact?Math.max(shape.h+6,cy+26):cy+41
  const marks:ReactNode[]=[],wires:ReactNode[]=[],elements:ReactNode[]=[]
  branch(d,shape,x,y,w,marks,wires,elements)
  return <Paper width={width} height={bottom+(inline?18:24)} title={zh?'电路接线与支路方向':'Connections and branch directions'}>
    <path d={`M${x} ${y}H22V${cy-20}M22 ${cy+20}V${bottom}H${x+w+10}V${y}H${x+w}`}/>
    {wires}
    <Joint x={x} y={y} name={from==='0'?undefined:from} above/>
    <Joint x={x+w} y={y} name={to==='0'?undefined:to} above/>
    {to===ground&&<Ground x={x+w-9} y={bottom}/>}
    <Component d={d} p={src} x={22} y={cy} vertical flip={src.a!==from} place="right"/>
    {marks}{elements}
  </Paper>
}

export function wheatstone(d:DiagramProps):ReactNode{
  const {s,zh}=d,{nodes,edges}=s.net
  if(nodes.length!==4||edges.length!==6||nodes.some(x=>spanOf(x)>22)||edges.some(x=>spanOf(x.id)>56||spanOf(nominal(x,zh))>95))return
  const src=edges.find(supply)
  if(!src)return
  const {a,b}=src
  const [u,v]=nodes.filter(t=>t!==a&&t!==b) as [string,string]
  const between=(x:string,y:string)=>edges.find(p=>p.a===x&&p.b===y||p.a===y&&p.b===x)
  const cross=between(u,v)
  if(!cross||![u,v].every(node=>between(a,node)&&between(node,b)))return
  const cx=157,r=297,l=17
  return <Paper width={314} height={326} title={zh?'电桥各臂的连接':'Bridge arms and middle branch'}>
    <path d="M137 40H17V268M177 40H297V268M157 125V176M157 216V268"/>
    <Component x={cx} y={40} p={src} d={d}/>
    <Joint x={l} y={125}/><Joint x={r} y={125}/>
    {[u,v].map((node,i)=>{
      const y=i===0?125:268
      const left=between(a,node)!,right=between(node,b)!
      return <g key={node}>
        <path d={`M17 ${y}H67M107 ${y}H207M247 ${y}H297`}/>
        <Component x={87} y={y} p={left} d={d} flip={left.a!==a}/>
        <Component x={227} y={y} p={right} d={d} flip={right.a!==node}/>
        <Joint x={cx} y={y} name={node==='0'?undefined:node} above={i===0}/>
      </g>
    })}
    <Label x={17} y={95} text={a} color={ink} mask bold/><Label x={297} y={95} text={b} color={ink} mask bold/>
    <Component x={cx} y={196} p={cross} d={d} vertical flip={cross.a!==u}/>
    {b===s.net.ground&&<Ground x={287} y={268}/>}
  </Paper>
}

/** A common-node circuit has a much clearer layout with the two supplies
 * facing each other. It must have exactly these incidences, in either order. */
export function commonNode(d:DiagramProps):ReactNode{
  const {s,zh}=d,{nodes,edges,ground}=s.net
  const sources=edges.filter(p=>(supply(p)||p.kind==='current')&&(p.a===ground||p.b===ground))
  if(nodes.length!==4||edges.length!==5||sources.length!==2||nodes.some(x=>spanOf(x)>30)||
    edges.some(x=>spanOf(x.id)>55||spanOf(nominal(x,zh))>86))return
  const pins=sources.map(p=>p.b===ground?p.a:p.b)
  const hub=nodes.find(k=>k!==ground&&!pins.includes(k))
  if(!hub||pins[0]===pins[1])return
  const at=(x:string)=>edges.find(p=>p.a===hub&&p.b===x||p.b===hub&&p.a===x)
  const shunt=at(ground)
  if(!shunt||!pins.every(x=>at(x)))return
  const volts=s.potential.get(hub)!
  return <Paper width={322} height={265} title={zh?'两个电源连接到同一节点':'Sources joined at a common node'}>
    <path d="M28 160V54H74M114 54H208M248 54H294V160M28 200V234H294V200M161 54V101M161 141V234"/>
    <Ground x={161} y={234}/><Joint x={161} y={234}/>
    <Component d={d} x={161} y={121} p={shunt} vertical flip={shunt.a!==hub}/>
    {sources.map((p,i)=>{
      const x=i===0?28:294,u=pins[i]!,r=at(u)!
      return <g key={p.id}>
        <Component d={d} x={x} y={180} p={p} vertical flip={p.a!==u} place={i?'left':'right'}/>
        <Component d={d} x={i===0?94:228} y={54} p={r} flip={i===0?r.a!==u:r.a!==hub}/>
        <Joint x={x} y={54} name={u} above/>
      </g>
    })}
    <Joint x={161} y={54} name={hub} above/>
    {!d.hidden&&<Label x={161} y={12} text={Number(volts.toPrecision(5))+' V'} color={ink} bold size={13.5}/>}
  </Paper>
}
