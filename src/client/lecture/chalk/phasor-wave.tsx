import { arg, instantaneous, mag, metric, pair, phaseName, polar, root2, times } from '../../../model/lecture/chalk/phasor-complex.js'
import type { Reading } from '../../../model/lecture/chalk/phasor-solve.js'
import { angleAt } from '../../../model/lecture/chalk/phasor-net.js'
import { phaseSentence, side } from '../../../model/lecture/chalk/phasor-report.js'
import { arrow, blue, drag, green, hint, hot, ink, line, paper, row, slider, sub, type Shared } from './phasor-ui.js'

/** Both traces are normalized by their OWN peak. The rotating radius and graph share a vertical projection. */
export function Waves(d:Shared&{r:Reading}){
  const {n,r,active,zh,w,edit}=d
  const z=pair(zh),now=n.at/n.end,deg=angleAt(n)
  const radius=Math.min(54,Math.max(31,(w-14)*.128)),cx=radius+5,cy=radius+17,H=2*cy+19
  const start=2*cx+13,last=w-10,sx=(x:number)=>start+(last-start)*x
  const marker=sx(now)
  const write=edit?(v:number)=>edit({at:Math.round(v*n.end)}):undefined
  const values=[
    {v:r.v,key:'u',tone:blue,unit:'V',dash:undefined},
    {v:r.i,key:'i',tone:green,unit:'A',dash:'5 3'},
  ]
  const currentTime=metric(n.start+now/n.hz,'s')
  const phasors=values.map(({v})=>{
    const a=mag(v),dot=times(v,polar(1,deg))
    const dy=(k:number)=>a?cy-radius*instantaneous(v,angleAt(n,k))/(root2*a):cy
    return {
      x:a?cx-radius*dot[1]/a:cx,y:dy(now),
      path:Array.from({length:161},(_,i)=>`${i===0?'M':'L'}${sx(i/160)} ${dy(i/160)}`).join(''),
    }
  })
  const samePhase=r.lead===0
  // Match crossings with the same slope. The two traces may cross zero together in antiphase.
  const delta=r.lead===undefined?0:r.lead/360
  const rel=((arg(r.v)??0)+angleAt(n,0))/360
  const crossing=[.25,.75].map(x=>((x-rel)%1+1)%1).map(t=>({v:sx(t),i:sx(t-delta)}))
    .find(v=>Math.min(v.v,v.i)>=start+2&&Math.max(v.v,v.i)<=last-2)
  const visible=crossing&&Math.abs(crossing.i-crossing.v)>9
  return <>
    <div style={{...row,justifyContent:'space-between'}}>
      <strong>{side(n,active,zh)}</strong>
      <span style={{...hint,color:ink}}>{phaseSentence(r,zh)}</span>
    </div>
    <svg width={w} height={H} style={{display:'block',fontFamily:'inherit'}} data-chalk-id={active.id}
      {...slider(z('瞬时波形 · ','Instantaneous waves · ')+currentTime,n.at,0,n.end,edit?(v)=>edit({at:Math.round(v)}):undefined)}>
      <circle cx={cx} cy={cy} r={radius} fill={blue} fillOpacity=".024" stroke={line} strokeWidth="1.5"/>
      <path d={`M${cx-radius} ${cy}H${last}M${cx} ${cy-radius}V${cy+radius}M${start} ${cy-radius-2}v${2*radius+4}`}
        stroke={line} strokeWidth="1.3" fill="none"/>
      {[-1,1].map(sign=><path key={sign} d={`M${start} ${cy+sign*radius}H${last}`} stroke={line} strokeDasharray="3 3"/>)}
      <path d={`M${marker} 7V${2*cy-6}`} stroke={hot} strokeWidth="1.5"/>
      {values.map(({tone,key,v,dash},j)=>{
        const f=phasors[j]!
        return <g key={key}>
          {mag(v)>0&&<>
            <path d={`M${cx} ${cy}L${f.x} ${f.y}`} fill="none" stroke={tone} strokeWidth={j===0&&samePhase?4:2.4} strokeDasharray={dash}/>
            {arrow(f.x,f.y,Math.atan2(f.y-cy,f.x-cx)*180/Math.PI,tone,j===0?9:7)}
            <line x1={f.x} y1={f.y} x2={marker} y2={f.y} opacity=".56" stroke={tone} strokeDasharray="2 4"/>
          </>}
          <path d={f.path} fill="none" stroke={tone} strokeWidth={j===0&&samePhase?3.5:2.15} strokeDasharray={dash}/>
          {j===0?<circle cx={marker} cy={f.y} r={samePhase?5.5:4} fill={tone} stroke={paper} strokeWidth="1.4"/>:
            <rect x={marker-3.6} y={f.y-3.6} width="7.2" height="7.2" fill={tone} stroke={paper} strokeWidth="1.3"/>}
        </g>
      })}
      {visible&&crossing&&<g>
        <path d={`M${crossing.v} ${cy-5}V7H${crossing.i}V${cy-5}`} fill="none" stroke={sub} strokeWidth="1.1" strokeDasharray="2 3"/>
        <circle cx={crossing.v} cy={cy} r="3.5" fill={paper} stroke={blue} strokeWidth="1.6"/>
        <rect x={crossing.i-3.1} y={cy-3.1} width="6.2" height="6.2" fill={paper} stroke={green} strokeWidth="1.6"/>
      </g>}
      <circle cx={cx} cy={cy} r="2.6" fill={ink}/>
      <g fill={sub} fontSize="12">
        <text x={start} y={H-4}>{n.start?'t₀':'0'}</text>
        <text x={sx(.5)} y={H-4} textAnchor="middle">{n.start?'+T/2':'T/2'}</text>
        <text x={last} y={H-4} textAnchor="end">{n.start?'+T':'T'}</text>
        <text x={cx} y={H-4} textAnchor="middle">{phaseName(deg)}</text>
      </g>
      <rect x={start-6} y={0} width={last-start+16} height={H} fill="transparent" {...drag(w,start,last,write)}/>
    </svg>
    <div style={{...row,justifyContent:'space-between',fontWeight:570,marginTop:5}}>
      {values.map(({v,key,tone,unit},i)=><span key={key} style={{color:tone}}>
        {i?'▪ ┄':'● ━'} {key} = {metric(instantaneous(v,deg),unit)}
      </span>)}
      <span style={{...hint,color:ink}}>t = {currentTime}</span>
    </div>
    <div style={{...hint,marginTop:4}}>
      {r.lead!==undefined&&delta!==0&&<b style={{color:ink}}>
        {z('同向过零相差 ','Matching zero crossings differ by ')}{metric(Math.abs(delta)/n.hz,'s',4)} · </b>}
      {r.lead===undefined?z('零信号保持在中线。','A zero signal stays on the center line.'):
        z('各自按峰值画，别比高度。','Each uses its own peak. Compare timing.')}
    </div>
  </>
}

