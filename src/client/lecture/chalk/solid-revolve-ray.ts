/** 旋转体的光线求交。形状可以凹、可以空心，一条光线会进出好几次：
 * 从离眼睛近的一头往里走，走到第一处有材料的地方，再对半找准那个面。 */
import {cells} from '../../../model/lecture/chalk/solid-revolve.js'
import {dot,pair,type Body,type Plane,type Point} from '../../../model/lecture/chalk/solid-space.js'
import type {Hit} from '../labs/drafting-depth.js'

const steps=56
export function revolveCast(b:Body,eye:Point,p:Plane|undefined):(x:number,y:number,z:number,hit:Hit)=>void{
  const {outer,inner,hollow}=b.revolved!,{a,center:c,size,r}=b,[i,j]=pair(a),half=size[a]/2,per=cells/size[a]
  const du=eye[i],dv=eye[j],dw=eye[a],A=du*du+dv*dv,denom=p?dot(p.eye,eye):0
  const o:Point=[0,0,0]
  let B=0,C=0,w=0
  const at=(table:Float64Array,s:number)=>{
    const k=Math.max(0,Math.min(cells-1e-9,(s+half)*per)),n=Math.floor(k)
    return table[n]!+(table[n+1]!-table[n]!)*(k-n)
  }
  const within=(t:number)=>{
    const s=w+t*dw,q=(A*t+2*B)*t+C
    return q<=at(outer,s)&&(!hollow||q>=at(inner,s))
  }
  return (x,y,z,hit)=>{
    o[0]=x;o[1]=y;o[2]=z
    const u=o[i]-c[i],v=o[j]-c[j]
    w=o[a]-c[a];B=u*du+v*dv;C=u*u+v*v
    let lo=-Infinity,hi=Infinity,face:'side'|'end'|'cut'='end'
    if(Math.abs(dw)<1e-13){if(Math.abs(w)>half)return}
    else{const m=(-half-w)/dw,n=(half-w)/dw;lo=Math.min(m,n);hi=Math.max(m,n)}
    if(A<1e-26){if(C>r*r)return}
    else{
      const d=B*B-A*(C-r*r)
      if(d<=0)return
      const e=Math.sqrt(d)
      lo=Math.max(lo,(-B-e)/A)
      if((e-B)/A<hi){hi=(e-B)/A;face='side'}
    }
    if(p){
      const d=p.distance-dot(p.eye,o)
      if(Math.abs(denom)<1e-13){if(d<0)return}
      else if(denom>0){if(d/denom<=hi){hi=d/denom;face='cut'}}
      else lo=Math.max(lo,d/denom)
    }
    if(hi<=lo||hi<=hit.depth)return
    let t=hi
    if(!within(hi-(hi-lo)*1e-7)){
      const step=(hi-lo)/steps
      let k=1
      while(k<=steps&&!within(hi-k*step))k++
      if(k>steps)return
      let near=hi-(k-1)*step,far=hi-k*step
      for(let n=0;n<18;n++){const mid=(near+far)/2;if(within(mid))far=mid;else near=mid}
      t=far;face='side'
      if(t<=hit.depth)return
    }
    let nx:Point=[0,0,0],surface:Hit['surface']='outer'
    if(face==='cut'&&p){nx=p.eye;surface='cut'}
    else if(face==='end')nx[a]=Math.sign(dw)
    else{
      const s=w+t*dw,q=(A*t+2*B)*t+C,wall=hollow&&Math.abs(q-at(inner,s))<Math.abs(q-at(outer,s))
      const n=Math.max(0,Math.min(cells-1,Math.floor((s+half)*per))),table=wall?inner:outer,sign=wall?-1:1
      const g=-(table[n+1]!-table[n]!)*per/2,m=Math.hypot(u+t*du,v+t*dv,g,1e-20)*sign
      nx[i]=(u+t*du)/m;nx[j]=(v+t*dv)/m;nx[a]=g/m
      if(wall)surface='wall'
    }
    hit.depth=t;hit.finish=b.finish;hit.id=b.id;hit.rim=0;hit.surface=surface
    hit.nx=nx[0];hit.ny=nx[1];hit.nz=nx[2]
  }
}
