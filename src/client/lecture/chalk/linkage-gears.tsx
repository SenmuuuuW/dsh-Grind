import {useMemo} from 'react'
import {add,deg,mul,norm,perp,pretty,sub,tau,unit,type Gear,type Vec} from '../../../model/lecture/chalk/linkage-machine.js'
import {direction,gearSize,pair} from '../../../model/lecture/chalk/linkage-teach.js'
import {labelOf} from '../../../model/lecture/chalk/linkage-solve.js'
import {blue,dir,fill,green,halo,ink,p2,paper,Prints,ruby,Scrub,short,soft,text,Tip,tones,type Drawing} from './linkage-tools.js'

interface Disc{n:Gear;c:Vec;r:number;tone:typeof tones[number]}
const polar=(r:number,a:number)=>({x:r*Math.cos(a),y:-r*Math.sin(a)})
const addendum=(g:Gear)=>g.z?Math.min(g.r*.24,1.78*g.r/g.z):0
/** A tooth-count diagram. Lands and roots are simplified deliberately. The
 * roll is defined on pitch circles, never by testing decorative pixels. */
function profile(r:number,z:number){
  const step=tau/z,da=r*2/z,tip=r+Math.min(r*.24,da*.89),foot=r-Math.min(r*.25,da*1.06)
  const outline:string[]=[]
  for(let i=0;i<z;i++){
    const a=step*i
    const pt=(k:number,d:number)=>p2(polar(d,k*step+a))
    outline.push((i?'L':'M')+pt(-.5,foot)+
      `L${pt(-.36,foot)}Q${pt(-.3,foot)} ${pt(-.25,r)}L${pt(-.15,tip)}L${pt(.15,tip)}L${pt(.25,r)}Q${pt(.3,foot)} ${pt(.36,foot)}`)
  }
  return outline.join('')+'Z'
}
function layout(gears:Gear[],narrow:boolean){
  const W=narrow?348:636
  const lanes=Array.from({length:1+Math.max(...gears.map(g=>g.lane))},(_,i)=>gears.filter(g=>g.lane===i))
  const lo=Math.min(...gears.map(g=>g.p.x-g.r-addendum(g))),hi=Math.max(...gears.map(g=>g.p.x+g.r+addendum(g)))
  const rows=lanes.map(stage=>{
    const l=Math.min(...stage.map(g=>g.p.x-g.r-addendum(g))),h=Math.max(...stage.map(g=>g.p.x+g.r+addendum(g)))
    const b=Math.min(...stage.map(g=>g.p.y-g.r-addendum(g))),t=Math.max(...stage.map(g=>g.p.y+g.r+addendum(g)))
    return {stage,l,h,b,t}
  })
  const same=lanes.length<=2
  const wide=same?hi-lo:Math.max(...rows.map(a=>a.h-a.l))
  const tall=Math.max(...rows.map(a=>a.t-a.b))
  const k=Math.min((W-36)/wide,(lanes.length===1?narrow?193:234:narrow?136:165)/tall)
  const discs:Disc[]=[],bridges:[Disc,Disc][]=[]
  let height=5
  for(const row of rows){
    const cx=same?(hi+lo)/2:(row.h+row.l)/2
    const pad=8
    for(const n of row.stage){
      const c={x:W/2+(n.p.x-cx)*k,y:height+(row.t-n.p.y)*k+pad}
      const prev=discs.find(d=>d.n===n.parent)
      const tone=n.link==='coax'&&prev?prev.tone:tones[discs.length%tones.length]!
      const d={n,c,r:k*n.r,tone}
      if(n.link==='coax'&&prev)bridges.push([prev,d])
      discs.push(d)
    }
    height+=(row.t-row.b)*k+pad*2+(row===rows.at(-1)?4:22)
  }
  return {W,H:height,discs,bridges}
}
function Wheel({d,cfg}: {d:Disc;cfg:Drawing}){
  const {n,c,r,tone}=d,{m,p,zh,hidden,active,uid}=cfg,source=n===m.source
  const z=n.z,theta=hidden&&!source?n.phase:p.states.get(n.id)!.angle!
  const shell=useMemo(()=>z?profile(r,z):'', [r,z])
  const matte=`url(#${uid}${tone})`,selected=n.id===active
  const inner=r*(z?Math.max(.56,1-2.8/z):.84),mid=Math.min(inner*.62,Math.max(8,r*.32))
  const speed=n.gain*(m.rpm??(m.sweep>=0?1:-1)),sign=Math.sign(speed)
  const a=.42,b=2.13,arc=r*.6,first=polar(arc,a*sign),last=polar(arc,b*sign)
  const h=polar(arc,(b-.16)*sign)
  const tag=short(labelOf(n),r>55?5:r>30?3:1)
  return <Scrub cfg={cfg} id={n.id} c={c} gain={n.gain} phase={n.phase}>
    <g transform={`translate(${p2(c)})`}>
      {selected&&<circle r={r+addendum(n)*r/n.r+6} fill="none" stroke={blue} strokeWidth={2} strokeDasharray="3 4"/>}
      <g transform={`rotate(${-theta/deg})`}>
        {z?<path d={shell} stroke={ink} strokeWidth={Math.max(.4,Math.min(1.55,r/z*.66))} strokeLinejoin="round" fill={fill(uid,tone)}/>:
          <circle r={r} fill={fill(uid,tone)} stroke={ink} strokeWidth={1.7}/>}
        <circle r={inner} fill={matte} stroke={ink} strokeWidth={1.2}/>
        {r>28&&[0,1,2].map(i=><path key={i} transform={`rotate(${i*120})`} fill="none" stroke={ink} strokeOpacity=".54"
          strokeWidth={r*.064} strokeLinecap="round" d={`M${p2(polar(inner*.84,.34))}A${inner*.84} ${inner*.84} 0 0 0 ${p2(polar(inner*.84,1.74))}`}/>)}
        {(!hidden||source)&&<>
          <path d={`M0 0H${r}`} stroke="#fff9e7" strokeWidth={4.8}/>
          <path d={`M0 0H${r}`} stroke={ink} strokeWidth={1.8}/>
          <circle cx={r*.87} r={Math.min(4.5,r*.1)} fill={ruby} stroke="#fff9e7" strokeWidth={1.6}/>
        </>}
      </g>
      <circle r={r} fill="none" stroke={ink} strokeWidth={1} strokeOpacity=".78" strokeDasharray="4 3"/>
      {r>=13&&<circle r={mid} fill="#fff9e8" stroke={ink} strokeWidth={1.4}/>}
      {r>=15&&<text fill={ink} textAnchor="middle" fontSize={r>37?17:14} fontWeight={650} y="5">{tag}</text>}
      {(!hidden||source)&&r>=28&&!!sign&&<>
        <path d={`M${p2(first)}A${arc} ${arc} 0 0 ${sign<0?1:0} ${p2(last)}`} stroke={ink} strokeWidth={2} fill="none"/>
        <Tip a={h} b={last} c={ink} width={2}/>
      </>}
    </g>
    <title>{labelOf(n)+' · '+gearSize(n,m.length,zh)+((!hidden||source)&&m.rpm!==undefined?' · '+direction(speed,zh)+' '+pretty(Math.abs(speed))+' rpm':'')}</title>
  </Scrub>
}

