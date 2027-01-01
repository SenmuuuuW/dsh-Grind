import type { ReactNode } from 'react'
import { useState } from 'react'
import { corners, det, dot, length, minus, origin, plus, times, xy } from '../../../model/lecture/chalk/math-geometry.js'
import type { Item, XY } from '../../../model/lecture/chalk/math-geometry.js'
import type { MathState } from '../../../model/lecture/chalk/math-state.js'
import { numberStr as n, texNum } from '../../../model/lecture/chalk/math-expression.js'
import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { acc, Arrow, blue, Board, clamp, color, green, grid, Handle, hot, ink, InkLine, MathInk, mix, muted, NumberInput, paper, pointName, round, sliderStep, span, sub, Tags, toScreen } from './math-grid.js'
import { bookish } from '../../../model/lecture/chalk/readable.js'
import { dimensions } from './math-dimensions.js'
import { tints } from './math-tints.js'
import type { Tint } from './math-tints.js'
import type { Grid, Tag } from './math-grid.js'

function frame(items:Item[],w:number){
  const vertices=items.flatMap(o=>[...corners(o),...(o.via??[])])
  const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1])
  const [left,right]=span(Math.min(0,...xs),Math.max(0,...xs),.12)
  const [bottom,top]=span(Math.min(0,...ys),Math.max(0,...ys),.12)
  // A wide image on a phone often sits above a question. Remove unused
  // vertical grid space while keeping the very same pixel scale on both axes.
  const height=w<380?clamp(Math.ceil((w-56)*(top-bottom)/(right-left))+51,174,286):Math.min(365,w*.67+22)
  return grid(w,height,{left,right,bottom,top},true)
}
const path=(ps:XY[])=>'M'+ps.map(v=>v.join(' ')).join('L')
const outline=(ps:XY[])=>path(ps)+'Z'
const direction=(A:XY,B:XY,px:number):XY=>times(minus(B,A),px/length(minus(B,A)))
function badge(C:XY,A:XY,B:XY,c:string){
  const a=minus(A,C),b=minus(B,C)
  if(Math.min(length(a),length(b))<8)return null
  const u=direction(C,A,9),v=direction(C,B,9)
  return <path d={path([plus(C,u),plus(plus(C,u),v),plus(C,v)])} stroke={c} strokeWidth={1.6} fill="none"/>
}
function angle(A:XY,B:XY,C:XY,c:string){
  const u=minus(A,B),v=minus(C,B),r=Math.min(26,length(u)*.4,length(v)*.4)
  if(r<1)return null
  if(Math.abs(dot(u,v))<1e-8*length(u)*length(v))return badge(B,A,C,c)
  return <path d={path([B,plus(B,direction(B,A,r))])+' A'+r+' '+r+' 0 0 '+(det(u,v)>0?1:0)+' '+plus(B,direction(B,C,r)).join(' ')+'Z'}
    stroke={c} fill={mix(c,18)} strokeWidth={1.6}/>
}
const stroke=(a:XY,b:XY,c:string,dashed=false,thin=false)=><path d={path([a,b])} stroke={c} fill="none" strokeWidth={thin?1.35:2.15} strokeDasharray={dashed?'5 4':undefined}/>
export const pointKind=(o:Item)=>['point','peak','mid','foot','meet','center','orbit'].includes(o.part.kind)
export const vectorKind=(o:Item)=>o.part.kind==='vector'||o.part.kind==='combine'&&o.part.op!=='dot'
const free=(p:Part)=>p.kind==='point'||p.kind==='vector'&&p.to===undefined
const matrixBody=(p:Part)=>'\\begin{pmatrix}'+texNum(Number(p.a))+'&'+texNum(Number(p.b))+'\\\\'+texNum(Number(p.c))+'&'+texNum(Number(p.d))+'\\end{pmatrix}'
function mapRow(a:number,b:number){
  const term=(x:number,s:string)=>!x?'':(x<0?'-':'')+(Math.abs(x)===1?'':texNum(Math.abs(x)))+s
  return (term(a,'x')+(a&&b>0?'+':'')+term(b,'y'))||'0'
}
function mapRule(p:Part){
  return '(x,y)\\mapsto('+mapRow(Number(p.a),Number(p.b))+','+mapRow(Number(p.c),Number(p.d))+')'
}
const asVector=([x,y]:XY)=>'\\binom{'+texNum(x)+'}{'+texNum(y)+'}'
const middle=(A:XY,B:XY):XY=>times(plus(A,B),.5)
export function shape(o:Item,g:Grid,c:string,image:boolean,shift:boolean,tags:Tag[],items:Item[],strokes:[XY,XY][],measured:boolean,tint?:Tint){
  const line=(a:XY,b:XY,paint:string,dashed=false,thin=false)=>{
    strokes.push([a,b])
    return stroke(a,b,paint,dashed,thin)
  }
  const map=(p:XY)=>toScreen(g,p),via=(o.via??[]).map(map),ps=o.ps.map(map),A=ps[0]!,B=ps[1]!,C=ps[2]!,O=map(origin)
  const {id,kind}=o.part
  const tag=([x,y]:XY,text:string,paint=c)=>tags.push({id,x,y,text,c:paint})
  if(kind==='polygon')return <path d={outline(ps)} fill={mix(c,image?3:11)} stroke={c} strokeWidth={2.15} strokeLinejoin="round" strokeDasharray={image?'5 5':tint?.dash}/>
  if(kind==='segment')return line(A,B,c)
  if(kind==='line')return line(plus(A,direction(A,B,-2*g.w)),plus(B,direction(A,B,2*g.w)),c)
  if(kind==='circle')return <><circle cx={A[0]} cy={A[1]} r={o.r!*g.dx} stroke={c} strokeWidth={tint?.arc?1.35:2.1} strokeDasharray={tint?.arc?'4 4':tint?.dash} fill={tint?.fill===false?tint.arc?'none':'transparent':mix(c,5)}/>
    {!measured&&tint?.radius!==false&&line(A,via[0]??plus(A,[o.r!*g.dx,0]),c,true,true)}</>
  if(kind==='orbit'){
    const center=via[0]!,r=length(minus(center,A))
    return <>{line(A,[A[0],center[1]],sub,true,true)}{line(A,[center[0],A[1]],sub,true,true)}<circle cx={center[0]} cy={center[1]} r={r} fill="none" stroke={sub} strokeDasharray="2 4"/>{line(center,A,c)}</>
  }
  if(kind==='angle')return <>{line(A,B,c,false,true)}{line(B,C,c,false,true)}{angle(A,B,C,c)}</>
  if(kind==='foot'){
    const [a,b,P]=via as [XY,XY,XY]
    return <>{line(a,b,sub,false,true)}{line(a,A,sub,true,true)}{line(A,P,c,true)}
      {badge(A,length(minus(A,a))>=length(minus(A,b))?a:b,P,c)}</>
  }
  if(kind==='peak'){
    const U=via[0]!,V=via[1]!,foot=via[2]!
    return <>{line(A,foot,sub,true,true)}{badge(foot,A,length(minus(foot,U))>length(minus(foot,V))?U:V,c)}</>
  }
  if(kind==='mid')return line(via[0]!,via[1]!,sub,true,true)
  if(kind==='meet')return <>{line(A,via[0]!,sub,true,true)}{line(A,via[2]!,sub,true,true)}</>
  if(kind==='center')return <>{via.map((v,i)=>{
    const U=via[(i+1)%3]!,V=via[(i+2)%3]!
    const D=minus(V,U)
    const foot=plus(U,times(D,dot(minus(v,U),D)/dot(D,D)))
    return <g key={i}>{o.part.mode==='centroid'?line(v,middle(U,V),c,true,true):
      o.part.mode==='orthocenter'?<>{line(v,foot,c,true,true)}{line(foot,A,c,true,true)}{badge(foot,U,v,c)}</>:
      <>{line(A,v,c,true,true)}{line(A,middle(U,V),sub,true,true)}</>}</g>
  })}</>
  if(kind==='combine'&&o.part.op==='dot'){
    if(length(minus(C,O))<1)return null
    const v=minus(C,O),u=minus(B,O),foot=plus(O,times(v,dot(v,u)/dot(v,v)))
    return <>{line(B,foot,c,true,true)}{badge(foot,O,B,c)}<Arrow a={O} b={foot} c={c} thin/></>
  }
  if(vectorKind(o)){
    const project=kind==='combine'&&o.part.op==='project'
    const end=B
    const b=shift&&length(minus(A,B))?plus(end,direction(end,A,Math.min(6,length(minus(A,B))*.2))):end
    return <>{via.length>1&&(project?
      <>{line(via[0]!,B,c,true,true)}{line(O,B,c,true,true)}{badge(B,O,via[0]!,c)}</>:
      <><path d={outline([O,via[0]!,B,via[1]!])} fill={mix(c,7)}/>{line(via[0]!,B,c,true,true)}{line(via[1]!,B,c,true,true)}</>)}
      <Arrow a={A} b={b} c={c} dashed={image} thin={image}/></>
  }
  if(kind==='matrix'){
    const hull=items.find(k=>k.part.kind==='polygon'&&String(k.part.points)===String(o.images))
    return <>{hull&&<path d={outline(ps)} fill={mix(c,15)} stroke={c} strokeWidth={2.2} strokeLinejoin="round"/>}
      {ps.map((P,i)=>{
        const name=o.images![i]!,input=items.find(k=>k.part.id===name)
        if(!input||vectorKind(input)||length(minus(P,via[i]!))>=3)tag(P,name+'′')
        return <g key={i}>
          {input&&vectorKind(input)?<Arrow a={O} b={P} c={c}/>:<>{length(minus(P,via[i]!))>18?
            <Arrow a={via[i]!} b={plus(P,direction(P,via[i]!,5))} c={hot} dashed thin/>:
            line(via[i]!,P,sub,true,true)}<circle cx={P[0]} cy={P[1]} fill={c} r={4} stroke={paper} strokeWidth={1.2}/></>}
        </g>
      })}
    </>
  }
  return null
}
const precise=(point:XY)=>'('+n(point[0],4)+', '+n(point[1],4)+')'
export function Geometry({state,peer,p,w}:{state:MathState;peer?:MathState|undefined;p:ChalkViewProps;w:number}){
  const {zh,hidden,edit,asked}=p
  const [selected,setSelected]=useState<string>()
  const items=!hidden?state.geo:state.geo.filter(item=>free(item.part)||(asked?!['combine','matrix','peak'].includes(item.part.kind):
    item.part.kind==='polygon'||item.part.kind==='segment'))
  if(!items.length)return null
  const g=frame(items.concat(peer?.geo??[]),w)
  const step=sliderStep(Math.max(g.right-g.left,g.top-g.bottom))
  const matrix=items.find(item=>item.part.kind==='matrix')
  const marks:ReactNode[]=[],shapes:ReactNode[]=[],tags:Tag[]=[],strokes:[XY,XY][]=[]
  const measure=edit||hidden&&!asked?undefined:dimensions(items,state.scene.title,zh)
  const focus=state.scene.focus??[]
  // A point-focused mapping is a construction step, not the determinant reveal.
  const locating=focus.length>0&&focus.every(id=>items.some(o=>o.part.id===id&&o.part.kind==='point'))
  const coordinates=matrix&&locating&&!hidden
  const mapped=coordinates?matrix.images!.map((id,i)=>id+' '+xy(matrix.via![i]!)+' → '+id+'′ '+xy(matrix.ps[i]!)):[]
  const vectors=items.filter(o=>o.part.kind==='vector'),freeItems=items.filter(o=>free(o.part))
  const compact=items.filter(item=>pointKind(item)||vectorKind(item)).length>4||!!matrix
  const looks=matrix?undefined:tints(items)
  for(const o of items){
    const {id,kind}=o.part,editable=!!edit&&(free(o.part)||kind==='mid'&&o.part.t!==undefined||kind==='orbit')
    const source=matrix?.images?.includes(id)??false
    const tint=looks?.of.get(id)
    // 颜色一多，点就用墨色，不和哪个圆抢
    const c=tint?.c??(source?sub:kind==='vector'?color(vectors.indexOf(o)):looks?.many&&kind==='point'?looks.arcPoints.has(id)?sub:ink:free(o.part)?blue:kind==='polygon'||kind==='circle'||kind==='line'?blue:
      kind==='segment'?ink:kind==='matrix'||kind==='combine'?green:kind==='peak'?blue:hot)
    const raw=String(o.part.label??(bookish(id)?id:'')),name=pointKind(o)||vectorKind(o)?pointName(raw):raw
    const active=!muted(p,id)
    const fill=shape(o,g,c,source||!!matrix&&kind==='polygon',!!editable,tags,items,strokes,!!measure,tint)
    const dim=measure?.labels.get(id)
    if(measure&&dim){
      const [x,y]=toScreen(g,measure.mid(o))
      const [a,b]=o.ps
      const baseline=a&&b&&Math.abs(a[1]-b[1])<1e-8
      const square=measure.squares.some(r=>r.part===id)
      const half=items.some(t=>t.part.kind==='mid'&&(t.part.id===o.part.from||t.part.id===o.part.to))
      const center=items.find(t=>t.part.kind==='circle')?.ps[0]
      const right=center&&x>g.X(center[0])
      // Keep the altitude beside its own stroke. Label each half on
      // the opposite side of the chord, clear of the right-angle mark.
      tags.unshift({id,x,y,text:dim,c:square?hot:ink,near:width=>square?[[13,5],[-width-10,5]]:
        baseline?[[-width/2+(half?(right?4:-4):0),dim.includes(' = ')?-55:-30],[-width/2,-18],[-width/2,27]]:
        [[-width-14,4],[-width-15,18],[14,4]]})
    }
    const label=hidden?name||id:measure?measure.names.get(id)??name:coordinates&&kind==='matrix'?mapped.join(' · '):
      locating&&kind==='polygon'?(zh?'原图 ':'Original ')+(o.part.points as string[]).join(' · '):o.note
    if(fill)shapes.push(<g key={id} {...acc(id,label,p)} opacity={active||kind==='polygon'||kind==='matrix'?1:.8}>{fill}</g>)
    if(!pointKind(o)&&!vectorKind(o))continue
    const A=o.ps[0]!,P=vectorKind(o)?o.ps[1]!:A,[x,y]=toScreen(g,P)
    const place=kind==='vector'?minus(P,A):P
    const index=matrix?.images?.indexOf(id)??-1
    const close=index>=0&&length(minus(toScreen(g,matrix!.ps[index]!),[x,y]))<3
    const fixed=close&&matrix!.ps[index]!.every((v,j)=>v===matrix!.via![index]![j])
    const show=!measure&&(!compact||selected===id||name!==raw&&!matrix)&&!(vectorKind(o)&&o.part.from!==undefined)
    const tag=close||!show?name||id:name
    const text=[tag+(close?(fixed?' = ':' / ')+tag+'′':''),show&&!(hidden&&!free(o.part))?precise(place):''].filter(Boolean).join(' ')
    const center=measure&&items.find(t=>t.part.kind==='circle')?.ps[0]
    tags.push({x,y,text,c:free(o.part)?ink:c,id,near:!center?undefined:width=>
      y===g.Y(center[1])&&x===g.X(center[0])?[[10,17],[-width-9,17]]:
      Math.abs(x-g.X(center[0]))<1e-6?[[-width/2,-10]]:x<g.X(center[0])?[[-width-8,-9]]:[[9,-9]]})
    marks.push(<Handle key={id} id={id} x={x} y={y} c={c} value={place[0]} name={measure||hidden?name:o.note}
      pick={tag=>{if(edit)setSelected(tag);p.pick?.(tag)}} visible={!vectorKind(o)||!!editable}
      move={editable?(px,py,key)=>{
        setSelected(id)
        if(kind==='mid'){
          const [M,N]=o.via as [XY,XY],dir=minus(N,M)
          if(dot(dir,dir)===0)return
          const t=key?Number(o.part.t)+(px||py)*.01:dot(minus([g.valX(px),g.valY(py)],M),dir)/dot(dir,dir)
          edit({set:[{id,t:clamp(round(t,.001),0,1)}]});return
        }
        if(kind==='orbit'){
          const C=o.via![0]!,next=key?Number(o.part.angle)+(px||py):Math.atan2(g.valY(py)-C[1],g.valX(px)-C[0])*180/Math.PI
          edit({set:[{id,angle:round(next,.1)}]});return
        }
        const [u,v]=key?[place[0]+px*step,place[1]+py*step]:minus([g.valX(px),g.valY(py)],vectorKind(o)?A:origin)
        edit({set:[{id,x:key&&!px?place[0]:round(u,step/10),y:key&&!py?place[1]:round(v,step/10)}]})
      }:undefined}/>)
  }
  const movable=freeItems.find(o=>o.part.id===selected)??freeItems.at(-1)
  const main=items.find(o=>o.part.id===focus.at(-1))??items.at(-1)!
  const part=main.part
  const showMatrix=matrix&&!hidden
  return <div>
    {coordinates&&<div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:'3px 14px'}}>
      <InkLine id={matrix.part.id} p={p}><MathInk body={mapRule(matrix.part)}/></InkLine>
      <InkLine id={matrix.part.id} p={p}><MathInk body={matrixBody(matrix.part)}/></InkLine>
    </div>}
    {showMatrix&&!coordinates&&<InkLine id={matrix.part.id} p={p}><MathInk body={matrixBody(matrix.part)+(matrix.ps.length===1?
      asVector(matrix.via![0]!)+'='+asVector(matrix.ps[0]!):'\\qquad\\det = '+texNum(matrix.value!))}/></InkLine>}
    <Board g={g} axes={!measure} name={measure?(zh?'等比例几何图':'Scale drawing'):zh?'等比例直角坐标系':'Equal-scale Cartesian axes'} over={<>{marks}<Tags tags={tags} w={g.w} h={g.h} strokes={strokes}/></>}>
      {shapes}
      {measure?.squares.map(({part,corner,base,end})=><g key={part} data-square={part}>
        {badge(toScreen(g,corner),toScreen(g,base),toScreen(g,end),hot)}</g>)}
    </Board>
    {!hidden&&part.kind==='combine'&&part.op==='difference'&&part.a!==undefined&&<InkLine id={part.id} p={p}>{part.a} · {part.u} − {part.b} · {part.v}</InkLine>}
    {coordinates&&<div style={{display:'flex',gap:'4px 16px',flexWrap:'wrap',fontSize:13}}>
      {mapped.map((value,i)=><span key={i} {...acc(matrix.images![i]!,value,p)} style={{overflowWrap:'anywhere'}}>
        <span style={{color:sub}}>{matrix.images![i]} {xy(matrix.via![i]!)}</span> → <b style={{fontWeight:560,color:green}}>{matrix.images![i]}′ {xy(matrix.ps[i]!)}</b>
      </span>)}
    </div>}
    {!hidden&&!measure&&!coordinates&&part.kind!=='matrix'&&!(compact===false&&pointKind(main)&&part.kind!=='foot')&&<InkLine id={part.id} p={p}>{part.kind==='foot'&&!compact?main.note.split(' · ').at(-1):main.note}</InkLine>}
    {edit&&movable&&<div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
      {freeItems.length>1?<select value={movable.part.id} onChange={e=>setSelected(e.currentTarget.value)}
        style={{background:paper,color:ink,padding:6,border:'1px solid '+mix(sub,35),borderRadius:6,minHeight:34,maxWidth:90}} aria-label={zh?'选择对象':'Select object'}>
        {freeItems.map(f=><option key={f.part.id} value={f.part.id}>{f.part.id}</option>)}
      </select>:null}
      {['x','y'].map(k=><NumberInput key={movable.part.id+k} value={Number(movable.part[k])} label={k}
        onChange={v=>edit({set:[{id:movable.part.id,[k]:v}]})}/>)}
    </div>}
    {edit&&items.map(o=>{
      const fields=o.part.kind==='matrix'?['a','b','c','d']:o.part.kind==='orbit'?['angle']:o.part.kind==='circle'?['r']:o.part.kind==='mid'?['t']:[]
      if(!fields.length)return
      return <div key={o.part.id} style={{display:'grid',gridTemplateColumns:'repeat(2,max-content)',gap:'6px 16px',marginTop:8}}>
        {fields.filter(k=>typeof o.part[k]==='number').map(k=><NumberInput key={k} value={Number(o.part[k])} {...(k==='t'?{min:0,max:1}:{})}
          label={k==='angle'?'θ / °':k} onChange={v=>edit({set:[{id:o.part.id,[k]:v}]})}/>)}
      </div>
    })}
  </div>
}
