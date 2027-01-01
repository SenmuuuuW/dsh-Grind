import {type PropsWithChildren} from 'react'
import {digits} from '../../../model/lecture/physics/controls.js'
import {Arrow,blue,Drag,muted,paper,Pin,spot,teal,warm} from './paper.js'
import {Ground,Junction,navy,sky,Wire} from './devices-paper.js'
import {Txt} from './p18-ink.js'

export const val=(n:number)=>digits(n,5).replaceAll('-','−')
export const volts=(n:number)=>val(n)+' V'
type XY={x:number;y:number}

/** A schematic diode points from anode to cathode. The bar stays on the
 * cathode when the whole component rotates into one arm of a bridge. */
export function Diode({x,y,angle=0,r=13,c=navy,id,name}:XY&{angle?:number;r?:number;c?:string;id:string;name:string}){
  return <g transform={`translate(${x} ${y}) rotate(${angle})`} {...spot(id,name)} data-cathode="right">
    <path d={`M${-r} ${-r}L${r} 0L${-r} ${r}Z`} fill={paper}/>
    <path d={`M${-r} ${-r}L${r} 0L${-r} ${r}ZM${r} ${-r-1}V${r+1}`} stroke={c} strokeWidth={2.6}
      fill={c} fillOpacity={c===navy?.1:.32} strokeLinejoin="round" strokeLinecap="round"/>
  </g>
}

export function ACSource({x,y,r=21}:XY&{r?:number}){
  return <g transform={`translate(${x} ${y})`} {...spot('vin','uᵢ')}>
    <circle r={r} fill={paper} stroke={blue} strokeWidth={2.5}/>
    <circle r={r-2} fill={blue} fillOpacity={.06}/>
    <Wire d="M-13 0C-9-12-4-12 0 0S9 12 13 0" tone={blue} width={2.3}/>
  </g>
}

export function R({x,y,id,name,w=53,c=navy,vertical=false,children}:PropsWithChildren<XY&{
  id:string;name:string;w?:number;c?:string;vertical?:boolean
}>){
  return <g transform={`translate(${x} ${y}) rotate(${vertical?90:0})`} {...spot(id,name)}>
    <rect x={-w/2} y={-9} width={w} height={18} rx={1.5} fill={paper} stroke={c} strokeWidth={2.4}/>
    <rect x={-w/2+1} y={-8} width={w-2} height={16} fill={c} fillOpacity={.09}/>
    {children}
  </g>
}

function Current({x,y,dx,dy=0,sign,c}:XY&{dx:number;dy?:number;sign:number;c:string}){
  if(!sign)return null
  const a=sign>0?1:-1
  return <Arrow x1={x-a*dx/2} y1={y-a*dy/2} x2={x+a*dx/2} y2={y+a*dy/2} width={3} color={c}/>
}

export function Grip({x,y,vertical,c=blue}:XY&{vertical?:boolean;c?:string}){
  return <g transform={`translate(${x} ${y}) rotate(${vertical?90:0})`} fill="none" stroke={c} strokeWidth={2}
    strokeLinecap="round" strokeLinejoin="round">
    <path d="M-9 -4l-4 4 4 4M9 -4l4 4 -4 4"/>
  </g>
}

/** The two signs on the source and load are measurement references. Only
 * the arrows in the external current path change with the actual state. */