export function Estimate({w,zh,hidden,predict,guess,state}:Shared){
  const z=pair(zh),answer=!hidden&&'output' in state?state.output.lead:undefined
  const width=w-40,pos=(angle:number)=>20+width*(angle+180)/360
  const set=hidden?predict:undefined
  const name=z('电流相对电压的相角，超前为正','Current phase relative to voltage, positive if leading')
  return <>
    <div style={{...hint,...row,justifyContent:'space-between'}}>
      <span>{z('电流滞后','Current lags')}</span>
      <span style={{color:hot}}>◇ {z('你的预测','Prediction')} {guess===undefined?'':phaseName(guess)}</span>
      <span>{z('电流超前','Current leads')}</span>
    </div>
    <svg width={w} height="49" style={{display:'block',fontFamily:'inherit'}} {...slider(name,guess??0,-180,180,set)}>
      <path d={`M20 14H${w-20}`} stroke={line} strokeWidth="4" strokeLinecap="round"/>
      {[-180,-90,0,90,180].map(v=><g key={v}>
        <path d={`M${pos(v)} 9v11`} stroke={sub}/>
        <text x={pos(v)} y="39" fontSize="12" textAnchor="middle" fill={sub}>{phaseName(v)}</text>
      </g>)}
      {answer!==undefined&&<circle cx={pos(answer)} cy="14" r="5.6" fill={blue} stroke={paper} strokeWidth="1.3"/>}
      {guess!==undefined&&<path d={`M${pos(guess)} 6l7 8 -7 8 -7 -8Z`} fill={paper} fillOpacity=".4" stroke={hot} strokeWidth="2"/>}
      <rect width={w} height="49" fill="transparent" {...drag(w,20,w-20,set?u=>set(Math.round(u*360-180)):undefined)}/>
    </svg>
    {answer!==undefined&&guess!==undefined&&<span style={hint}>
      {z('算得相角','Calculated phase')} {phaseName(answer)} · {z('相差','Difference')} {phaseName(Math.abs(((guess-answer+540)%360)-180))}
    </span>}
  </>
}
