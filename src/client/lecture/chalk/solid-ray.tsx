/** Analytic orthographic CSG. A ray is o + t·eye, so the nearest retained
 * material is at the largest t. The same rays drive depth, picking and views. */
import type {Extrusion} from '../../../model/lecture/labs/drafting-solid.js'
import {dot,pair,type Body,type Plane,type Point,type World} from '../../../model/lecture/chalk/solid-space.js'
import {emptyHit,tracer,type Hit} from '../labs/drafting-depth.js'
import {revolveCast} from './solid-revolve-ray.js'
export {emptyHit}
type Cast=(x:number,y:number,z:number,hit:Hit)=>void
type Interval={lo:number;hi:number}
type Clip=(q:Point,t:Interval)=>boolean
const zero=(n:number)=>Math.abs(n)<1e-13
const finite=()=>({lo:-Infinity,hi:Infinity})

function rod(e:Extrusion,eye:Point):Clip{
  const {a,i,j,from,to,u,v,halfU:r}=e,du=eye[i],dv=eye[j],dw=eye[a],m=du*du+dv*dv
  return (o,t)=>{
    const x=o[i]-u,y=o[j]-v
    if(zero(dw)){
      if(o[a]<from||o[a]>to)return false
    }else{
      const l=(from-o[a])/dw,h=(to-o[a])/dw
      if((t.lo=Math.max(t.lo,Math.min(l,h)))>(t.hi=Math.min(t.hi,Math.max(l,h))))return false
    }
    if(m<1e-26)return x*x+y*y<r*r
    const k=x*dv-y*du,d=m*r*r-k*k
    if(d<=0)return false
    const center=-(x*du+y*dv),offset=Math.sqrt(d)
    t.lo=Math.max(t.lo,(center-offset)/m);t.hi=Math.min(t.hi,(center+offset)/m)
    return t.lo<t.hi
  }
}

function clipper(b:Body,eye:Point):Clip{
  const {center:c,r,a,size}=b
  if(b.part.kind==='cylinder')return rod(b.extrusion,eye)
  if(b.part.kind==='sphere')return (o,t)=>{
    const x=o[0]-c[0],y=o[1]-c[1],z=o[2]-c[2],u=-(x*eye[0]+y*eye[1]+z*eye[2])
    const d=r*r-((x+u*eye[0])**2+(y+u*eye[1])**2+(z+u*eye[2])**2)
    if(d<=0)return false
    const s=Math.sqrt(d)
    t.lo=u-s;t.hi=u+s
    return true
  }
  if(b.part.kind==='cone'){
    const [i,j]=pair(a),du=eye[i],dv=eye[j],dw=eye[a],h=size[a],k=(r/h)**2,H=h/2
    const A=du*du+dv*dv-k*dw*dw
    return (o,t)=>{
      const x=o[i]-c[i],y=o[j]-c[j],z=c[a]+H-o[a]
      if(zero(dw)){if(z<0||z>h)return false}
      else{const l=(z-h)/dw,u=z/dw;t.lo=Math.min(l,u);t.hi=Math.max(l,u)}
      // Solve x²+y² <= k·(H−z)² inside the height slab, one nappe only.
      const B=x*du+y*dv+k*z*dw,C=x*x+y*y-k*z*z
      if(zero(A)){
        if(zero(B))return C<=0
        if(B>0)t.hi=Math.min(t.hi,-C/(2*B))
        else t.lo=Math.max(t.lo,-C/(2*B))
      }else{
        const d=B*B-A*C
        if(d<=0)return A<0
        const q=-B-(B>=0?1:-1)*Math.sqrt(d),m=q/A,n=C/q
        const l=Math.min(m,n),h=Math.max(m,n)
        if(A>0){t.lo=Math.max(t.lo,l);t.hi=Math.min(t.hi,h)}
        else if(t.hi>=h)t.lo=Math.max(t.lo,h)
        else t.hi=Math.min(t.hi,l)
      }
      return t.lo<t.hi
    }
  }
  return (o,t)=>{
    for(let a=0;a<3;a++){
      const z=eye[a]!,p=c[a]!-o[a]!,h=size[a]!/2
      if(zero(z)){if(Math.abs(p)>h)return false}
      else{
        const m=(p-h)/z,n=(p+h)/z
        t.lo=Math.max(t.lo,Math.min(m,n));t.hi=Math.min(t.hi,Math.max(m,n))
        if(t.lo>=t.hi)return false
      }
    }
    return true
  }
}

/** A bore can remove a candidate surface entirely or reveal its rear wall.
 * The model forbids touching holes, so one pass suffices. */
