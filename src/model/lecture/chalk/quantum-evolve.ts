import type { Chalk } from './types.js'
import { compile, cross, dot, length, mult, sum, trig, Z, type Op, type Program, type V } from './quantum-program.js'

export type Sign=1|-1
export interface Step {
  op:Op
  before:V|null
  after:V|null
  reach:number
  surviving:number
  plus:number|null
  progress:number
}
export interface Tally {
  total:number
  lost:number
  up:number
  down:number
  outcomes:(Sign|0)[]
  lastPath:(Sign|0)[]
}
export interface Run extends Program {
  kind:'sequence'
  steps:Step[]
  state:V|null
  last:Step|undefined
  survival:number
  tally:Tally
}
/** Active rotation of a Bloch vector, with the radius (purity) unchanged. */
export function rotate(v:V,axis:V,angle:number):V{
  const [c,s]=trig(angle)
  if(c===1&&s===0)return v
  const r=sum(sum(mult(v,c),mult(cross(axis,v),s)),mult(axis,(1-c)*dot(axis,v)))
  const n=length(r)
  return n?mult(r,length(v)/n):r
}
export function transform(v:V,op:Op,progress=1):V{
  if(op.p.kind==='measure')return op.keep?mult(op.axis,op.keep):mult(op.axis,dot(v,op.axis))
  if(op.p.kind==='dephase')return sum(mult(v,op.visibility),mult(op.axis,(1-op.visibility)*dot(v,op.axis)))
  return rotate(v,op.axis,op.angle*progress)
}
/** P(+) = Tr[ρ(1+n·σ)/2]. Resolve roundoff only at parallel and antiparallel pure-state poles. */
export function chance(v:V,axis:V=Z):number{
  const projection=dot(v,axis)
  const parallel=length(cross(v,axis))<16*Number.EPSILON&&Math.abs(length(v)-1)<16*Number.EPSILON
  if(parallel)return +(projection>0)
  if(projection<-.95&&Math.abs(length(v)-1)<8*Number.EPSILON)
    return length(sum(v,axis))**2/4
  return Math.min(1,Math.max(0,(1+projection)/2))
}
export function propagate(v:V|null,survival:number,op:Op,progress=1):Step{
  const plus=v?chance(v,op.axis):null
  const p=plus===null?0:op.keep===1?plus:op.keep===-1?chance(v!,mult(op.axis,-1)):1
  const surviving=survival*p
  const after=v&&surviving?transform(v,op,progress):null
  return {op,before:v,after,progress,plus,reach:survival,surviving}
}
function measuredCount(run:Program):number{
  const n=run.at-run.stageEnd
  if(n<=0||!run.count)return 0
  if(run.count<=64||n<=8)return n
  return 8+Math.floor((n-8)*(run.count-8)/56)
}
interface Channel { up:number;down:number;keep:0|Sign }
/** Each projective result prepares ±axis for later operations. Compile that transition only once. */
function channels(run:Program):Channel[]{
  const c:Channel[]=[]
  let up=run.root,down=run.root
  for(const op of run.ops){
    if(op.p.kind==='measure'){
      c.push({up:chance(up,op.axis),down:chance(down,op.axis),keep:op.keep})
      up=op.axis
      down=mult(op.axis,-1)
    }else{
      up=transform(up,op)
      down=transform(down,op)
    }
  }
  return c
}
// Match labs/statistics.ts for replay without importing the entire lab catalog into the board.
function draws(seed:number){
  let x=seed
  const next=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return (x+.5)/4294967296}
  for(let i=0;i<16;i++)next()
  return next
}
function observe(run:Program):Tally{
  const total=measuredCount(run)
  const result:Tally={total,lost:0,up:0,down:0,outcomes:[],lastPath:[]}
  if(total===0)return result
  const random=draws(run.seed)
  const projected=channels(run)
  for(let i=0;i<total;i++){
    let sign:Sign|0=1
    for(let k=0;k<projected.length;k++){
      const c=projected[k]!,u=random()
      if(sign)sign=u<(sign===1?c.up:c.down)?1:-1
      if(i===total-1)result.lastPath.push(sign)
      // Counts are readings at the last detector, before any final postselection.
      if(k<projected.length-1&&c.keep&&sign!==c.keep)sign=0
    }
    if(!sign)result.lost++
    else if(sign===1)result.up++
    else result.down++
    result.outcomes.push(sign)
  }
  return result
}
export function runProgram(program:Program):Run{
  const steps:Step[]=[]
  let state:V|null=program.root,survival=1
  for(const op of program.ops){
    if(program.at<=op.start)break
    const progress=Math.min(1,(program.at-op.start)/(op.finish-op.start))
    const step=propagate(state,survival,op,progress)
    steps.push(step)
    state=step.after
    survival=step.surviving
  }
  return {...program,kind:'sequence',steps,state,survival,last:steps.at(-1),tally:observe(program)}
}
export function sequence(s:Chalk):Run{
  return runProgram(compile(s))
}
/** Inspect a phase shifter in situ while retaining every later component. */
export function fringe(run:Run,partId:string,degrees:number):number|null{
  let v:V|null=run.root,weight=1
  for(const op of run.ops){
    const effective=op.p.id===partId?{...op,angle:(op.p.arm==='A'?-1:1)*degrees}:op
    const step=propagate(v,weight,effective)
    if(op===run.ops.at(-1)&&op.p.kind==='measure')return step.plus
    v=step.after
    weight=step.surviving
  }
  return v?chance(v):null
}
export function recombine(step:Step){
  if(step.op.p.kind!=='splitter'||!step.before)return
  const r=Number(step.op.p.reflectance)
  const withoutPhase=(1-r)*chance(step.before)+r*chance(step.before,mult(Z,-1))
  const crossTerm=Math.sqrt(r*(1-r))*step.before[1]*(step.op.p.inverse?1:-1)
  return {withoutPhase,crossTerm,prob:withoutPhase+crossTerm}
}
