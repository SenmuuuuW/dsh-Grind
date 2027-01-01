import { dot,length,minus,plus,times } from '../../../model/lecture/chalk/math-geometry.js'
import type { Item,XY } from '../../../model/lecture/chalk/math-geometry.js'
import { numberStr as n } from '../../../model/lecture/chalk/math-expression.js'

const lengthLabel=/^(?:[A-Z]{1,3}\s*=\s*)?(\d+(?:\.\d+)?)\s*(mm|cm|km|m|米|厘米|毫米|千米)$/i
const known=(s:Item)=>lengthLabel.exec(String(s.part.label??'').trim())
const equal=(a:unknown,b:unknown)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b))
const xy=(p:XY,q:XY)=>equal(p[0],q[0])&&equal(p[1],q[1])

/** For a dimensioned sketch, coordinates are implementation details. Only
 * label lengths the teacher has actually given, not the unknown altitude.
 * Keep the coordinate view for coordinate problems and free exploration. */
export function dimensions(items:Item[],title:string|undefined,zh:boolean) {
  if(/坐标|coordinate|[xy]\s*=|[（(]\s*[-\d.]+\s*[,，]/i.test(title??'')||
     items.some(o=>!['point','mid','circle','segment','foot','angle','polygon'].includes(o.part.kind)||
       /[（(]\s*[+\-−.\d]+\s*[,，]/.test(String(o.part.label??''))))return
  const segments=items.filter(o=>o.part.kind==='segment')
  const labelled=segments.filter(known)
  if(!labelled.length||labelled.some(o=>!equal(o.value,Number(known(o)![1]))))return
  const unit=known(labelled[0]!)![2]!
  if(labelled.some(o=>known(o)![2]!==unit))return
  const name=(k:string)=>{
    const point=items.find(o=>o.part.id===k)
    return String(point?.part.label||k)
  }
  const names=new Map<string,string>(),labels=new Map<string,string>()
  const squares:{part:string;corner:XY;base:XY;end:XY}[]=[]
  for(const o of items){
    const {kind,id,from,to}=o.part
    if(kind==='circle')names.set(id,(zh?'圆心 ':'Centre ')+name(String(o.part.center)))
    if(kind!=='segment')continue
    const measure=known(o)
    const text=measure?n(o.value!,5)+' '+unit:String(o.part.label??'').trim().match(/^[a-zA-Z](?=$|[（(])/)?.[0]
    const a=String(from),b=String(to)
    names.set(id,name(a)+name(b)+(text?' · '+text:''))
    // Once both halves have been labelled don't place a third number on top.
    const midpoint=items.find(v=>v.part.kind==='mid'&&(v.part.t===undefined||v.part.t===.5)&&
      (v.part.from===from&&v.part.to===to||v.part.to===from&&v.part.from===to))
    const halves=midpoint?[from,to].filter(k=>labelled.some(l=>l.part.from===midpoint.part.id&&l.part.to===k||
      l.part.from===k&&l.part.to===midpoint.part.id)).length:0
    if(text&&halves!==2)labels.set(id,halves===1?name(a)+name(b)+' = '+text:text)
    for(const v of items){
      if(v.part.kind!=='mid'||!v.via)continue
      const corner=v.ps[0]!
      const end=xy(o.ps[0]!,corner)?o.ps[1]:xy(o.ps[1]!,corner)?o.ps[0]:undefined
      if(!end)continue
      const base=v.via[0]!,u=minus(base,corner),w=minus(end,corner)
      if(length(u)*length(w)>0&&Math.abs(dot(u,w))<1e-9*length(u)*length(w))
        squares.push({part:id,corner,base,end})
    }
  }
  return {labels,names,squares,mid:(item:Item)=>times(plus(item.ps[0]!,item.ps[1]!),.5)}
}
