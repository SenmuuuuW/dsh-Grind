import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import type {Action} from '../../../model/lecture/chalk/rig-action.js'
import {add,dot,isCouple,length,mul,n,normal,pt,sub,unit,type XY} from '../../../model/lecture/chalk/rig-geo.js'
import {phase,solve,type Rig} from '../../../model/lecture/chalk/rig-solve.js'

export const ink='var(--chalk-ink)',line='var(--chalk-line)',subtle='var(--chalk-sub)',paper='var(--chalk-paper)'
export const blue='var(--chalk-blue)',hot='var(--chalk-hot)',green='var(--chalk-green)'
export const mix=(a:string,b:string,v:number)=>`color-mix(in srgb,${a} ${v}%,${b})`
export const screen=(z:XY)=>pt(z.x,-z.y)
export const xy=(p:XY)=>p.x+','+p.y
export const translate=(p:XY)=>'translate('+xy(p)+')'
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const compact=(id:string)=>id.length>8?id.slice(0,7)+'…':id.replace(/([A-Za-z])([0-9]+)$/g,(_s,a:string,d:string)=>a+[...d].map(c=>'₀₁₂₃₄₅₆₇₈₉'[Number(c)]).join(''))
export type Layout=ReturnType<typeof setup>
export type Camera=ReturnType<typeof viewBox>
export interface Arrow {
  load:Action
  tail:XY
  tip:XY
  anchor:XY
  handle:XY
  reverse:boolean
}
function visible(a:Action,stage:number){
  return !isCouple(a.p)&&(stage!==0||(!a.start&&a.p.kind!=='spring'&&a.p.kind!=='weight'))
}
function armFor(scene:Rig,stage:number){
  if(!stage||scene.ask==='force'||scene.ask==='extension')return
  if(stage===3){
    const f=scene.result?.force
    return f?.p.kind==='cable'?f:undefined
  }
  return scene.selected
}
function viewBox(r:Rig,peer:Rig|undefined,stage:number,W:number,narrow:boolean){
  const nodes:XY[]=[],forces:number[]=[]
  for(const scene of peer?[r,peer]:[r]){
    const factor=scene.lm/r.lm,k=scene.un/r.un
    for(const v of scene.nodes)nodes.push(mul(v,factor))
    const arm=armFor(scene,stage)
    if(arm?.foot)nodes.push(mul(arm.foot,factor))
    if(scene.beams.length===0&&scene.nodes.length>1)nodes.push(mul(scene.origin,factor))
    for(const a of scene.loads)if(visible(a,stage))forces.push(a.magnitude*k)
    if(stage===3)for(const x of scene.solution.answers)forces.push(x.force.magnitude*k)
  }
  const xmin=Math.min(...nodes.map(p=>p.x)),xmax=Math.max(...nodes.map(p=>p.x))
  const ymin=Math.min(...nodes.map(p=>p.y)),ymax=Math.max(...nodes.map(p=>p.y))
  const x=xmax-xmin,y=ymax-ymin
  const column=x<y*.6,space=narrow?Math.min(55,W*.18):79
  const outward=r.loads.some(a=>a.force.x!==0)||r.channels.some(c=>c.p.kind==='fixed')
  const insetX=outward?(narrow?space+16:space+(r.components?69:22)):narrow?Math.min(54,W*.16):74
  const w=Math.max(80,W-2*insetX)
  const maxH=narrow?(column?195:158):220
  const span=x||y||1
  const scale=Math.min(x?w/x:w/span,y?maxH/y:w/span)
  const h=Math.min(maxH,scale*y)
  const top=(narrow?87:108)+(r.loads.some(a=>a.start)?8:0)
  const foot=armFor(r,stage)?.foot
  const raised=foot&&r.beams.length===1&&foot.y<r.origin.y-1e-8
  const base=raised?(narrow?50:60):(narrow?90:107)+(r.beams.length?26:10)
  const H=Math.ceil(top+base+h)
  const shift=pt(W/2,top+h/2),center=pt((xmax+xmin)/2,(ymax+ymin)/2)
  const map=(p:XY)=>add(shift,mul(screen(sub(p,center)),scale))
  const unmap=(p:XY)=>add(center,mul(screen(sub(p,shift)),1/scale))
  const forceScale=space/(Math.max(...forces,0)||1)
  return {scale,map,unmap,forceScale,H,W,space}
}
export function setup(r:Rig,props:ChalkViewProps,width:number,hold?:Camera){
  const stage=phase(r,props.hidden),narrow=width<490,W=Math.max(width,224)
  let peer:Rig|undefined
  if(!props.hidden&&props.peer?.domain==='rig'){
    try{peer=solve(props.peer)}catch{/* a comparison may be only partly constructed */}
  }
  const v=hold??viewBox(r,peer,stage,W,narrow)
  const {map,forceScale,H}=v
  const origin=map(r.origin)
  const seen=r.loads.filter(a=>visible(a,stage))
  const reaction=stage===3?r.solution.answers.filter(x=>!x.channel.c).map(x=>x.force):[]
  const focus=new Set(r.source.focus)
  const arrow=(load:Action):Arrow=>{
    const d=mul(screen(load.force),forceScale)
    const anchor=map(load.a)
    const inside=(p:XY)=>p.x>=11&&p.y>=10&&p.x<=W-11&&p.y<=H-13
    let reverse=load.solved?
      seen.some(q=>length(sub(map(q.a),anchor))<10&&dot(q.force,load.force)<0):
      d.y>0&&Math.abs(d.x)<Math.abs(d.y)*.1&&!['spring','cable'].includes(load.p.kind)
    if(!inside(add(anchor,mul(d,reverse?-1:1)))&&inside(add(anchor,mul(d,reverse?1:-1))))reverse=!reverse
    const handle=add(anchor,mul(d,reverse?-1:1))
    return {load,anchor,tip:reverse?anchor:handle,tail:reverse?handle:anchor,handle,reverse}
  }
  const arrows=[...seen,...reaction].map(arrow)
  const selected=r.selected,applied=arrows.find(x=>x.load===selected)
  const momentTopic=r.ask!=='force'&&r.ask!=='extension'
  const arm=armFor(r,stage)
  const showArm=!!(arm?.line&&arm.foot)
  const showComponents=!!(momentTopic&&r.ask!=='arm'&&stage===2&&r.components&&applied)
  const turnMoment=r.ask==='sum'||r.ask==='balance'?r.total.m:selected?.m??0
  const showMoment=momentTopic&&r.ask!=='arm'&&stage>=2&&stage!==3&&turnMoment!==0
  return {...v,camera:v,origin,r,narrow,stage,focus,arrows,applied,arm,showArm,showMoment,turnMoment,showComponents}
}

