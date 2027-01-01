import { instant, times } from '../../../model/lecture/chalk/catalyst-state.js'
import type { Scene } from '../../../model/lecture/chalk/catalyst-state.js'
import { measured, num, percent, timeLabel, unitName } from '../../../model/lecture/chalk/catalyst-reading.js'
import { bareDash, blue, clamp, Drag, green, halo, hot, ink, Key, line, mix, object, paper, quiet, row, sub, svg } from './catalyst-style.js'
import type { Props } from './catalyst-style.js'

/** Uniform x scale for the shared clock. Densify near zero in both natural
 * time scales so a rapid transient isn't drawn as a long linear ramp. */
function samples(s:Scene){
  const duration=s.duration!,at=s.now!.time
  const rate=(s.kf!+s.kr!)*(s.clock?times[s.clock]:1)/(s.unit?times[s.unit]:1)
  const instants=new Set<number>([0,at,duration])
  for(let i=1;i<100;i++)instants.add(duration*i/100)
  for(const m of [1,s.factor??1])for(let i=1;i<75;i++){
    const t=i*i/(360*m*rate)
    if(t<duration)instants.add(t)
  }
  return [...instants].sort((a,b)=>a-b).map(t=>instant(s,t)!)
}
export function ClockPlot({w,p,s}:Props){
  const {zh,hidden,predict,edit}=p
  const {duration,now,eq,end,initial,mix:mixture,to}=s
  if(!now||!duration||!mixture||!end||eq===undefined||initial===undefined)return null
  const h=w<370?232:Math.min(310,215+w*.115)
  const left=48,right=w-22,top=26,base=h-43,width=right-left,height=base-top
  const x=(t:number)=>left+width*t/duration
  const y=(v:number)=>base-height*v
  const here=x(now.time),current=timeLabel(s,now.time,zh)
  const predicted=s.final?.faster??(!s.cat?s.final?.regular:undefined)
  const value=measured(s)&&typeof p.guess==='number'&&predicted?p.guess:undefined
  const canGuess=!!predicted&&hidden&&predict&&measured(s)
  const data=hidden?[]:samples(s)
  const currentLabel=s.clock?current:num(now.time)
  const draw=(cat:boolean)=>{
    const point=cat?now.faster:now.regular
    if(!point)return null
    const c=cat||!s.cat?blue:sub
    const path=data.map((a,i)=>(i?'L':'M')+x(a.time)+' '+y((cat?a.faster!:a.regular).b)).join('')
    const label=(s.cat?(cat?(zh?'催化后 ':'With '):(zh?'未催化 ':'Without ')):'')+to+' '+percent(point.b)
    return <g {...object(p,cat&&s.cat?s.cat.id:mixture.id,label)}>
      <path d={path} fill="none" stroke={c} strokeWidth={cat?2.65:2.2} strokeDasharray={cat||!s.cat?undefined:bareDash}/>
      {cat?<path d={`M${here} ${y(point.b)-5}l5 5-5 5-5-5Z`} fill={c} stroke={paper} strokeWidth={1.2}/>:
        <circle cx={here} cy={y(point.b)} r={6} fill={paper} stroke={c} strokeWidth={2}/>}
    </g>
  }
  const guessY=y(clamp((value??50)/100,0,1))
  const guessLabel=zh?'你的预测':'Your prediction'
  const ends=Math.min(width/2,currentLabel.length*4.25+6)
  const timeX=clamp(here,left+ends,right-ends)
  const crowded=unitName(s.clock,zh).length>6||num(duration).length>7
  return <div style={{minWidth:0}}>
    <div style={{...row,justifyContent:'space-between',fontSize:13,color:sub}}>
      <span style={{color:ink,fontWeight:580,overflowWrap:'anywhere'}}>{to}{zh?' 占总量的比例':' fraction'}</span>
      <span>{(zh?'起初 ':'Initial ')+percent(initial)}</span>
    </div>
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={svg} aria-label={zh?'产物占比随时间变化':'Product fraction over time'}>
      {[0,.5,1].map(yv=><g key={yv}>
        <path d={`M${left} ${y(yv)}H${right}`} stroke={yv?line:sub} strokeDasharray={yv===.5?'2 4':undefined}/>
        <text x={left-7} y={y(yv)+4} fill={sub} textAnchor="end">{yv*100}%</text>
      </g>)}
      <path d={`M${left} ${top}V${base}H${right}m-4 -3 4 3-4 3`} stroke={sub} fill="none" strokeWidth={1.3}/>
      <text x={left} y={base+20} fill={sub} textAnchor="middle">0</text>
      <text x={right} y={base+20} fill={sub} textAnchor="end">{num(duration)}</text>
      <text x={(left+right)*.5} y={base+(crowded?38:20)} fill={sub} textAnchor="middle">
        {(zh?'时间':'Time')+' · '+unitName(s.clock,zh)}
      </text>
      {!hidden?<g>
        <path d={`M${left} ${y(eq)}H${right}`} fill="none" strokeWidth={2} strokeDasharray="2 4" stroke={green}
          {...object(p,s.r.id,(zh?'平衡时 ':'At equilibrium ')+to+' '+percent(eq))}/>
        <rect x={here} width={Math.max(0,right-here)} y={top} height={height} fill={mix(paper,32)}/>
        <path d={`M${here} ${top-3}V${base+4}`} stroke={ink} strokeWidth={1} opacity={.73}/>
        {draw(false)}
        {draw(true)}
        {here<right&&<rect pointerEvents="none" x={here+7} width={Math.max(0,right-here-7)} y={top-1} height={height+2} fill={mix(paper,53)}/>}
        <text x={timeX} y={top-10} fill={sub} textAnchor="middle" {...halo}>{currentLabel}</text>
      </g>:<circle cx={left} cy={y(initial)} r={4.5} stroke={sub} fill={paper} strokeWidth={2}/>}
      {value!==undefined&&<g aria-label={guessLabel+' '+num(value)+'%'}>
        {!hidden&&<path d={`M${right+9} ${guessY}V${y(predicted!.b)}`} stroke={hot} strokeDasharray="3 3" strokeWidth={1.6}/>}
        <path d={`M${right} ${guessY-8}l8 14h-16Z`} stroke={hot} fill={mix(paper,72)} strokeWidth={2.1}/>
      </g>}
      {canGuess&&<Drag label={guessLabel} id={mixture.id} min={0} max={100} step={1} value={value??50}
        axis="vertical" cursor="ns-resize" move={v=>predict(Math.round(v*10)/10)}
        coordinate={(_,v)=>100*(base-v)/height}>
        <rect x={left-4} width={width+22} y={top-8} height={height+16} fill="transparent"/>
      </Drag>}
      {!hidden&&edit&&<Drag label={zh?'沿时间轴移动':'Move along the time axis'} id={mixture.id}
        min={0} max={end} step={1} value={s.at} move={at=>edit({at:Math.round(at)})}
        coordinate={u=>(u-left)*end/width}>
        <rect x={Math.max(left-12,here-23)} y={top-2} width={46} height={height+13} fill="transparent"/>
        <path d={`M${here-5} ${base+5}l5-7 5 7Z`} fill={ink}/>
      </Drag>}
    </svg>
    {hidden?<div style={{...quiet,color:hot}}>
      {canGuess&&(zh?'上下拖动，标出到时的占比。':'Drag up or down to mark the final fraction.')}
      {value!==undefined?' '+num(value)+'%':''}
    </div>:<div style={{...row,...quiet}} data-chalk-id={mixture.id}>
      {s.cat?<Key tone="before">{zh?'未催化':'Without'} {percent(now.regular.b)}</Key>:
        <span style={{color:blue}}>○ {to} {percent(now.regular.b)}</span>}
      {now.faster&&<Key tone="after">{zh?'催化后':'With'} {percent(now.faster.b)}</Key>}
      <Key tone="end">{zh?'平衡':'Limit'} {percent(eq)}</Key>
      {value!==undefined&&<span style={{color:hot}}>△ {guessLabel} {num(value)}%</span>}
    </div>}
    {!hidden&&s.cat&&<div style={{...quiet,borderTop:'1px solid '+line,paddingTop:6,marginTop:5}}>
      {!now.faster?(zh?'未给正逆共同倍数，只画未催化的时间曲线。':'The multiplier is missing. Only the uncatalyzed course is determined.'):
        zh?'沿时间轴比较同一时刻。两种状态的占比加起来始终是 100%。':
        'Compare at the same instant. The two fractions always sum to 100%.'}
    </div>}
  </div>
}
