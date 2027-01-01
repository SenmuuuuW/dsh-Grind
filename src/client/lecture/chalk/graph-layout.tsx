import type { Edge, Network } from '../../../model/lecture/chalk/graph-data.js'

import { layers,seatsOf } from '../../../model/lecture/chalk/graph-place.js'
export interface XY {x:number;y:number}
export interface Seat extends XY { rx:number; ry:number }
export type Pin={index:number;x:number;y:number}
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max))
const widthOf=(s:string)=>[...s].reduce((w,c)=>w+(/[A-Za-z0-9_.:, -]/.test(c)?8.8:16),0)

export function arrange(g:Network,available:number,drag?:Pin,degreeWidth=0){
  const group=layers(g)
  const size=g.vertices.map(v=>Math.max(19,degreeWidth,Math.ceil(widthOf(v.name)/2)+10))
  const max=Math.max(19,...size)
  const tall=Math.max(...group.map(a=>a.length))
  const counts=g.edges.map(e=>g.edges.filter(p=>p.u===e.u&&p.v===e.v||p.v===e.u&&p.u===e.v).length)
  const loop=g.edges.some(e=>e.u===e.v)
  const multi=Math.max(1,...counts)
  // Three lanes can fit a phone if the outside lanes reserve just one
  // half-label at the margin. Keep font size, edge weights and tap targets.
  const compact=available<=456&&Math.min(group.length,tall)<=3&&multi===1&&!loop&&g.vertices.length<=8
  const padX=max+(compact?9:tall>2?42:18)+Math.min(multi-1,4)*9
  const padY=loop?72+Math.min(5,multi-1)*18:42+Math.min(4,multi-1)*13
  const digitWidth=g.edges.reduce((w,e)=>Math.max(w,widthOf(String(e.weight))),0)
  // For an unlabelled chain a short visible link is enough. Preserve the
  // hit targets and font size. If even that fails, stack the vertices.
  const chain=compact&&!g.weighted&&!g.directed&&tall===1&&group.length>1&&
    g.vertices.every(v=>v.x===undefined&&v.y===undefined)
  const gap=chain?max*2+16:g.weighted?Math.max(88,max*2+(compact?Math.max(32,digitWidth+21):48)):max*2+31
  const rowHeight=g.weighted?97:87
  // A long station name is not a reason to shrink its type or hide the goal
  // off the right edge. Rotate the *automatic grid* when it fits a narrow
  // board better. Pin coordinates stay in screen axes, including after a drag.
  const across=(group.length-1)*gap+2*padX
  const vertical=(chain||max>26||!!g.unit)&&across>available&&group.length>tall&&group.length>=3&&tall<=3
  const width=Math.ceil(Math.max(available,vertical?(tall-1)*gap+2*padX:across))
  const depth=vertical?group.length:tall
  const height=Math.ceil(2*padY+Math.max(depth===1?44:Math.min(162,Math.max(104,width*.335)),(depth-1)*rowHeight))
  const layout=vertical?{...g,vertices:g.vertices.map(v=>({...v,x:v.y,y:v.x}))}:g
  const seats:Seat[]=seatsOf(layout,group).map((v,i)=>{
    const {x,y}=drag?.index===i?drag:vertical?{x:v.y,y:v.x}:v
    return {x:padX+x/100*(width-padX*2),y:padY+y/100*(height-padY*2),rx:size[i]!,ry:degreeWidth?28:19}
  })
  return {seats,width,height,padX,padY}
}

export type Layout=ReturnType<typeof arrange>
export function coordinate(box:Layout,x:number,y:number,i:number):Pin{
  const axis=(n:number,length:number,border:number)=>Math.round(clamp(100*(n-border)/Math.max(1,length-2*border),0,100)*10)/10
  return {index:i,x:axis(x,box.width,box.padX),y:axis(y,box.height,box.padY)}
}

const pt=(p:XY)=>p.x+' '+p.y
const vec=(from:XY,to:XY,len:number)=>{
  const dx=to.x-from.x,dy=to.y-from.y
  const scale=len/(Math.hypot(dx,dy)||1)
  return {x:scale*dx,y:scale*dy}
}
function rim(p:Seat,to:XY,pad:number){
  const unit=vec(p,to,1)
  const f=1/Math.hypot(unit.x/(p.rx+pad),unit.y/(p.ry+pad))
  return {x:p.x+unit.x*f,y:p.y+unit.y*f}
}
function arrow(tip:XY,control:XY) {
  const v=vec(tip,control,9)
  const out=(offset:number)=>pt({x:tip.x+v.x+offset*v.y,y:tip.y+v.y-offset*v.x})
  return 'M'+out(.49)+'L'+pt(tip)+'L'+out(-.49)
}

