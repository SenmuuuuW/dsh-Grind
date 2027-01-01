/** General networks use labelled node rails. A hollow gap means a crossing,
 * a solid dot means a terminal. No wire can vanish behind a component. */
import { nominal, terminals } from '../../../model/lecture/chalk/circuit-net.js'
import type { Edge } from '../../../model/lecture/chalk/circuit-net.js'
import { Component, Label, Paper, blue, ink, paper, press, shown, sub } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'
import { spanOf } from './circuit-series.js'

export function rails(d:DiagramProps){
  const {s,zh,active}=d
  const {nodes,edges}=s.net
  const pins=nodes.map(id=>({id,span:Math.max(30,spanOf(id)+15)}))
  const x=(id:string)=>{
    const pos=pins.findIndex(n=>n.id===id)
    return pins.slice(0,pos).reduce((t,r)=>t+r.span,0)+pins[pos]!.span/2
  }
  const rail=pins.reduce((t,p)=>t+p.span,0)
  const middle=rail+Math.max(74,...edges.map(p=>Math.max(spanOf(p.id),spanOf(nominal(p,zh)))/2+8))
  const width=Math.max(304,middle+Math.max(80,middle-rail)+18)
  const begin=51
  let y=begin
  const rows=edges.map(p=>{
    const top=y
    y+=p.kind==='opamp'?132:86
    return {top,p}
  })
  const base=y-12
  function link(name:string,end:number,cy:number,on:boolean){
    const a=x(name),color=on?blue:ink
    return <g>
      <path d={`M${a} ${cy}H${end}`} stroke={paper} strokeWidth={8} strokeLinecap="butt"/>
      <path d={`M${a} ${cy}H${end}`} stroke={color}/>
      <circle cx={a} cy={cy} r={3.6} fill={color} stroke="none"/>
    </g>
  }
  function triangle(p:Edge,cy:number){
    const col=p===active?blue:ink
    return <g>
      {link(p.minus,middle-38,cy-18,p===active)}
      {link(p.plus,middle-38,cy+18,p===active)}
      {link(p.a,width-13,cy+54,p===active)}
      <path d={`M${middle+40} ${cy}H${width-13}V${cy+54}`} stroke={col}/>
      <g {...press(d,p)} transform={`translate(${middle} ${cy})`} stroke={col}>
        <path d="M-38 -38L40 0 -38 38Z" fill={paper}/>
        <path d="M-30 -18h8M-30 18h8m-4 -4v8"/>
        <Label x={-9} y={0} id={shown(d.s,p)} text="" color={col} bold/>
        <Label x={-2} y={-46} text={nominal(p,zh)} color={sub} size={13.5}/>
      </g>
    </g>
  }
  const hot=terminals(active)
  return <Paper width={width} height={base+29} title={zh?'每根竖线代表一个节点，实心圆点相连。':'Each vertical line is a node. Solid dots connect.'}>
    {nodes.map(name=><g key={name}>
      <path d={`M${x(name)} 30V${base+2}`} stroke={hot.includes(name)?blue:sub} strokeWidth={hot.includes(name)?2.1:1.3}/>
      <Label x={x(name)} y={16} text={name} bold color={hot.includes(name)?blue:sub}/>
      <Label x={x(name)} y={base+17} text={name} color={hot.includes(name)?blue:sub}/>
    </g>)}
    <Label x={middle} y={16} text={zh?'实心点接通':'Connect at dots'} size={13} color={sub}/>
    {rows.map(({top,p})=>{
      const cy=top+25
      return <g key={p.id}>
        {p.kind==='opamp'?triangle(p,top+43):<>
          {link(p.a,middle-20,cy,p===active)}
          {link(p.b,width-13,cy+41,p===active)}
          <path d={`M${middle+20} ${cy}H${width-13}v41`} stroke={p===active?blue:ink}/>
          <Component d={d} p={p} x={middle} y={cy}/>
        </>}
      </g>
    })}
  </Paper>
}
