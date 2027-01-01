import type { Path, Schedule } from '../../../model/lecture/chalk/flow-sim.js'
import { clip } from './flow-shared.js'

export interface Point {x:number;y:number}
const point=(x:number,y:number)=>({x,y})
const dist=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y)
const between=(a:Point,b:Point,t:number)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
export function along(path:Point[],f:number) {
  const lengths=path.slice(1).map((v,i)=>dist(path[i]!,v))
  let wanted=lengths.reduce((x,v)=>x+v,0)*clip(f,0,1)
  for(const [i,len] of lengths.entries()){
    if(wanted<len)return between(path[i]!,path[i+1]!,wanted/len)
    wanted-=len
  }
  return path.at(-1)!
}
function layers(a:Schedule) {
  const ids=a.stations.map(s=>s.id)
  const incoming=new Map(ids.map(s=>[s,new Set<string>()]))
  for(const p of a.paths.values())if(p.to)incoming.get(p.to)!.add(p.from)
  const levels:string[][]=[]
  const todo=new Set(ids)
  while(todo.size){
    const group=[...todo].filter(id=>![...incoming.get(id)!].some(parent=>todo.has(parent)))
    // Rework paths are finite. Lay out their vertices by first visit and route returns underneath.
    if(!group.length) {
      const order=[...new Set([...a.batches.flatMap(g=>g.route),...ids])]
      return order.map(id=>[id])
    }
    levels.push(group)
    for(const id of group)todo.delete(id)
  }
  return levels
}
export function layout(a:Schedule,width:number,hidden:boolean) {
  const cols=layers(a),maxRows=Math.max(...cols.map(c=>c.length))
  const narrow=width<500,small=width<390
  const rank=new Map(cols.flatMap((col,i)=>col.map(x=>[x,i] as const)))
  const paths=[...a.paths.values()].filter(p=>p.to!==undefined||p.lag!==0n)
  const skips=paths.filter(p=>p.to!==undefined&&rank.get(p.to)!>rank.get(p.from)!+1)
  const returns=paths.filter(p=>p.to!==undefined&&rank.get(p.to)!<=rank.get(p.from)!)
  const endTransit=paths.some(p=>!p.to)
  const per=small?90:narrow?104:128
  const last=furthest(a,rank)
  const extra=endTransit&&last===cols.length-1?(small?49:65):0
  const widthNeeded=cols.length*per+extra
  const w=Math.max(width,widthNeeded)
  const slot=(w-extra)/cols.length
  const cellH=hidden?(narrow?118:128):narrow?130:146
  const top=skips.length?20*skips.length+16:0
  const bottom=returns.length?22*returns.length+19:0
  const h=maxRows*cellH+top+bottom
  const r=small?17:narrow?20:23
  const centers=new Map<string,Point>()
  for(const [col,ids] of cols.entries())for(const [row,id] of ids.entries())
    centers.set(id,point(slot*(col+.5),top+(row+(maxRows-ids.length)/2)*cellH+(narrow?68:76)))
  function wire(p:Path):Point[]{
    const from=centers.get(p.from)!,to=p.to?centers.get(p.to)!:point(from.x+slot/2+extra-9,from.y)
    if(!p.to)return [point(from.x+r+6,from.y),to]
    const over=skips.indexOf(p),under=returns.indexOf(p)
    if(under>=0&&p.to===p.from){
      const y=h-10-under*22,x=from.x+slot/2-5
      return [point(from.x+r+4,from.y),point(x,from.y),point(x,y),point(from.x-slot/2+4,y),point(from.x-slot/2+4,from.y),point(from.x-r-6,from.y)]
    }
    if(over>=0||under>=0){
      const y=over>=0?14+20*over:h-10-under*22
      const dx=(slot/2-5)*(over>=0?1:-1)
      return [point(from.x+(r+4)*Math.sign(dx),from.y),point(from.x+dx,from.y),
        point(from.x+dx,y),point(to.x-dx,y),point(to.x-dx,to.y),point(to.x-(r+6)*Math.sign(dx),to.y)]
    }
    const len=dist(from,to)
    const left=between(from,to,(r+6)/len),right=between(to,from,(r+6)/len)
    if(Math.abs(from.y-to.y)<3)return [left,right]
    // Leave each node horizontally so an edge never crosses its two-line label.
    const dx=slot*.31
    return [point(from.x+r+5,from.y),point(from.x+dx,from.y),point(to.x-dx,to.y),point(to.x-r-7,to.y)]
  }
  return {w,h,r,slot,centers,paths:paths.map(p=>({path:p,vertices:wire(p)}))}
}
function furthest(a:Schedule,r:Map<string,number>){
  return Math.max(...[...a.paths.values()].filter(p=>!p.to&&p.lag!==0n).map(p=>r.get(p.from)!))
}