interface Route { path:string; head:string; options:XY[] }
function pathOf(p:Seat,q:Seat,bend:number):Route{
  const d=Math.hypot(q.x-p.x,q.y-p.y)
  const c={x:(p.x+q.x)/2-bend*(q.y-p.y)/d,y:(p.y+q.y)/2+bend*(q.x-p.x)/d}
  const a=rim(p,c,2),b=rim(q,c,4)
  const point=(t:number)=>{
    const k=1-t
    return {x:k*k*a.x+2*t*k*c.x+t*t*b.x,y:k*k*a.y+2*t*k*c.y+t*t*b.y}
  }
  return {path:'M'+pt(a)+' Q'+pt(c)+' '+pt(b),head:arrow(b,c),options:[.5,.38,.62,.28,.72].map(point)}
}
function loopAt(p:Seat,i:number,box:Layout):Route{
  const sign=(p.y<box.height/2?-1:1)*(i%2?-1:1)
  const cx=p.x,cy=p.y+sign*Math.min(box.padY*1.23,65+Math.floor(i/2)*28)
  const u={x:cx-p.rx-17,y:cy},v={x:cx+p.rx+17,y:cy}
  const a=rim(p,u,2),b=rim(p,v,4)
  return {path:'M'+pt(a)+' C'+pt(u)+' '+pt(v)+' '+pt(b),head:arrow(b,v),options:[{x:cx,y:.25*a.y+.75*cy}]}
}

interface Tag extends XY{ w:number }
export type EdgeInk={e:Edge;route:Route;tag?:Tag|undefined}

/** Keep annotations out of the way of incoming arrows. A distance is local to a
 * vertex, while a weight sits on a line. In particular they must never stack up. */
export function badgeAt(box:Layout,edges:EdgeInk[],index:number,distance:boolean,origin:boolean,len:number){
  const p=box.seats[index]!,w=distance?Math.min(135,10+len*3.9):10
  const dy=p.y<=box.height/2?-1:1
  const offsetX=distance?p.rx+w:p.rx
  const opts=distance?
    [[0,dy*32],[0,-dy*32],[offsetX,dy*25],[-offsetX,dy*25],[offsetX,-dy*25],[-offsetX,-dy*25]]:
    [[offsetX,-16],[offsetX,16],[-offsetX,-16],[-offsetX,16],[0,dy*27]]
  const safe=([dx,dy]:number[])=>{
    const x=p.x+dx!,y=p.y+dy!
    if(y<10||y>box.height-10||x<w||x>box.width-w||origin&&dy!<0&&Math.abs(dx!)<w+18)return false
    if(box.seats.some((v,i)=>i!==index&&Math.abs(v.x-x)<v.rx+w&&Math.abs(v.y-y)<v.ry+10))return false
    return !edges.some(({e,tag,route})=>{
      if(tag&&Math.abs(x-tag.x)<w+tag.w/2&&Math.abs(y-tag.y)<21)return true
      if(e.u!==index&&e.v!==index)return false
      const t=route.options[0]!
      const step=vec(p,t,Math.hypot(dx!,dy!))
      return Math.abs(step.x-dx!)<w+7&&Math.abs(step.y-dy!)<14
    })
  }
  const [x,y]=opts.find(safe)??(origin?[0,32]:opts[0]!)
  return {x:x!,y:y!}
}
export function routes(g:Network,box:Layout):EdgeInk[]{
  const {seats,width,height}=box
  const occupied:Tag[]=[]
  const paired=new Map<string,Edge[]>()
  const key=(e:Edge)=>[Math.min(e.u,e.v),Math.max(e.u,e.v)].join('_')
  for(const e of g.edges){if(!paired.has(key(e)))paired.set(key(e),[]);paired.get(key(e))!.push(e)}
  const list:EdgeInk[]=g.edges.map(e=>{
    const group=paired.get(key(e))!,lane=group.indexOf(e)
    const p=seats[e.u]!,q=seats[e.v]!
    const n=group.length
    if(e.u===e.v||Math.hypot(p.x-q.x,p.y-q.y)<5)return {e,route:loopAt(p,lane,box)}
    const offset=(lane-(n-1)/2)*(e.u<e.v?1:-1)*Math.min(56,160/Math.max(1,n-1))
    const contains=(p:XY)=>seats.some((v,i)=>i!==e.u&&i!==e.v&&Math.hypot((v.x-p.x)/(v.rx+9),(v.y-p.y)/(v.ry+9))<1)
    const route=pathOf(p,q,offset)
    if(route.options.some(contains)){
      const outside=Math.abs(p.x-q.x)<25?(p.x<width/2?1:-1)*(p.y<q.y?1:-1):
        (p.y<height/2?-1:1)*(p.x<q.x?1:-1)
      return {e,route:pathOf(p,q,offset+outside*67)}
    }
    return {e,route}
  })
  if(!g.weighted)return list
  for(const ink of list){
    const {route,e}=ink
    const w=widthOf(String(e.weight))+10
    const valid=(p:XY)=>p.x>w/2+1&&p.x<width-w/2-1&&p.y>10&&p.y<height-10&&
      !seats.some(v=>Math.abs(p.x-v.x)<v.rx+w/2+1&&Math.abs(p.y-v.y)<v.ry+10)&&
      !occupied.some(t=>Math.abs(t.x-p.x)<(w+t.w)/2+3&&Math.abs(t.y-p.y)<21)
    const p=route.options.find(valid)??route.options[0]!
    ink.tag={x:p.x,y:p.y,w};occupied.push(ink.tag)
  }
  return list
}