function solidCast(b:Body,eye:Point,p:Plane|undefined):Cast{
  const clip=clipper(b,eye),holes=b.holes.map(h=>rod(h.extrusion,eye))
  const t=finite(),k=finite(),origin:Point=[0,0,0],v:Point=[0,0,0],normal:Point=[0,0,0]
  const denom=p?dot(p.eye,eye):0
  return (x,y,z,hit)=>{
    origin[0]=x;origin[1]=y;origin[2]=z
    t.lo=-Infinity;t.hi=Infinity
    if(!clip(origin,t)||t.hi<=hit.depth)return
    let cut=false
    if(p){
      const d=p.distance-dot(p.eye,origin)
      if(zero(denom)){if(d<0)return}
      else if(denom>0){
        const end=d/denom
        if(end<=t.hi){t.hi=end;cut=true}
      }else t.lo=Math.max(t.lo,d/denom)
      if(t.hi<t.lo||t.hi<=hit.depth)return
    }
    let part:Body|Body['holes'][number]=b
    for(let j=0;j<holes.length;j++){
      k.lo=-Infinity;k.hi=Infinity
      if(holes[j]!(origin,k)&&t.hi<=k.hi&&t.hi>k.lo){
        t.hi=k.lo
        if(t.hi<=t.lo||t.hi<=hit.depth)return
        part=b.holes[j]!;cut=false
      }
    }
    const wall=part!==b,sign=wall?-1:1,a=part.a
    for(let j=0;j<3;j++)v[j]=origin[j]!+t.hi*eye[j]!-part.center[j]!
    normal[0]=normal[1]=normal[2]=0
    if(cut&&p){
      normal[0]=p.eye[0];normal[1]=p.eye[1];normal[2]=p.eye[2]
    }else if(b.part.kind==='sphere'){
      for(let j=0;j<3;j++)normal[j]=v[j]!/b.r
    }else if(!part.r){
      let m=0
      for(let j=1;j<3;j++)if(Math.abs(v[j]!/part.size[j]!)>Math.abs(v[m]!/part.size[m]!))m=j
      normal[m]=Math.sign(v[m]!)
    }else if(Math.abs(v[a])>=part.size[a]*(.5-1e-10))normal[a]=Math.sign(v[a])*sign
    else{
      const [i,j]=pair(a),c=b.part.kind==='cone'?b.r/b.size[a]:0
      const d=Math.hypot(v[i],v[j],1e-20)*Math.hypot(1,c)
      normal[i]=v[i]*sign/d;normal[j]=v[j]*sign/d;normal[a]=c/Math.hypot(1,c)
    }
    hit.depth=t.hi;hit.finish=b.finish;hit.id=part.id;hit.rim=0
    hit.surface=wall?'wall':cut?'cut':'outer'
    hit.nx=normal[0];hit.ny=normal[1];hit.nz=normal[2]
  }
}

/** True plane membership. In particular the uncut wall visible through a bore
 * in the 3-D view is never hatched as material in the separate section. */
function crossCast(b:Body,p:Plane):Cast{
  const {center:c,size:s,a,r}=b,[i,j]=pair(a),v:Point=[0,0,0]
  const [nx,ny,nz]=p.eye
  return (x,y,z,hit)=>{
    const d=p.distance-nx*x-ny*y-nz*z
    v[0]=x+d*nx;v[1]=y+d*ny;v[2]=z+d*nz
    if(Math.abs(v[0]-c[0])>s[0]/2||Math.abs(v[1]-c[1])>s[1]/2||Math.abs(v[2]-c[2])>s[2]/2)return
    if(b.revolved){
      const [far,near]=b.revolved.radii((b.revolved.from+b.revolved.to)/2+v[a]-c[a]),q=Math.hypot(v[i]-c[i],v[j]-c[j])
      if(q>far||q<near)return
    }else if(r){
      const radial=(v[i]-c[i])**2+(v[j]-c[j])**2
      if(b.part.kind==='sphere'?radial+(v[a]-c[a])**2>r*r:
        radial>(b.part.kind==='cone'?r*(.5-(v[a]-c[a])/s[a]):r)**2)return
    }
    for(let j=0;j<b.holes.length;j++){
      const h=b.holes[j]!,e=h.extrusion,u=v[e.i]-e.u,w=v[e.j]-e.v
      if(u*u+w*w>=h.r*h.r||v[h.a]<e.from||v[h.a]>e.to)continue
      if(!h.blind||Math.abs(v[h.a]-(h.part.side==='-'?e.to:e.from))>h.size[h.a]*1e-11)return
    }
    hit.depth=d;hit.finish=b.finish;hit.id=b.id;hit.rim=0
    hit.surface='cut';hit.nx=nx;hit.ny=ny;hit.nz=nz
  }
}
export type Mode='body'|'face'|'view'
export function ray(w:World,eye:Point,mode:Mode):Cast{
  // The legacy tracer owns a whole pass and clears its hit record. Only use it
  // for a complete, uncut assembly, never as a single part amid other rays.
  if((mode==='view'||!w.plane)&&w.bodies.every(b=>(!b.r||b.part.kind==='cylinder')&&!b.holes.length))
    return tracer({pieces:w.bodies.map(b=>b.extrusion)},eye)
  const casts=w.bodies.map(b=>mode==='face'&&w.plane?crossCast(b,w.plane):
    (b.revolved?revolveCast:solidCast)(b,eye,mode==='body'?w.plane:undefined))
  return (x,y,z,h)=>{
    h.depth=-Infinity;h.id=-1
    for(let i=0;i<casts.length;i++)casts[i]!(x,y,z,h)
  }
}
