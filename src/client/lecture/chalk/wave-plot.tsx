import { timeAt } from '../../../model/lecture/chalk/wave-field.js'
import { snapshotWindow } from '../../../model/lecture/chalk/wave-edits.js'
import { extrema, peaks, sample } from '../../../model/lecture/chalk/wave-solve.js'
import { axisUnit, factor, length, num, say, scaled, seconds, tau, yValue } from '../../../model/lecture/chalk/wave-units.js'
import { pointName } from '../../../model/lecture/chalk/wave-report.js'
import { apart, arrow, arrowDot, band, blue, chart, diamond, drag, green, hint, hot, ink, line, paper, row, styleOf, sub, type Shared } from './wave-ui.js'

function curve(from:number,to:number,marker:number,count:number){
  const points=Array.from({length:count+1},(_,i)=>i===count?to:from+(to-from)*(i/count))
  if(!points.includes(marker))points.push(marker)
  return points.sort((a,b)=>a-b)
}
export function Plot({d,space}:{d:Shared;space:boolean}){
  const {field:n,reading:r,pattern:p,zh,w,extent,edit}=d,z=say(zh)
  const height=w<305?166:w<=510?182:206
  const labelWidth=num(-extent/factor(n.unit),3).length*7+10
  const left=Math.max(Math.min(labelWidth,82),w<270?41:54),right=w-13,width=right-left
  const cy=Math.round((height-15)*.5),radius=cy-21
  const a=space?n.from:n.start,b=space?n.to:timeAt(n,n.end)
  const marker=space?r.x:r.t
  const fraction=space?(marker-a)/(b-a):n.at/n.end
  const screen=(value:number)=>left+width*(value-a)/(b-a)
  const y=(value:number)=>cy-radius*value/extent
  const speedCeiling=n.sources.reduce((s,v)=>s+v.amplitude*tau*v.hz,0)
  const mx=left+width*fraction,my=y(r.y)
  const move=edit&&(!space||!n.local)?(v:number)=>edit(space?snapshotWindow(n,a+(b-a)*v):{at:Math.round(v*n.end)}):undefined
  const count=Math.ceil(Math.max(170,Math.min(480,width*.83),72*(space?(b-a)/n.shortest:n.duration*n.fastest)))
  const dots=curve(a,b,marker,count).map(v=>({x:screen(v),r:sample(n,space?v:r.x,space?r.t:v)}))
  function path(f:(v:typeof dots[number]['r'])=>number){
    return dots.map((v,i)=>`${i?'L':'M'}${v.x.toFixed(2)} ${y(f(v.r)).toFixed(2)}`).join('')
  }
  const label=space?z('波形图 · 同一时刻','Shape at one instant'):z(n.unit==='relative'?'时间图 · 同一测点':'振动图 · 同一测点','Trace at one point')
  const pin=space||n.local?`t = ${seconds(r.t)}`:pointName(n,zh)
  const format=(v:number)=>space?length(v,4):seconds(v,4)
  const name=space?z('移动测点 x','Slide probe x'):z('移动时刻 t','Scrub time t')
  const marks=space?p.envelope:undefined
  const nodeList=marks?extrema(a,b,marks.node,marks.spacing):[]
  const peakList=marks?extrema(a,b,marks.peak,marks.spacing):[]
  const outline=space?!!marks:!!p.beats
  const single=n.sources.length===1
  const layer=n.sources.map((w,i)=>({w,i})).filter(item=>{
    if(single)return false
    if(marks||!space&&p.beats&&n.duration*n.fastest>3)return item.w.id===d.inspectId
    return n.sources.length<=3||item.w===n.selected
  })
  const primary=n.selected,peaksOfOne=space&&primary.amplitude&&single?peaks(n,primary):[]
  const beads=space&&single&&n.unit!=='relative'&&width>170?
    Array.from({length:width>=410?21:13},(_,i)=>a+(b-a)*(i+.5)/(width>=410?21:13))
      .filter(t=>Math.abs(screen(t)-mx)>9)
      .map(t=>({x:screen(t),v:y(sample(n,t,r.t).y)})):[]
  const crests=peaksOfOne.map(screen).filter(x=>x+24*primary.sign<right+2&&x+24*primary.sign>left-2)
  const before=space?d.guess:!n.local?undefined:d.guess
  const guessed=before===undefined?undefined:y(before*factor(n.unit))
  const unit=axisUnit(n.unit,zh)
  const index=space?n.point.id:n.medium?.id
  const attrs=band(move?name:label,`${pin} · ${format(marker)} · y = ${yValue(r.y,n.unit,zh)}`,fraction,move,space?200:n.end)
  const showCenter=width>220&&a<0&&b>0&&Math.min(screen(0)-left,right-screen(0))>77
  const valueAt=space?'x':'t'
  return <div style={{minWidth:0,overflowWrap:'anywhere'}}>
    <div style={apart}>
      <b style={{fontWeight:580}}>{label}</b>
      <span style={{color:sub}}>{pin}</span>
    </div>
    <svg width={w} height={height} style={chart} {...attrs} data-chalk-id={index||undefined}>
      <g fill="none" stroke={line}>
        <path d={`M${left} ${cy-radius-7}V${cy+radius+8}M${left} ${cy}H${right}`} strokeWidth="1.25"/>
        <path d={`M${left} ${cy-radius}H${right}M${left} ${cy+radius}H${right}`} strokeDasharray="3 4"/>
        {showCenter&&<path d={`M${screen(0)} ${cy-radius}V${cy+radius}`} strokeDasharray="3 3"/>}
      </g>
      <g fontSize="12" fill={sub} textAnchor="end">
        <text x={left-6} y={cy-radius+4}>{num(extent/factor(n.unit),3)}</text>
        <text x={left-6} y={cy+4}>0</text>
        <text x={left-6} y={cy+radius+4}>{num(-extent/factor(n.unit),3)}</text>
        <text x={left} y={height-4} textAnchor="start">{valueAt} = {format(a)}</text>
        {showCenter&&<text x={screen(0)} y={height-4} textAnchor="middle">0</text>}
        <text x={right} y={height-4}>{format(b)}</text>
      </g>
      {outline&&<>
        <path fill={green} fillOpacity=".055" d={path(q=>q.size)+
          [...dots].reverse().map(v=>`L${v.x.toFixed(2)} ${y(-v.r.size).toFixed(2)}`).join('')+'Z'}/>
        <path d={path(q=>q.size)+path(q=>-q.size)} stroke={green} strokeDasharray="3 3" strokeOpacity=".7" strokeWidth="1.4" fill="none"/>
      </>}
      {marks&&peakList.map(v=><path key={v} d={`M${screen(v)} ${y(marks.high)}V${y(-marks.high)}`}
        stroke={green} strokeOpacity=".45" strokeWidth="1" strokeDasharray="2 3"/>)}
      {layer.map(({w:wave,i})=>{
        const st=styleOf(i)
        return <path key={wave.id} data-chalk-id={wave.id} d={path(q=>q.waves[i]!.y)}
          stroke={st.color} fill="none" strokeDasharray={st.dash} strokeWidth={wave===primary?1.8:1.25}
          strokeOpacity={wave===primary ? .85 : .58}/>
      })}
      <path d={path(v=>v.y)} stroke={blue} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      {beads.map(dot=><g key={dot.x}>
        <path d={`M${dot.x} ${cy}V${dot.v}`} stroke={blue} strokeOpacity=".28" strokeDasharray="2 3"/>
        <circle cx={dot.x} cy={dot.v} r="2.65" fill={paper} stroke={blue} strokeWidth="1.5"/>
      </g>)}
      {crests.map(x=><g key={x} data-chalk-id={primary.id}>
        <path d={`M${x} ${y(primary.amplitude)-3}v-5h${24*primary.sign}`} fill="none"
          stroke={blue} strokeWidth="1.9" strokeLinejoin="round"/>
        {arrow(x+24*primary.sign,y(primary.amplitude)-8,primary.sign===1?0:180,blue,7)}
      </g>)}
      {nodeList.map(v=>p.kind==='standing'?
        <circle key={v} cx={screen(v)} cy={cy} r="4.25" fill={paper} stroke={green} strokeWidth="1.8"/>:
        <g key={v} fill={green}>
          <circle cx={screen(v)} cy={y(marks!.low)} r="2.25"/>
          <circle cx={screen(v)} cy={y(-marks!.low)} r="2.25"/>
        </g>)}
      {space&&n.probes.filter(t=>t.id!==n.point.id&&t.x>=a&&t.x<=b).map(t=>{
        const x=screen(t.x),heightAt=y(sample(n,t.x,r.t).y)
        return <g key={t.id} data-chalk-id={t.id} aria-label={t.id+' · '+length(t.x)}>
          <path d={`M${x} ${cy}V${heightAt}`} stroke={ink} strokeDasharray="3 2"/>
          <rect x={x-3.3} y={heightAt-3.3} width="6.6" height="6.6" fill={paper} stroke={ink} strokeWidth="1.6"/>
        </g>
      })}
      {Math.abs(my-cy)>4&&<path d={`M${left} ${my}H${right}`} stroke={hot} strokeOpacity=".68" strokeDasharray="1.7 3"/>}
      {layer.map(({w:wave,i})=>{
        const yy=y(r.waves[i]!.y)
        if(Math.abs(yy-my)<8)return null
        return <g key={wave.id} data-chalk-id={wave.id} fill={styleOf(i).color} stroke={paper} strokeWidth="1.2">
          {i%2===0?<circle cx={mx} cy={yy} r="3.3"/>:<rect x={mx-3} y={yy-3} width="6" height="6"/>}
        </g>
      })}
      <g data-chalk-id={n.point.id||undefined}>
        <path d={`M${mx} ${cy-radius-8}V${cy+radius+7}`} stroke={hot} opacity=".83" strokeWidth="1.35" strokeDasharray="3 3"/>
        <path d={`M${mx} ${cy}V${my}`} stroke={hot} strokeWidth="2.25"/>
        {guessed!==undefined&&guessed>=5&&guessed<=height-18&&diamond(mx,guessed,hot,7.8)}
        {arrowDot(mx,my,space&&speedCeiling?r.rate/speedCeiling:0)}
      </g>
      <rect x={left-8} y={0} width={width+16} height={height} fill="transparent" {...drag(left,right,move)}/>
    </svg>
    <div style={{...row,...hint,justifyContent:'space-between',rowGap:1}}>
      {(space||n.unit!=='relative')&&<span>{z('纵轴','Vertical')} · {unit}</span>}
      {space&&single&&n.bound>0?<span style={{color:blue}}>{z('波峰','Crest')} {primary.sign===1?'→':'←'} {scaled(primary.speed,'m/s')}</span>:
        space&&p.kind==='standing'?<span style={{color:green}}>○ {z('波节','Node')} · {length(marks!.spacing)} {z('间隔','apart')}</span>:
        space&&p.kind==='partial'?<span style={{color:green}}>{z('最小振幅','Minimum')} {yValue(marks!.low,n.unit,zh)}</span>:
        outline?<span style={{color:green}}>{z('细点线 · 包络','Dotted · envelope')}</span>:null}
      {move&&<span>{space?z('左右拖测点','Drag probe'):z('左右拖时间','Drag time')}</span>}
    </div>
  </div>
}
