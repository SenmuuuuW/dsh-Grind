import { timeAt } from '../../../model/lecture/chalk/wave-field.js'
import { peaks, sample } from '../../../model/lecture/chalk/wave-solve.js'
import { axisUnit, factor, length, num, say, seconds } from '../../../model/lecture/chalk/wave-units.js'
import { ticks } from './math-grid.js'
import { arrow, blue, chart, hint, hot, ink, line, paper, row, styleOf, sub, type Shared } from './wave-ui.js'

/** A question's wave, drawn like a printed figure. The axis has enough ticks to
 * read a wavelength or a period. The sum, readings and velocities are left out. */
export function Asked({d}:{d:Shared}){
  const {field:n,reading:r,zh,w}=d,z=say(zh)
  const space=!n.local,single=n.sources.length===1
  // Unless the question names an instant, a printed wave is the one at the start.
  const t=d.scene.at===undefined?n.start:r.t
  const a=space?n.from:n.start,b=space?n.to:timeAt(n,n.end)
  const top=Math.max(...n.sources.map(s=>s.amplitude))||factor(n.unit)
  const size=Math.max(Math.abs(a),Math.abs(b))
  // One unit for the whole axis: ticks in cm next to ticks in m cannot be compared.
  const [scale,unit]=space?size<.01?[1e3,'mm']:size<1?[100,'cm']:size<1e3?[1,'m']:[1e-3,'km']:
    size<1e-3?[1e6,'μs']:size<1?[1e3,'ms']:[1,'s']
  const height=w<400?178:210,left=20+num(-top/factor(n.unit),3).length*8,right=w-18
  const cy=Math.round((height-30)/2)+4,radius=cy-22
  const X=(v:number)=>left+(right-left)*(v-a)/(b-a),Y=(v:number)=>cy-radius*v/top
  const at=ticks(a*scale!,b*scale!,Math.max(3,Math.min(9,(right-left)/56)))
  const count=Math.min(900,Math.ceil(Math.max(160,60*(space?(b-a)/n.shortest:n.duration*n.fastest))))
  const dots=Array.from({length:count+1},(_,i)=>a+(b-a)*i/count).map(v=>({x:X(v),r:sample(n,space?v:r.x,space?t:v)}))
  const curve=(i:number)=>dots.map((v,k)=>`${k?'L':'M'}${v.x.toFixed(2)} ${Y(v.r.waves[i]!.y).toFixed(2)}`).join('')
  const crest=(s:typeof n.sources[number])=>peaks(n,s,t).map(X).find(x=>x+26*s.sign<right&&x+26*s.sign>left)
  const pins=space?n.probes.filter(p=>p.id&&p.x>=a&&p.x<=b):[]
  return <div>
    <svg width={w} height={height} role="img" style={chart} data-wave="question"
      aria-label={n.sources.map(s=>s.id).join('、')+' · '+(space?z('波形图','Shape'):z('振动图','Trace'))}>
      <g fill="none" stroke={line}>
        {at.map(v=><path key={v} d={`M${X(v/scale!)} ${cy-radius-6}V${cy+radius+6}`} strokeDasharray="2 4"/>)}
        <path d={`M${left} ${cy-radius}H${right}M${left} ${cy+radius}H${right}`} strokeDasharray="2 4"/>
        <path d={`M${left} ${cy-radius-10}V${cy+radius+8}M${left} ${cy}H${right+8}`} stroke={sub} strokeWidth="1.25"/>
      </g>
      <g fontSize="13" fill={sub}>
        {([1,0,-1] as const).map(v=><text key={v} x={left-7} y={cy-radius*v+4.5} textAnchor="end">{v?num(v*top/factor(n.unit),3):'0'}</text>)}
        {at.map(v=><text key={v} x={X(v/scale!)} y={cy+radius+23} textAnchor="middle">{num(v,4)}</text>)}
      </g>
      {n.sources.map((s,i)=>{
        const c=single?blue:styleOf(i).color,x=space&&s.sign?crest(s):undefined
        return <g key={s.id} data-chalk-id={s.id}>
          <path d={curve(i)} fill="none" stroke={c} strokeWidth="2.4" strokeLinejoin="round" strokeDasharray={single?undefined:styleOf(i).dash}/>
          {x!==undefined&&<g>
            <path d={`M${x} ${Y(s.amplitude)-9}h${24*s.sign}`} stroke={c} strokeWidth="1.9"/>
            {arrow(x+26*s.sign,Y(s.amplitude)-9,s.sign===1?0:180,c,7)}
          </g>}
        </g>
      })}
      {pins.map(p=>{
        const x=X(p.x),y=single?Y(sample(n,p.x,t).y):cy,below=y<cy-radius+18
        return <g key={p.id} data-chalk-id={p.id}>
          {!single&&<path d={`M${x} ${cy-radius}V${cy+radius}`} stroke={hot} strokeDasharray="3 3"/>}
          <circle cx={x} cy={y} r="4.6" fill={hot} stroke={paper} strokeWidth="1.6"/>
          <text x={x+9} y={y+(below?19:-9)} fontSize="15" fontWeight="600" fill={ink} stroke={paper} strokeWidth="4" paintOrder="stroke">{p.id}</text>
        </g>
      })}
    </svg>
    <div style={{...row,...hint,justifyContent:'space-between'}}>
      <span>{z('纵轴 ','Vertical ')}{axisUnit(n.unit,zh)}{z('，横轴 ',', horizontal ')}{unit}</span>
      {space&&<span>t = {seconds(t)}</span>}
      {!space&&n.medium?.speed!==undefined&&<span>x = {length(r.x)}</span>}
    </div>
  </div>
}
