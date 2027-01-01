import { Children, createContext, useContext } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { namesOnFigure } from '../../../model/lecture/quantity-names.js'
import type { SceneProps } from '../../../model/lecture/physics/types.js'
import { Label as Lowered } from '../../ui/label.js'
import { tex } from '../../ui/tex.js'
import { Position, PlaceOnAxis } from '../experiment/position.js'
import { spot } from '../circle/spots.js'
export { spot, Position, PlaceOnAxis }
export { waitingForMark } from '../experiment/position.js'
export { Drag } from '../physics/drag.js'
export { Arrow } from '../physics/marks.js'
export { Skin } from '../experiment/art.js'
export type { SceneProps } from '../../../model/lecture/physics/types.js'
export const ink='var(--lab-ink)', muted='var(--lab-muted)', faint='var(--lab-line)', paper='var(--lab-paper)'
export const blue='var(--lab-blue)',warm='var(--lab-warm)',teal='var(--lab-accent)',amber='var(--lab-amber)'
export const seq=(length:number)=>Array.from({length},(_,j)=>j)
export const poly=(n:number,xy:(f:number)=>[number,number])=>seq(n+1).map(i=>xy(i/n).join(',')).join(' ')
export const useMark=()=>useContext(Position)
export function MathLine({x,y,w,h=42,math,size=18}:{x:number;y:number;w:number;h?:number;math:string;size?:number}){
  return <foreignObject x={x-w/2} y={y-h/2} width={w} height={h} pointerEvents="none" {...spot('lab-math-'+x+'-'+y,math)}>
    <div style={{display:'grid',placeItems:'center',width:'100%',height:'100%',color:ink,fontSize:size}}
      dangerouslySetInnerHTML={{__html:tex(math)}} />
  </foreignObject>
}
/** 晶体管这些图里，VCC、IC、RE 的下标都放低。别的图里 IC、RC 可能是别的意思，只认 VCC 这种不会混的。 */
export const CircuitNames=createContext(false)
export const circuitry=(View:ComponentType<SceneProps>):ComponentType<SceneProps>=>props=><CircuitNames.Provider value><View {...props}/></CircuitNames.Provider>
const written=(children:ReactNode,circuit:boolean):ReactNode=>{
  const parts=Children.toArray(children)
  if(!parts.length||!parts.every(one=>typeof one==='string'||typeof one==='number'))return children
  const text=parts.join(''),lowered=namesOnFigure(text,circuit)
  return lowered===text?children:<Lowered text={lowered}/>
}
export function Tag({x,y,children,color=ink,size=18,anchor='middle',strong,detail,id,word}:{
  x:number;y:number;children:ReactNode;color?:string;size?:number;anchor?:'start'|'middle'|'end';strong?:boolean;detail?:boolean;id?:string;word?:string
}){
  return <text className={color===paper?'dt2-lab-bare':undefined} x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={strong?620:450} fill={color}
    data-detail={detail?'':undefined} {...(id && word ? spot(id,word):{})}>{written(children,useContext(CircuitNames))}</text>
}
export function Pin({x,y,id,word,color=blue,r=6,outline=false}:{x:number;y:number;id:string;word:string;color?:string;r?:number;outline?:boolean}){
  return <g {...spot(id,word)}>
    <circle cx={x} cy={y} r={r} fill={outline?paper:color} stroke={outline?color:paper} strokeWidth={outline?3:2} />
    <circle cx={x} cy={y} r={Math.max(11,r)} fill="transparent" pointerEvents="none" />
  </g>
}
export function Guide({x,y,u,v,color=muted,dash=true,width=1.5}:{x:number;y:number;u:number;v:number;color?:string;dash?:boolean;width?:number}){
  return <path d={`M${x} ${y}L${u} ${v}`} stroke={color} strokeDasharray={dash?'5 5':undefined} fill="none" strokeWidth={width}/>
}
