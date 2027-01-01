import {
  add,axes,basis,cross,dot,pair,scale,span,sub,unit,
  type Body,type Hole,type Plane,type Point,type World,
} from './solid-space.js'
import {axialArea,turnedVolume} from './solid-revolve.js'

export type Outline='empty'|'point'|'edge'|'polygon'|'disk'|'triangle'|'rectangle'|'ellipse'|'arc'|'oblique'|'profile'
export interface Section{
  body:Body
  outline:Outline
  points:Point[]
  area?:number|undefined
  radius?:number|undefined
  /** 旋转体切出圆环时里面那个圆的半径。 */
  inner?:number|undefined
  removed:number
  distance:number
}
export function frameOf(n:Point):{eye:Point;up:Point;right:Point}{
  // A horizontal section is seen with +y uppermost. Otherwise keep +z upright.
  const right:Point=Math.hypot(n[0],n[1])<1e-10?[1,0,0]:unit(cross([0,0,1],n))
  return {eye:n,right,up:cross(n,right)}
}

/** Intersect the 12 edges, de-duplicate shared vertices and walk the convex
 * polygon in its own plane. The area is independent of the camera's tilt. */
export function rectangleSection(b:Body,p:Plane):Point[]{
  const c=b.center,r=scale(b.size,.5),list:Point[]=[]
  const eps=1e-10*Math.min(...r)+Number.EPSILON*16*Math.max(...c.map(Math.abs))
  function put(q:Point){
    if(!list.some(v=>Math.hypot(...sub(q,v))<=eps))list.push(q)
  }
  for(const a of axes){
    const [i,j]=pair(a)
    for(const x of [-1,1])for(const y of [-1,1]){
      const l:Point=[...c];l[i]+=x*r[i];l[j]+=y*r[j];l[a]-=r[a]
      const h:Point=[...l];h[a]+=b.size[a]
      const dl=dot(p.eye,l)-p.distance,dh=dot(p.eye,h)-p.distance
      if(Math.abs(dl)<=eps)put(l)
      if(Math.abs(dh)<=eps)put(h)
      if((dl>eps&&dh< -eps)||(dh>eps&&dl< -eps)){
        const hit:Point=[...l];hit[a]+=b.size[a]*dl/(dl-dh)
        put(hit)
      }
    }
  }
  if(list.length<2)return list
  const f=frameOf(p.eye),mid=scale(list.reduce(add),1/list.length)
  const angle=(q:Point)=>Math.atan2(dot(sub(q,mid),f.up),dot(sub(q,mid),f.right))
  return list.sort((a,b)=>angle(a)-angle(b))
}
function polygonArea(points:Point[],n:Point){
  let twice=0
  for(let i=2;i<points.length;i++)
    twice+=dot(cross(sub(points[i-1]!,points[0]!),sub(points[i]!,points[0]!)),n)
  return Math.abs(twice/2)
}

function diskStrip(r:number,x:number){
  const u=Math.min(r,Math.max(-r,x))
  return r*r*Math.asin(u/r)+u*Math.sqrt(Math.max(0,r*r-u*u))
}
type Face={outline:Outline;area?:number|undefined;radius?:number|undefined;inner?:number|undefined}
/** An inclined plane through a finite cylinder projects onto an exact strip of
 * its end disk. Divide by the cosine once. An axial section is a chord × length. */
function rod(b:Body|Hole,p:Plane):Face{
  const [i,j]=pair(b.a),n=p.eye,m=Math.hypot(n[i],n[j]),s=Math.abs(n[b.a])
  const h=b.size[b.a],r=b.r,z=Math.abs(p.distance-dot(n,b.center))
  if(z>m*r+s*h/2+1e-12*Math.max(h,r))return {outline:'empty',area:0}
  if(m<1e-12){
    if('blind' in b&&b.blind&&Math.abs(z-h/2)<1e-11*h){
      const inside=(b.part.side==='-'?1:-1)*h/2
      if(Math.abs((p.distance-dot(n,b.center))/n[b.a]-inside)<1e-11*h)return {outline:'empty',area:0}
    }
    return {outline:'disk',radius:r,area:Math.PI*r*r}
  }
  if(s<1e-10){
    return {outline:z>=r?'edge':'rectangle',area:2*h*Math.sqrt(Math.max(0,(r-z)*(r+z)))}
  }
  const l=(z-s*h/2)/m,higher=(z+s*h/2)/m
  const outer= Math.max(0,(diskStrip(r,higher)-diskStrip(r,l))/s)
  return {outline:outer===0?'point':l<=-r&&higher>=r?'ellipse':'arc',area:outer}
}

