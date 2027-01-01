import { mag, neg, plus, scaled, same, zero, type C } from './phasor-complex.js'
import { frequencyMin, frequencyMax, open, conductor, type Setup, type Edge, type Route } from './phasor-net.js'
import { branchAt, inputRatio, response, type Point } from './phasor-solve.js'

interface Term { e:Edge; sign:1|-1; v:C; start:C; end:C }
export interface Balance {
  kind:'KVL'|'KCL'
  along:string[]
  unit:'V'|'A'
  terms:Term[]
  result:C
  rhs:Edge
}
function through(net:Setup,via:Edge){
  if(via===net.source||net.path.some(a=>a.e===via))return net.path
  if(open(via))return []
  // For a bridge, prefer a simple source-to-return path containing the selected edge.
  const connected=net.edges.filter(e=>e!==net.source&&!open(e))
  let budget=3000
  function dfs(node:string,seen:Set<string>,used:boolean):Route[]|undefined{
    if(--budget<0)return
    if(node===net.low)return used?[]:undefined
    seen.add(node)
    for(const e of connected){
      if(e.a!==node&&e.b!==node)continue
      const next=e.a===node?e.b:e.a
      if(seen.has(next))continue
      const rest=dfs(next,seen,used||e===via)
      if(rest)return [{e,sign:e.a===node?1:-1},...rest]
    }
    seen.delete(node)
  }
  return dfs(net.high,new Set(),false)??[]
}
export function balance(net:Setup,state:Point,selected:Edge,prefer?:'KCL'|'KVL'):Balance{
  const chosen=prefer??(net.shape==='parallel'?'KCL':'KVL')
  const path=chosen==='KVL'?through(net,selected):[]
  const loop=path.length>0
  const useSource=loop||selected===net.source||selected.a===net.high||selected.b===net.high
  const rhs=useSource?net.source:selected
  const node=useSource?net.high:rhs.b
  const result=loop?state.output.v:branchAt(net,state,rhs).i
  const along=loop?[net.high,...path.map(r=>r.sign>0?r.e.b:r.e.a)]:[node]
  const pieces:Route[]=loop?path:net.edges.filter(e=>e!==rhs&&(e.a===node||e.b===node)).map(e=>({e,sign:e.a===node?1:-1}))
  let end=zero
  const terms=pieces.map(({e,sign})=>{
    const branch=state.branch.get(e.id)!,v=scaled(loop?branch.v:branch.i,sign)
    const start=end
    end=plus(end,v)
    return {e,sign,v,start,end}
  })
  return {kind:loop?'KVL':'KCL',unit:loop?'V':'A',result,terms,rhs,along}
}
export interface Dot { hz:number; value:number|undefined }
export type Span=readonly [number,number]
export type Quantity='V'|'A'|'Ω'
export interface Sweep {
  points:Dot[]
  span:Span
  quantity:Quantity
  anchor:number|undefined
  /** Where an exact pole or a high-Q peak can be proved from a series/parallel reduction. */
  marks:number[]
}
export function range(net:Setup):Span{
  const c=net.clock
  if(typeof c.from==='number'&&typeof c.to==='number'&&net.hz>=c.from&&net.hz<=c.to)return [c.from,c.to]
  const center=net.resonance?.hz??net.cutoff??net.hz
  const band=net.resonance?.band
  const lo=Math.min(band?.[0]??center,net.hz)
  const hi=Math.max(band?.[1]??center,net.hz)
  return [Math.max(frequencyMin,lo/10),Math.min(frequencyMax,hi*10)]
}
export const fraction=(span:Span,f:number)=>Math.log(f/span[0])/Math.log(span[1]/span[0])
export function frequencyAt(span:Span,fraction:number){
  return fraction<=0?span[0]:fraction>=1?span[1]:span[0]*(span[1]/span[0])**fraction
}
export function sweepKind(net:Setup,selected:Edge):Quantity{
  if(net.source.kind==='port'&&(!net.cutoff||selected===net.source))return 'Ω'
  if(selected===net.source)return selected.kind==='current'?'V':'A'
  if(conductor(selected))return 'A'
  if(open(selected))return 'V'
  return net.shape==='parallel'&&net.source.kind==='source'?'A':'V'
}
export function valueAt(net:Setup,hz:number,selected:Edge,quantity:Quantity){
  const r=response(net,hz)
  if('problem' in r)return
  if(quantity==='Ω'){
    const z=inputRatio(net,r)
    return !z||z==='open'?undefined:mag(z)
  }
  const branch=branchAt(net,r,selected)
  return mag(quantity==='V'?branch.v:branch.i)
}
/** Log-frequency samples include *actual* excitation, resonance and available half-power marks.
 * Unknown intervening extrema are not labelled as analytic. */
export function sweep(net:Setup,selected:Edge,span=range(net)):Sweep{
  const res=net.resonance
  const [lo,hi]=span
  const marks=(res?[res.hz,...res.band??[]]:net.cutoff?[net.cutoff]:[]).filter(hz=>hz>=lo&&hz<=hi)
  const quantity=sweepKind(net,selected)
  const hz=Array.from({length:97},(_,i)=>frequencyAt(span,i/96))
    .filter(f=>!marks.some(mark=>same(f,mark,1e-12))&&!same(f,net.hz,1e-12))
  if(res?.band){
    const width=res.band[1]-res.band[0]
    // Even a passband narrower than a nominal plot pixel gets a real peak and real flanks.
    for(let i=-10;i<=10;i++){
      const f=res.hz+width*i/8
      if(f>lo&&f<hi)hz.push(f)
    }
  }
  const list=Array.from(new Set([...hz,...marks,net.hz])).sort((a,b)=>a-b)
  const points=list.map(f=>({hz:f,value:valueAt(net,f,selected,quantity)}))
  return {points,span,quantity,marks,anchor:points.find(p=>p.hz===net.hz)?.value}
}
/** Positive direction as drawn on the selected *element*. Sources display delivered quantities. */
export function oriented(net:Setup,e:Edge,i:C):C{
  return e===net.source&&e.kind!=='current'?neg(i):i
}
