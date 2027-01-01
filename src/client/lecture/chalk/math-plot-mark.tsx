import { useState, type ReactNode } from 'react'
import { numberStr as n } from '../../../model/lecture/chalk/math-expression.js'
import type { Operation } from '../../../model/lecture/chalk/math-curves.js'
import { sampleStrip } from '../../../model/lecture/chalk/math-regions.js'
import type { MathState } from '../../../model/lecture/chalk/math-state.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { bookish } from '../../../model/lecture/chalk/readable.js'
import { pointKind } from './math-geometry.js'
import { acc, clamp, font, green, Handle, ink, InkLine, NumberInput, paper, pointName, round, sliderStep, sub, type Grid, type Tag } from './math-grid.js'
import type { RegionKey } from './math-region-key.js'

// 有曲线时，点、线段、多边形都画在同一套坐标上，不另起一张图。
export const plotPoints=(s?:MathState)=>s?.plots.length?s.geo.filter(pointKind):[]
export const plotShapes=(s?:MathState)=>s?.plots.length?s.geo.filter(o=>!pointKind(o)||(o.via?.length??0)>0):[]
/** 圆和直角在两轴比例不同的格子里会变形。 */
export const squareUp=(s?:MathState)=>plotShapes(s).some(o=>['circle','orbit','angle','foot','peak','center','matrix'].includes(o.part.kind))

const near=(u:number,v:number)=>Math.abs(u-v)<=64*Number.EPSILON*Math.max(1,Math.abs(u),Math.abs(v))
type Box={left:number;right:number;top:number;bottom:number}
const box=(x:number,y:number,r=9):Box=>({left:x-r,right:x+r,top:y-r,bottom:y+r})
const overlap=(a:Box,b:Box)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top

/** Try short offsets in open space. Keep labels off the branches, the axes and
 * earlier dots. Dense or long labels can flow below instead of shrinking. */
function placement(x:number,y:number,text:string,g:Grid,s:MathState,blocked:Box[]){
  const width=[...text].reduce((w,t)=>w+(/[\u3000-\u9fff]/.test(t)?14:/[., ()]/.test(t)?5:9),4)
  let best=Infinity,spot:Box|undefined
  for(const dy of [-15,15,-29,29]){
    for(const left of [x+10,x-width-10,x-width/2]){
      const right=left+width,top=y+dy-10,bottom=y+dy+10
      if(left<g.l||right>g.r+4||top<g.t-8||bottom>g.b+9)continue
      const b={left,right,top,bottom}
      if(blocked.some(a=>overlap(a,b)))continue
      let cost=Math.abs(dy)
      if(left<=g.X(0)&&right>=g.X(0))cost+=18
      if(top<=g.Y(0)&&bottom>=g.Y(0))cost+=18
      for(const f of s.plots){
        // Test the existing samples, not a new approximation to the function.
        const step=(f.hi-f.lo)/(f.samples.length-1)
        const i0=Math.max(0,Math.floor((g.valX(left)-f.lo)/step)),i1=Math.min(f.samples.length-1,Math.ceil((g.valX(right)-f.lo)/step))
        for(let i=i0;i<=i1;i++){
          const h=g.Y(f.samples[i]!)
          if(h>=top-2&&h<=bottom+2){cost+=42;break}
        }
      }
      if(cost<best){spot=b;best=cost}
    }
  }
  return spot
}

