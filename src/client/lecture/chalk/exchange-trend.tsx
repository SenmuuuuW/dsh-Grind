import { share } from '../../../model/lecture/chalk/exchange-model.js'
import { period } from '../../../model/lecture/chalk/exchange-report.js'
import { show } from '../../../model/lecture/chalk/exchange-number.js'
import { color, dim, hair, ink, paper, shortName, slider, type Props } from './exchange-shared.js'

const patterns=['','7 3','2 3','8 3 2 3','4 2','9 3 1 2','3 2 3 6','12 4']
function separate(ys:number[],gap:number,top:number,bottom:number) {
  const order=ys.map((y,i)=>({y,i})).toSorted((a,b)=>a.y-b.y||a.i-b.i)
  const fixed:number[]=[]
  let next=top
  for(const {i,y} of order){
    const t=Math.max(y,next)
    fixed[i]=t
    next=t+gap
  }
  next=bottom
  for(const {i} of order.reverse()){
    const t=Math.min(fixed[i]!,next)
    fixed[i]=t
    next=t-gap
  }
  return fixed
}
export function Trend(p:Props){
  const {a,f,width:w,selected,zh,edit,apply,choose}=p
  if(a.onlySteady||a.steps<1)return null
  const at=f.at,now=f.shown,all=a.steps
  const left=Math.max(26,Math.min(86,show(a.total).length*7+14))
  const right=w-(w<430?60:94)
  const top=23,bottom=top+Math.max(87,a.states.length*16),height=bottom+27
  const x=(k:number)=>left+(right-left)*k/all
  const y=(v:number)=>bottom-v*(bottom-top)
  const pos=(i:number,k:number)=>y(share(a.history[k]![i]!,a.total))
  const last=a.states.map(s=>pos(s.index,now))
  const rows=separate(last,15.5,top,bottom)
  const seek=(v:number)=>apply({at:Math.round(v)})
  const read=period(a,now,zh)+(f.phase==='depart'?' → '+(now+1):'')
  const editAxis=edit?slider(0,a.end,at,1,zh?'查看期数':'Inspect a period',read,seek,left,right,w):{role:'img','aria-label':read}
  const longRun=a.ask==='limit'&&a.end===at
  const mean=a.result.mean[selected]!
  const meanY=y(share(mean,a.total))
  const indices=a.states.map(s=>s.index).toSorted((i,j)=>Number(i===selected)-Number(j===selected))
  const pointer=x(now)
  const tickCount=Math.min(all,Math.max(1,Math.floor((right-left)/45)))
  return <div>
    <svg width={w} height={height} viewBox={'0 0 '+w+' '+height} {...editAxis}>
      <text x={left-6} y={top+4} textAnchor="end" style={{fill:dim,fontSize:12}}>{show(a.total)}</text>
      <text x={left-6} y={bottom+4} textAnchor="end" style={{fill:dim,fontSize:12}}>0</text>
      <path d={'M'+left+' '+top+'H'+right+' M'+left+' '+bottom+'H'+right} stroke={hair} fill="none"/>
      <path d={'M'+left+' '+y(.5)+'H'+right} stroke={hair} fill="none" strokeDasharray="2 4"/>
      {Array.from({length:tickCount+1},(_,i)=>Math.round(i*all/tickCount)).map(k=><g key={k}>
        <path d={'M'+x(k)+' '+bottom+'v4'} stroke={hair}/>
        <text x={x(k)} y={bottom+18} textAnchor="middle" style={{fill:dim,fontSize:12}}>{k}</text>
      </g>)}
      {longRun&&<path d={'M'+left+' '+meanY+'H'+right} stroke={ink} strokeWidth="1.1" strokeDasharray="3 5" opacity=".55"/>}
      <path d={'M'+pointer+' '+(top-5)+'V'+bottom} fill="none" stroke={dim} opacity=".5"/>
      <text x={Math.max(left+18,Math.min(right-15,pointer))} y={13} textAnchor="middle" style={{fontSize:12,fill:dim,fontWeight:600}}>
        {read}
      </text>
      {indices.map(i=>{
        const active=i===selected,tone=color(i),s=a.states[i]!
        const d=a.history.slice(0,now+1).map((_,k)=>(k?'L':'M')+x(k)+' '+pos(i,k)).join(' ')
        const ly=last[i]!
        return <g key={s.id}>
          <path d={d} stroke={tone} strokeWidth={active?2.7:1.8} strokeLinejoin="round"
            strokeDasharray={patterns[i]} opacity={active?1:.75} fill="none"/>
          {all<=20&&a.history.slice(0,now).map((_,k)=><circle key={k} cx={x(k)} cy={pos(i,k)} r={active?2.4:1.8} fill={tone}/>)}
          <path d={'M'+pointer+' '+ly+'H'+(right+3)+'L'+(right+10)+' '+rows[i]!}
            stroke={tone} opacity=".52" strokeWidth="1" strokeDasharray="2 3" fill="none"/>
          <circle cx={pointer} cy={ly} r={active?4:3} fill={tone} stroke={paper} strokeWidth="1.2"/>
          <text x={right+13} y={rows[i]!+4} style={{fontSize:12,fill:tone,fontWeight:active?690:540}}>
            {shortName(s.name,w-right-12,12)}
          </text>
        </g>
      })}
    </svg>
    {longRun&&<div className="ex-label">
      {zh?'虚线标出 ':'Guide for '}{a.states[selected]!.name}
      {a.result.period>1?(zh?' 的长期平均 ':' · time average '):(zh?' 的极限 ':' · limit ')}
      {show(mean)}
    </div>}
    {!!edit&&<div className="ex-row ex-advance">
      <button type="button" onClick={()=>seek(0)} disabled={!at}>{zh?'起点':'Start'}</button>
      <button type="button" onClick={()=>seek(at-1)} disabled={!at}>{zh?'上一步':'Back'}</button>
      <strong>{read}</strong>
      <button type="button" onClick={()=>seek(at+1)} disabled={at===a.end}>{zh?'下一步':'Next'}</button>
      <button type="button" onClick={()=>seek(a.end)} disabled={at===a.end}>{zh?'期末':'End'}</button>
    </div>}
    {!!edit&&a.states.length>2&&<div className="ex-filter">
      {a.states.map(({id,index:i,name})=><button type="button" key={id} style={{color:color(i)}} className="ex-select"
        aria-pressed={i===selected} onClick={()=>choose(i)}>{name}</button>)}
    </div>}
  </div>
}