function Contact({d,prev,cfg}:{d:Disc;prev:Disc;cfg:Drawing}){
  const delta=sub(d.c,prev.c),at=add(prev.c,mul(unit(delta),prev.r))
  const s=prev.n.gain*(cfg.m.rpm??Math.sign(cfg.m.sweep))
  if(!s||Math.min(d.r,prev.r)<14)return null
  const tip=mul(perp(unit(delta)),-Math.sign(s)*Math.min(29,Math.max(d.r,prev.r)*.5))
  return <g pointerEvents="none">
    <path d={dir(at,add(at,tip))} stroke={paper} strokeWidth="5.2"/>
    <Tip a={at} b={add(at,tip)} c={green} width={2.4}/>
    <circle cx={at.x} cy={at.y} r="4.6" fill={green} stroke={paper} strokeWidth="2"/>
  </g>
}
export function GearStage(cfg:Drawing){
  const {uid,m,zh,hidden,narrow}=cfg,t=pair(zh)
  const table=useMemo(()=>layout(m.gears,narrow),[m,narrow]),{W,H,discs,bridges}=table
  const sign=m.rpm??Math.sign(m.sweep)
  const labels=m.gears.map(n=>labelOf(n)+' '+gearSize(n,m.length,zh))
  return <div className="lk-gears">
    <svg viewBox={`0 0 ${W} ${H}`} className="lk-panel" aria-label={labels.join(' · ')} role="group">
      <Prints uid={uid}/>
      {bridges.map(([a,b])=><path key={b.n.id} d={dir(a.c,b.c)} strokeDasharray="4 4" stroke={soft} strokeWidth={1.8}/>)}
      {discs.map(d=><Wheel key={d.n.id} cfg={cfg} d={d}/>)}
      {bridges.map(([a,b])=>{
        const vx=unit(sub(b.c,a.c))
        const p=add(a.c,mul(vx,(norm(sub(b.c,a.c))+a.r-b.r)/2))
        return <text key={b.n.id} x={Math.max(54,Math.min(W-54,p.x))} y={p.y+5} textAnchor="middle" style={halo}
          fontWeight={550} fontSize={14} fill={text}>{short(a.n.id,3)} / {short(b.n.id,3)} {t('同轴','one shaft')}</text>
      })}
      {!hidden&&discs.map(d=>{
        const prev=d.n.link==='mesh'?discs.find(v=>v.n===d.n.parent):undefined
        return prev?<Contact key={d.n.id} d={d} prev={prev} cfg={cfg}/>:null
      })}
    </svg>
    <div className="lk-list">
      {m.gears.map((g,i)=><button key={g.id} data-chalk-id={g.id} type="button" aria-pressed={cfg.active===g.id} onClick={()=>cfg.select(g.id)}>
        <b>{labels[i]}</b>{(!hidden||g===m.source)&&<>
          <span>{g.gain*sign<0?'↻':g.gain*sign>0?'↺':'•'} {m.rpm!==undefined?pretty(Math.abs(g.gain*sign))+' rpm':direction(g.gain*sign,zh)}</span>
        </>}
      </button>)}
    </div>
    {m.gears.some(g=>g.part.module!==undefined)&&<small>
      {m.gears.filter(g=>g.part.module!==undefined).map(g=>g.id+' '+t('模数 ','module ')+pretty(g.m!)+m.length).join(' · ')}
    </small>}
    {!hidden&&m.gears.length===2&&m.gears[1]?.link==='mesh'&&(m.gears[1].m||!m.gears[1].z)&&<small>
      {t('中心距','Centre distance')} {pretty(m.gears[0]!.r)} + {pretty(m.gears[1].r)} = {pretty(m.gears[0]!.r+m.gears[1].r)}{m.length}
    </small>}
    <small>{m.gears.some(g=>g.z)?t('节圆按比例，齿形示意。','Pitch circles to scale. Symbolic teeth.'):''}{bridges.length?t('同轴轮分层展开。',' Coaxial stages are separated.') :''}</small>
  </div>
}
