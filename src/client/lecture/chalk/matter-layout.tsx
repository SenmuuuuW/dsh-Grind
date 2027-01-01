import type { Atom, Molecule } from '../../../model/lecture/chalk/matter-molecule.js'

export type Point={x:number;y:number}
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export const angle=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)
export const polar=(p:Point,t:number,d:number)=>({x:p.x+Math.cos(t)*d,y:p.y+Math.sin(t)*d})
const tau=2*Math.PI
export const gap=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

function backbone(ids:string[],m:Molecule) {
  const core=ids.filter(id=>m.indexed.get(id)!.symbol!=='H')
  const pool=core.length?core:ids
  const links=(id:string)=>m.indexed.get(id)!.links.map(l=>l.to).filter(t=>pool.includes(t))
  // For a simple cycle, follow its actual bonds before placing the polygon.
  let ring=[...pool]
  while(ring.some(id=>links(id).filter(k=>ring.includes(k)).length<2))
    ring=ring.filter(id=>links(id).filter(k=>ring.includes(k)).length>=2)
  if(ring.length>=3&&ring.every(id=>links(id).filter(k=>ring.includes(k)).length===2)){
    const order=[ring[0]!]
    for(const id of order) {
      const next=links(id).find(k=>ring.includes(k)&&!order.includes(k))
      if(next)order.push(next)
    }
    if(order.length===ring.length)return {ids:order,cyclic:true}
  }
  // Longest shortest path in the visible heavy-atom skeleton.
  let best:string[]=[]
  for(const id of pool) {
    const queue=[[id]],seen=new Set<string>([id])
    for(const path of queue){
      if(path.length>best.length)best=path
      for(const k of links(path.at(-1)!))if(!seen.has(k)){seen.add(k);queue.push([...path,k])}
    }
  }
  return {ids:best,cyclic:false}
}
function angles(a:Atom,occupied:number[],i:number,count:number){
  if(!occupied.length) {
    if(count===2&&['N','O','S'].includes(a.symbol))return [Math.PI/5,4*Math.PI/5][i]!
    return (count===2?0:-Math.PI/2)+i*tau/count
  }
  if(occupied.length===1)return occupied[0]!+(i+1)*tau/(count+1)
  if(occupied.length===2&&count===2&&gap(occupied[0]!,occupied[1]!)>3)return i?Math.PI/2:-Math.PI/2
  return -Math.PI/2+i*tau/count
}
function component(ids:string[],m:Molecule) {
  const p=new Map<string,Point>(),spine=backbone(ids,m)
  const radius=.5/Math.sin(Math.PI/spine.ids.length)
  spine.ids.forEach((id,i)=>{
    const t=-Math.PI/2+i*tau/spine.ids.length
    p.set(id,spine.cyclic?polar({x:0,y:0},t,radius):{x:i,y:0})
  })
  for(const [id,here] of p) {
    const a=m.indexed.get(id)!
    const adjacent=a.links.map(l=>l.to)
    const placed=adjacent.filter(j=>p.has(j)).map(j=>angle(here,p.get(j)!))
    const pending=adjacent.filter(j=>!p.has(j))
    const taken=[...placed]
    pending.forEach((k,i)=>{
      const target=angles(a,placed,i,pending.length)
      let best=target,score=-Infinity
      for(let n=0;n<24;n++) {
        const t=target+n*tau/24,loc=polar(here,t,1)
        const clearance=Math.min(1,...[...p.values()].map(x=>dist(loc,x)))
        const sep=Math.min(Math.PI/2,...taken.map(t0=>gap(t,t0)))
        const quality=2*clearance+sep*.25-gap(target,t)*.18
        if(quality>score){score=quality;best=t}
      }
      taken.push(best)
      p.set(k,polar(here,best,1))
    })
  }
  const xs=[...p.values()].map(v=>v.x),ys=[...p.values()].map(v=>v.y)
  const l=Math.min(...xs),t=Math.min(...ys)
  return {points:p,left:l,top:t,dx:Math.max(...xs)-l,dy:Math.max(...ys)-t}
}

/** Layout is a connectivity aid only. All drawn bonds still refer to the named atoms. */
export function geometry(m:Molecule,viewport:number,hidden:boolean) {
  const rows=m.components.map(c=>component(c.ids,m))
  const cols=Math.min(rows.length,viewport>=566?2:1)
  const large=viewport>=460&&cols===1||viewport>=680
  const padding=large?38:33
  const minWidth=Math.max(...rows.map(r=>r.dx*48+padding*2))*cols
  const width=Math.max(minWidth,viewport)
  const cell=width/cols
  const scale=Math.min(large?94:68,...rows.map(r=>(cell-2*padding)/Math.max(r.dx,.2)))
  const heights:number[]=[]
  for(let i=0;i<rows.length;i+=cols){
    const height=Math.max(...rows.slice(i,i+cols).map(r=>r.dy*scale))+padding*2
    heights.push(Math.max(height,rows.length===1?large?175:135:90))
  }
  const total=heights.reduce((s,h)=>s+h,0)+(rows.length>1&&!hidden?23*heights.length:0)
  const points=new Map<string,Point>()
  const labels:Point[]=[]
  let y=0
  rows.forEach((r,i)=>{
    const row=Math.floor(i/cols),h=heights[row]!
    const center=cell*(i%cols+.5)
    for(const [id,s] of r.points) {
      const a=m.indexed.get(id)!
      const x0=center+(s.x-r.left-r.dx/2)*scale,y0=y+h/2+(s.y-r.top-r.dy/2)*scale
      points.set(id,a.x!==undefined&&a.y!==undefined?
        {x:padding+(width-2*padding)*a.x/100,y:padding+(total-padding*2)*a.y/100}:{x:x0,y:y0})
    }
    labels.push({x:center,y:y+h+12})
    if((i+1)%cols===0)y+=h+(hidden?0:23)
  })
  return {points,labels,width,height:total,padding,scale,radius:scale>=64?large?21:18:15}
}

export function dots(a:Atom,m:Map<string,Point>){
  const here=m.get(a.id)!
  const taken=a.links.map(l=>angle(here,m.get(l.to)!))
  const placed:number[]=[]
  const pairCount=a.nonbond/2
  if(taken.length===1)return Array.from({length:pairCount},(_,i)=>taken[0]!+(i+1)*tau/(pairCount+1))
  if(taken.length===2&&pairCount===2){
    taken.sort((a,b)=>a-b)
    const [u,v]=[taken[0]!,taken[1]!]
    const start=v-u>Math.PI?u:v
    const length=Math.max(v-u,tau-v+u)
    if(length>Math.PI*1.12)return [start+length/3,start+length*2/3]
  }
  // Position lone pairs in free angular gaps. Never use a drawn angle as physical data.
  for(let i=0;i<a.nonbond/2;i++){
    let choice=0,score=-1
    for(let n=0;n<48;n++){
      const t=-Math.PI/2+n*tau/48
      const q=Math.min(Math.PI/2,...taken.map(dir=>gap(t,dir)))
      if(q>score+1e-5){choice=t;score=q}
    }
    placed.push(choice)
    taken.push(choice)
  }
  return placed
}
