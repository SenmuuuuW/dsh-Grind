import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import type {hessianAt} from '../../../model/lecture/labs/mathlens-hessian.js'
import {blue,Drag,muted,paper,seq,spot} from './paper.js'
import {print,Txt} from './p18-ink.js'
import {Knob,mixInk,plum,points,type XY} from './mathlens-ink.js'

export type Section=ReturnType<typeof hessianAt>
type Surface={a:Section;cx:number;top:number;h:number;radius:number;zh:boolean;waiting:boolean}
const span=(n:number,lo=-1,hi=1)=>seq(n+1).map(i=>lo+(hi-lo)*i/n)
const limit=(v:number)=>Math.sqrt(Math.max(0,1-v*v))
const columns=span(48,-Math.PI/2,Math.PI/2).map(phi=>[Math.sin(phi),Math.cos(phi)] as const)
const depthStops=span(22)
const grid=span(12,-.96,.96)
const track=span(64)

// 正交投影取 v 为横轴、−u 为朝向观众的深度 d。固定 v 后沿 d 从远到近绘制。
// 截平面 d = m v 把每一列精确裁成两段，后段着色，前段只画线框。
export function SurfaceCut({a,cx,top,h,radius,zh,waiting}:Surface){
  const zero=top+h*.62,depth=.16*h,zscale=.146*h,m=-a.u/a.v
  const screen=(d:number,v:number,z:number):XY=>[cx+v*radius,zero+d*depth-z*zscale]
  const on=(d:number,v:number)=>screen(d,v,a.surface(-d,v))
  const section=(s:number)=>screen(-a.u*s,a.v*s,a.section(s))
  const base=(s:number)=>screen(-a.u*s,a.v*s,0)
  const rows=depthStops.map(d=>columns.map(([v,L])=>on(clamp(d,-L,Math.min(L,m*v)),v)))
  const angle=Math.atan2(-a.u,a.v)
  const rim=(side:number)=>points(span(64,angle,angle+side*Math.PI).map(phi=>on(Math.sin(phi),Math.cos(phi))))
  const mesh=(front:boolean)=>{
    const paths:string[]=[]
    for(const v of grid){
      const L=limit(v),split=clamp(m*v,-L,L),lo=front?split:-L,hi=front?L:split
      if(hi>lo)paths.push('M'+span(10,lo,hi).map(d=>on(d,v)).join('L'))
    }
    for(const d of grid){
      const L=limit(d)
      // 一条等深线同样在截平面处分段。平行时只画一次。
      if(!m&&(d>0)!==front)continue
      const split=m?clamp(d/m,-L,L):0
      const lo=m&&(m<0)===front?split:-L,hi=m&&(m>0)===front?split:L
      if(hi>lo)paths.push('M'+span(32,lo,hi).map(v=>on(d,v)).join('L'))
    }
    return paths.join('')
  }
  const [dx,dy]=base(1.107),[zx,zy]=section(a.s)
  const sectionPath=points(track.map(section))
  return <g>
    <ellipse cx={cx} cy={zero} rx={radius} ry={depth} fill={mixInk(blue,5)} stroke={muted} strokeDasharray="4 4"/>
    {[-1,1].map(sign=><path key={sign} d={`M${screen(-.8,sign*.8,0)}L${screen(.8,-sign*.8,0)}`}
      stroke={muted} strokeDasharray="3 4" strokeWidth={1.7}/>)}
    {waiting?[-1,1].map(sign=><polyline key={sign} fill="none" stroke={blue} strokeWidth={3}
      points={points(track.map(s=>on(-s*Math.SQRT1_2,sign*s*Math.SQRT1_2)))}/>):<>
      <g {...spot('surface',zh?'截面后方的函数曲面':'Surface behind the cutting plane')}>
        {rows.slice(1).map((row,i)=>{
          const shade=mixInk(blue,13+42*(1-(i+1)/rows.length))
          return <polygon key={i} points={points([...rows[i]!,...row.slice().reverse()])} fill={shade}/>
        })}
        <path d={mesh(false)} fill="none" stroke={print} opacity={.53} strokeWidth={.95}/>
        <polyline points={rim(-1)} stroke={print} strokeWidth={1.9} fill="none"/>
      </g>
      <path d={mesh(true)} fill="none" stroke={blue} opacity={.28} strokeWidth={1}/>
      <polyline points={rim(1)} stroke={blue} strokeWidth={1.5} strokeDasharray="4 4" fill="none" opacity={.65}/>
      <polygon points={sectionPath+' '+points([base(1),base(-1)])} fill={plum} fillOpacity={.17} fillRule="evenodd"/>
      <path d={`M${base(-1)}L${dx} ${dy}M${section(-1)}L${base(-1)}M${section(1)}L${base(1)}`}
        fill="none" stroke={plum} strokeWidth={1.8} strokeDasharray="4 3"/>
      <polyline points={sectionPath} stroke={paper} strokeWidth={6.5} fill="none"/>
      <polyline points={sectionPath} stroke={plum} strokeWidth={3.8} fill="none"
        {...spot('cut',zh?'曲面和竖直平面的交线':'Trace of the vertical cut','line')}/>
      <path d={`M${base(a.s)}L${zx} ${zy}`} stroke={print} strokeWidth={2.2}/>
      <circle cx={zx} cy={zy} r={5.2} fill={plum} stroke={paper} strokeWidth={1.8}/>
      <Knob x={dx} y={dy} c={blue} diamond/>
      <Drag cx={dx} cy={dy} r={22} control="time" value={(x,y)=>3+12/Math.PI*Math.atan2((y-zero)/depth,Math.max(0,x-cx)/radius)}
        label={zh?'转动竖直截面':'Rotate the vertical cut'}/>
    </>}
    {[-1,1].map(sign=><Txt key={sign} x={cx+sign*radius*1.025} y={zero-depth-9}
      w={20} text={sign===1?'x':'y'} c={print} size={17} bold/>)}
    <circle cx={cx} cy={zero} r={4.2} stroke={paper} strokeWidth={1.7} fill={print}/>
  </g>
}
