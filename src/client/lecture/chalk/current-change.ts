import { metric,ohmic } from '../../../model/lecture/chalk/circuit-net.js'
import { solve } from '../../../model/lecture/chalk/circuit-solve.js'
import type { Result } from '../../../model/lecture/chalk/circuit-solve.js'
import type { Chalk } from '../../../model/lecture/chalk/types.js'
export { loadQuestion,loadAnswer } from '../../../model/lecture/chalk/circuit-answer-load.js'
export { questionSplit,switchQuestion,switchedAnswer } from '../../../model/lecture/chalk/circuit-answer-switch.js'

// "Total" is unambiguous only for a passive load with one source.
export function singleSupply(s:Result) {
  const active=s.net.edges.filter(p=>!ohmic(p)&&!['wire','switch','ammeter','voltmeter','diode'].includes(p.kind))
  if(active.length===1&&active[0]!.kind==='source')return active[0]!
}

/** On a phone only one circuit is visible. Keep the same branch in view even
 * when the teacher switches the target quantity between the two conditions. */
export function currentChange(before:Chalk,after:Chalk,zh:boolean) {
  if(after.domain!=='circuit'||before.domain!=='circuit'||!after.focus?.length||after.focus.length>2)return
  const left=solve(before),right=solve(after)
  const a=singleSupply(left),b=singleSupply(right)
  if(!a||!b||a.id!==b.id||right.net.quantity!=='current')return
  const parts:string[]=[]
  for(const id of after.focus) {
    const p=left.net.edges.find(e=>e.id===id),q=right.net.edges.find(e=>e.id===id)
    if(!p||!q||p.kind!==q.kind||(!ohmic(p)&&id!==a.id))return
    const source=id===b.id
    const name=source?(zh?'干路':'Total'):id
    const value=(s:Result)=>source?-s.branch.get(id)!.i:Math.abs(s.branch.get(id)!.i)
    const x=value(left),y=value(right)
    if(Math.abs(x-y)<=1e-10*Math.max(Math.abs(x),Math.abs(y))){
      parts.push(name+(zh?' 电流不变':' unchanged'))
      continue
    }
    const [u,unit]=metric(x,'A',7).split(' '),v=metric(y,'A',7)
    if(v===metric(x,'A',7))return
    parts.push(name+' '+(v.endsWith(' '+unit)?u:metric(x,'A',7))+' → '+v)
  }
  return parts.join(' · ')
}

/** A single bank of resistors in a series chain. Never infer that a local
 * parallel pair carries the full supply current solely from its endpoints. */
export function splitLoad(s:Result) {
  const src=singleSupply(s)
  const edges=s.net.edges.filter(p=>p!==src)
  if(!src||!edges.every(e=>e.kind==='resistor'))return
  const groups=new Map<string,typeof edges>()
  for(const p of edges){
    const key=JSON.stringify([p.a,p.b].sort())
    groups.set(key,[...(groups.get(key)??[]),p])
  }
  const forks=[...groups.values()].filter(v=>v.length>=2)
  const pair=forks[0]
  if(!pair||forks.length!==1)return
  const value=(id:string)=>Math.abs(s.branch.get(id)!.i)
  const total=value(src.id)
  const equal=(n:number)=>Math.abs(n-total)<=1e-8*total
  if(!(total>0)||!equal(pair.reduce((v,p)=>v+value(p.id),0))||
     edges.some(e=>!pair.includes(e)&&!equal(value(e.id))))return
  return {src,branches:pair.map(p=>p.id),total}
}

export function totalMentioned(scene:Chalk,spoken:string) {
  if(scene.domain!=='circuit'||scene.guess)return false
  const fork=splitLoad(solve(scene))
  if(!fork)return false
  return spoken.split(/(?<=[。！？!?;\n])/u).some(line=>{
    const t=line.replace(/[$\\,\s]/g,'')
    if(/(?:[？?]|吗|是否|如果|假如|是不是|猜|suppose|whatif|mightbe|couldbe)/i.test(t))return false
    const current='(\\d+(?:\\.\\d+)?)(毫安|安培?|mA|A)'
    const m=t.match(new RegExp('(?:总电流|干路(?:上)?(?:的)?电流|totalcurrent)(?:为|是|=|is|有)?'+current,'i'))??
      t.match(new RegExp('(?<![.\\d+−-])'+current+'(?:的)?(?:电流)?(?:全部)?(?:从电源|到[了达]?(?:岔|分|节|结)|流到岔)'))
    return !!m&&Math.abs(Number(m[1])*(/^(?:mA|毫安)$/i.test(m[2]!)?.001:1)-fork.total)<1e-8*fork.total
  })
}
