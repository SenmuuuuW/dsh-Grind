import {cross,dot,extent,unit,type Body,type Finish,type Point,type World} from '../../../model/lecture/chalk/solid-space.js'
import {frameOf} from '../../../model/lecture/chalk/solid-section.js'
import {iso,look,pointOnFilm,type Camera,type Viewport} from '../labs/drafting-camera.js'
import {emptyHit,ray,type Mode} from './solid-ray.js'

type Tone=[number,number,number,number,number,number]
const pigments:Record<Finish,Tone>={
  enamel:[28,58,130,173,207,255],steel:[32,54,100,220,236,252],
  brass:[133,64,24,255,207,123],jade:[14,77,99,120,222,201],
}
const inner:Tone=[27,50,108,160,195,238],highlight:Tone=[143,57,34,255,188,99]
const section:Tone=[157,77,25,255,218,158]
/** 旋转体照平面图的样子摆：x 朝右、y 朝上，学生能认出刚才那条曲线。
 * 切开了就从切面那一侧看；没切的从细的一头看，不然一个大圆面把整个形状都挡住。 */
const turned=(w:World)=>w.bodies.some(b=>b.revolved&&b.a!==2)
function upright(b:Body,cut:boolean):Camera{
  const {outer}=b.revolved!,wide=!cut&&outer[outer.length-1]!>outer[0]!*1.05
  const eye=unit(b.a===0?[wide?-.5:.55,.32,.77]:[.3,wide?-.3:.6,wide?.9:.74]),right=unit(cross([0,1,0],eye))
  return {eye,right,up:cross(eye,right)}
}
export function initial(w:World):Camera{
  if(turned(w))return upright(w.bodies.find(b=>b.revolved)!,!!w.plane)
  if(!w.plane||dot(w.plane.eye,iso.eye)>.48)return iso
  const n=w.plane.eye
  const az=Math.atan2(n[0],-n[1])*180/Math.PI,el=Math.asin(Math.max(-1,Math.min(1,n[2])))*180/Math.PI
  if(Math.abs(el)>89)return look(30,Math.sign(el)*27)
  return look(az-(Math.abs(el)>20?29:38),Math.abs(el)<20?26:el-Math.sign(el)*18)
}
export function fitWorld(w:World,c:Camera,width:number,height:number,zoom=1,uniform?:number):Viewport{
  const p=w.plane
  // Fit the actual rectangle of the cutting plane as well as the uncut object.
  // A box's diagonal plane can project well beyond its silhouette.
  const rim=uniform===undefined&&p&&Math.abs(dot(c.eye,p.eye))>.08&&Math.abs(dot(c.eye,p.eye))<1-1e-10
  const axis=(d:Point):[number,number]=>{
    const [l,r]=extent(w.bodies,d,true)
    if(!p||!rim)return [l,r]
    const plane=frameOf(p.eye)
    let a=0,b=0
    for(const v of [plane.right,plane.up,p.eye]){
      const h=dot(d,v),[lo,hi]=extent(w.bodies,v,true)
      const s=v===p.eye&&p.part.from===undefined?Math.max(lo,Math.min(hi,p.distance)):undefined
      a+=s!==undefined?h*s:Math.min(lo*h,hi*h)
      b+=s!==undefined?h*s:Math.max(lo*h,hi*h)
    }
    return [Math.min(l,a),Math.max(r,b)]
  }
  const [l,r]=axis(c.right),[b,t]=axis(c.up)
  const px=uniform??Math.min(width/(r-l),height/(t-b))*(rim ? .83 : w.plane ? .74 : .86)*zoom
  return {...c,w:width,h:height,ox:(width-(l+r)*px)/2,oy:(height+(t+b)*px)/2,scale:px}
}
export function hit(w:World,f:Viewport,mode:Mode,x:number,y:number){
  const h=emptyHit()
  ray(w,f.eye,mode)(...pointOnFilm(f,x,y),h)
  return h.id
}

/** A deterministic, offline depth pass with fine screen-print grain, contour
 * ink, and a moving section rim. Hatching is attached to world coordinates. */