export function usePlotMarks(s:MathState,p:ChalkViewProps,g:Grid,tags:Tag[],keys:Map<Operation,RegionKey>){
  const [selected,select]=useState('')
  const items=p.hidden?p.asked?plotPoints(s).filter(o=>o.part.kind==='point'):[]:plotPoints(s)
  if(!items.length)return {}
  const {edit}=p
  const marks:ReactNode[]=[],extra:ReactNode[]=[]
  const blocked=items.map(o=>box(g.X(o.ps[0]![0]),g.Y(o.ps[0]![1]))).concat(tags.map(t=>box(t.x,t.y,t.text&&!t.text.startsWith('x ≈ ')?14:9)))
  const pins:{x:number;y:number;caption:boolean}[]=[]
  for(const m of s.marks){
    if(m.x!==undefined&&m.y!==undefined){
      pins.push({x:m.x,y:m.y,caption:true})
      blocked.push(box(g.X(m.x),g.Y(m.y)))
    }
    const strip=m.region&&sampleStrip(m.region,m.part,m.f,m.g)
    if(strip){
      const x=g.X(strip.x),a=g.Y(strip.y1),b=g.Y(strip.y2)
      blocked.push({left:x-8,right:x+8,top:Math.min(a,b)-5,bottom:Math.max(a,b)+5})
    }
    for(const x of m.roots??m.region?.roots??[]){
      const y=m.g?m.f.fn(x):0
      // A cross and a comparison key already print both coordinates below.
      pins.push({x,y,caption:!!m.roots||!!keys.get(m)?.inline})
      blocked.push(box(g.X(x),g.Y(y)))
    }
  }
  const can=(id:string,k:string)=>s.scene.parts.some(o=>o.id===id&&o.kind==='point')&&!s.scene.parts.some(r=>r.kind==='sweep'&&r.on===id&&r.field===k)
  const stepX=sliderStep(g.right-g.left),stepY=sliderStep(g.top-g.bottom)
  for(const item of items){
    const {id,label}=item.part,[u,v]=item.ps[0]!,x=g.X(u),y=g.Y(v)
    const match=pins.filter(q=>near(u,q.x)&&near(v,q.y))
    const name=pointName(String(label??(bookish(id)?id:'')))
    const at='('+n(u)+', '+n(v)+')',text=/[=＝]/.test(name)?name:(name?name+' ':'')+at
    if(!match.some(q=>q.caption)){
      // An authored coordinate replaces a bare "x ≈ …" tag at the same root.
      for(const t of tags)if(t.text.startsWith('x ≈ ')&&near(x,t.x)&&near(y,t.y))t.text=''
      const b=placement(x,y,text,g,s,blocked)
      if(b){
        blocked.push(b)
        const center=(b.top+b.bottom)/2
        // Reserve the same footprint for the graph's own pin and probe tags.
        if(tags.length)for(let a=b.left+4;a<b.right;a+=8)for(const dy of [-5,5])
          tags.push({x:a,y:center+dy,id,c:ink,text:''})
        marks.push(<g key={'label:'+id} style={{pointerEvents:'none'}} aria-hidden>
          {Math.abs(center-y)>20&&<path d={`M${x} ${y}L${clamp(x,b.left+2,b.right-2)} ${center}`} stroke={sub} strokeWidth={1}/>}
          <text x={b.left+2} y={center+4.5} data-chalk-id={id} style={{...font,fontWeight:560}}
            fill={ink} stroke={paper} strokeWidth={4} paintOrder="stroke">{text}</text>
        </g>)
      }else extra.push(<InkLine key={id} id={id} p={p}>{text}</InkLine>)
    }
    pins.push({x:u,y:v,caption:true})
    const dx=can(id,'x'),dy=can(id,'y'),move=dx||dy?edit:undefined
    const pick=(key:string)=>{if(edit)select(key);p.pick?.(key)}
    // Reuse a coincident intersection's ink but keep the authored point pickable.
    if(match.length&&!move)marks.push(<circle key={id} cx={x} cy={y} r={10} fill="transparent" {...acc(id,item.note,p)}/>)
    else marks.push(<Handle id={id} key={id} x={x} y={y} c={green} value={u} name={item.note}
      pick={pick} visible={!match.length} move={move?(a,b,key)=>{
        select(id)
        const setX=dx&&(!key||a!==0),setY=dy&&(!key||b!==0)
        if(setX||setY)move({set:[{id,
          ...(setX?{x:round(key?u+a*stepX:g.valX(a),stepX/10)}:{}),
          ...(setY?{y:round(key?v+b*stepY:g.valY(b),stepY/10)}:{})}]})
      }:undefined}/>)
  }
  const current=items.find(o=>o.part.id===selected)??items.find(o=>o.part.id===s.scene.focus?.at(-1))??items.at(-1)!
  const id=current.part.id
  return {marks,extra,editor:edit&&<>
    {items.length>1&&<select aria-label={p.zh?'选择点':'Select point'} value={id} onChange={e=>select(e.currentTarget.value)}
      style={{background:paper,color:ink,padding:6,borderRadius:6,minHeight:34,maxWidth:90}}>
      {items.map(o=><option key={o.part.id} value={o.part.id}>{o.part.id}</option>)}
    </select>}
    {['x','y'].filter(k=>can(id,k)).map(k=><NumberInput key={id+k} value={Number(current.part[k])} label={k}
      onChange={value=>edit({set:[{id,[k]:value}]})}/>)}
  </>}
}
