import type { Chalk } from './types.js'
import { assemble } from './exchange-input.js'
import { longRun } from './exchange-limit.js'
import { denominator, eq, fail, integers, value, type Fraction } from './exchange-number.js'

function row(n:bigint[],d:bigint) {return n.map(x=>({n:x,d}))}
/** All amounts for a period are read from the old row. No state can re-export a new arrival. */
export function advance(initial:Fraction[],w:bigint[][],d:bigint,steps:number){
  let den=denominator(initial,'初值')
  let amounts=integers(initial,den)
  const history=[row(amounts,den)]
  for(let k=0;k<steps;k++) {
    const next=amounts.map((_,j)=>amounts.reduce((sum,qty,i)=>sum+qty*w[i]![j]!,0n))
    den*=d
    amounts=next
    history.push(row(amounts,den))
  }
  return history
}
export function compute(scene:Chalk){
  const cfg=assemble(scene)
  const {initial,onlySteady,steps,w,d,states}=cfg
  const result=longRun(w,d,initial)
  const history=initial?advance(initial,w,d,steps):[result.mean]
  const end=onlySteady?1:2*steps
  const finish=history.at(-1)!
  const maximum=finish.reduce((s,q)=>q.n*s.d>s.n*q.d?q:s)
  const leaders=states.filter(p=>eq(finish[p.index]!,maximum))
  return {...cfg,result,history,finish,end,leaders}
}
export type Schedule=ReturnType<typeof compute>
export type Phase='inputs'|'depart'|'arrive'|'balance'
export function frame(a:Schedule,at=a.end,group=0){
  if(!Number.isInteger(at)||at<0||at>a.end)fail('时刻已经超出这张图。Use a frame from 0 to '+a.end+'.')
  const phase:Phase=at===0?'inputs':a.onlySteady?'balance':at%2?'depart':'arrive'
  const before=a.onlySteady?0:Math.max(0,Math.ceil(at/2)-1)
  const after=a.onlySteady?0:Math.ceil(at/2)
  const shown=a.onlySteady?0:Math.floor(at/2)
  const stationary=a.result.groups[group]?.stationary
  if(a.onlySteady&&!stationary)fail('无此平稳分布。Unknown stationary group.')
  const src=a.onlySteady?stationary!:a.history[before]!,dst=a.onlySteady?stationary!:a.history[after]!
  const cells=src.map((q,i)=>a.w[i]!.map(n=>({n:q.n*n,d:q.d*a.d})))
  return {at,phase,before,after,shown,src,dst,cells}
}
export type Frame=ReturnType<typeof frame>
export const share=(q:Fraction,total:Fraction)=>value({n:q.n*total.d,d:q.d*total.n})
export const moved=(a:Schedule,f:Frame,i:number)=>({
  kept:f.cells[i]![i]!,
  sent:{n:f.src[i]!.n*(a.d-a.w[i]![i]!),d:f.src[i]!.d*a.d},
  received:{n:f.dst[i]!.n*f.cells[i]![i]!.d-f.cells[i]![i]!.n*f.dst[i]!.d,d:f.dst[i]!.d*f.cells[i]![i]!.d},
})
