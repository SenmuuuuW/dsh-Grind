import type { KeyboardEvent, PointerEvent } from 'react'
import type { Part } from '../../../model/lecture/chalk/types.js'
import { digital, indexAt, sampling, sources } from '../../../model/lecture/chalk/signal-network.js'
import { fmt, tag } from '../../../model/lecture/chalk/signal-read.js'
import type { Level, Trace } from '../../../model/lecture/chalk/signal-solve.js'
import { alias, blue, dim, green, hot, hue, ink, line, paper } from './signal-diagram.js'

interface Chart {
  net:Trace; w:number; active:string; target:string; zh:boolean; hidden:boolean; lone?:boolean
  select:(id:string)=>void
  seek?:((n:number)=>void)|undefined
  guess?:number|undefined
  predict?:((v:number)=>void)|undefined
}
const binary=(t:Trace,p:Part):boolean=>digital(p)||p.kind==='sample'&&digital(t.byId.get(p.input as string)!)
const held=(p:Part)=>digital(p)||['delay','step','sample','bipolar'].includes(p.kind)
const stems=(p:Part)=>['seq','conv','filter'].includes(p.kind)
export function Waves({net:t,w,active,target,zh,hidden,select,seek,guess,predict,lone}:Chart) {
  const mobile=w<460
  const left=mobile?49:69,right=w-(mobile?52:78)
  const top=15,bottom=24,row=mobile?53:57
  const height=t.parts.length*row+top+bottom
  const gap=(right-left)/(t.end+1)
  const tx=(n:number)=>left+(n+.5)*gap
  const cx=tx(t.at)
  const index=(x:number)=>Math.min(t.end,Math.max(0,Math.floor((x-left)/gap)))
  const canMove=!!seek&&!hidden
  const labelSize=Math.max(56,9*Math.max(String(t.origin).length,String(indexAt(t,t.end)).length))
  const markers=Math.max(1,Math.floor((right-left)/labelSize))
  const every=Math.max(1,Math.ceil(t.end/markers))
  const ticks=Array.from({length:t.end+1},(_,i)=>i).filter(i=>i%every===0&&i<=t.end-every*.65||i===t.end)
  const has=(p:Part)=>!hidden||sources.includes(p.kind)
  const canGuess=(p:Part)=>!!predict&&hidden&&p.id===target&&binary(t,p)
  const analog=t.parts.filter(p=>has(p)&&!binary(t,p))
  const extrema=(p:Part)=>t.wire.get(p.id)!.reduce<[number,number]>(([a,b],v)=>
    v===null?[a,b]:[Math.min(a,v),Math.max(b,v)],[0,0])
  const extremaList=analog.map(extrema)
  const total:[number,number]=[Math.min(0,...extremaList.map(x=>x[0])),Math.max(0,...extremaList.map(x=>x[1]))]
  const magnification=new Map<string,number>()
  extremaList.forEach(([min,max],i)=>{
    const factor=Math.min(min?total[0]/min:Infinity,max?total[1]/max:Infinity)
    if(Number.isFinite(factor)&&factor>=3){
      const zoom=2**Math.floor(Math.log2(factor))
      if(Number.isFinite(zoom))magnification.set(analog[i]!.id,zoom)
    }
  })
  const eventRows=new Map<string,Set<number>>()
  for(const p of t.parts.filter(sampling)){
    const ins=[String(p.clock),String(p.input),p.id]
    for(const ref of ins){
      if(!eventRows.has(ref))eventRows.set(ref,new Set())
      for(const n of t.edges.get(p.id)!)eventRows.get(ref)!.add(n)
    }
  }
  function gesture(e:PointerEvent<SVGSVGElement>,start:boolean){
    const bounds=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-bounds.left)*w/bounds.width,y=(e.clientY-bounds.top)*height/bounds.height
    const i=Math.floor((y-top)/row),part=t.parts[i]
    if(start&&part&&canGuess(part)){
      predict?.(y-top-i*row<row/2?1:0)
      return
    }
    if(start&&part&&x<left){select(part.id);return}
    if(!canMove||x<left&&start)return
    if(start)e.currentTarget.setPointerCapture(e.pointerId)
    else if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const n=index(x)
    if(n!==t.at)seek!(n)
  }
  function keyboard(e:KeyboardEvent){
    if(!canMove)return
    const keys:Record<string,number>={ArrowLeft:t.at-1,ArrowRight:t.at+1,Home:0,End:t.end,PageUp:t.at+every,PageDown:t.at-every}
    if(Object.hasOwn(keys,e.key)){
      e.preventDefault()
      seek!(Math.min(t.end,Math.max(0,keys[e.key]!)))
    }
  }
  return <>
    <svg width={w} height={height} style={{display:'block',fontFamily:'inherit',touchAction:canMove?'pan-y':'auto',
      cursor:canMove?'ew-resize':undefined,userSelect:'none'}}
      {...(canMove?{role:'slider',tabIndex:0,'aria-label':zh?'沿波形移动时间':'Scrub signals',
        'aria-valuemin':t.origin,'aria-valuemax':indexAt(t,t.end),'aria-valuenow':indexAt(t)}:{role:'group','aria-label':zh?'同步波形':'Aligned waveforms'})}
      onPointerDown={e=>gesture(e,true)} onPointerMove={e=>gesture(e,false)} onKeyDown={keyboard}>
      {ticks.map(n=><g key={n}>
        <path d={`M${tx(n)} ${top}V${height-bottom}`} stroke={line} strokeWidth="1" strokeDasharray="2 4"/>
        <text x={tx(n)} y={height-7} fill={dim} textAnchor="middle" fontSize="12">{indexAt(t,n)}</text>
      </g>)}
      <text x={left-10} y={height-7} fill={dim} textAnchor="end" fontSize="12" fontStyle="italic">n</text>
      <path d={`M${cx} 11V${height-bottom}`} stroke={hot} strokeWidth="1.5" opacity=".72"/>
      <path d={`M${cx-5} 5h10l-5 7Z`} fill={hot}/>
      {t.parts.map((p,i)=>{
        const y=top+row*(i+.5),span=row*.27
        const binaryRow=binary(t,p)
        const [lo,hi]=binaryRow?[0,1]:total
        const zoom=magnification.get(p.id)
        const scale=(v:number)=>y+span-2*span*(v*(zoom??1)-lo)/(hi-lo||1)
        const data=has(p)?t.wire.get(p.id)!:[]
        const selected=p.id===active,color=hue(p)
        const val=data[t.at],text=val===undefined?'?':fmt(val,mobile?4:6)
        const bitTag=zoom?'×'+fmt(zoom,2):tag(p,t.at)
        const events=eventRows.get(p.id)
        const points=has(p)?Array.from(events??[]):[]
        const dots=points.filter(n=>data[n]!==null)
        const d:string[]=[],unknown:string[]=[]
        let prev:Level|undefined
        for(let j=0;j<data.length;j++){
          const v=data[j]!,x=tx(j)
          if(v===null){
            const end=j!==t.end?tx(j+1):right
            unknown.push(`M${x} ${y}H${end}`)
          }else{
            const py=scale(v)
            if(stems(p)){
              d.push(`M${x} ${scale(0)}V${py}`)
            }else if(held(p)){
              if(prev!==undefined&&prev!==null)d.push(`V${py}`)
              else d.push(`M${x} ${py}`)
              d.push(`H${j===t.end?right:tx(j+1)}`)
            }else d.push(`${prev===undefined||prev===null?'M':'L'}${x} ${py}`)
          }
          prev=v
        }
        const claim=guess!==undefined&&p.id===target&&binaryRow
        const choose=canGuess(p)
        return <g key={p.id} data-chalk-id={p.id}
          aria-label={`${p.id}${bitTag?' · '+bitTag:''} · n = ${indexAt(t)} · ${text}`}>
          {selected&&<rect x="1" y={y-row*.47} width={w-2} height={row*.94} rx="7" fill={blue} opacity=".049"/>}
          <path d={`M${left} ${scale(0)}H${right}`} stroke={line} strokeWidth="1"/>
          <text x="5" y={y+(bitTag?-2:5)} fontSize={mobile?'12':'13'} fontWeight="600" fill={color}
            style={{cursor:'pointer'}}>{alias(p,t,mobile?5:7)}</text>
          {bitTag&&<text x="5" y={y+13} fill={dim} fontSize="12">{bitTag.length>6?bitTag.slice(0,5)+'…':bitTag}</text>}
          {has(p)&&<>
            <path d={d.join('')} stroke={color} strokeWidth={selected?2.45:1.85} strokeLinecap="round"
              strokeLinejoin="round" fill="none" opacity={selected?1:.83}/>
            {stems(p)&&data.map((v,j)=>v!==null&&<circle key={j} cx={tx(j)} cy={scale(v)} r={Math.min(3.3,Math.max(1.3,gap*.23))} fill={color}/>)}
            {unknown.length>0&&<path d={unknown.join('')} strokeWidth="2" fill="none" stroke={hot} strokeDasharray="3 3"/>}
            {data.map((v,j)=>v===null&&(j===0||data[j-1]!==null)&&<text key={j} x={tx(j)} y={y-5}
              textAnchor="middle" fill={hot} fontSize="12">X</text>)}
            {dots.map(j=><circle key={j} cx={tx(j)} cy={scale(data[j] as number)}
              r={j===t.at?5:3.2} fill={paper} stroke={green} strokeWidth="1.7"/>)}
            {val!==null&&val!==undefined&&<circle cx={cx} cy={scale(val)} r="4.4" stroke={paper} strokeWidth="1.5" fill={hot}/>}
          </>}
          {!has(p)&&<g>
            {binaryRow&&[1,0].map(v=><g key={v} style={{cursor:choose?'pointer':'default'}}>
              <path d={`M${left} ${scale(v)}H${right}`} stroke={dim} fill="none" opacity=".5" strokeDasharray="4 4"/>
              <text x={left-1} y={scale(v)-3} fontSize="12" fill={dim}>{v}</text>
              {choose&&<circle cx={cx} cy={scale(v)} r="7" stroke={blue} fill={paper} strokeWidth="1.5"/>}
            </g>)}
          </g>}
          {claim&&<rect x={cx-7} y={scale(guess)-7} width="14" height="14" fill="none" stroke={hot}
            strokeDasharray="3 2" strokeWidth="2" transform={`rotate(45 ${cx} ${scale(guess)})`}/>}
          {!lone&&<text x={w-4} y={y+5} textAnchor="end" fontWeight="600" fill={selected?blue:ink} fontSize={mobile?12:14}
            {...(text.length>7&&mobile?{textLength:45,lengthAdjust:'spacingAndGlyphs'}:{})}>{text}</text>}
        </g>
      })}
    </svg>
    {!lone&&(analog.length>0||eventRows.size>0||guess!==undefined)&&<div style={{display:'flex',flexWrap:'wrap',gap:'3px 15px',
      alignItems:'center',fontSize:12,color:dim,margin:'3px 4px 6px'}}>
      {analog.length>0&&<span>{magnification.size?(zh?'纵轴基准':'Base range'):(zh?'模拟量同刻度':'Shared analog scale')} · {fmt(total[0])} … {fmt(total[1])}</span>}
      {magnification.size>0&&<span>{zh?'× 为纵向放大倍数，读数不变':'× magnifies height only'}</span>}
      {eventRows.size>0&&<span><b style={{color:green}}>○</b> {zh?'取样时刻':'Sample'}</span>}
      {guess!==undefined&&<span><b style={{color:hot}}>◇</b> {zh?'你的预测':'Your prediction'}</span>}
    </div>}
  </>
}