export function SeriesCircuit({on,zh,bias=0,dc=false,ideal=false,drop,rl,edit=false,hide=false,span=1}:{
  on:boolean;zh:boolean;bias?:number;dc?:boolean;ideal?:boolean;drop?:number;rl?:number;edit?:boolean;hide?:boolean;span?:number
}){
  const x=57,k=249,y=100,a=38,b=162,d=151
  const c=on&&!hide?teal:navy,run=on&&!hide
  const load=rl?'R = '+val(rl)+' kΩ':'R'
  const threshold=drop===undefined?(dc&&!ideal?'D':zh?'理想 D':'Ideal D'):'Vγ = '+volts(drop)
  const ref=dc?bias:1,leak=dc&&!ideal&&bias<0
  return <g data-wiring={dc?'diode':'half'} data-ideal={ideal||undefined} data-current={hide?'hidden':run?'forward':leak?'leakage':'none'}>
    <Wire d={`M${x} ${y-21}V${a}H${k}V${b}H${x}V${y+21}`} tone={c} width={run?3:2.35}/>
    <Txt x={d} y={16} w={147} text={threshold} c={drop!==undefined?warm:navy} size={17} bold id="threshold"/>
    <Diode x={d} y={a} r={15} id="diode" name={zh?'阳极 A 到阴极 K':'Anode A to cathode K'} c={c}/>
    <Txt x={d-26} y={a+24} w={28} c={muted} text="A" size={16}/>
    <Txt x={d+26} y={a+24} w={28} c={muted} text="K" size={16}/>
    {dc?<g {...spot('supply',zh?'可换向直流电源':'Reversible DC supply')}>
      <circle cx={x} cy={y} r={21} fill={sky} stroke={blue} strokeWidth={2.3}/>
      {ref?<Wire d={`M${x-5} ${y-9}h10M${x-5} ${y+9}h10M${x} ${y-9*ref-5}v10`} tone={blue} width={2.3}/>:
        <Txt x={x} y={y+5} w={21} text="0" c={blue} size={16}/>}
    </g>:<>
      <ACSource x={x} y={y}/>
      <Txt x={x-23} y={y-24} w={21} text="+" c={blue} bold/>
      <Txt x={x-23} y={y+33} w={21} text="−" c={blue} bold/>
    </>}
    <Txt x={16} y={y+6} w={31} text={dc?'U':'uᵢ'} c={blue} bold size={20}/>
    <R x={k} y={y} id="rl" name={load} c={c} vertical/>
    <Txt x={k-15} y={y+6} w={117} align="end" text={load} c={navy} size={17}/>
    {!dc&&<g {...spot('load',zh?'电阻上端对下端电压':'Top minus bottom across R')}>
      {[a,b].map((v,j)=><g key={j}>
        <Wire d={`M${k} ${v}h46`} tone={navy} width={2.1}/>
        <Junction x={k} y={v} tone={c}/>
        <circle cx={295} cy={v} r={4.8} stroke={navy} strokeWidth={2.3} fill={paper}/>
        <Txt x={295} y={j?145:66} w={24} text={j?'−':'+'} c={navy} bold/>
      </g>)}
      <Txt x={295} y={y+6} w={42} text="uₒ" c={teal} size={20} bold/>
    </g>}
    {run&&<g data-path="anode-to-cathode" {...spot('current',zh?'导通电流':'Forward current')}>
      <Current x={99} y={a} dx={35} c={teal} sign={1}/>
      <Current x={k} y={56} dx={0} dy={24} c={teal} sign={1}/>
      <Current x={153} y={b} dx={-38} c={teal} sign={1}/>
    </g>}
    {leak&&<g {...spot('reverse-leakage',zh?'微小的反向漏电流':'Small reverse leakage')}>
      <Arrow x1={142} y1={b} x2={172} y2={b} width={1.7} color={warm} dashed/>
    </g>}
    {edit&&drop!==undefined&&<>
      <Grip x={d+45} y={a} vertical c={warm}/>
      <Drag cx={d+19} cy={a} r={30} control="drop" fixed value={(_,v)=>drop+(a-v)*span/92}
        label={zh?'上下拖动调整导通压降':'Drag vertically to set the forward drop'}/>
    </>}
  </g>
}

export type AmpLabel={rin:number;rf:number;vin:number;minus:number;out:number;edit:boolean;range:number}
function Ohms({x,y,name,n,edit,zh}:XY&{name:'rf'|'rin'|'rg';n:number|undefined;edit:boolean;zh:boolean}){
  const word=name==='rf'?'Rf':name==='rin'?'Rin':'Rg',label=word+(n===undefined?'':' = '+val(n)+' kΩ')
  const value=n??0
  return <>
    <R x={x} y={y} id={name} name={label} w={name==='rf'?64:49}>
      {edit&&<Grip x={0} y={0}/>}
    </R>
    <Txt x={x} y={y+(name==='rin'?32:-19)} w={name==='rf'?175:137} text={label} c={navy} size={17} bold/>
    {edit&&<Drag cx={x} cy={y} r={22} fixed control={name} at="keep" label={(zh?'左右调节 ':'Adjust ')+word}
      value={px=>value*Math.pow(2,(px-x)/44)}/>}
  </>
}

/** Use one actual drawing for the guide and the numeric sweep. The feedback
 * wire always lands at −. Switching to non-inverting moves Vin to + and
 * grounds the OTHER end of the divider. Arrows represent resistor currents. */
