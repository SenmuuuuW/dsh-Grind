import type { Chalk } from './types.js'
import { read, timeAt, type Field, type Source } from './wave-field.js'
import { match, signed, tau, unitVector, wrap, zeroRoundoff } from './wave-units.js'

export interface Contribution {
  source:Source
  /** In turns. The vector's vertical projection is the displacement. */
  turn:number
  u:number
  y:number
  rate:number
}
export interface Sample {
  x:number
  t:number
  y:number
  u:number
  rate:number
  size:number
  waves:Contribution[]
}
export interface Pattern {
  kind:'standing'|'partial'|'cancelled'|'travel'|'constant'|'beats'|'sum'
  /** Stable envelope of opposite equal-frequency components, not the instantaneous displacement. */
  envelope?:{high:number;low:number;peak:number;node:number;spacing:number}|undefined
  /** Difference frequency is always well defined for the two supplied positive frequencies. */
  beats?:{hz:number;period:number;high:number;low:number;slow:boolean;delta:number;phase:number}|undefined
}
export interface Frame {field:Field;reading:Sample;pattern:Pattern}

export function turnAt(w:Source,x:number,t:number){
  const spatial=w.sign?w.sign*((x-w.origin)/w.wavelength%1):0
  return signed(t*w.hz%1-spatial+w.base)
}
export function sample(n:Field,x=n.point.x,t=timeAt(n)):Sample{
  let vertical=0,horizontal=0,rate=0,ceiling=0
  const ref=n.sources[0]!,initial=turnAt(ref,x,0),carrier=turnAt(ref,x,t)
  const waves=n.sources.map(source=>{
    // Subtract nearby frequencies before multiplying by t. At a slow beat minimum,
    // subtracting two already-rounded carrier phases would create a spurious residual.
    const difference=source.hz-ref.hz
    const turn=source===ref?carrier:Math.abs(difference)<=ref.hz/2?
      signed(carrier+(t*difference)%1+(turnAt(source,x,0)-initial)):turnAt(source,x,t)
    const dir=unitVector(turn)
    const u=source.amplitude*dir.u,y=source.amplitude*dir.v,slope=tau*source.hz*u
    horizontal+=u
    vertical+=y
    rate+=slope
    ceiling+=tau*source.hz*source.amplitude
    return {source,turn,u,y,rate:slope}
  })
  const y=zeroRoundoff(vertical,n.bound),u=zeroRoundoff(horizontal,n.bound)
  const size=Math.hypot(y,u)
  if(size<n.bound*1e-7&&n.sources.length>1){
    const pattern=inspect(n)
    // A stationary node is a physical constraint, not an arbitrary small-value cutoff.
    // Keep an actual residual when the amplitudes or frequencies do not match.
    if(pattern.kind==='cancelled')return {x,t,y:0,u:0,rate:0,size:0,waves}
    if(pattern.kind==='standing'&&pattern.envelope){
      const cycles=(x-pattern.envelope.node)/pattern.envelope.spacing
      if(Math.abs(signed(cycles))<=16*Number.EPSILON*Math.max(1,Math.abs(cycles)))
        return {x,t,y:0,u:0,rate:0,size:0,waves}
    }
  }
  return {x,t,y,u,rate:zeroRoundoff(rate,ceiling),size,waves}
}
/** Harmonic analysis is only used for exact common frequencies and wavelengths.
 * For directional sums R and L the envelope is |R exp(-ikx) + L exp(+ikx)|.
 * A zero at one instant neither proves a node nor changes these positions. */
export function inspect(n:Field):Pattern{
  const live=n.sources.filter(w=>w.amplitude>0)
  if(!live.length)return {kind:'cancelled'}
  const first=live[0]!
  if(!live.every(w=>w.hz===first.hz)){
    if(live.length!==2)return {kind:'sum'}
    const [a,b]=[first,live[1]!]
    const delta=b.hz-a.hz,hz=Math.abs(delta)
    const phase=signed(turnAt(b,n.point.x,0)-turnAt(a,n.point.x,0))
    return {kind:'beats',beats:{hz,delta,period:1/hz,phase,high:a.amplitude+b.amplitude,
      low:Math.abs(a.amplitude-b.amplitude),slow:hz<=Math.min(a.hz,b.hz)/4}}
  }
  if(!live.every(w=>match(first.wavelength,w.wavelength,4*Number.EPSILON)))return {kind:'constant'}
  const R={u:0,v:0},L={u:0,v:0}
  for(const w of live){
    const v=w.sign===-1?L:R
    const a=unitVector(turnAt(w,0,0))
    v.u+=w.amplitude*a.u
    v.v+=w.amplitude*a.v
  }
  const right=zeroRoundoff(Math.hypot(R.u,R.v),n.bound),left=zeroRoundoff(Math.hypot(L.u,L.v),n.bound)
  if(!right&&!left)return {kind:'cancelled'}
  if(n.local)return {kind:'constant'}
  if(!right||!left)return {kind:'travel'}
  const spacing=first.wavelength/2
  const peak=wrap((Math.atan2(R.v,R.u)-Math.atan2(L.v,L.u))/tau)*spacing
  const node=wrap(peak/spacing+.5)*spacing
  const low=zeroRoundoff(Math.abs(right-left),right+left)
  return {kind:low?'partial':'standing',envelope:{low,high:right+left,spacing,peak,node}}
}
export function extrema(from:number,to:number,base:number,spacing:number){
  const marks:number[]=[]
  const delta=spacing*1e-10
  const start=Math.ceil((from-base-delta)/spacing)
  const end=Math.floor((to-base+delta)/spacing)
  for(let j=start;j<=end&&marks.length<32;j++){
    const a=base+spacing*j
    marks.push(Math.abs(a)<=delta*.0001?0:a)
  }
  return marks
}
export function peaks(n:Field,w:Source,t=timeAt(n)){
  if(!w.sign||w.amplitude===0)return []
  const phase=turnAt(w,n.point.x,t)
  return extrema(n.from,n.to,n.point.x+(phase-.25)*w.sign*w.wavelength,w.wavelength)
}
export function envelopeAt(pattern:Pattern,t:number){
  const b=pattern.beats!
  const relative=signed(b.phase+t*b.delta%1)
  const q=unitVector(relative*.5)
  return Math.hypot(b.high*q.u,b.low*q.v)
}
/** Nearest exact maximum or minimum of a beat envelope, preserving the probe's phase. */
export function beatNear(pattern:Pattern,t:number,peak:boolean){
  const b=pattern.beats!,target=peak?0:.5
  return t-signed(t*b.delta%1+b.phase-target)/b.delta
}
export function solve(scene:Chalk):Frame{
  const field=read(scene)
  return {field,reading:sample(field),pattern:inspect(field)}
}
