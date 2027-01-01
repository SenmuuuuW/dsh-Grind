import {ink,paper,spot,teal} from './paper.js'
import {print,Txt} from './p18-ink.js'
import {sky,violet} from './biomol-paper.js'

const outline='M-19-3C-22-10-17-18-9-17C-5-24 6-21 9-15C19-16 24-6 18 1Q24 11 14 15C10 23 2 20-4 17Q-12 23-17 14Q-25 10-19-3Z'
const loops='M-16 7C-14 11-9 11-8 6S-12-4-7-8C0-13 3-10 3-7M16-7C11-10 8-7 9-4S14 4 9 7Q6 10 8 14'
const shade='M-20 2Q-15 10-5 9T19 2Q24 11 14 15C10 23 2 20-4 17Q-12 23-17 14Q-24 10-20 2Z'
const shapes=[
  ['α',-21,-21,2,14],['β',21,-21,175,-17],
  ['β',-21,21,-8,-20],['α',21,21,185,12],
] as const

/** Each chain gets one schematic heme. No oxygen count is inferred for a single molecule. */
function Chain({tag,x,y,angle,turn,dots,solo,zh,id}:{
  tag:string;x:number;y:number;angle:number;turn:number;dots:string;solo:boolean;zh:boolean;id:string
}){
  const fill=solo?teal:tag==='α'?violet:sky
  const hemeX=angle>100?8:-8
  const name=solo?'Mb':tag+(zh?' 链':' chain')
  return <g transform={`translate(${x} ${y})`} {...spot(id,name)}>
    <g transform={`rotate(${angle})`}>
      <path d={outline} stroke={print} strokeWidth={2.25} fill={paper}/>
      <path d={outline} fill={fill} fillOpacity={solo?.33:tag==='α'?.44:.93}/>
      <path d={shade} fill={`url(#${dots})`}/>
      <path d={loops} stroke={print} strokeWidth={1.3} opacity={.7} fill="none"/>
      <path d="M-15-10q2-4 7-3M-6-15q3-4 7-1" stroke={paper} strokeWidth={2.5} fill="none"/>
    </g>
    <g transform={`translate(${solo?-1:hemeX} ${solo?1:0}) rotate(${turn+45})`}
      {...spot('heme-'+id,(zh?'血红素 · ':'Heme · ')+name)}>
      <rect x={-5.6} y={-5.6} width={11.2} height={11.2} rx={1.5} fill="#ad2748" stroke={paper} strokeWidth={1.55}/>
      <path d="M-3 0H3M0-3V3" stroke="#fff2c8" strokeWidth={1}/>
      <circle r={2.2} fill="#ffd778" stroke="#771735" strokeWidth={.8}/>
    </g>
    {!solo&&<Txt x={-hemeX} y={5} w={15} text={tag} c={ink} bold size={16}/>}
  </g>
}

export function Globin({x,y,solo,value,uid,zh,scale=1}:{
  x:number;y:number;solo:boolean;value:number|undefined;uid:string;zh:boolean;scale?:number
}){
  const c=solo?teal:violet,id=solo?'mb':'hb',label=solo?(zh?'单链与一处血红素':'One chain and one heme'):
    (zh?'两条 α、两条 β 链和四处血红素':'Two α chains, two β chains and four hemes')
  return <g transform={`translate(${x} ${y}) scale(${scale})`} {...spot(id+'-chains',label)}>
    <circle r={61} stroke={c} strokeWidth={6.5} opacity={.15} fill="none"/>
    {value!==undefined&&value>0&&<circle r={61} fill="none" stroke={c} strokeWidth={6.5} pathLength={100}
      strokeLinecap="butt" strokeDasharray={`${100*value} 100`} transform="rotate(-90)" data-share={value}/>}
    <path d="M0-66v10M0 57v8" stroke={print} strokeWidth={1.65}/>
    {solo?<g transform="scale(2.16)">
      <Chain tag="Mb" x={0} y={0} angle={-19} turn={-8} dots={uid+'-ink'} solo zh={zh} id="mb-one"/>
    </g>:shapes.map(([tag,dx,dy,angle,turn],i)=>
      <Chain key={i} tag={tag} x={dx} y={dy} angle={angle} turn={turn} dots={uid+'-ink'} solo={false} zh={zh} id={'hb-'+i}/>)}
  </g>
}