export function AmpCircuit({invert,sign,zh,nums,hidden=false,clipped=false,follower=false}:{
  invert:boolean;sign:number;zh:boolean;nums?:AmpLabel;hidden?:boolean;clipped?:boolean;follower?:boolean
}){
  const input=20,n=129,base=161,tip=239,out=262,end=314
  const y=97,plus=142,mid=(y+plus)/2,loop=38
  const tone=clipped?warm:teal,dir=hidden||follower?0:invert?sign:-sign
  const key=invert?'rin':'rg',source=nums?'Vin = '+volts(nums.vin):'uᵢ'
  const result=hidden?'Vo = ?':nums?'Vo = '+volts(nums.out):'uₒ'
  const edit=!!nums?.edit
  return <g data-wiring={follower?'follower':invert?'inverting':'non-inverting'} data-source={invert?'via-rin-to-minus':'direct-to-plus'}>
    <path d={`M${base} 74L${tip} ${mid}L${base} 165Z`} fill={sky} stroke={navy} strokeWidth={2.5} strokeLinejoin="round"/>
    <Wire d={`M${base+9} ${y}h14M${base+9} ${plus}h14m-7 -7v14`} width={2.5}/>
    <g {...spot('feedback',follower?(zh?'输出直连反相端':'Direct wire to −'):(zh?'输出经 Rf 返回反相端':'Output through Rf to −'))}
      data-feedback="minus" data-return={follower?'wire':'rf'}>
      <Wire d={`M${n} ${y}V${loop}H${out}V${mid}`} tone={hidden?navy:teal}/>
      {follower?<Txt x={(n+out)/2} y={loop-15} text={zh?'直接反馈':'Direct feedback'} c={teal} w={175} size={17} bold/>:
        <Ohms x={(n+out)/2} y={loop} name="rf" n={nums?.rf} edit={edit} zh={zh}/>}
    </g>
    <Wire d={`M${n} ${y}H${base}`} tone={follower?teal:navy}/>
    <Wire d={`M${tip} ${mid}H${end}`}/>
    <Junction x={out} y={mid}/>
    {!follower&&<>
      <Wire d={`M${input} ${y}H${n}`} tone={invert?blue:navy}/>
      <Junction x={n} y={y}/>
      <Ohms x={77} y={y} name={key} n={nums?.rin} edit={edit} zh={zh}/>
    </>}
    {invert?<g data-plus="ground">
      <Wire d={`M${base} ${plus}H${n}v8`}/><Ground x={n} y={plus+8}/>
      <Pin x={input} y={y} word={source} id="input" r={6} outline/>
      <Txt x={63} y={66} w={122} c={blue} text={source} size={nums?17:21} bold/>
      {edit&&nums&&<>
        <Grip x={input+12} y={y} vertical/>
        <Drag cx={input} cy={y} control="vin" fixed r={22} at="end" value={(_,v)=>nums.vin+(y-v)*nums.range/72}/>
      </>}
    </g>:<g data-plus="source">
      {!follower&&<Ground x={input} y={y}/>}
      <Wire d={`M${base} ${plus}H${follower?42:93}`} tone={blue}/>
      <Pin x={follower?42:93} y={plus} word={source} id="input" r={6} outline/>
      <Txt x={follower?42:62} y={follower?plus-18:plus+5} w={40} c={blue} text={source} size={21} bold/>
    </g>}
    <Pin x={end} y={mid} word={result} id="output" r={6} outline color={hidden?navy:tone}/>
    <Txt x={invert&&nums?264:296} y={nums?150:mid-20} w={nums?119:51} c={hidden?navy:tone} text={result} size={nums?17:21} bold/>
    {dir!==0&&<g data-current={dir>0?'to-output':'from-output'} {...spot('current',zh?'两只电阻中的电流':'Current through both resistors')}>
      <Current x={115} y={y} dx={21} sign={dir} c={invert?blue:teal}/>
      <Current x={n} y={68} dx={0} dy={-33} sign={dir} c={teal}/>
      <Current x={out} y={76} dx={0} dy={40} sign={dir} c={teal}/>
    </g>}
    <Txt x={nums?58:invert?62:201} y={nums?165:invert?162:65} w={nums?112:invert?115:105}
      text={hidden?'V− = ?':nums?'V− = '+volts(nums.minus):invert?(zh?'虚地':'Virtual ground'):follower?'u− = uₒ':'u− = uᵢ'}
      c={clipped?warm:muted} size={16} id="minus"/>
    {!nums&&<path d={invert?'M100 148L116 139V112L126 101':'M151 61L139 65L132 94'}
      stroke={muted} strokeDasharray="4 4" fill="none" strokeWidth={1.3}/>}
  </g>
}
