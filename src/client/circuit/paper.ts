/** 每个元件按接线端定位，主图、复习题、可编辑纸面都从这里取坐标。 */
import { drawnOnly, legs, pinsOf } from '../../model/circuit/drawn.js'
import { pin, resistive, meter, xOf, yOf } from '../../model/circuit/plan.js'
import type { Circuit, Part, Layout, Lead } from '../../model/circuit/plan.js'

export interface XY{x:number;y:number}
export interface Box extends XY{w:number;h:number}
/** `sub`：第二行起用多大的字；`fit`：放不下才把最后一行压到这么宽。 */
export interface Note extends XY{lines:string[];size:number;sub:number;gap:number;fit:number}
/** 三只脚的元件：身子在哪，单独那只脚（运放是输出）在它的左边还是右边（-1 / 1），三只脚各在哪。 */
export interface Tripod{mid:XY;side:number;lone:XY;first:XY;second:XY}
export interface Glyph extends XY{part:Part;angle:number;length:number;flat:boolean;tri?:Tripod}
const X=116,Y=110,G=70,T=52
export const point=(q:string)=>({x:G+xOf(q)*X,y:T+yOf(q)*Y})
export const gridPoint=({x,y}:XY)=>pin(Math.max(0,Math.min(4,Math.round((x-G)/X))),Math.max(0,Math.min(5,Math.round((y-T)/Y))))

export function label(p:Part){
  if(p.note!==undefined)return p.note
  if(!resistive(p)&&p.kind!=='source')return ''
  const val=p.value,unit=p.kind==='source'?'V':'Ω'
  if(val===undefined)return '? '+unit
  const [k,m]=val>=1e6?[1e6,'M'] as const:val>=1000?[1000,'k'] as const:val<.001?[1e-6,'μ'] as const:val<1?[.001,'m'] as const:[1,''] as const
  const small=String(Number((val/k).toPrecision(10)))
  return Number(small)*k===val&&small.length<8?small+' '+m+unit:val+' '+unit
}

function glyph(part:Part):Glyph{
  const {pair,lone}=legs(part)
  if(lone!==undefined){
    const [first,second]=[point(pair[0]),point(pair[1])],far=point(lone),side=Math.sign(far.x-first.x)
    const mid={x:part.kind==='opamp'?(first.x+far.x)/2:first.x,y:far.y}
    return {part,...mid,angle:0,length:Math.abs(first.y-second.y),flat:false,tri:{mid,side,lone:far,first,second}}
  }
  const a=point(part.a),b=point(part.b)
  return {part,x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,
    length:Math.hypot(b.x-a.x,b.y-a.y),flat:a.y===b.y}
}

export function route(l:Lead,g:Layout){
  const start=point(l.a),end=point(l.b)
  const sign=Math.sign(end.x-start.x)
  if(!sign)return `M${start.x} ${start.y}V${end.y}`
  const jumps=g.bridges.filter(j=>j.wire===l.wire)
    .map(j=>point(j.at).x).filter(x=>(x-start.x)*sign>0&&(end.x-x)*sign>0).sort((a,b)=>(a-b)*sign)
  const y=start.y
  return `M${start.x} ${y}`+jumps.map(x=>`H${x-sign*9}c0 -12 ${18*sign} -12 ${18*sign} 0`).join('')+`H${end.x}`
}

const rect=(x:number,y:number,w:number,h:number):Box=>({x:x-w/2,y:y-h/2,w,h})
const hit=(r:Box,s:Box)=>Math.max(0,Math.min(r.x+r.w,s.x+s.w)-Math.max(r.x,s.x))*Math.max(0,Math.min(r.y+r.h,s.y+s.h)-Math.max(r.y,s.y))
const span=(text:string)=>[...text].reduce((s,c)=>s+(c===' '?0.28:/[1-9.0]/.test(c)?.55:.69),0)

/** 第三张图里导师给每样都添了个 3：Rf3、Rg3、U3。式子里写的是 R_f、R_g，图上也这么写。真有 Rb1、Rb2 的不动。 */
export function plainNames(d:Circuit):ReadonlyMap<string,string>{
  const tagged=d.parts.flatMap(({id})=>/^([A-Z][a-zπ]{1,3})([2-9])$/.exec(id)?.slice(1) as [string,string]|undefined??[])
  const digits=new Set(tagged.filter((_,i)=>i%2===1)),short=new Set(tagged.filter((_,i)=>i%2===0)),[digit]=digits
  if(digits.size!==1||short.size<2||short.size*2!==tagged.length||d.parts.some(p=>short.has(p.id)||/\d$/.test(p.id)&&!p.id.endsWith(digit!)))return new Map()
  return new Map(d.parts.filter(p=>p.id.length>1&&p.id.endsWith(digit!)).map(p=>[p.id,p.id.slice(0,-1)]))
}

