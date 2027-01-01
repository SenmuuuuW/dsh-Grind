import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { finding } from '../../../model/lecture/chalk/graph-property.js'
import { lineName, type Network } from '../../../model/lecture/chalk/graph-data.js'
import { visibleRoute, type Frame } from '../../../model/lecture/chalk/graph-run.js'
import { arrange, badgeAt, coordinate, routes, type Pin } from './graph-layout.js'

const ink='var(--chalk-ink)',blue='var(--chalk-blue)',muted='var(--chalk-sub)',paper='var(--chalk-paper)'
const hot='var(--chalk-hot)',green='var(--chalk-green)'
const focusColor='color-mix(in srgb,var(--chalk-blue) 12%,var(--chalk-paper))'

interface Props extends ChalkViewProps {
  width:number
  g:Network
  frame:Frame
  focus:string[]
  select:(id:string)=>void
}
interface Movement {
  id:number
  index:number
  x:number
  y:number
  moved:boolean
}
export function Paper({g,zh,hidden,guess,predict,edit,select,focus,frame:f,width,scene}:Props){
  const [pin,setPin]=useState<Pin>()
  const pending=useRef<Movement|undefined>(undefined)
  const pan=useRef<{pointer:number;x:number;y:number;left:number;top:number}|undefined>(undefined)
  const ignore=useRef(false)
  const ref=useRef<SVGSVGElement>(null)
  const info=hidden?undefined:finding(g,zh)
  const degreeWidth=info?.degrees?(zh?34:41)+(info.degrees.some(n=>n.into>=10||n.out>=10)?8:0):0
  const box=useMemo(()=>arrange(g,width,pin,degreeWidth),[g,width,pin,degreeWidth])
  const {seats,height}=box
  const edges=useMemo(()=>routes(g,box),[g,box])
  const active=hidden?-1:f.active
  const visible=hidden?undefined:visibleRoute(g,f)
  const path=new Set(visible&&(!visible.final&&(!f.arc||f.arc.to===g.target)||f.event==='done'||f.active===g.target)?visible.arcs.map(a=>a.edge.id):[])
  const selected=new Set(hidden?[]:focus)
  const edgeFocus=g.edges.filter(e=>selected.has(e.id))
  const marked=new Set(g.vertices.flatMap((v,i)=>selected.has(v.id)?[i]:[]))
  const pair=marked.size===2&&focus.length===2
  const start=g.start
  const canPoint=hidden?!!predict:true
  const tip=zh?'按方向键移动':'Move with arrow keys'
  const handle=(i:number,e:KeyboardEvent<SVGGElement>)=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose(i);return}
    if(!edit||hidden)return
    const shifts:Record<string,[number,number]>={ArrowLeft:[-7,0],ArrowRight:[7,0],ArrowDown:[0,7],ArrowUp:[0,-7]}
    const delta=shifts[e.key]
    if(!delta)return
    e.preventDefault();e.stopPropagation()
    const p=seats[i]!
    commit(coordinate(box,p.x+delta[0],p.y+delta[1],i))
  }
  const choose=(i:number)=>{
    if(hidden)predict?.(i)
    else select(g.vertices[i]!.id)
  }
  function commit(next:Pin){
    const {index:i,x,y}=next
    const px=box.padX+(box.width-2*box.padX)*x/100,py=box.padY+(box.height-2*box.padY)*y/100
    const collides=seats.some((s,j)=>j!==i&&Math.hypot((s.x-px)/(s.rx+seats[i]!.rx+12),(s.y-py)/51)<1)
    if(!collides)edit?.({set:[{id:g.vertices[i]!.id,x,y}]})
  }
  function down(i:number,e:PointerEvent<SVGGElement>){
    if(e.button!==0||!e.isPrimary)return
    ignore.current=false
    if(!edit||hidden)return
    e.stopPropagation()
    pending.current={index:i,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function dragged(e:PointerEvent<SVGGElement>,finish:boolean){
    const d=pending.current
    if(!ref.current||!d||e.pointerId!==d.id)return
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4){
      if(finish)pending.current=undefined
      return
    }
    d.moved=true
    const r=ref.current.getBoundingClientRect()
    const next=coordinate(box,(e.clientX-r.left)*box.width/r.width,(e.clientY-r.top)*box.height/r.height,d.index)
    if(finish){pending.current=undefined;ignore.current=true;commit(next);setPin(undefined)}
    else setPin(next)
  }

  return <div className="dt2-gph-scroll dt2-gph-paper" style={{maxHeight:420}}>
    <svg ref={ref} viewBox={'0 0 '+box.width+' '+height} width={box.width} height={height}
      style={{display:'block',margin:'auto',maxWidth:'none',touchAction:edit&&!hidden?'none':'manipulation'}}
      onPointerDown={e=>{
        const el=e.currentTarget.parentElement
        if(!edit||hidden||!el||e.target!==e.currentTarget||e.button!==0)return
        if(el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight)return
        pan.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop}
        e.currentTarget.setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={e=>{
        const start=pan.current,el=e.currentTarget.parentElement
        if(el&&start?.pointer===e.pointerId){
          el.scrollLeft=start.left+start.x-e.clientX
          el.scrollTop=start.top+start.y-e.clientY
        }
      }}
      onPointerUp={()=>{pan.current=undefined}} onPointerCancel={()=>{pan.current=undefined}} role="group" aria-label={zh?'顶点与边':'Vertices and edges'}>
      {edges.map(({route,e,tag})=>{
        const match=pair?marked.has(e.u)&&marked.has(e.v)&&e.u!==e.v&&(!e.directed||g.vertices[e.u]!.id===focus[0]):
          selected.has(e.id)||marked.has(e.u)||(!e.directed&&marked.has(e.v))
        const cursor=!hidden&&f.arc?.edge.id===e.id
        const cycle=info?.cycle
        const blocked=cycle?.some((v,j)=>j>0&&(cycle[j-1]===e.u&&v===e.v || g.walk?.property==='bipartite'&&cycle[j-1]===e.v&&v===e.u))
        const chosen=!!blocked||path.has(e.id)||match
        const tree=!hidden&&f.parent.some(a=>a?.edge.id===e.id)
        const color=blocked?hot:cursor?(f.event==='skip'?hot:blue):path.has(e.id)&&visible?.final?green:chosen?blue:tree&&!path.size?green:muted
        const label=lineName(g,e)+(g.weighted?(zh?'，权重 ':', weight ')+e.weight+g.unit:'')
        const faded=!cursor&&!chosen&&(selected.size>0||path.size>0||!!cycle)
        return <g key={e.id} data-chalk-id={e.id} role={hidden?'img':'button'} tabIndex={hidden?undefined:0} aria-label={label}
          data-route={path.has(e.id)?visible?.final?'settled':'tentative':undefined} className="dt2-gph-edge" style={{cursor:hidden?'default':'pointer'}} onClick={()=>!hidden&&select(e.id)}
          onKeyDown={event=>{if(!hidden&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopPropagation();select(e.id)}}}>
          <title>{label}</title>
          <path d={route.path} stroke="transparent" strokeWidth={20} fill="none"/>
          {tag&&<rect x={tag.x-tag.w/2} y={tag.y-11} width={tag.w} height={22} fill="transparent"/>}
          <g opacity={faded?.47:cursor||chosen||tree?1:.78} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {(cursor||chosen)&&<path d={route.path} stroke={color} opacity={.13} strokeWidth={9}/>}
            <path d={route.path} stroke={color} strokeWidth={cursor||chosen?3:tree?2.45:1.75} strokeDasharray={cursor&&f.event==='skip'?'5 5':path.has(e.id)&&!visible?.final?'8 4':undefined}/>
            {e.directed&&<path d={route.head} stroke={color} strokeWidth={cursor||chosen?2.6:2}/>}
          </g>
        </g>
      })}
      {edges.map(({e,tag})=>tag&&<g key={e.id} aria-hidden="true" pointerEvents="none">
        <rect x={tag.x-tag.w/2} y={tag.y-10} width={tag.w} height={20} rx={6} fill={paper}/>
        <text x={tag.x} y={tag.y+4.6} textAnchor="middle" fontSize={14} fontWeight={600}
          fill={path.has(e.id)&&visible?.final?green:selected.has(e.id)||(!hidden&&f.arc?.edge.id===e.id)||path.has(e.id)?blue:ink}>{e.weight}</text>
      </g>)}
      {g.vertices.map((v,i)=>{
        const p=seats[i]!,lit=marked.has(i)||edgeFocus.some(e=>e.u===i||e.v===i)
        const pendingVisit=!hidden&&f.front.includes(i),done=!hidden&&f.order.includes(i),current=active===i
        const order=done?f.order.indexOf(i)+1:undefined
        const mine=i===guess,origin=start===i,goal=g.target===i&&g.algorithm!=='none'
        const dist='d='+f.distance[i]
        const badge=badgeAt(box,edges,i,g.algorithm==='dijkstra',origin||goal,dist.length)
        const number=info?.badge?.[i]
        const degree=info?.degrees?.[i]
        const mark=degree?(zh?'，入度 '+degree.into+'，出度 '+degree.out:', in-degree '+degree.into+', out-degree '+degree.out):number===undefined?'':(g.walk?.property==='degree'?(zh?'，度 ':', degree '):g.walk?.property==='dag'?(zh?'，次序 ':', index '):(zh?'，组 ':', group '))+number
        const accent=info?.two&&number===2?green:blue
        const title=v.name+mark+(origin?(zh?'，起点':', start'):'')+(goal?(zh?'，终点':', goal'):'')+(order?(zh?'，序号 ':', order ')+order:'')
        const outline=number!==undefined?accent:current||lit||origin?blue:done?green:ink
        const on=canPoint?()=>{if(ignore.current){ignore.current=false;return}choose(i)}:undefined
        return <g key={v.id} data-chalk-id={v.id} aria-label={title} className="dt2-gph-node"
          style={{cursor:edit&&!hidden?'grab':canPoint?'pointer':'default',touchAction:edit&&!hidden?'none':'manipulation'}}
          tabIndex={canPoint?0:undefined} role={canPoint?'button':'img'} transform={'translate('+p.x+' '+p.y+')'}
          onKeyDown={e=>handle(i,e)} onClick={on} onPointerDown={e=>down(i,e)} onPointerMove={e=>dragged(e,false)}
          onPointerUp={e=>dragged(e,true)} onPointerCancel={()=>{setPin(undefined);pending.current=undefined}}>
          <title>{title+(edit?' · '+tip:'')}</title>
          <ellipse rx={p.rx+6} ry={p.ry+6} fill="transparent" />
          {mine&&<ellipse rx={p.rx+6} ry={p.ry+6} fill="none" stroke={hot} strokeWidth={2.3} strokeDasharray="4 3"/>}
          <ellipse rx={p.rx} ry={p.ry} fill={current?blue:lit||done||pendingVisit?focusColor:paper}
            stroke={outline} strokeWidth={current?2.7:lit?2.4:1.7} strokeDasharray={pendingVisit&&!done?'4 3':undefined}/>
          {number!==undefined&&<g transform={'translate('+badge.x+' '+badge.y+')'} pointerEvents="none">
            {info?.two&&number===2?<rect x={-10} y={-10} width={20} height={20} rx={3} fill={accent}/>:
              <circle r={10.6} fill={accent}/>}
            <text y={4} fill={paper} textAnchor="middle" fontSize={number>99?10:12} fontWeight={680}>{number}</text>
          </g>}
          {origin&&<ellipse rx={p.rx-4} ry={p.ry-4} fill="none" stroke={current?paper:blue} strokeWidth={1.05}/>}
          <text x={0} y={degree?-2:5.3} textAnchor="middle" fontSize={15} fontWeight={650} fill={current?paper:ink}>{v.name}</text>
          {degree&&<g fontSize={12} fontWeight={600} pointerEvents="none">
            <text x={-3} y={14} textAnchor="end" fill={blue}>{zh?'入':'in '}{degree.into}</text>
            <text x={3} y={14} fill={green}>{zh?'出':'out '}{degree.out}</text>
          </g>}
          {(origin||goal)&&<text x={0} y={-27} fill={blue} fontSize={12} fontWeight={600} textAnchor="middle"
            paintOrder="stroke" stroke={paper} strokeWidth={4}>{origin?goal?(zh?'起终点':'start & goal'):(zh?'起点':'start'):(zh?'终点':'goal')}</text>}
          {done&&!origin&&g.algorithm!=='dijkstra'&&<g transform={'translate('+badge.x+' '+badge.y+')'}>
            <circle r={9.8} fill={paper} stroke={green} strokeWidth={1.1}/>
            <text y={4.3} fill={green} textAnchor="middle" fontSize={12} fontWeight={600}>{order}</text>
          </g>}
          {!hidden&&g.algorithm==='dijkstra'&&<text x={badge.x} y={badge.y+4.4} textAnchor="middle" fontSize={12.5} fontWeight={done?650:450}
            fill={done?green:muted} paintOrder="stroke" stroke={paper} strokeWidth={5}>{dist}</text>}
        </g>
      })}
    </svg>
  </div>
}