function cone(b:Body,p:Plane):Face{
  const a=b.a,[i,j]=pair(a),n=p.eye,m=Math.hypot(n[i],n[j]),s=n[a],h=b.size[a]
  const d=p.distance-dot(n,b.center),tip=h*s/2,r=b.r
  if(m<1e-12){
    const radius=r*Math.min(1,Math.max(0,.5-d/s/h))
    return {outline:radius===0?'point':'disk',radius,area:Math.PI*radius**2}
  }
  if(Math.abs(d-tip)<1e-11*Math.max(r,h)){
    const dy=Math.abs(s*h/m),half=Math.sqrt(Math.max(0,(r-dy)*(r+dy)))
    return {outline:dy>r?'point':dy===r?'edge':'triangle',area:half*h/m}
  }
  // General oblique cone sections are drawn from the exact finite cone. Do
  // not label the area of an untrimmed conic as the area of the actual face.
  return {outline:'oblique'}
}

/** 垂直于轴切是圆或圆环，过轴切是曲线和它的倒影围成的一片。斜着切只画，不报面积。 */
function turned(b:Body,p:Plane):Face{
  const s=b.revolved!,[i,j]=pair(b.a),n=p.eye,d=p.distance-dot(n,b.center)
  if(Math.hypot(n[i],n[j])<1e-12){
    const mid=(s.from+s.to)/2,at=mid+d/n[b.a],[radius,inner]=s.radii(Math.max(s.from,Math.min(s.to,at)))
    return {outline:radius<1e-9?'point':'disk',radius,area:Math.PI*(radius**2-inner**2),...inner>1e-9&&{inner}}
  }
  return Math.abs(n[b.a])<1e-12&&Math.abs(d)<1e-9*b.r?{outline:'profile',area:axialArea(s)}:{outline:'oblique'}
}

export function section(b:Body,p:Plane):Section{
  const [l,h]=span(b,p.eye),distance=Math.abs(p.distance-dot(p.eye,b.center)),tol=(h-l)*1e-12
  if(p.distance<l-tol||p.distance>h+tol)return {body:b,distance,points:[],area:0,removed:0,outline:'empty'}
  let main:Face,points:Point[]=[]
  if(b.part.kind==='sphere'){
    const radius=Math.sqrt(Math.max(0,(b.r-distance)*(b.r+distance)))
    main={outline:radius?'disk':'point',area:Math.PI*radius**2,radius}
  }else if(b.revolved)main=turned(b,p)
  else if(b.part.kind==='cone')main=cone(b,p)
  else if(b.r)main=rod(b,p)
  else{
    points=rectangleSection(b,p)
    main={outline:points.length===0?'empty':points.length===1?'point':points.length===2?'edge':'polygon',
      area:polygonArea(points,p.eye)}
  }
  const removed=b.holes.reduce((sum,h)=>sum+(rod(h,p).area??0),0)
  const area=main.area===undefined?undefined:Math.max(0,main.area-removed)
  return {body:b,points,distance,removed,...main,area}
}

export function volume(b:Body):number{
  if(b.revolved)return Math.PI*turnedVolume(b.revolved)
  const raw=b.part.kind==='sphere'?4*Math.PI*b.r**3/3:
    b.r?Math.PI*b.r*b.r*b.size[b.a]/(b.part.kind==='cone'?3:1):b.size[0]*b.size[1]*b.size[2]
  return raw-b.holes.reduce((sum,h)=>sum+Math.PI*h.r*h.r*h.size[h.a],0)
}

export function footprint(w:World):Point{
  const dims:Point=[0,0,0]
  for(const a of axes){
    const spans=w.bodies.map(b=>span(b,basis[a]!))
    dims[a]=Math.max(...spans.map(v=>v[1]))-Math.min(...spans.map(v=>v[0]))
  }
  return dims
}

/** Do not sum overlapping parts. A shaft/bore pair reports signed radial
 * clearance and current axial overlap, not a fit grade or a stress. */
export function fits(w:World){
  const out:{shaft:Body;hole:Hole;gap:number;overlap:number;eccentricity:number}[]=[]
  for(const b of w.bodies)for(const h of b.holes)for(const s of w.bodies){
    if(s===b||s.part.kind!=='cylinder'||s.a!==h.a||s.holes.length)continue
    const [i,j]=pair(h.a),eccentricity=Math.hypot(s.center[i]-h.center[i],s.center[j]-h.center[j])
    if(eccentricity>Math.max(h.r,s.r))continue
    const hi=Math.min(s.extrusion.to,h.extrusion.to),lo=Math.max(s.extrusion.from,h.extrusion.from)
    out.push({shaft:s,hole:h,gap:h.r-s.r-eccentricity,overlap:Math.max(0,hi-lo),eccentricity})
  }
  return out
}
