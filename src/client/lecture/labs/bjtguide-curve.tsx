import {digits} from '../../../model/lecture/physics/controls.js'
import {Drag,Guide,Pin,Tag,blue,faint,muted,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {Label} from './step-paper.js'
import {Prediction,Wire,axes,layout,navy} from './devices-paper.js'

export const num=(v:number,sig=6)=>digits(v,sig).replace('-','−')
type CurveProps={
  scene:SceneProps; x0:number;x1:number;y0:number;y1:number
  variable:string;input:string;output:string;relation:string
  probe:number;target:number;value:number;read:(x:number)=>number
  tangent?:{x:number;y:number;word:string}
}

// 同一坐标系安放预测、给定条件以及揭晓后的点。讲解时刻展开的瞬时点与目标位置分开。
export function Response({scene,x0,x1,y0,y1,variable,input,output,relation,probe,target,value,read,tangent}:CurveProps){
  const mark=useMark(),hide=waitingForMark(mark),narrow=scene.compact
  const lo=mark?.axis.min??y0,hi=mark?.axis.max??y1
  const ticks=[lo,lo<0&&hi>0?0:(lo+hi)/2,hi]
  const labels=ticks.map(k=>num(k,5)),pad=Math.max(45,Math.max(...labels.map(s=>s.length))*10+13)
  const axis=axes({...layout(scene),left:(narrow?0:342)+pad,right:narrow?368:609,top:narrow?271:92,bottom:narrow?360:256},x0,x1,lo,hi)
  const {l,r,u,b,X,Y}=axis,x=X(hide?target:probe),y=Y(value)
  const xs=[...Array.from({length:145},(_,i)=>x0+(x1-x0)*i/144),probe,target].sort((a,b)=>a-b)
  return <g>
    <Label x={narrow?91:482} y={narrow?249:34} width={narrow?170:278} size={narrow?18:19} text={relation} tone={navy} strong id="relation"/>
    <Label x={narrow?288:482} y={narrow?249:68} width={narrow?208:269} size={narrow?19:21} text={output} strong tone={hide?navy:teal} id="output"/>
    {ticks.map((k,i)=><g key={i}>
      <Guide x={l} u={r} y={Y(k)} v={Y(k)} color={k===0?muted:faint} dash={k!==0} width={k===0?1.9:1.5}/>
      <Tag x={l-11} y={Y(k)+5} size={16} color={muted} anchor="end">{labels[i]}</Tag>
    </g>)}
    {[x0,x1].map(v=><g key={v}>
      <Guide x={X(v)} u={X(v)} y={u} v={b+4} dash={false} color={v===x0?muted:faint}/>
      <Label x={X(v)} y={b+27} width={59} size={16} text={num(v,5)} tone={muted}/>
    </g>)}
    {x0<0&&x1>0&&<Guide x={X(0)} u={X(0)} y={u} v={b} dash={false} color={muted}/>}
    <Label x={(l+r)/2} y={b+27} width={r-l-54} size={17} strong text={input} id="input" tone={blue}/>
    <Guide x={x} u={x} y={u} v={b} color={blue}/>
    {!hide&&<g data-result="">
      {tangent&&<g {...spot('tangent',tangent.word,'line')}>
        <Guide x={X(-tangent.x)} u={X(tangent.x)} y={Y(-tangent.y)} v={Y(tangent.y)} color={warm} width={2.4}/>
      </g>}
      <polyline points={xs.map(n=>[X(n),Y(read(n))].join(',')).join(' ')} fill="none" strokeWidth={3.4} stroke={teal} {...spot('response',relation,'line')}/>
      <Guide x={l} u={x} y={y} v={y} color={teal}/>
      <Pin x={x} y={y} r={6.9} word={input+' · '+output} id="operating" color={teal}/>
    </g>}
    <Prediction axis={axis} x={X(target)} value={read(target)}/>
    {scene.trying&&!hide&&<g>
      {x-l>19&&<Wire d={`M${x-11} ${y-4}l-5 4 5 4`} tone={blue} width={2.3}/>}
      {r-x>19&&<Wire d={`M${x+11} ${y-4}l5 4 -5 4`} tone={blue} width={2.3}/>}
      <Drag cx={x} cy={y} control={variable} r={23} fixed at="end" value={px=>axis.value(px)}/>
    </g>}
  </g>
}
