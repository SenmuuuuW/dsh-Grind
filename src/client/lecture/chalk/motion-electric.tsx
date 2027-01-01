import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { coulomb, fmt, mag, n, probeAt } from '../../../model/lecture/chalk/motion-calc.js'
import { direction, electricSelection } from '../../../model/lecture/chalk/electric-study.js'
import { Arrow, blue, fixed, green, Grip, hot, ink, muted, paper, rule, textBox } from './motion-ink.js'

const sub=(i:number)=>String(i+1).split('').map(v=>'₀₁₂₃₄₅₆₇₈₉'[Number(v)]).join('')
const chargeColor=(p:Part)=>!n(p,'q')?muted:n(p,'q')>0?hot:blue
export function Constant({p,zh,axis=false}:{p:Part;zh:boolean;axis?:boolean}){
  const k=coulomb(p)
  return <div data-chalk-id={p.id} style={{fontSize:12.5,color:muted,lineHeight:1.55,textAlign:'center'}}>
    {axis&&n(p,'y')!==0&&<span>y = {fmt(n(p,'y'))} m · </span>}
    {p.k===undefined?(zh?'真空近似值  ':'Vacuum value  '):''}
    k {p.k===undefined?'≈':'='} {k>=1e8?String(k/1e9)+' × 10⁹':String(k)} N·m²/C²
  </div>
}

/** One common distance axis, with all field arrows based at the same probe.
 * Size the vector scale using *only* the readings currently being explained. */
