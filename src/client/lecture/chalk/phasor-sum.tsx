import { mag, metric, pair, phasor, zero, type C } from '../../../model/lecture/chalk/phasor-complex.js'
import { balance, type Balance } from '../../../model/lecture/chalk/phasor-trace.js'
import type { Edge } from '../../../model/lecture/chalk/phasor-net.js'
import type { Point } from '../../../model/lecture/chalk/phasor-solve.js'
import { arrow, blue, choose, color, hint, ink, line, paper, row, small, sub, type Shared } from './phasor-ui.js'

type XY=readonly [number,number]
interface Mark {
  e:Edge
  x:number
  y:number
  u:number
  v:number
  nx:number
  ny:number
  angle:number
  length:number
  offset:number
  total:boolean
  label:string
  read:string
}
function layout(b:Balance,w:number,h:number){
  const xs=[0,b.result[0],...b.terms.map(t=>t.end[0])]
  const ys=[0,b.result[1],...b.terms.map(t=>t.end[1])]
  const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
  const pad=23
  const ratio=Math.min((w-pad*2)/(right-left||Number.MIN_VALUE),(h-pad*2)/(top-bottom||Number.MIN_VALUE))
  const k=Number.isFinite(ratio)?ratio:1
  const centerX=w/2-(left+right)/2*k,centerY=h/2+(top+bottom)/2*k
  const pos=(v:C):XY=>[centerX+v[0]*k,centerY-v[1]*k]
  function mark(e:Edge,a:C,v:C,read:string,label:string,total=false):Mark{
    const [x,y]=pos(a),[u,z]=pos(v)
    const dx=u-x,dy=z-y,l=Math.hypot(dx,dy)
    return {x,y,u,v:z,nx:l?-dy/l:0,ny:l?dx/l:0,angle:Math.atan2(dy,dx)*180/Math.PI,
      length:l,e,total,label,read,offset:0}
  }
  const list=b.terms.map(t=>mark(t.e,t.start,t.end,phasor(t.v,b.unit),t.e.id))
  list.push(mark(b.rhs,zero,b.result,phasor(b.result,b.unit),'Σ',true))
  // Opposed vectors can coincide exactly. Separate only the ink, tethering it to both true endpoints.
  for(const [i,v] of list.entries()){
    if(v.length<1)continue
    const siblings=list.slice(0,i).filter(q=>{
      if(q.length<1||Math.abs(v.nx*q.ny-v.ny*q.nx)>1e-6)return false
      if(Math.abs((v.x-q.x)*v.nx+(v.y-q.y)*v.ny)>1.2)return false
      const a=(q.x-v.x)*v.ny-(q.y-v.y)*v.nx,z=(q.u-v.x)*v.ny-(q.v-v.y)*v.nx
      return Math.min(Math.max(a,z),v.length)-Math.max(0,Math.min(a,z))>2
    })
    if(siblings.length){
      const offsets=siblings.map(p=>p.offset*Math.sign(v.nx*p.nx+v.ny*p.ny))
      v.offset=[7,-7,14,-14].find(d=>!offsets.some(x=>Math.abs(d-x)<3))??0
    }
  }
  return {list,centerX,centerY}
}
function Legend({b,d}:{b:Balance;d:Shared}){
  const z=pair(d.zh),term=b.terms.find(x=>d.active.id===x.e.id)
  return <>
    <div style={{...row,gap:'1px 11px'}}>
      {b.terms.map(t=><button type="button" style={{...small,color:color(t.e),
        borderBottomColor:t.e===d.active?color(t.e):'transparent',overflowWrap:'anywhere'}}
        key={t.e.id} onClick={()=>d.select(t.e)} data-chalk-id={t.e.id}>
        {t.sign<0?'−':''}{t.e.id} · {metric(mag(t.v),b.unit,4)}
      </button>)}
    </div>
    <div style={{...row,...hint,justifyContent:'space-between'}}>
      <b style={{color:ink}}>Σ {phasor(b.result,b.unit)}</b>
      {term&&<span>{(term.sign<0?'−':'')+term.e.id} · {phasor(term.v,b.unit)}</span>}
    </div>
    <div style={hint}>{b.kind==='KVL'?z('按上方路径取各段压降，把箭头首尾相接。','Follow the path, adding voltage drops head to tail.'):
      z('从同一节点流出的各路电流首尾相接。','Add currents leaving the indicated node head to tail.')}</div>
  </>
}
export function Sum(d:Shared&{point:Point}){
  const {n,w,point,active,select,zh}=d,z=pair(zh)
  const b=balance(n,point,active)
  const h=w>500?206:177
  const {list,centerX,centerY}=layout(b,w,h)
  const labels:{x:number;y:number;w:number}[]=[]
  const caption=b.kind==='KVL'?z('电压相加','Voltage sum'):z('电流相加','Current sum')
  return <>
    <div style={{...row,justifyContent:'space-between'}}>
      <b>{caption} · {b.kind}</b>
      <span style={hint}>{b.kind==='KVL'?b.along.join(' → '):z('节点 ','Node ')+b.along[0]}</span>
    </div>
    <svg width={w} height={h} style={{display:'block',fontFamily:'inherit'}} role="group" aria-label={caption}>
      <path d={`M7 ${centerY}H${w-7}M${centerX} 6V${h-6}`} stroke={line} strokeDasharray="3 3" fill="none"/>
      {list.map((m,j)=>{
        const tone=m.total?ink:color(m.e),on=m.e===active
        const x=m.x+m.nx*m.offset,y=m.y+m.ny*m.offset,u=m.u+m.nx*m.offset,v=m.v+m.ny*m.offset
        const labelWidth=m.label.length*8
        let label:XY|undefined
        if(labelWidth<50&&m.length>22){
          for(const side of [1,-1,1.75,-1.75]){
            const offset=13*side
            const cx=(x+u)/2+m.nx*offset,cy=(y+v)/2+m.ny*offset
            if(cx<labelWidth/2+3||cx>w-labelWidth/2-3||cy<9||cy>h-9)continue
            if(labels.some(a=>Math.abs(a.x-cx)<(a.w+labelWidth)/2+5&&Math.abs(a.y-cy)<15))continue
            if(list.some(o=>{
              if(o.length<1)return false
              const at=(cx-o.x)*o.ny-(cy-o.y)*o.nx
              const dist=Math.abs((cx-o.x)*o.nx+(cy-o.y)*o.ny-o.offset)
              return o!==m&&at>=-4&&at<=o.length+4&&dist<labelWidth/2+3
            }))continue
            label=[cx,cy]
            labels.push({x:cx,y:cy,w:labelWidth})
            break
          }
        }
        return <g key={j} {...choose(m.e,m.label+' · '+m.read,select)}>
          {!!m.offset&&<path d={`M${m.x} ${m.y}L${x} ${y}M${m.u} ${m.v}L${u} ${v}`}
            stroke={sub} strokeWidth="1.2" strokeDasharray="2 2" fill="none"/>}
          <line x1={x} y1={y} x2={u} y2={v} stroke="transparent" strokeWidth="15"/>
          {m.length>=1&&<>
            <line x1={x} y1={y} x2={u} y2={v} stroke={tone} strokeWidth={on?3:2.25}
              strokeDasharray={m.total?'5 3':undefined}/>
            {arrow(u,v,m.angle,tone,Math.min(9,m.length*.65))}
          </>}
          {label&&<text x={label[0]} y={label[1]+4} textAnchor="middle" fontWeight={on?700:550} fontSize="12.5"
            fill={tone} stroke={paper} strokeWidth="3" paintOrder="stroke">{m.label}</text>}
        </g>
      })}
      <circle cx={centerX} cy={centerY} r="3.6" fill={paper} stroke={blue} strokeWidth="1.8"/>
      {!mag(b.result)&&<circle cx={centerX} cy={centerY} r="7" fill="none" stroke={ink} strokeDasharray="3 2"/>}
    </svg>
    <Legend b={b} d={d}/>
  </>
}
