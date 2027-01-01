/** 题图只传 circuit。答完或在课堂里才传结果。未答时连 title 和圈选文字里也不能出现读数。 */
import { useId, useMemo, useRef } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { DRAWN_KINDS, drawnOnly, litLeads, pinsOf } from '../../model/circuit/drawn.js'
import type { DrawnKind } from '../../model/circuit/drawn.js'
import { between, layout, meter, num, partName, pin } from '../../model/circuit/plan.js'
import { namesOnFigure } from '../../model/lecture/quantity-names.js'
import type { Circuit, Part } from '../../model/circuit/plan.js'
import type { Solved } from '../../model/circuit/solve.js'
import { spot } from '../lecture/circle/spots.js'
import { Label } from '../ui/label.js'
import { useLocale } from '../text.js'
import { gridPoint, label, page, point, route } from './paper.js'
import type { Glyph, Note } from './paper.js'
import { EndMark, GAP, ThreePin, TwoPin } from './symbols.js'

export interface DrawingProps{
  circuit:Circuit
  result?:Solved|undefined
  emphasis?:readonly string[]|undefined
  /** 点亮的几样是电流依次走过的，中间的导线一起亮。 */
  along?:boolean
  pins?:readonly string[]|undefined
  paths?:boolean|undefined
  running?:boolean|undefined
  select?:(id:string)=>void
  inspect?:(at:string)=>void
  watch?:string|undefined
  wire?:(index:number)=>void
  connect?:(p:string,q?:string)=>void
  anchor?:string|undefined
}
const ink='var(--dc-ink)',accent='var(--dc-active)',warm='var(--dc-warm)',sea='var(--dc-teal)'
function press(label:string,go:(()=>void)|undefined){
  return go?{role:'button',tabIndex:0,'aria-label':label,className:'dt2-dc-hot',onClick:go,
    onKeyDown:(e:KeyboardEvent<SVGGElement>)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();go()}}}:{}
}
/** 编号统一写成一个字母带下标：R₁、Q₁、R_G1、V_CC。 */
const subscript=(name:string)=>name.length>1?`${name[0]}_(${name.slice(1)})`:name
const DRAWN:ReadonlySet<string>=new Set(DRAWN_KINDS)
function Caption({note,paint,id,low=false}:{note:Note;paint:string;id:string;low?:boolean}){
  const {x,y,size,sub,gap,lines,fit}=note,tall=size+gap+(lines.length-1)*sub
  return <g data-dc-label={id} aria-hidden="true" fill={paint} textAnchor="middle" stroke="none">
    {lines.map((txt,i)=><text key={i} fontSize={i?sub:size} fontWeight={i?520:650}
      x={x} y={y-tall/2+(i?size+gap+(i-1)*sub+sub*.84:size*.84)} {...(fit&&i===lines.length-1?{textLength:fit,lengthAdjust:'spacingAndGlyphs'}:{})}>{low?<Label text={i===0&&txt===txt.trim()&&/^[A-Za-z]{1,5}\d{0,2}$|^r[πβ]$/.test(txt)?subscript(txt):namesOnFigure(txt,true)}/>:txt}</text>)}
  </g>
}

function Symbol({item,pattern,lit}:{item:Glyph;pattern:string;lit:boolean}){
  const {part:p,angle}=item
  const circle=<circle r={19} fill="var(--dc-paper)"/>
  if(DRAWN.has(p.kind))return <TwoPin kind={p.kind as DrawnKind} angle={angle}/>
  const plus=<g strokeWidth="2" strokeLinecap="round"><path d="M-28 -15h10m-5 -5v10"/><path d="M18 -15h10" transform={`rotate(${-angle} 23 -15)`}/></g>
  switch(p.kind){
    case 'source': return <><path d="M-23 0H-5M5 0H23M-5 -20V20M5 -10V10" strokeWidth={3}/>{plus}</>
    case 'resistor':return <>
      <rect x="-24" y="-10" rx="1" width="48" height="20" fill="var(--dc-paper)"/>
      <path d="M-22 3h44v5h-44Z" stroke="none" fill={pattern}/>
    </>
    case 'lamp':return <>
      {circle}
      {lit&&<circle r="16" fill="var(--dc-light)" stroke="none"/>}
      <path d="M-13 -13L13 13M13 -13L-13 13"/>
    </>
    case 'switch':return <>
      <circle cx="-19" r={3.4} fill="var(--dc-paper)"/><circle cx="19" r={3.4} fill="var(--dc-paper)"/>
      {p.closed===undefined?<text stroke="none" fill="currentColor" textAnchor="middle" fontSize="21" transform={`rotate(${-angle})`} y="7">?</text>:
        <path d={p.closed?'M-17 0H16':'M-17 -1L12 -20'} strokeWidth="3.4"/>}
    </>
    case 'ammeter':case 'voltmeter':return <>
      {circle}{plus}
      <text textAnchor="middle" fontSize="22" fontWeight="650" fill="currentColor" stroke="none" y="7" transform={`rotate(${-angle})`}>{p.kind==='ammeter'?'A':'V'}</text>
    </>
  }
}

