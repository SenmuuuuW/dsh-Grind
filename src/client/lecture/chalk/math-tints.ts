import { length,minus } from '../../../model/lecture/chalk/math-geometry.js'
import type { Item,XY } from '../../../model/lecture/chalk/math-geometry.js'
import { blue, dash, green, hot, sub } from './math-grid.js'

/** 一样东西画成什么样。`arc`：作图留下的弧。`fill`：铺不铺淡底。`radius`：画不画那条示意的虚线半径。 */
export interface Tint { c:string; dash?:string|undefined; arc?:boolean; fill:boolean; radius:boolean }
const PENS=[blue,green,hot]
// 点的坐标常是导师取过整的，差一点也算在圆上
const close=(a:number,b:number)=>Math.abs(a-b)<=.01*Math.max(Math.abs(a),Math.abs(b))
const onCircle=(p:XY,c:Item)=>close(length(minus(p,c.ps[0]!)),c.r!)

/** 作中垂线的两段弧：半径一样、圆心不同，直线正好过它们的两个交点。图上还有别的圆或多边形时才算，
 * 不然可能是题目给的两个等圆和公共弦。 */
function arcsOf(items:Item[]):Set<string> {
  const out=new Set<string>(),circles=items.filter(o=>o.part.kind==='circle')
  for(const l of items)if(l.part.kind==='line'){
    const on=circles.filter(c=>l.ps.every(p=>onCircle(p,c)))
    const pair=on.flatMap((a,i)=>on.slice(i+1).filter(b=>close(a.r!,b.r!)&&length(minus(a.ps[0]!,b.ps[0]!))>.01*a.r!).map(b=>[a,b]))[0]
    if(pair&&items.some(o=>!pair.includes(o)&&['circle','polygon'].includes(o.part.kind)))for(const c of pair)out.add(c.part.id)
  }
  return out
}
/** 三个以上一模一样的（弦图里的四个三角形）用同一种颜色，两个的分开，好说「这个」和「那个」。 */
const sizeOf=(o:Item):string=>o.part.kind==='circle'?'r'+o.r!.toPrecision(3):o.part.kind==='polygon'?
  'p'+o.ps.map((p,i)=>length(minus(p,o.ps[(i+1)%o.ps.length]!))).sort((a,b)=>a-b).map(v=>v.toPrecision(3)).join():o.part.id
/** 两条线段叠在一起的有没有一截。 */
function overlaps([a,b]:[XY,XY],[c,d]:[XY,XY]):boolean {
  const v=minus(b,a),len=length(v)
  if(!len)return false
  const at=([x,y]:XY)=>{const [u,w]=minus([x,y],a);return [(u*v[0]+w*v[1])/len,Math.abs(u*v[1]-w*v[0])/len] as const}
  const [s,off]=at(c),[t,away]=at(d)
  return Math.max(off,away)<.005*len&&Math.min(len,Math.max(s,t))-Math.max(0,Math.min(s,t))>.02*len
}

/** 图上不止一个圆、直线或多边形时，各用各的颜色。按出现的先后排，后面再添，前面的不变色。 */
export function tints(items:Item[]):{of:Map<string,Tint>;many:boolean;arcPoints:Set<string>} {
  const of=new Map<string,Tint>(),arcPoints=new Set<string>(),arcs=arcsOf(items),seen:string[]=[]
  const main=items.filter(o=>['circle','line','polygon'].includes(o.part.kind)&&!arcs.has(o.part.id))
  const circles=items.filter(o=>o.part.kind==='circle')
  // 外心到三个顶点的线本来就画着
  const drawn=items.flatMap(o=>o.part.kind==='segment'?[[o.ps[0]!,o.ps[1]!] as [XY,XY]]:o.part.mode==='circumcenter'?o.via!.map(v=>[o.ps[0]!,v] as [XY,XY]):[])
  for(const o of main){
    const size=sizeOf(o),key=main.filter(k=>sizeOf(k)===size).length>2?size:o.part.id
    if(!seen.includes(key))seen.push(key)
    const i=seen.indexOf(key)
    let radius=false
    if(o.part.kind==='circle'){
      const C=o.ps[0]!,guide:[XY,XY]=[C,o.via?.[0]??[C[0]+o.r!,C[1]]]
      // 没指到哪个点的半径只是示意，圆多了就不画。和别的线叠在一起的也不画
      radius=(!!o.via||circles.length<3)&&!drawn.some(s=>overlaps(guide,s))
      if(radius)drawn.push(guide)
    }
    of.set(o.part.id,{c:PENS[i%3]!,dash:dash(i<3?0:1),radius,
      // 圆只给打头的那个铺底。还有一个一样大的就都不铺，免得像在说其中一个
      fill:o.part.kind==='polygon'||i===0&&!main.some(k=>k!==o&&sizeOf(k)===size)})
  }
  for(const id of arcs)of.set(id,{c:sub,arc:true,fill:false,radius:false})
  for(const l of items)if(l.part.kind==='line'&&circles.filter(c=>arcs.has(c.part.id)&&l.ps.every(p=>onCircle(p,c))).length===2)
    for(const id of [l.part.from,l.part.to])arcPoints.add(String(id))
  return {of,many:seen.length>1,arcPoints}
}
