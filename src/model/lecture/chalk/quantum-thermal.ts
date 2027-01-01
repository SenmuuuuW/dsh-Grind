import type { Chalk, Part, Study } from './types.js'
import { checkParts, energy, fmt, frame, invalid, limit, pair, percent, thermalLabel, units, word } from './quantum-base.js'

export interface Level { id:string; energy:number; g:number }
export interface Population extends Level { p:number; single:number; weight:number; logP:number }
export interface Ensemble {
  temperature:number
  levels:Population[]
  mean:number
  variance:number
  /** In units of k_B. */
  heat:number
  entropy:number
  /** Z is sensitive to the zero of energy. The reduced sum is always evaluated from the lowest energy. */
  shift:number
  reducedZ:number
  logZ:number
}
export interface Thermal extends Ensemble {
  kind:'thermal'
  bath:Part
  unit:string
  at:number
  end:number
  from:number
  to:number
  selected:Population
  sample:(index:number)=>Ensemble
}
/** Canonical probabilities for a single finite spectrum. No assumption of independent identical particles. */
export function equilibrium(levels:Level[],factor:number,T:number):Ensemble{
  const shift=Math.min(...levels.map(l=>l.energy))
  const gap=levels.map(l=>l.energy-shift)
  const x=gap.map(v=>v===0?0:T===0?Infinity:v*factor/T)
  const logWeight=x.map((v,i)=>Math.log(levels[i]!.g)-v)
  const weights=logWeight.map((w,i)=>x[i]===0?levels[i]!.g:Math.exp(w))
  const reducedZ=weights.reduce((s,w)=>s+w,0),lnReduced=Math.log(reducedZ)
  const logZ=T===0?shift===0?lnReduced:shift>0?-Infinity:Infinity:lnReduced-shift*factor/T
  const rows=levels.map((l,i)=>{
    const weight=weights[i]!,p=weight/reducedZ
    return {...l,weight,p,single:p/l.g,logP:logWeight[i]!-lnReduced}
  })
  const offset=rows.reduce((s,l,i)=>s+gap[i]!*l.p,0)
  const mean=shift+offset
  let variance=0,heat=0,entropy=0
  const meanX=rows.reduce((s,l,i)=>l.p?s+l.p*x[i]!:s,0)
  for(const [i,l] of rows.entries()){
    if(l.p===0)continue
    variance+=l.p*(gap[i]!-offset)**2
    heat+=l.p*(x[i]!-meanX)**2
    entropy+=l.p*(Math.log(l.g)-l.logP)
  }
  return {levels:rows,temperature:T,mean,variance,heat,entropy,logZ,shift,reducedZ}
}
export function thermal(scene:Chalk):Thermal{
  checkParts(scene,{bath:'temperature from steps unit',level:'energy g'})
  const baths=scene.parts.filter(p=>p.kind==='bath')
  if(baths.length!==1)invalid('请给一个热浴 bath / one bath required')
  const bath=baths[0]!,unit=word(bath,'unit',[...units.keys()])
  const levels=scene.parts.filter(p=>p.kind==='level').map(p=>({
    id:p.id,energy:limit(p,'energy',-1e12,1e12),g:limit(p,'g',1,1e9,1,true),
  }))
  if(!levels.length||levels.length>16)invalid('每次放 1–16 个能级 / use 1–16 levels')
  const to=limit(bath,'temperature',0,1e12),from=limit(bath,'from',0,1e12,0)
  const end=limit(bath,'steps',1,240,to===from?1:101,true)-1
  if((from>0&&from<1e-12)||(to>0&&to<1e-12))invalid('正温度需 ≥ 10⁻¹²，零温可用 0 / positive temperature too small')
  if(end===0&&from!==to&&bath.from!==undefined)invalid('扫温至少需要两个温度点 / use at least 2 samples for a sweep')
  const at=frame(scene,end),factor=units.get(unit)!
  const sample=(i:number)=>equilibrium(levels,factor,i===end?to:i===0?from:from+(to-from)*(i/end))
  const row=sample(at)
  const selected=row.levels.find(l=>l.id===scene.focus?.[0])??
    row.levels.reduce((a,b)=>a.energy>b.energy?a:b)
  return {...row,kind:'thermal',unit,bath,at,end,from,to,selected,sample}
}
export function partition(t:Ensemble){
  if(t.logZ===Infinity)return 'Z → ∞'
  if(t.logZ===-Infinity)return 'Z → 0'
  if(Math.abs(t.logZ)>70)return `ln Z = ${fmt(t.logZ,7)}`
  return `Z = ${fmt(Math.exp(t.logZ),7)}`
}
export function chance(t:Ensemble,l:Population,one=false){
  const partial=t.temperature>0&&(t.levels.length>1||one&&l.g>1)
  return percent(one?l.single:l.p,2,partial)
}
export function thermalStudy(s:Chalk,t:Thermal,zh:boolean):Study{
  const z=pair(zh),l=t.selected
  const facts=[thermalLabel(t.unit,t.temperature),partition(t),energy(t.mean,t.unit,true),
    `C/${t.unit.endsWith('/mol')?'R':'k_B'} = ${fmt(t.heat,8)} · S/${t.unit.endsWith('/mol')?'R':'k_B'} = ${fmt(t.entropy,8)}`,
    ...t.levels.map(r=>`${r.id} · ${energy(r.energy,t.unit)} · g=${r.g} · ${z('整层','level')} ${chance(t,r)} · ${z('单态','one state')} ${chance(t,r,true)}`)]
  const caption=t.temperature===0?
    z('这里取 T → 0⁺。最低能量上所有微观态等可能，更高能量的占据趋于 0。',
      'At the positive-temperature limit T → 0⁺ only minimum-energy states remain, equally likely.'):
    l.g>1?z(`${l.id} 上有 ${l.g} 个等能态。每个占 ${chance(t,l,true)}，整层合起来占 ${chance(t,l)}。`,
      `${l.id} has ${l.g} degenerate states. Each gets ${chance(t,l,true)}, together ${chance(t,l)}.`):
    z(`${l.id} 只有一个态。横条给出它在全部状态中占的比例。`,
      `${l.id} has one state. Its bar shows its share of the entire ensemble.`)
  return {facts,caption,end:t.end,prediction:s.guess||s.track?{
    label:z(`${l.id} 整层的占据概率`,`Total probability of ${l.id}`),unit:'%',value:l.p*100,
  }:undefined}
}