function details(p:Part,zh:boolean,s?:Solved,low=false){
  const value=p.note??(p.kind==='resistor'&&p.value===undefined&&low?'':label(p))
  const state=p.kind!=='switch'?'':p.closed===undefined?(zh?'状态未知':'state hidden'):p.closed?(zh?'闭合':'closed'):(zh?'断开':'open')
  const reading=s?.part[p.id]
  const poles=(p.kind==='source'||meter(p))?'+ '+p.a+' − '+p.b:pinsOf(p).join('–')
  const q=[p.id,partName(p,zh),value,state,poles]
  if(reading){
    if(p.kind!=='voltmeter')q.push(num(p.kind==='source'?-reading.amps:reading.amps)+' A')
    if(p.kind!=='ammeter'&&p.kind!=='source')q.push(num(reading.volts)+' V')
  }
  return q.filter(Boolean).join(' · ')
}
function terminal(e:PointerEvent<SVGGElement>,fallback:string){
  const matrix=e.currentTarget.ownerSVGElement?.getScreenCTM()
  if(!matrix)return fallback
  const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
  const end=gridPoint(v),p=point(end)
  return Math.hypot(v.x-p.x,v.y-p.y)>60?undefined:end
}

export function Drawing({circuit:d,result:s,emphasis,along=false,pins,paths,running,select,inspect,watch,wire,connect,anchor}:DrawingProps):ReactNode{
  const zh=useLocale()==='zh'
  const guide=useRef<SVGPathElement>(null)
  const tag=useId().replace(/[^a-zA-Z0-9-]/g,'')
  const g=useMemo(()=>s?.graph??layout(d),[s,d])
  const paper=useMemo(()=>g.ok?page(d,g,!!connect):null,[d,g,!!connect])
  const lit=useMemo(()=>along&&g.ok&&emphasis?litLeads(d,g.leads,emphasis):new Set<number>(),[along,d,g,emphasis?.join()])
  if(!g.ok||!paper)return <span role="alert">{zh?'这张图的接线无法显示。':'Cannot draw this wiring.'}</span>
  const {items,names,captions,tips,heads,box,W,H}=paper,low=drawnOnly(d)
  const onWay=new Set(g.leads.flatMap((l,i)=>lit.has(i)?[l.a,l.b]:[]))
  const net=pins?.length&&s?pins.map(q=>s.group[q]):[]
  const color=(q:string)=>s&&net.includes(s.group[q])?net.indexOf(s.group[q])===0?warm:sea:undefined
  const lively=(amps:number)=>!!paths&&!!s&&Math.abs(amps)>Math.abs(s.total)*1e-10
  function flow(path:string,current:number){
    if(!lively(current))return null
    const seconds=Math.min(4,Math.max(.46,.53*Math.sqrt(Math.abs(s!.total/current))))
    return <path d={path} className="dt2-dc-pulse" strokeWidth="3.3" strokeDasharray="2 16" stroke="var(--dc-current)"
      style={{animationDuration:seconds+'s',animationDirection:current<0?'reverse':'normal'}}/>
  }
  const interactive=!!(select||inspect||wire||connect)
  const title=low?(zh?'电路图':'Circuit diagram'):zh?'直流电路图':'DC circuit diagram'
  const desc=[...d.parts.map(p=>details(p,zh,s,low)),...(d.wires??[]).map(w=>(zh?'导线 ':'wire ')+w),
    ...(d.nodes??[]).map(n=>n.name+' = '+n.at)].join(zh?'。':'. ')
  return <svg className="dt2-dc-paper" data-dc-drawing="" data-running={!!running} viewBox={box} width={W} height={H} role={interactive?'group':'img'}
    aria-label={interactive?title:title+' · '+desc} style={{maxWidth:Math.max(382,W)+'px'}}>
    <desc>{desc}</desc>
    <defs>
      <pattern id={'h'+tag} width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx={1.1} cy={1.1} r={1} fill="currentColor" opacity=".37"/>
      </pattern>
    </defs>
    <g strokeWidth="2.65" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {[...g.leads.entries()].sort(([,a],[,b])=>Number(a.a[1]===a.b[1])-Number(b.a[1]===b.b[1])).map(([i,l])=>{
        const path=route(l,g)
        const I=s?.wire[i]??0
        const name=(zh?'导线 ':'wire ')+l.a+'–'+l.b+(s?' · '+num(I)+' A':'')
        const tint=color(l.a)
        const cross=g.bridges.some(j=>j.wire===l.wire)
        const style=tint??(lit.has(i)?warm:lively(I)?accent:ink)
        return <g key={'l'+i} data-lead={l.wire} stroke={style} {...spot('lead'+i,name,'line')} {...press(name,wire?()=>wire(l.wire):undefined)}>
          {cross&&<path d={path} stroke="var(--dc-paper)" strokeWidth="10"/>}
          {tint&&<path d={path} strokeWidth="10" opacity=".15"/>}
          <path d={path} strokeWidth={tint?3.8:lit.has(i)?3.2:2.65}/>
          {flow(path,I)}
          {wire&&<path d={path} stroke="transparent" strokeWidth="29"/>}
        </g>
      })}
      {items.map(item=>{
        const {x,y,length,angle,part:p}=item
        const current=s?.part[p.id]?.amps??0
        const bright=emphasis?.includes(p.id)
        const stroke=bright?warm:lively(current)?accent:ink
        if(item.tri)return <g key={p.id} data-part={p.id} {...spot('part'+p.id,details(p,zh,s,low))}>
          <g stroke={stroke} color={stroke}>
            {bright&&<circle cx={x} cy={y} r={p.kind==='opamp'?68:46} fill={warm} opacity=".105" stroke="none"/>}
            <ThreePin part={p} tri={item.tri}/>
          </g>
          <Caption note={captions.get(p.id)!} paint={bright?warm:ink} id={p.id} low={low}/>
        </g>
        const l=length/2,gap=GAP[p.kind]??19
        const path=`M${-l} 0H${-gap}M${gap} 0H${l}`
        const name=details(p,zh,s,low)
        const direct=!!select&&p.kind==='switch'
        const arrow=Math.sign(current)
        const t=-(gap+l)/2*arrow
        return <g key={p.id} data-part={p.id} {...spot('part'+p.id,name)}
          {...press(name+(direct?(zh?'，按下切换开关':', press to toggle'):''),select?()=>select(p.id):undefined)}>
          <g transform={`translate(${x} ${y}) rotate(${angle})`} stroke={stroke} color={stroke}>
            {bright&&<rect x="-35" y="-26" width="70" height="52" rx="16" fill={warm} opacity=".105" stroke="none"/>}
            <path d={path}/>
            {flow(path,current)}
            <Symbol item={item} pattern={`url(#h${tag})`} lit={lively(current)}/>
            {lively(current)&&l>gap+19&&<path d="M-5 -5L5 0L-5 5Z" transform={`translate(${t} 0) scale(${arrow} 1)`} fill={stroke} stroke="none"/>}
            {select&&<rect className="dt2-dc-handle" x={-Math.min(41,l-2)} y={-28} width={2*Math.min(41,l-2)} height={56} rx="9" stroke="transparent" fill="transparent"/>}
          </g>
          <Caption note={captions.get(p.id)!} paint={bright?warm:ink} id={p.id} low={low}/>
        </g>
      })}
    </g>
    {g.points.map(q=>{
      const {x,y}=point(q),paint=q===watch?warm:color(q),node=names.get(q)
      const explore=!!inspect&&g.dots.includes(q)
      const name=(zh?'节点 ':'Node ')+(d.nodes?.find(n=>n.at===q)?.name??q)+(s?' · '+num(s.volts[q]!)+' V':'')
      if(!node&&!g.dots.includes(q))return null
      return <g key={q} data-junction={q} {...spot('node'+q,name)}
        {...press(name+(zh?'，查看电流从哪里来、到哪里去':', inspect incoming and outgoing current'),explore?()=>inspect(q):undefined)}>
        {explore&&<circle className="dt2-dc-handle" cx={x} cy={y} r="27" fill="transparent"/>}
        {(explore||q===watch)&&<circle cx={x} cy={y} r={q===watch?13:10} fill="none" stroke={q===watch?warm:accent}
          strokeWidth={q===watch?2.8:1.7} opacity={q===watch?1:.65}/>}
        {paint&&<circle cx={x} cy={y} r="10" fill={paint} opacity=".2"/>}
        {paint===sea?<rect x={x-5} y={y-5} width={10} height={10} fill={sea}/>:<circle cx={x} cy={y} r={g.dots.includes(q)?5.8:4} fill={paint??(onWay.has(q)?warm:ink)}/>}
        {node&&<Caption note={node} paint={emphasis?.includes(d.nodes!.find(n=>n.at===q)!.name)?warm:paint??ink} id={'node'+q} low={low}/>}
      </g>
    })}
    {d.ends?.map(end=>{
      const tip=tips.get(end.at),bright=!!end.name&&emphasis?.includes(end.name),paint=bright?warm:ink
      return <g key={'end'+end.at} data-end={end.is} stroke={paint} strokeWidth="2.65" fill="none" strokeLinecap="round" {...spot('end'+end.at,end.name??(zh?'接地':'ground'))}>
        <EndMark end={end} at={point(end.at)} way={heads.get(end.at)!}/>
        {tip&&<Caption note={tip} paint={paint} id={'end'+end.at} low/>}
      </g>
    })}
    {connect&&<g className="dt2-dc-pins">
      <path ref={guide} fill="none" stroke={accent} strokeWidth="4" strokeDasharray="8 6" strokeLinecap="round" pointerEvents="none"/>
      {Array.from({length:30},(_,i)=>{
      const at=pin(i%5,Math.floor(i/5)),{x,y}=point(at),selected=anchor===at
      if(d.parts.some(p=>between(at,p.a,p.b)))return null
      return <g key={at} data-terminal={at} role="button" aria-label={(zh?'接线端 ':'Terminal ')+at} aria-pressed={selected} tabIndex={0}
        onPointerDown={e=>{if(e.button===0&&e.isPrimary)e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{
          if(!guide.current||!e.currentTarget.hasPointerCapture(e.pointerId))return
          const matrix=e.currentTarget.ownerSVGElement?.getScreenCTM()
          if(!matrix)return
          const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
          guide.current.setAttribute('d',`M${x} ${y}L${q.x} ${q.y}`)
        }}
        onLostPointerCapture={()=>guide.current?.removeAttribute('d')}
        onPointerCancel={()=>guide.current?.removeAttribute('d')}
        onPointerUp={e=>{if(e.button!==0||!e.currentTarget.hasPointerCapture(e.pointerId))return
          guide.current?.removeAttribute('d')
          const other=terminal(e,at)
          if(other)connect(at,other===at?undefined:other)}}
        onClick={e=>{if(e.detail===0)connect(at)}}
        onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();connect(at)}}}>
        <circle cx={x} cy={y} r={30} fill="transparent"/>
        <circle cx={x} cy={y} r={selected?12:8} fill={selected?accent:'var(--dc-paper)'} stroke={accent} strokeWidth={selected?4:2.5}/>
        <circle cx={x} cy={y} r={3} fill={selected?'var(--dc-paper)':accent}/>
      </g>
    })}</g>}
  </svg>
}