export function page(d:Circuit,g:Layout,grid=false){
  const positions=g.points.map(point)
  if(!positions.length)grid=true
  const minX=grid?G:Math.min(...positions.map(p=>p.x)),maxX=grid?G+4*X:Math.max(...positions.map(p=>p.x))
  const minY=grid?T:Math.min(...positions.map(p=>p.y)),maxY=grid?T+5*Y:Math.max(...positions.map(p=>p.y))
  // 竖着的元件挨着边、旁边又要写数的，那一边多留点空
  const drawn=drawnOnly(d),items=d.parts.map(glyph)
  const roomy=(x:number)=>drawn&&items.some(i=>i.x===x&&!i.flat&&(i.part.note!==undefined||i.part.value!==undefined))?G+40:G
  const l=minX-roomy(minX),r=maxX+roomy(maxX),u=minY-T,b=maxY+T
  const W=r-l,H=b-u
  const base=Math.max(18,Math.min(24,W/23))
  const taps=[...items.flatMap(({part,x,y,tri})=>pinsOf(part).map(at=>({at,x:tri?tri.first.x:x,y}))),...g.leads.flatMap(({a,b})=>[{at:a,...point(b)},{at:b,...point(a)}])]
  const heads=new Map((d.ends??[]).map(e=>{
    const here=point(e.at),busy=(s:number)=>taps.some(t=>t.at===e.at&&t.x===here.x&&Math.sign(t.y-here.y)===s)
    const usual=e.is==='supply'?-1:1
    return [e.at,busy(usual)&&!busy(-usual)?-usual:usual]
  }))
  const renamed=drawn?plainNames(d):new Map<string,string>()
  const known=(p:Part)=>drawn&&p.note===undefined&&p.value===undefined?'':label(p)
  const avoid=g.dots.map(q=>rect(point(q).x,point(q).y,20,20))
  const taken:Box[]=[]
  for(const e of d.ends??[]){
    const {x,y}=point(e.at)
    const s=heads.get(e.at)!
    avoid.push(e.is==='ground'?rect(x,y+14*s,34,30):e.is==='supply'?rect(x,y+8*s,30,18):rect(x,y,16,16))
  }
  for(const {x,y,length,flat,part,tri} of items){
    if(tri){
      avoid.push(rect(tri.mid.x+(part.kind==='opamp'?0:tri.side*9),y,part.kind==='opamp'?100:68,part.kind==='opamp'?122:68),rect(tri.first.x,y,9,length),rect((tri.mid.x+tri.lone.x)/2,y,Math.abs(tri.mid.x-tri.lone.x),9))
      continue
    }
    const wide=meter(part)||part.kind==='lamp'||part.kind==='source'||part.kind==='switch'?54:32
    avoid.push(rect(x,y,flat?length+3:9,flat?9:length+3),rect(x,y,flat?64:wide,flat?wide:64))
  }
  for(const line of g.leads){
    const a=point(line.a),b=point(line.b)
    avoid.push(rect((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(a.x-b.x)+9,Math.abs(a.y-b.y)+9))
  }
  for(const bridge of g.bridges){
    const {x,y}=point(bridge.at);avoid.push(rect(x,y-6,27,22))
  }
  const put=(lines:string[],size:number,limit:number,choices:(w:number,h:number)=>number[][]):Note=>{
    // 编号有下标，下一行的数要让开一点
    const sub=drawn?size*.82:size,gap=drawn&&lines.length>1?5:0
    const raw=Math.max(...lines.map((line,i)=>span(line)*(i?sub:size)))
    const fit=Math.min(limit,raw),w=fit+7,h=size*lines.length+gap+6
    let item:Note|undefined,loss=Infinity
    choices(w,h).forEach(([cx,cy],i)=>{
      const x=cx!,y=cy!,box=rect(x,y,w,h)
      const spill=Math.max(0,l+1-box.x,box.x+box.w-r+1,u+1-box.y,box.y+box.h-b+1)
      const score=i*.05+spill*1000+avoid.reduce((s,q)=>s+hit(box,q),0)*6+taken.reduce((s,q)=>s+hit(box,q),0)*16
      if(score<loss){loss=score;item={x,y,lines,size,sub,gap,fit:raw>limit?limit:0}}
    })
    const note=item!
    taken.push(rect(note.x,note.y,w,h))
    return note
  }
  const names=new Map((d.nodes??[]).map(n=>{
    const {x,y}=point(n.at)
    const side=x===maxX?-1:1,vert=y===minY?-1:1
    return [n.at,put([n.name],base,drawn?64:38,(w,h)=>[vert,-vert].flatMap(s=>
      [[x+side*(w/2+7),y+s*(h/2+6)],[x-side*(w/2+7),y+s*(h/2+6)],[x,y+s*(h/2+10)]]))] as const
  }))
  // 电源端的名字写在上面，输入输出写在外侧
  const tips=new Map((d.ends??[]).flatMap(e=>{
    if(!e.name)return []
    const {x,y}=point(e.at),out=e.is==='in'?-1:1,s=heads.get(e.at)!
    return [[e.at,put([e.name],base,64,(w,h)=>e.is==='supply'?[[x,y+s*(16+h/2)],[x+20+w/2,y+14*s],[x-20-w/2,y+14*s]]:
      e.is==='ground'?[[x+20+w/2,y+18*s],[x-20-w/2,y+18*s]]:[[x+out*(w/2+10),y],[x,y-h/2-9],[x,y+h/2+9],[x-out*(w/2+10),y]])] as const]
  }))
  const captions=new Map(items.map(({part:p,x,y,flat,length,tri})=>{
    // 受控源旁边写的就是它的式子，编号不用写
    const word=known(p),told=drawn?/^([^\s=≈]{1,5})\s*([=≈].*)$/.exec(word):null
    // 导师把名字写在数里了（「rπ = 3.11 kΩ」），编号就不再写一遍
    const own=drawn&&word&&/^[A-Za-zπβ]{1,5}\d{0,2}$/.test(word)&&word[0]!.toLowerCase()===p.id[0]!.toLowerCase()
    const named=renamed.get(p.id)??p.id
    const caption=!word?[named]:p.kind==='controlled'||own?[word]:told&&told[1]![0]!.toLowerCase()===p.id[0]!.toLowerCase()?[told[1]!,told[2]!.replace(/^=\s*/,'')]:[named,...(tri&&word.length>10?word.split(/[,，;；]\s*(?!\d{3}(?!\d))/).slice(0,2):[word])]
    if(tri){
      const wide=Math.max(...caption.map(span))*base+7
      // 运放只有一个编号时照课本写在三角形里，带着型号、参数就写到外面
      if(p.kind==='opamp'&&caption.length===1&&wide<52)return [p.id,put(caption,base,48,()=>[[x+tri.side*2,y]])] as const
      return [p.id,put(caption,base,Math.max(66,Math.min(wide,96)),(w,h)=>p.kind==='opamp'?
        [[x+tri.side*30,y-40-h/2],[x+tri.side*30,y+40+h/2],[x,y-64-h/2],[x,y+64+h/2]]:
        [0,-h*.3,h*.3,-h*.7,h*.7].flatMap(dy=>[[x-tri.side*(28+w/2),y+dy],[x+tri.side*(46+w/2),y+dy]]))] as const
    }
    const gap=meter(p)||p.kind==='lamp'||p.kind==='source'||p.kind==='ac'||p.kind==='current'||p.kind==='controlled'?27:p.kind==='switch'||p.kind==='led'?28:p.kind==='capacitor'||p.kind==='zener'?22:16
    const direction=x<(maxX+minX)/2?-1:1
    if(flat){
      const vert=y===maxY?1:-1
      // 只画的图上下都有空，编号和数各占一行，不去挤两头的线
      const lines=drawn?caption:[caption.join(' · ')]
      return [p.id,put(lines,base,drawn?length+14:Math.min(length-16,132),(_,h)=>[vert,-vert].flatMap(s=>
        [[x,y+s*(h/2+gap)],[x,y+s*(h/2+gap+11)]]))] as const
    }
    return [p.id,put(caption,base,drawn?92:Math.min(63,66-gap-3),(w,h)=>[0,-h*.42,h*.42,-h*.85,h*.85].flatMap(dy=>
      [direction,-direction].map(s=>[x+s*(gap+w/2),y+dy])))] as const
  }))
  return {box:`${l} ${u} ${W} ${H}`, W,H,items,names,captions,tips,heads,base}
}
