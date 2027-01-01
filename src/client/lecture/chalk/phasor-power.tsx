import { instantaneous, mag, metric, pair, round } from '../../../model/lecture/chalk/phasor-complex.js'
import { angleAt } from '../../../model/lecture/chalk/phasor-net.js'
import type { Reading } from '../../../model/lecture/chalk/phasor-solve.js'
import { arrow, blue, drag, hint, hot, ink, line, paper, row, slider, sub, type Shared } from './phasor-ui.js'

/** Complex power triangle and signed instantaneous power on the same branch, clock and reference direction. */
export function Power({n,r,active,w,zh,edit}:Shared&{r:Reading}){
  const z=pair(zh),[p,q]=r.power,s=mag(r.v)*mag(r.i)
  const label=active===n.source?z('送往负载','Delivered to load'):z('支路吸收','Absorbed by branch')
  if(!s)return <div>{z('有功和无功都为零，功率因数没有定义。','Zero apparent power. The power factor is undefined.')}</div>
  const mid=72,ht=155,box=Math.min(115,w*.32)
  const scale=box*.77/s
  const x0=(box-p*scale)/2,x1=(box+p*scale)/2,y0=mid+q*scale/2,y1=mid-q*scale/2
  const left=box+24,right=w-11
  const x=(u:number)=>left+(right-left)*u,y=(v:number)=>mid-43*(v-p)/s
  const yzero=y(0)
  const power=(u:number)=>instantaneous(r.v,angleAt(n,u))*instantaneous(r.i,angleAt(n,u))
  const values=Array.from({length:201},(_,i)=>power(i/200))
  const points=(below=false)=>values.map((v,i)=>`L${x(i/200)} ${y(below?Math.min(v,0):v)}`).join('')
  const current=power(n.at/n.end),cx=x(n.at/n.end)
  const name=z('沿时间读瞬时功率','Instantaneous power over one period')
  return <>
    <div style={{...row,justifyContent:'space-between'}}>
      <b>{label} · p = {metric(current,'W',4)}</b>
      <span style={hint}>{z('功率因数','Power factor')} {round(p/s,4)}</span>
    </div>
    <svg width={w} height={ht} style={{display:'block'}} {...slider(name,n.at,0,n.end,edit?v=>edit({at:Math.round(v)}):undefined)}>
      <path d={`M${x0} ${y0}H${x1}V${y1}Z`} fill={blue} opacity=".085"/>
      <path d={`M${x0} ${y0}H${x1}`} stroke={blue} strokeWidth="2.5"/>
      <path d={`M${x1} ${y0}V${y1}`} stroke={hot} strokeWidth="2.5" strokeDasharray="4 2"/>
      <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={ink} strokeWidth="1.7"/>
      {arrow(x1,y1,Math.atan2(-q,p)*180/Math.PI,ink,7)}
      <g fontSize="12" textAnchor="middle">
        {Math.abs(p*scale)>17&&<text x={box/2} y={y0+(q<0?-6:16)} fill={blue}>P</text>}
        {Math.abs(q*scale)>17&&<text x={x1+(p<0?-9:9)} y={mid+4} fill={hot}>Q</text>}
        <text x={box/2} y={ht-6} fill={ink}>|S|</text>
        <text x={left} y={ht-6} fill={sub}>{n.start?'t₀':'0'}</text>
        <text x={right} y={ht-6} fill={sub}>{n.start?'+T':'T'}</text>
        <text x={left} y="14" fill={sub} textAnchor="start">{z('虚线 · 平均功率','Dashed · mean')}</text>
      </g>
      <path d={`M${left} ${yzero}${points(true)}L${right} ${yzero}Z`} stroke="none" fill={hot} opacity=".2"/>
      <path d={`M${left} ${yzero}H${right}`} stroke={line} strokeWidth="1.4"/>
      <text x={left-4} y={yzero+4} textAnchor="end" fontSize="12" fill={sub}>0</text>
      <path d={`M${left} ${mid}H${right}`} stroke={ink} strokeDasharray="5 3"/>
      <path d={points().replace('L','M')} stroke={blue} fill="none" strokeWidth="2"/>
      <path d={`M${cx} 20V123`} stroke={hot} strokeWidth="1.4"/>
      <circle cx={cx} cy={y(current)} r="4" fill={hot} stroke={paper} strokeWidth="1.4"/>
      <rect x={left-6} width={right-left+13} height={ht} fill="transparent"
        {...drag(w,left,right,edit?u=>edit({at:Math.round(u*n.end)}):undefined)}/>
    </svg>
    <div style={{...row,justifyContent:'space-between',fontWeight:580}}>
      <span style={{color:blue}}>P = {metric(p,'W',4)}</span>
      <span style={{color:hot}}>Q = {metric(q,'var',4)}</span>
      <span>|S| = {metric(s,'VA',4)}</span>
    </div>
    <div style={hint}>{z('P 是周期平均值，Q 是无功功率。阴影表示能量反向流动。',
      'P is the mean, Q the reactive power. Shading marks reversed energy flow.')}</div>
  </>
}