export function AxisField({scene:s,zh,narrow,hidden,edit,pick}:ChalkViewProps){
  const w=narrow?336:552,probe=s.parts.find(p=>p.kind==='probe')!
  const cs=s.parts.filter(p=>p.kind==='charge')
  const parts=[...cs,probe],xs=parts.map(p=>n(p,'x'))
  const left=Math.min(...xs),right=Math.max(...xs),extent=right-left
  const unit=Math.max(...xs.map(Math.abs))<1?'cm':'m'
  const ratio=unit==='cm'?100:1
  const pos=(p:Part)=>48+(n(p,'x')-left)/extent*(w-106)
  const at=pos(probe)
  const f=probeAt(s,probe),{visible,net,directions}=electricSelection(s,probe,f.fields,hidden)
  const rows=visible.map(v=>{
    const i=cs.findIndex(a=>a.id===v.id)
    return {id:v.id,text:'E'+sub(i),v:directions?{x:Math.sign(v.x),y:0}:{x:v.x,y:v.y},color:chargeColor(cs[i]!),net:false}
  })
  if(net&&cs.length===1)rows[0]!.text='E = E₁'
  else if(net)rows.push({id:probe.id,text:zh?'合场':'Net',v:f.E,color:green,net:true})
  const sorted=[...parts].sort((a,b)=>pos(a)-pos(b))
  const gap=Math.min(...sorted.slice(1).map((p,i)=>pos(p)-pos(sorted[i]!)))
  const bracket=cs.length<=2&&cs.every(c=>textBox(fmt(Math.abs(n(c,'x')-f.position.x)*ratio)+' '+unit,13)+5<Math.abs(at-pos(c)))&&gap>58&&(cs.length===1||pos(sorted[1]!)===at)
  const levels:number[]=[]
  const tags=sorted.map(p=>{
    const isP=p===probe,x=pos(p)
    const charge=isP&&p.q===undefined?'':(n(p,'q')>0?' +':' ')+fmt(n(p,'q'))+' nC'
    const r=fmt(Math.abs(n(p,'x')-f.position.x)*ratio)+' '+unit
    const title=p.id+charge
    const coord='x = '+fmt(n(p,'x')*ratio)+' '+unit
    const detail=!isP&&!bracket?'r = '+r:''
    const size=Math.min(w-12,Math.max(textBox(title,14),textBox(coord,13),textBox(detail,13)))
    const tx=Math.min(w-size/2-5,Math.max(size/2+5,x))
    let lane=levels.findIndex(e=>e<tx-size/2-6)
    if(lane<0)lane=levels.length
    levels[lane]=tx+size/2
    return {p,x,isP,tx,lane,title,coord,detail,size,color:isP?green:chargeColor(p)}
  })
  const block=bracket?39:54,y=levels.length*block+21
  const first=y+(bracket?74:44),h=rows.length?first+43*rows.length-12:y+(bracket?56:24)
  const plus=rows.some(row=>row.v.x>0),minus=rows.some(row=>row.v.x<0)
  const space=Math.min(plus?w-15-at:Infinity,minus?at-15:Infinity)
  const scale=directions?27:Number.isFinite(space)?space/Math.max(...rows.map(row=>mag(row.v))):0
  const radius=Math.max(5,Math.min(13,gap*.44))
  return <div style={{maxWidth:w+50,margin:'0 auto'}}>
    <svg role="img" aria-label={zh?'同一直线上的电荷和测点':'Charges and probe on a line'} viewBox={'0 0 '+w+' '+h}
      style={{width:'100%',display:'block',fontVariantNumeric:'tabular-nums'}}>
      <Arrow a={{x:9,y}} b={{x:w-22,y}} c={muted} weight={1.4}/>
      <text x={w-14} y={y+4} fill={ink} fontSize="15" fontStyle="italic">x</text>
      {tags.map(({p,x,tx,lane})=>
        <path key={p.id} d={'M'+tx+' '+(block*(lane+1)-1)+'L'+x+' '+(y-11)}
          fill="none" stroke={muted} opacity=".52" strokeDasharray="2 3"/>)}
      {tags.map(({p,x,tx,title,coord,lane,detail,color,isP,size})=>{
        const center={x,y},r=isP?Math.min(8,radius):radius
        const label=title+' · '+coord+(detail?' · '+detail:'')
        const move=edit&&!hidden?(pt:{x:number})=>edit({set:[{id:p.id,x:fixed(left+(pt.x-48)/(w-106)*extent)}],
          ...(probe.stage===1&&isP?{}:{focus:[p.id]})}):undefined
        return <g key={p.id}>
          <g data-chalk-id={p.id} aria-label={label} transform={'translate('+tx+','+(lane*block+16)+')'}
            onClick={()=>pick?.(p.id)} textAnchor="middle" style={{cursor:pick?'pointer':undefined}}>
            <rect x={-size/2-2} y="-14" width={size+4} height={detail?51:35} fill={paper}/>
            <text fontSize="14" fontWeight={610} fill={color} {...(textBox(title,14)>size?{textLength:size,lengthAdjust:'spacingAndGlyphs'}:{})}>{title}</text>
            <text y="16" fontSize="13" fill={ink}>{coord}</text>
            {detail&&<text y="32" fontSize="13" fill={muted}>{detail}</text>}
          </g>
          <Grip id={p.id} title={label} position={center} drag={move} focus={()=>pick?.(p.id)}>
            <circle cx={x} cy={y} r={r} fill={paper} stroke={color} strokeWidth="2.2"/>
            {isP?<circle cx={x} cy={y} r="3.1" fill={green}/>:<>
              <circle cx={x} cy={y} r={r-1} fill={color} opacity=".1"/>
              <text x={x} y={y+r*.4} textAnchor="middle" fill={color} fontWeight="650" fontSize={1.42*r}>
                {n(p,'q')>0?'+':n(p,'q')<0?'−':'0'}
              </text>
            </>}
          </Grip>
        </g>
      })}
      {bracket&&cs.map(c=>{
        const x=pos(c),value=fmt(Math.abs(n(c,'x')-f.position.x)*ratio)+' '+unit
        return <g key={c.id} data-chalk-id={c.id} aria-label={c.id+' ↔ '+probe.id+' · '+value}>
          <path d={'M'+x+' '+(y+19)+'v6H'+at+'v-6'} fill="none" stroke={muted} opacity=".8"/>
          <text x={(x+at)/2} y={y+42} fontSize="13" textAnchor="middle" fill={ink}>{value}</text>
        </g>
      })}
      {!!rows.length&&<path d={'M'+at+' '+(y+12)+'V'+(h-4)} stroke={muted} strokeDasharray="2 4" opacity=".53"/>}
      {rows.map((r,i)=>{
        const cy=first+i*43,reading=directions?direction(r.v,zh):fmt(mag(r.v))+' N/C · '+direction(r.v,zh)
        const a={x:at,y:cy+15},b={x:at+r.v.x*scale,y:a.y}
        return <g key={r.id} data-chalk-id={r.id} aria-label={r.text+' · '+reading}>
          {r.net&&<line x1="9" x2={w-9} y1={cy-17} y2={cy-17} stroke={rule}/>}
          <text x="10" y={cy} fontSize="15" fill={r.color} fontWeight={620}>{r.text}</text>
          {(directions&&i===0||rows.length===1&&!net)&&<text x="43" y={cy} fontSize="12.5" fill={muted}>{zh?'箭头只表方向':'Direction only'}</text>}
          <text x={w-9} y={cy} textAnchor="end" fontSize="14.5" fontWeight={r.net?620:500} fill={r.net?green:ink}>
            {reading}
          </text>
          <circle cx={at} cy={a.y} r="2.2" fill={r.color}/>
          <Arrow a={a} b={b} c={r.color} weight={r.net?3:2.25}/>
        </g>
      })}
    </svg>
    {!directions&&probe.stage!==0&&!hidden&&<Constant p={probe} zh={zh} axis/>}
  </div>
}