export function extent(a:XY,b:XY,v:XY,layout:Layout){
  const {W,H}=layout
  const e=unit(v)
  const t=dot(sub(b,a),e)
  const range=[Math.min(t,0)-27,Math.max(t,0)+27]
  for(const [p,u,border] of [[a.x,e.x,W],[a.y,e.y,H]] as const){
    if(Math.abs(u)<1e-8)continue
    const x=(8-p)/u,y=(border-8-p)/u
    range[0]=Math.max(range[0]!,Math.min(x,y))
    range[1]=Math.min(range[1]!,Math.max(x,y))
  }
  return range.map(x=>add(a,mul(e,x))) as [XY,XY]
}
export const angleOf=(v:XY)=>Math.atan2(v.y,v.x)*180/Math.PI
export function dimensions(v:Layout){
  const result:{p:XY;q:XY;label:string;id:string;axis:XY;side:XY;offset:number}[]=[]
  const {r,map}=v,size=v.narrow?12:13
  for(const b of r.beams){
    const e=screen(b.axis),side=mul(normal(e),e.x>=0?1:-1)
    const horizontal=Math.abs(e.y)<.075
    const body=map(b.a),end=map(b.b)
    const below=v.showArm&&v.arm?.foot&&v.map(v.arm.foot).y>body.y+20
    const sideOf=horizontal?below?-1:1:side.x*((body.x+end.x)/2-v.W*.5)>=0?1:-1
    const shift=sideOf*(horizontal?v.narrow?65:82:v.narrow?30:39)
    const len=length(sub(body,end))
    if(r.beams.length>1&&!v.focus.has(b.id)&&len<66)continue
    const inner=r.nodes.flatMap(a=>{
      const d=sub(map(a),body)
      const u=dot(d,e)/len
      return Math.abs(dot(d,side))<.001&&u>.00001&&u<.99999?[u]:[]
    })
    const times=[0,...new Set(inner.sort((a,b)=>a-b)),1]
    const crowded=times.length>7||times.slice(1).some((t,i)=>len*(t-times[i]!)<26)
    const spans=crowded?[0,1]:times
    for(const [i,x] of spans.slice(0,-1).entries()){
      const y=spans[i+1]!
      const p=add(body,mul(sub(end,body),x)),q=add(body,mul(sub(end,body),y))
      const m=n((y-x)*b.len,4)+' '+r.l
      const tooNarrow=measure(m,size)+9>len*(y-x)
      result.push({p,q,label:m,id:b.id,axis:e,side,offset:tooNarrow?shift+sideOf*6:shift})
    }
    const a=r.selected?.a
    if(crowded&&a?.on===b.id&&a.fraction!==0&&a.fraction!==1){
      const p=map(a)
      const d=length(sub(body,p))
      result.push({p:body,q:p,label:compact(b.a.id)+compact(a.id)+' '+n(d/v.scale,4)+' '+r.l,id:a.id,axis:e,side,offset:shift-sideOf*26})
    }
  }
  // A wall hook is a separate geometric condition. Show its height where
  // the perpendicular from that hook coincides with the pin.
  const cable=r.parts.find(p=>p.kind==='cable')
  if(cable?.to&&r.beams.length===1){
    const b=r.beams[0]!,anchor=map(r.point(cable.to))
    const support=[b.a,b.b].find(p=>Math.abs(map(p).x-anchor.x)<.1)
    if(support){
      const p=map(support),d=length(sub(anchor,p))
      if(d>25){
        const factor=p.x<v.W/2?-1:1
        result.push({p,q:anchor,label:n(d/v.scale,4)+' '+r.l,id:cable.id,
          axis:pt(0,1),side:pt(1,0),offset:factor*(v.narrow?46:59)})
      }
    }
  }
  return result
}

