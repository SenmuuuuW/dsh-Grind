import { bodyOf } from '../../../model/lecture/chalk/motion.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { clockOf, degree, fmt, level, mag, motionAt, n, pair, plus, scale, unit } from '../../../model/lecture/chalk/motion-calc.js'
import { bookish } from '../../../model/lecture/chalk/readable.js'
import type { XY } from '../../../model/lecture/chalk/motion-calc.js'
import { Arrow, blue, fixed, green, Grip, hot, ink, labels, limits, muted, paper, point, rule } from './motion-ink.js'

export function Forces({scene:s,zh,narrow,hidden,preview,edit,pick,peer}:ChalkViewProps) {
  const w=narrow?354:586
  const body=bodyOf(s),bodies=s.parts.filter(p=>p.kind==='body')
  const clock=clockOf(s)
  const elapsed=preview==='elapsed'
  const t=clock&&(!hidden||elapsed)?n(clock,'duration')*level(s):0
  const duration=elapsed?t:clock&&!hidden?n(clock,'duration'):0
  const motion=motionAt(s,body,t,zh)
  const sample=duration?Array.from({length:61},(_,i)=>motionAt(s,body,duration*i/60,zh)):[motion]
  const path=sample.map(f=>f.position)
  const horizontal=s.track===true&&duration>0&&path.every(p=>p.y===path[0]!.y)
  const h=horizontal?(narrow?256:236):narrow?314:342
  const paired=!hidden&&peer?.parts.find(p=>p.kind==='body'&&p.id===body.id)
  const otherClock=paired&&peer&&clockOf(peer)
  const span=otherClock?n(otherClock,'duration'):0
  const otherPath=paired&&peer?Array.from({length:span?61:1},(_,i)=>motionAt(peer,paired,span*i/60,zh).position):[]
  const other=paired&&peer?motionAt(peer,paired,span*level(peer),zh):undefined
  const positions=paired&&peer?peer.parts.filter(p=>p.kind==='body').map(b=>motionAt(peer,b,span*level(peer)).position):[]
  const map=limits([...path,...bodies.map(b=>motionAt(s,b,t).position),...otherPath,...positions],w,h,narrow?94:141,109)
  const o=map.screen(motion.position)
  const forces=motion.forces
  // Keep one force scale when a push stops or changes direction. Include
  // switch instants even if the interval fits between two path samples.
  const window=(board:typeof s,b:typeof body,until:number)=>[0,until,...board.parts
    .filter(f=>f.kind==='force'&&f.on===b.id).flatMap(f=>[n(f,'start'),n(f,'end')]).filter(x=>x>0&&x<until)]
    .map(x=>motionAt(board,b,x,zh))
  const across=hidden&&!elapsed?[motion]:[...sample,...window(s,body,duration),...paired&&peer?window(peer,paired,span):[]]
  const top=Math.max(...[...across,motion,...other?[other]:[]].map(a=>Math.max(...a.forces.map(mag),hidden?0:mag(a.net))),1e-15)
  const maxV=Math.max(...across.map(a=>Math.abs(a.velocity.x)),Math.abs(motion.velocity.x))
  const pixels=(horizontal?68:narrow?77:101)/top
  const surface=body.slope!==undefined
  // 贴着面的物体，力从箱子边上画起，短的也看得见；悬空的一点仍从中心画，好拼平行四边形
  const point0=forces.length===2&&!surface
  const half=body.shape==='ball'?{x:18,y:18}:{x:24,y:19}
  const reach=(v:XY)=>Math.max(mag(v)*pixels,13)
  const from=(v:XY):XY=>{
    const size=mag(v)
    if(point0||!size)return o
    const tilt=unit(n(body,'slope')),along=(v.x*tilt.x+v.y*tilt.y)/size,out=(v.y*tilt.x-v.x*tilt.y)/size
    const edge=Math.min(along?half.x/Math.abs(along):Infinity,out?half.y/Math.abs(out):Infinity)
    return plus(o,{x:v.x/size*edge,y:-v.y/size*edge})
  }
  const tip=(v:XY)=>{
    const size=mag(v)
    return size?plus(from(v),{x:v.x/size*(point0?size*pixels:reach(v)),y:-v.y/size*(point0?size*pixels:reach(v))}):o
  }
  const label=labels(w,h,[{...o,w:55,h:47},{x:w/2,y:h-14,w:w-5,h:20},{x:w/2,y:13,w:w-20,h:21}],narrow?13:14)
  const active=s.focus?.at(-1)
  // The force we were discussing may have switched off on this very frame.
  const all=active===undefined||active===body.id||active===clock?.id||
    (!!clock&&!forces.some(f=>f.id===active)&&s.parts.some(p=>p.id===active&&p.kind==='force'&&p.on===body.id))
  const trajectory=path.slice(0,Math.floor(60*level(s))+1).map(map.screen).map(point)
  const total=mag(motion.net)
  const combined=forces.length>1&&!hidden&&(all||!!edit)
  const line=combined&&total>0?forces.filter(f=>f.x===motion.net.x&&f.y===motion.net.y):[]
  const same=line.length===1?line[0]:undefined
  const arrows=forces.map((f,i)=>{
    const end=tip(f)
    const item=s.parts.find(p=>p.id===f.id&&p.kind==='force')
    const show=all||active===f.id
    const color=f.id===body.id?muted:i%2===0?blue:green
    const text=f.label+(same===f?(zh?' = 合力 ':' = net '):'  ')+fmt(mag(f))+' N'
    const drag=(p:XY)=>{
      if(!item||!edit)return
      const base=from(f),v={x:(p.x-base.x)/pixels,y:(base.y-p.y)/pixels}
      edit({focus:[f.id],set:[item.value!==undefined?
        {id:f.id,value:fixed(mag(v)),angle:fixed(degree(v))}:{id:f.id,fx:fixed(v.x),fy:fixed(v.y)}]})
    }
    return {f,end,text,color,show,item,drag}
  })
  // 合力和某个力同方向时会叠在一起，挪开一点画
  const same2=forces.some(f=>Math.abs(f.x*motion.net.y-f.y*motion.net.x)<1e-9*top*top&&f.x*motion.net.x+f.y*motion.net.y>0)
  const aside=!point0&&same2&&total>0?{x:Math.abs(motion.net.y)/total*13,y:-Math.abs(motion.net.x)/total*13}:{x:0,y:0}
  const netFrom=plus(from(motion.net),aside),net=plus(tip(motion.net),aside)
  const netText=(zh?'合力 ':'Net ')+fmt(mag(motion.net))+' N'
  const related=combined&&forces.length===2&&!surface
  const showAcc=!hidden&&body.m!==undefined&&(all||!!edit||!!clock)
  const scaleInfo=zh?'力箭头共用比例 · 位移另按米计':'Forces share a scale · distances in m'
  const vx=motion.velocity.x
  const origin={x:o.x,y:h-20}
  const endX=o.x+(maxV?vx/maxV:0)*(narrow?68:91)
  const way=(v:XY)=>v.y===0&&surface?fmt(v.x):pair(v)
  const sense=vx>0?(zh?'向右':'right'):vx<0?(zh?'向左':'left'):(zh?'静止':'at rest')
  return <svg role="img" aria-label={zh?'力与运动的关系':'Forces and translation'} viewBox={'0 0 '+w+' '+h}
    style={{display:'block',width:'100%',maxHeight:horizontal?282:430}} fontFamily="inherit">
    {surface?<g transform={'translate('+o.x+' '+o.y+') rotate('+(-n(body,'slope'))+')'}>
      <path d={'M-'+w+' 19h'+2*w} stroke={muted} strokeWidth="1.5"/>
      {Array.from({length:45},(_,i)=><path key={i} d={'M'+(i-22)*15+' 20l-7 7'} stroke={rule}/>)}
    </g>:<g stroke={rule} strokeDasharray="4 6">
      <path d={'M14 '+o.y+'H'+(w-14)+' M'+o.x+' 34 V'+(h-36)}/></g>}
    <text x="12" y="20" fill={muted} fontSize="12.5">{surface?n(body,'slope')?(zh?'斜面 ':'Slope ')+fmt(n(body,'slope'))+'°':(zh?'水平面 · 向右为正':'Level surface · right is positive'):'x →   y ↑'}</text>
    <text x={w-12} y="20" fill={muted} fontSize="12.5" textAnchor="end">
      {clock&&(!hidden||elapsed)?(body.m===undefined?'':'m = '+fmt(n(body,'m'))+' kg   ·   ')+'t = '+fmt(t)+' s':body.m!==undefined?'m = '+body.m+' kg':zh?'只计所列各力':'Listed forces only'}</text>
    {duration>0&&<g>
      <circle {...{cx:map.screen(path[0]!).x,cy:map.screen(path[0]!).y}} r="4" stroke={green} fill={paper}/>
      <polyline points={[...trajectory,point(o)].join(' ')} fill="none" stroke={green} strokeDasharray="3 4" strokeWidth="2.5"/>
    </g>}
    {bodies.map(b=>{
      const p=map.screen(motionAt(s,b,t).position)
      return <Grip key={b.id} id={b.id} title={b.id+' '+(b.m!==undefined?b.m+' kg':'')} position={p} focus={pick?()=>pick(b.id):undefined}>
        <g transform={'translate('+p.x+' '+p.y+') rotate('+(-n(b,'slope'))+')'} opacity={b.id===body.id?1:.5}>
          {b.shape==='ball'?<>
            <circle r="18" fill={paper} stroke={ink} strokeWidth="1.7"/>
            <circle r="16" fill={blue} opacity=".14"/>
            <path d="M-15 5Q3 15 15 -6A16 16 0 0 1 -15 5" fill={blue} opacity=".48"/>
            <path d="M-12 -5Q-10 -10 -4 -12" stroke={paper} strokeLinecap="round" strokeWidth="4" fill="none"/>
          </>:<>
          <rect x="-23" y="-17" rx="4" width="46" height="36" stroke={ink} strokeWidth="1.7" fill={paper}/>
          <path d="M-21 8H21V15Q21 17 18 17H-19Q-21 17 -21 15Z" fill={blue} opacity=".21"/>
          <path d="M-17 -12H14 M-17 -9H-10" stroke={blue} opacity=".5" strokeWidth="1.6" strokeLinecap="round"/>
          </>}
          {(b.label||bodies.length>1)&&<text x="0" y="-24" textAnchor="middle" fill={ink} fontSize="13">{String(b.label??(bookish(b.id)?b.id:'')).slice(0,5)}</text>}
        </g>
      </Grip>
    })}
    {related&&arrows.map(({f,end,color})=><path key={f.id} d={'M'+point(end)+'L'+point(net)} stroke={color}
      opacity=".6" strokeDasharray="4 4" strokeWidth="1.6" fill="none"/>)}
    {arrows.map(({f,end,text,color,show,item,drag},i)=>
      <Grip key={i} id={f.id} title={text+' '+pair(f)+' N'} position={end}
        drag={edit&&item?drag:undefined} focus={pick?()=>pick(f.id):undefined}>
        <Arrow a={from(f)} b={end} c={color} weight={show?2.5:1.8} alpha={show?1:.58}/>
        {edit&&item&&<circle cx={end.x} cy={end.y} r="5.2" fill={paper} stroke={color} strokeWidth="2"/>}
      </Grip>)}
    {combined&&!same&&total>0&&<Arrow a={netFrom} b={net} c={hot} weight={2.9} dash="7 3"/>}
    {combined&&!same&&label(net,netText,hot,total?-degree(motion.net)*Math.PI/180:-Math.PI/2,body.id)}
    {arrows.map(({f,end,text,color,show},i)=><g key={i} opacity={show?1:.78}>
      {label(end,show?text:f.label,color,-degree(f)*Math.PI/180,f.id)}</g>)}
    {horizontal?<g data-chalk-id={body.id} aria-label={sense+' · '+fmt(vx)+' m/s'}>
      <circle cx={origin.x} cy={origin.y} r={3} fill={green}/>
      <Arrow a={origin} b={{x:endX,y:origin.y}} c={green} weight={2.5}/>
      <text x={origin.x+(vx>=0?-10:10)} y={h-16} textAnchor={vx>=0?'end':'start'} fontSize={13} fill={green}>
        {elapsed&&vx?'v = '+fmt(vx)+' m/s':vx?'v · '+sense:sense}
      </text>
    </g>:<text x={w/2} y={h-10} textAnchor="middle" fontSize="12.5" fill={showAcc?ink:muted} aria-label={showAcc?clock&&all?'v = '+pair(motion.velocity)+' m/s':'a = '+pair(motion.acceleration)+' m/s²':undefined}>
      {showAcc?clock&&all?'v = '+way(motion.velocity)+' m/s':'a = '+way(motion.acceleration)+' m/s²':scaleInfo}
    </text>}
  </svg>
}
