import { fmt, pair, percent } from '../../../model/lecture/chalk/quantum-base.js'
import { chance, fringe, recombine, type Run } from '../../../model/lecture/chalk/quantum-evolve.js'
import { trig } from '../../../model/lecture/chalk/quantum-program.js'
import { component } from '../../../model/lecture/chalk/quantum-solve.js'
import { blue, Curve, green, hint, hot, hr, ink, line, paper, row, sub, target, type Props } from './quantum-ui.js'

/** Two-path circuit notation. Absolute stroke positions are schematic. A thicker trace means more population. */
export function Paths({t,w,zh,hidden,apply,select,selected}:Props&{t:Run}){
  const z=pair(zh),u=42,d=112,mid=(u+d)/2
  const dense=t.ops.some(o=>o.p.kind==='splitter'&&(o.p.inverse||Number(o.p.reflectance)*100%1!==0))
  const left=37,width=Math.max(w,left+17+t.ops.length*(dense?72:57))
  const pitch=(width-left-17)/Math.max(1,t.ops.length)
  const at=(i:number)=>left+(i+.58)*pitch
  const x0=left-8
  const phase=t.ops.find(p=>p.p.id===selected.id&&p.p.kind==='phase')??t.ops.find(p=>p.p.kind==='phase')
  const phaseDone=phase&&t.steps.some(x=>x.op.p.id===phase.p.id&&x.progress===1)
  const showCurve=phase&&phaseDone&&!hidden&&t.at>=t.stageEnd&&phase.p.kind==='phase'&&
    t.ops.at(-1)?.p.kind==='measure'&&t.ops.length>1
  const degrees=phase?Number(phase.p.angle):0
  const pos=degrees===360?360:(degrees%360+360)%360
  const samples=showCurve?Array.from({length:361},(_,i)=>fringe(t,phase.p.id,i)):undefined
  const combine=t.last?.op.p.kind==='measure'?t.steps.at(-2):t.last
  const pairTerms=combine&&!hidden?recombine(combine):undefined
  const seek=apply&&phase?(v:number)=>apply({set:[{id:phase.p.id,angle:v}]},true):undefined
  const rail=(i:number,upper:boolean)=>{
    const from=i===0?x0:at(i-1)
    const to=i===t.ops.length?width-7:at(i)
    const prev=t.steps[i-1]
    const v=i===0?t.root:prev?.after
    const p=v?(upper?chance(v):1-chance(v))*(prev?.surviving??1):0
    const color=upper?blue:green,y=upper?u:d
    return <g key={i}>
      <path d={`M${from} ${y}H${to}`} stroke={line} strokeWidth="1.6"/>
      {!hidden&&v&&p>0&&<path d={`M${from} ${y}H${to}`} stroke={color} fill="none" opacity=".86"
        strokeWidth={1.2+3.2*p} strokeDasharray={upper?undefined:'8 3'}/>}
    </g>
  }
  return <>
    <div style={{overflowX:'auto'}}>
      <svg width={width} height={159} role="group" aria-label={z('单光子两路光路图','Two-path interferometer')}>
        <g {...target(t.initial,component(t.initial,true,zh),select)}>
          <text x="5" y={u+4} fontSize="13" fill={blue} fontWeight="700">A</text>
          <text x="5" y={d+4} fontSize="13" fill={green} fontWeight="700">B</text>
          <path d={`M18 ${t.initial.port==='A'?u:d}l9 -5v10Z`} fill={ink} transform="translate(45 0) scale(-1 1)"/>
        </g>
        {Array.from({length:t.ops.length+1},(_,i)=>rail(i,true))}
        {Array.from({length:t.ops.length+1},(_,i)=>rail(i,false))}
        {t.ops.map((op,i)=>{
          const p=op.p,x=at(i),step=t.steps[i]
          const active=p.id===selected.id
          const live=hidden||!!step,color=active?hot:ink
          const shift=p.arm==='A'?u:d
          const angle=Number(p.angle??0)*(hidden?1:step?.progress??0)
          const [co,si]=trig(angle)
          const label=p.kind==='splitter'?`${p.inverse?z('逆','Inv'):'R'} ${percent(Number(p.reflectance),2)}`:
            p.kind==='phase'?`${fmt(hidden?Number(p.angle):angle,4)}°`:
              p.kind==='dephase'?`η ${fmt(Number(p.visibility),3)}`:
                i===t.ops.length-1?z('出口','Out'):z('记路','Read')
          return <g key={p.id} {...target(p,component(p,true,zh),select)} opacity={live?1:.48}>
            <rect x={x-26} y="6" width="52" height="143" rx="6" fill={active?blue:'transparent'} fillOpacity=".045"/>
            <text x={x} y="20" fill={color} fontSize="12.5" fontWeight="600" textAnchor="middle">
              {p.id.length>6?p.id.slice(0,4)+'…':p.id}
            </text>
            {p.kind==='splitter'&&<>
              <path d={`M${x-16} ${u}C${x+10} ${u},${x-10} ${d},${x+16} ${d}`} fill="none" stroke={blue} strokeWidth="2"/>
              <path d={`M${x-16} ${d}C${x+10} ${d},${x-10} ${u},${x+16} ${u}`}
                fill="none" stroke={green} strokeWidth="2" strokeDasharray="4 2"/>
              <rect x={x-17} y={u-8} width="34" height={d-u+16} rx="4" fill={blue} fillOpacity=".06" stroke={color} strokeWidth="1.2"/>
              <path d={`M${x-11} ${mid+4}l22 -8`} stroke={color} strokeWidth="2.4"/>
            </>}
            {p.kind==='phase'&&<>
              <rect x={x-19} y={shift-10} width="38" height="20" rx="4" fill={paper} stroke={color} strokeWidth="1.7"/>
              {[-11,-4,3,10].map(j=><path key={j} d={`M${x+j-3} ${shift+6}l6 -12`} stroke={color} strokeWidth="1.5"/>)}
              <circle cx={x} cy={mid} r="12" fill={paper} stroke={line} strokeWidth="1.5"/>
              <path d={`M${x} ${mid}h11`} stroke={sub} strokeDasharray="2 2"/>
              <path d={`M${x} ${mid}l${9*co} ${-9*si}`} stroke={hot} strokeWidth="2"/>
              <circle cx={x+9*co} cy={mid-9*si} r="2.5" fill={hot}/>
            </>}
            {p.kind==='measure'&&[u,d].map((cy,k)=><g key={cy}>
              <path d={`M${x-10} ${cy-11}h8a11 11 0 0 1 0 22h-8Z`} fill={paper} stroke={color} strokeWidth="1.7"/>
              <circle cx={x-1} cy={cy} r="3" fill={k?green:blue}/>
            </g>)}
            {p.kind==='dephase'&&<g stroke={color} fill="none">
              <rect x={x-14} y={d-12} width="28" height="24" rx="4" fill={paper}/>
              <path d={`M${x-10} ${d}l4 -6 4 9 4 -5 4 7 4 -6`} strokeWidth="1.7"/>
            </g>}
            <text x={x} y="144" fontSize="12" textAnchor="middle" fill={sub}>{label}</text>
          </g>
        })}
      </svg>
    </div>
    <div style={{...hint,...row,justifyContent:'space-between'}}>
      <span>{z('R 为反射率，虚线是 B 臂','R = reflectance · dashed B arm')}{!hidden&&z('，粗细表示占据概率',' · line width tracks population')}</span>
      {width>w&&<span>{z('左右滑看全路','Scroll for all stages')}</span>}
    </div>
    {pairTerms&&combine?.before&&<div style={{...row,...hr}}>
      <span>{z('不计相干项','Without interference')} {percent(pairTerms.withoutPhase)}</span>
      <span style={{color:hot}}>{z('干涉项','Interference')} {pairTerms.crossTerm>0?'+':''}{fmt(100*pairTerms.crossTerm,4)} {z('个百分点','pp')}</span>
    </div>}
    {samples&&samples.every(v=>v!==null)&&<>
      <div style={{...row,justifyContent:'space-between',marginTop:10}}>
        <span style={hint}>{z('只调相位，跟踪出口 A 的概率','Sweep phase · P(A)')}</span>
        {apply&&<span style={hint}>{z('拖动竖线','Drag the cursor')}</span>}
      </div>
      <Curve w={w} series={(samples as number[]).map(v=>100*v)} at={pos} value={100*fringe(t,phase!.p.id,pos)!}
        first="0°" last="360°" min={0} max={100} name={z('相位差与 A 口概率百分比','Phase vs P(A) in percent')} set={seek}/>
    </>}
  </>
}