export function paint(w:World,f:Viewport,mode:Mode,selected:number[],rgba:Uint8ClampedArray,
  width:number,height:number,dark:boolean,moving=false,hidden=false){
  const light:Point=turned(w)?[-.42,.62,.663]:[-.48,-.48,.735]
  const {right:r,up:u,eye}=f,cast=ray(w,eye,hidden?'view':mode),sample=emptyHit()
  const count=width*height,zbuf=new Float64Array(count),normals=new Int8Array(count*3),ids=new Uint8Array(count)
  const sx=f.w/width/f.scale,sy=f.h/height/f.scale
  const [lx,ly,lz]=pointOnFilm(f,f.w/(2*width),f.h/(2*height))
  const vx=r[0]*sx,vy=r[1]*sx,vz=r[2]*sx,ux=-u[0]*sy,uy=-u[1]*sy,uz=-u[2]*sy
  const p=w.plane,frame=frameOf(p?.eye??eye),fr=frame.right,fu=frame.up
  const [l,g]=extent(w.bodies,fr,true),[b,t]=extent(w.bodies,fu,true),den=p?dot(eye,p.eye):0
  const ring=mode==='body'&&p&&Math.abs(den)>.08
  const step=1/f.scale,pad=step*8,hasFocus=selected.length>0
  const pieces=new Map(w.bodies.map((b,i)=>[b.id,i]))
  const rings=new Set(selected),partFocus=w.bodies.map(o=>o.holes.some(h=>rings.has(h.id))?o.id:-1)
  // 旋转体切掉的那半截留个影子，还看得出原来整个是什么样
  const ghost=mode==='body'&&p&&w.bodies.some(b=>b.revolved)?ray(w,eye,'view'):null,ghosts=ghost?new Uint8Array(count):null
  const shade=!moving&&mode==='body'?ray(w,light,hidden?'view':mode):null,shadow=emptyHit()
  const thickness=Math.max(1,Math.round(width/f.w*.9))
  rgba.fill(0)
  for(let row=0,i=0;row<height;row++){
    const a=lx+row*ux,b0=ly+row*uy,c=lz+row*uz
    for(let col=0;col<width;col++,i++){
      const x=a+col*vx,y=b0+col*vy,z=c+col*vz,k=i*4
      cast(x,y,z,sample)
      zbuf[i]=sample.depth
      if(sample.id>=0){
        const {id,depth,nx,ny,nz,surface}=sample
        ids[i]=id+1
        const ax=x+depth*eye[0],ay=y+depth*eye[1],az=z+depth*eye[2]
        const score=nx*eye[0]+ny*eye[1]+nz*eye[2],rise=nx*u[0]+ny*u[1]+nz*u[2]
        const side=nx*r[0]+ny*r[1]+nz*r[2],sun=nx*light[0]+ny*light[1]+nz*light[2]
        const chosen=rings.has(id),cut=surface==='cut',wall=surface==='wall'
        const ink=cut?section:chosen?highlight:wall?inner:pigments[sample.finish]
        let tone=mode==='view'?.88:.37+.32*score+.31*rise-.26*side+.19*sun+.07*(.6-row/height)
        if(wall)tone=.65*tone
        if(shade&&sun>.025&&!cut){
          shade(ax,ay,az,shadow)
          if(shadow.depth>step*.012)tone*=.68
        }
        let hatch=0
        if(cut){
          const h1=ax*fr[0]+ay*fr[1]+az*fr[2],h2=ax*fu[0]+ay*fu[1]+az*fu[2]
          const u=(h1+((pieces.get(id)??0)%2?1:-1)*h2)/step/8
          hatch=Math.min(.77,Math.max(0,.13-Math.abs(u-Math.round(u)))*7)*Math.min(1,Math.abs(score)*4)
          tone=chosen?.71:.9
        }
        const grain=((Math.imul(i^Math.imul(col,541),0x27d4eb2d)>>>22)-512)*.006
        const stipple=!moving&&tone<.55&&row%4===0&&col%4===(row%8?0:2)?-14:0
        const muted=hasFocus&&!chosen&&!partFocus.includes(id)&&!cut
        const value=Math.max(.04,Math.min(1,tone))
        for(let j=0;j<3;j++){
          const base=ink[j]!+(ink[j+3]!-ink[j]!)*value+grain+stipple
          rgba[k+j]=muted?.78*base+.22*(dark?78:220):base*(1-hatch*(1-j*.2))
        }
        rgba[k+3]=255
        normals[i*3]=nx*120;normals[i*3+1]=ny*120;normals[i*3+2]=nz*120
      }else if(ghost&&ghosts){
        ghost(x,y,z,shadow)
        if(shadow.id>=0){
          ghosts[i]=1
          const ink=pigments[shadow.finish]
          for(let j=0;j<3;j++)rgba[k+j]=dark?ink[j+3]!:.5*(ink[j]!+ink[j+3]!)
          rgba[k+3]=26+34*Math.max(0,1-Math.abs(shadow.nx*eye[0]+shadow.ny*eye[1]+shadow.nz*eye[2]))
        }
      }
      if(ring&&p){
        const d=(p.distance-x*p.eye[0]-y*p.eye[1]-z*p.eye[2])/den
        if(d>=sample.depth-step*.01){
          const ax=x+d*eye[0],ay=y+d*eye[1],az=z+d*eye[2]
          const h1=ax*fr[0]+ay*fr[1]+az*fr[2],h2=ax*fu[0]+ay*fu[1]+az*fu[2]
          const a=Math.min(h1-l,g-h1),v=Math.min(h2-b,t-h2),edge=Math.min(a,v)+pad
          if(edge>=0&&edge<=step*1.5/Math.abs(den)){
            rgba[k]=dark?255:194;rgba[k+1]=dark?178:94;rgba[k+2]=dark?105:33;rgba[k+3]=204
          }
        }
      }
    }
  }
  const q=thickness,near=[q,-q,q*width,-q*width]
  for(let row=q;row<height-q;row++)for(let col=q;col<width-q;col++){
    const i=row*width+col,off=i*3,k=i*4
    if(ghosts?.[i]&&near.some(d=>!ids[i+d]&&!ghosts[i+d]))rgba[k+3]=Math.max(rgba[k+3]!,130)
    if(!ids[i])continue
    let amount=0,outer=false
    for(let e=0;e<4;e++){
      const j=i+near[e]!,o=j*3
      if(!ids[j]){outer=true;amount=.96;break}
      if(ids[i]!==ids[j]){amount=.84;break}
      const cosine=normals[off]!*normals[o]!+normals[off+1]!*normals[o+1]!+normals[off+2]!*normals[o+2]!
      if(cosine<11400||(zbuf[i]!-zbuf[j]!)>sx*q*6){amount=.79;break}
    }
    if(!amount)continue
    const pale=outer&&dark
    rgba[k]=rgba[k]!*(1-amount)+(pale?164:18)*amount
    rgba[k+1]=rgba[k+1]!*(1-amount)+(pale?200:46)*amount
    rgba[k+2]=rgba[k+2]!*(1-amount)+(pale?250:105)*amount
  }
}
