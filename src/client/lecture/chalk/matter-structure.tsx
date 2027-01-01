import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { allowedAtoms, atomName, molecule, stick, type Atom, type Bond } from '../../../model/lecture/chalk/matter-molecule.js'
import type { Part, Revise } from '../../../model/lecture/chalk/types.js'
import { polar, angle, geometry, dots, dist, type Point } from './matter-layout.js'
import { clickKey, Scalar, type Props } from './matter-common.js'

const colour=(x:string)=>x==='O'?'var(--m-hot)':x==='N'?'var(--m-blue)':x==='C'?'var(--m-ink)':x==='H'?'var(--m-dim)':'var(--m-good)'
const clamp=(v:number)=>Math.round(Math.max(0,Math.min(100,v))*100)/100
function useWidth(narrow:boolean) {
  const root=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(narrow?308:630)
  useEffect(()=>{
    const el=root.current
    if(!el)return
    const measure=()=>setWidth(Math.max(208,Math.floor(el.clientWidth)))
    measure()
    if(typeof ResizeObserver!=='function')return
    const obs=new ResizeObserver(measure)
    obs.observe(el)
    return ()=>obs.disconnect()
  },[])
  return {root,width}
}

interface Motion {id:string;pointerId:number;start:Point;offset:Point}
export function Structure({scene,zh,hidden,pick,edit,narrow}:Props){
  const m=molecule(scene),{root,width}=useWidth(narrow)
  const {points,labels,width:w,height:h,padding,radius}=geometry(m,width,hidden)
  const r=(a:Atom)=>a.symbol==='H'?radius*.78:radius
  const [active,setActive]=useState<string>()
  const [connecting,connect]=useState<string>()
  const [error,warn]=useState('')
  const [newAtom,choose]=useState('H')
  const [moving,move]=useState<{id:string;where:Point}>()
  const drag=useRef<Motion>()
  const suppressClick=useRef(false)
  const canEdit=!!edit&&!hidden
  const current=active&&scene.parts.some(p=>p.id===active)?active:scene.focus?.[0]??m.selected?.id??m.atoms[0]!.id
  const atom=m.indexed.get(current),bond=m.bonds.find(b=>b.id===current)
  const focused=canEdit?[current]:hidden?[]:scene.focus?.length?scene.focus:m.selected?[m.selected.id]:[]
  const focus=new Set(focused)
  const hot=new Set<string>(focus)
  for(const b of m.bonds)if(focus.has(b.id)||focus.has(b.from)||focus.has(b.to)){
    hot.add(b.id);hot.add(b.from);hot.add(b.to)
  }
  const dim=(id:string)=>!focus.size||hot.has(id)?1:.49
  const fresh=(prefix:string)=>{
    let i=1
    while(scene.parts.some(p=>p.id===prefix+i))i++
    return prefix+i
  }
  function update(change:Omit<Revise,'type'|'target'>,id:string) {
    if(!canEdit)return
    const parts=scene.parts.filter(p=>!change.drop?.includes(p.id))
      .map(p=>({...p,...change.set?.find(x=>x.id===p.id)}))
    parts.push(...(change.add??[]))
    try{
      const end=molecule({...scene,parts}).end
      setActive(id);warn('');connect(undefined)
      edit?.({...change,at:end,focus:[id]})
    }catch(error){warn(error instanceof Error?error.message:String(error))}
  }
  function addBond(from:string,to:string) {
    const id=fresh('b')
    return {id,kind:'bond',from,to,order:1}
  }
  function select(id:string) {
    if(suppressClick.current){suppressClick.current=false;return}
    if(canEdit&&connecting&&m.indexed.has(id)){
      const from=connecting
      connect(undefined)
      if(from===id)return
      const link=addBond(from,id)
      update({add:[link]},link.id)
      return
    }
    setActive(id);warn('');pick?.(id)
  }
  function attach(a:Atom) {
    const id=fresh('a')
    const addition:Part={id,kind:'atom',symbol:newAtom}
    update({add:[addition,addBond(a.id,id)]},id)
  }
  function resize(id:string,pos:Point) {
    const x=clamp((pos.x-padding)*100/(w-2*padding)),y=clamp((pos.y-padding)*100/(h-2*padding))
    const target={x:padding+x*(w-2*padding)/100,y:padding+y*(h-2*padding)/100}
    if([...base].some(([key,p])=>key!==id&&dist(p,target)<radius*2.15)){
      warn(zh?'原子靠得太近，换个位置。':'The atoms would overlap. Move a little farther away.')
      return
    }
    update({set:[{id,x,y}]},id)
  }
  function svgPoint(e:PointerEvent<SVGGElement>) {
    const matrix=e.currentTarget.ownerSVGElement?.getScreenCTM()
    if(!matrix)return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
    return {x:p.x,y:p.y}
  }
  function begin(e:PointerEvent<SVGGElement>,id:string){
    suppressClick.current=false
    if(!canEdit||connecting||e.button!==0||!e.isPrimary)return
    const start=svgPoint(e),center=points.get(id)!
    if(!start)return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={pointerId:e.pointerId,id,start,offset:{x:center.x-start.x,y:center.y-start.y}}
  }
  function dragTo(e:PointerEvent<SVGGElement>) {
    const d=drag.current
    if(!d||d.pointerId!==e.pointerId)return
    const p=svgPoint(e)
    if(!p||dist(p,d.start)<3&&!suppressClick.current)return
    suppressClick.current=true
    const where={x:Math.max(padding,Math.min(w-padding,p.x+d.offset.x)),y:Math.max(padding,Math.min(h-padding,p.y+d.offset.y))}
    move({id:d.id,where})
    return where
  }
  function finish(e:PointerEvent<SVGGElement>,save:boolean) {
    const d=drag.current
    if(!d||d.pointerId!==e.pointerId)return
    const target=save&&dragTo(e)
    drag.current=undefined
    move(undefined)
    if(target)resize(d.id,target)
    if(!save)suppressClick.current=false
  }
  function key(e:KeyboardEvent<SVGGElement>,id:string) {
    suppressClick.current=false
    if(e.key==='Enter'||e.key===' '){e.preventDefault();select(id);return}
    if(!canEdit||!e.key.startsWith('Arrow'))return
    e.preventDefault();e.stopPropagation()
    const p=points.get(id)!,x=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,y=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
    resize(id,{x:p.x+x*8,y:p.y+y*8})
  }
  const base=new Map(points)
  if(moving)points.set(moving.id,moving.where)
  function link(b:Bond) {
    const a=m.indexed.get(b.from)!,c=m.indexed.get(b.to)!
    const p=points.get(b.from)!,q=points.get(b.to)!,theta=angle(p,q)
    const left=polar(p,theta,r(a)-2),right=polar(q,theta+Math.PI,r(c)-2)
    const tone=focus.has(b.id)||focus.has(b.from)||focus.has(b.to)?'var(--m-blue)':'var(--m-ink)'
    return <g key={b.id} data-chalk-id={b.id} opacity={dim(b.id)}
      aria-label={b.id+' '+atomName(a)+stick(b.order)+atomName(c)}
      {...clickKey(()=>select(b.id))}>
      <line x1={left.x} y1={left.y} x2={right.x} y2={right.y} stroke="transparent" strokeWidth={22}/>
      {Array.from({length:b.order},(_,i)=>{
        const d=(i-(b.order-1)/2)*5
        const s=polar(left,theta+Math.PI/2,d),t=polar(right,theta+Math.PI/2,d)
        return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
          stroke={tone} strokeWidth={focus.has(b.id)?3.4:2.5} strokeLinecap="round"/>
      })}
    </g>
  }
  function dot(a:Atom) {
    const p=points.get(a.id)!,name=atomName(a),ink=colour(a.symbol),rad=r(a)
    const showPairs=!hidden&&m.at>0&&a.filled&&a.nonbond>0
    return <g key={a.id} transform={'translate('+p.x+' '+p.y+')'} role="button" tabIndex={0}
      aria-label={a.id+' · '+name+(showPairs?' · '+(zh?'孤对 ':'lone pairs ')+a.nonbond/2:'')} data-chalk-id={a.id}
      opacity={dim(a.id)} style={{touchAction:canEdit?'none':'auto',cursor:canEdit?'grab':'pointer'}}
      onClick={()=>select(a.id)} onKeyDown={e=>key(e,a.id)}
      onPointerDown={e=>begin(e,a.id)} onPointerMove={dragTo} onPointerUp={e=>finish(e,true)}
      onPointerCancel={e=>finish(e,false)} onLostPointerCapture={e=>finish(e,false)}>
      <circle r={Math.max(rad+4,18)} fill="transparent"/>
      {focus.has(a.id)&&<circle r={rad+4} fill="none" stroke="var(--m-blue)" strokeDasharray="3 4" strokeWidth="1.8"/>}
      <circle r={rad} fill="var(--m-bg)" stroke={ink} strokeWidth={a.symbol==='H'?1.4:2}/>
      <circle r={rad-1} fill={ink} opacity={a.symbol==='H'?.035:.09}/>
      <text textAnchor="middle" dy=".35em" fill={a.symbol==='H'?'var(--m-ink)':ink} fontWeight={620}
        fontSize={Math.max(12,Math.min(20,1.5*rad/(name.length*.61)))}>{name}</text>
      {showPairs&&dots(a,points).map((dir,i)=><g key={i} transform={'rotate('+(dir*180/Math.PI)+')'}>
        {[-3,3].map(d=><circle key={d} cx={rad+8} cy={d} r="2.1" fill={ink}/>)}
      </g>)}
    </g>
  }
  const formulas=m.components.map(c=>c.formula)
  const summary=!hidden&&m.at>0
  return <>
    <div ref={root} className="mm-scroll" tabIndex={w>width?0:undefined}>
      <svg style={{touchAction:canEdit?'none':'pan-x pan-y'}} width={w} height={h} viewBox={'0 0 '+w+' '+h} role="group" aria-label={zh?'分子连接示意':'Bond connectivity'}>
        {m.bonds.map(link)}
        {m.atoms.map(dot)}
        {!hidden&&m.components.length>1&&labels.map(({x,y},i)=><text key={i} x={x} y={y} textAnchor="middle"
          fill="var(--m-dim)" fontSize={15}>{formulas[i]}{summary?' · '+(zh?'价电子 ':'valence ')+m.components[i]!.electrons:''}</text>)}
      </svg>
    </div>
    {w>width&&canEdit&&<input aria-label={zh?'左右移动结构图':'Pan the structural diagram'} type="range" defaultValue={0} min={0} max={Math.ceil(w-width)} style={{width:'100%'}} onChange={e=>{if(root.current)root.current.scrollLeft=Number(e.currentTarget.value)}}/>}
    {!hidden&&<div className="mat-strip">
      {formulas.length===1&&<strong>{formulas[0]}</strong>}
      {summary&&m.selected&&<span>{m.selected.symbol} · {zh?'周围电子':'Shell count'} <strong>{m.selected.shell}</strong></span>}
    </div>}
    <div className="mat-note">{zh?'连接示意，键长和角度不按比例。':'Connectivity only. Bond lengths and angles are schematic.'}
      {summary&&m.missing.length>0&&(zh?' 尚有原子未满足 2/8 电子规则。':' Some atoms have incomplete shells.')}</div>
    {canEdit&&<div className="mat-editor">
      {atom&&<>
        <strong>{atomName(atom)}</strong>
        <label>{zh?'形式电荷':'Formal charge'}
          <Scalar key={atom.id} label={zh?'形式电荷':'Formal charge'} zh={zh} value={atom.charge} min={-4} max={4}
            change={charge=>update({set:[{id:atom.id,charge}]},atom.id)}/>
        </label>
        <label><select aria-label={zh?'选择原子':'Atom to add'} value={newAtom} onChange={e=>choose(e.currentTarget.value)}>
          {allowedAtoms.map(x=><option key={x}>{x}</option>)}
        </select>
        <button type="button" className="mat-btn" onClick={()=>attach(atom)}>{zh?'接上':'Attach'}</button></label>
        <button type="button" className="mat-btn" aria-pressed={!!connecting}
          onClick={()=>connect(connecting?undefined:atom.id)}>{connecting?(zh?'取消连键':'Cancel'):(zh?'连另一原子':'Connect atoms')}</button>
        {m.atoms.length>1&&<button type="button" onClick={()=>update({drop:[atom.id,...atom.links.map(l=>l.id)]},m.atoms.find(a=>a.id!==atom.id)!.id)}>
          {zh?'移去原子':'Remove atom'}</button>}
      </>}
      {bond&&<>
        <strong>{m.indexed.get(bond.from)!.symbol+stick(bond.order)+m.indexed.get(bond.to)!.symbol}</strong>
        {[1,2,3].map(order=><button type="button" key={order} aria-pressed={bond.order===order}
          onClick={()=>update({set:[{id:bond.id,order}]},bond.id)}>
          {(zh?['单键','双键','三键']:['Single','Double','Triple'])[order-1]}
        </button>)}
        <button type="button" onClick={()=>update({drop:[bond.id]},bond.from)}>{zh?'拆开':'Disconnect'}</button>
      </>}
      <small>{connecting?(zh?'点另一个原子连单键。':'Select the other atom to form a single bond.')
        :(zh?'拖原子或用方向键移动，点键改键级。':'Drag atoms or use arrow keys. Select a bond to change its order.')}</small>
    </div>}
    {error&&canEdit&&<div role="status" className="mm-error">{error}</div>}
  </>
}

export const structureStyle=`
.dt2-matter .mm-scroll{overflow-x:auto;overflow-y:hidden;max-width:100%;scrollbar-width:thin;overscroll-behavior:contain}
.dt2-matter .mm-scroll svg{max-width:none;display:block;overflow:hidden;touch-action:pan-x pan-y;user-select:none}
.dt2-matter .mm-scroll g[role="button"]{cursor:pointer}
.dt2-matter .mm-scroll g[role="button"]:focus-visible{outline:2px solid var(--m-blue)}
.dt2-matter .mm-error{color:var(--m-hot);font-size:13px;text-align:center;padding:6px}
`