export interface Mark {xy:XY;value:string;color:string;size?:number;id:string;dir:XY;weight?:number;space?:number}
interface Box {x:number;y:number;rx:number;ry:number;fixed?:boolean}
export const measure=(value:string,size:number)=>[...value].reduce((a,c)=>a+(/[一-龥]/.test(c)?1.03:/[ .,:;'°·ilI]/.test(c)?.35:/[WM]/.test(c)?.97:.64)*size,0)
export function pack(marks:Mark[],v:Layout,extra:Box[]=[]){
  const obstacles:Box[]=extra.map(x=>({...x,fixed:true}))
  const note=(a:XY,r:number)=>obstacles.push({...a,rx:r,ry:r})
  const segment=(a:XY,b:XY,r:number)=>{
    const count=Math.min(28,Math.max(1,Math.ceil(length(sub(a,b))/(r*1.6))))
    for(let k=0;k<=count;k++)note(add(a,mul(sub(b,a),k/count)),r)
  }
  for(const node of v.r.nodes)note(v.map(node),8)
  for(const b of v.r.beams)segment(v.map(b.a),v.map(b.b),7)
  for(const p of v.r.parts)if(p.kind==='spring'||p.kind==='cable'&&p.to!==undefined)segment(v.map(v.r.point(p.from)),v.map(v.r.point(p.to)),p.kind==='spring'?7:3)
  if(v.showMoment||v.stage===3&&v.r.channels.some(x=>x.c))note(v.origin,24)
  if(v.showArm&&v.arm?.foot)segment(v.map(v.arm.foot),v.map(v.arm.a),2)
  if(v.showComponents&&v.applied){
    const ar=v.applied,middle=pt(ar.tip.x,ar.tail.y)
    segment(ar.tail,middle,2)
    segment(middle,ar.tip,2)
  }
  for(const ar of v.arrows)segment(ar.tip,ar.tail,4)
  for(const p of v.r.parts)if(p.kind==='pin'||p.kind==='roller'){
    const q=v.map(v.r.point(p.at))
    obstacles.push({...q,y:q.y+18,rx:20,ry:15})
  }
  if(v.showArm&&v.arm?.foot)segment(v.origin,v.map(v.arm.foot),3)
  const angles=[0,-38,38,-76,76,-115,115,180]
  return marks.map(m=>{
    const size=m.size??(v.narrow?13:15),width=measure(m.value,size)
    const rx=width/2+3,ry=size*.62+2,r=m.space??3
    const start=Math.atan2(m.dir.y,m.dir.x)
    function place(turn:number,distance:number,dx0=0,dy0=0){
      const alpha=start+turn*Math.PI/180
      const dx=Math.cos(alpha),dy=Math.sin(alpha)
      const real=1/(Math.max(Math.abs(dx)/rx,Math.abs(dy)/ry)||1)+r+distance
      const x=m.xy.x+dx*real+dx0,y=m.xy.y+dy*real+dy0
      const pos={x:clamp(x,rx+1,v.W-rx-1),y:clamp(y,ry+1,v.H-ry-1),rx,ry}
      let cost=distance+Math.abs(turn)*.08+length(sub(pos,pt(x,y)))*2+Math.hypot(dx0,dy0)
      for(const k of obstacles){
        const w=rx+k.rx-Math.abs(pos.x-k.x),h=ry+k.ry-Math.abs(pos.y-k.y)
        if(w>0&&h>0)cost+=k.fixed?(w*h+25)*150:w*h+25
      }
      return {pos,cost}
    }
    let chosen=place(0,0)
    for(const distance of [0,7,15,25,38])for(const a of angles){
      const test=place(a,distance)
      if(test.cost<chosen.cost)chosen=test
    }
    if(chosen.cost>45)for(const dx of [0,-18,18,-36,36,-52,52,-77,77])for(const dy of [-39,-24,0,24,39]){
      const test=place(0,0,dx,dy)
      if(test.cost<chosen.cost)chosen=test
    }
    obstacles.push({...chosen.pos,fixed:true})
    const target=pt(clamp(m.xy.x,chosen.pos.x-rx,chosen.pos.x+rx),clamp(m.xy.y,chosen.pos.y-ry,chosen.pos.y+ry))
    return {...m,at:chosen.pos,leader:length(sub(target,m.xy))>20?target:undefined,size}
  })
}
