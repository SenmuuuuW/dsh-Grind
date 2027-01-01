import type {Action,Channel} from '../../../model/lecture/chalk/rig-action.js'
import {cross,dot,isCouple,length,n,sub,text} from '../../../model/lecture/chalk/rig-geo.js'
import {predictLabel,problem,reactionName} from '../../../model/lecture/chalk/rig-teach.js'
import type {Rig} from '../../../model/lecture/chalk/rig-solve.js'
import {tex} from '../../ui/tex.js'
import type {Layout} from './rig-layout.js'

const T=String.raw
const fmt=(v:number)=>n(v,5).replace(/−/g,'-').replace(/e\+?([-0-9]+)/g,'\\cdot10^{$1}')
const bracket=(v:number)=>v<0?'('+fmt(v)+')':fmt(v)
const link=(...vs:number[])=>vs.every(x=>Math.abs(Number(x.toPrecision(5))-x)<=Math.abs(x)*1e-13)?'=':T`\approx`+' '
const id=(v:string)=>{
  const plain=v.replace(/[^\p{L}0-9_-]/gu,'').slice(0,8)
  if(/^[A-Za-z][A-Za-z0-9]*$/.test(plain))return plain
  return T`\text{${plain.replace(/_/g,'\\_')}}`
}
const units=(x:string)=>T`\,\mathrm{${x}}`
const torque=(r:Rig)=>T`\,\mathrm{${r.u}}\!\cdot\!\mathrm{${r.l}}`

function source(r:Rig,a:Action){
  const name=id(r.origin.id)
  const arm=T`d_{\perp}`
  if(a.p.kind==='spring'){
    const rest=a.p.rest as number
    return T`\Delta L=${fmt(a.span!)}-${fmt(rest)}${link(a.span!,a.delta!)}${fmt(a.delta!)}${units(r.l)}`
  }
  if(a.p.kind==='weight'){
    const g=a.p.g as number,m=a.p.mass as number
    const product=T`${fmt(m)}\times ${fmt(g)}`
    return T`W=${r.un===1?product:T`\frac{${product}}{1000}`}${link(m,g,a.magnitude)}${fmt(a.magnitude)}${units(r.u)}`
  }
  if(a.start){
    const A=a.w0!,B=a.w1!
    const w=A===B?fmt(A):T`\frac{${fmt(A)}+${fmt(B)}}{2}`
    return T`F=${w}\times ${fmt(a.span!)}${link(A,B,a.span!,a.magnitude)}${fmt(a.magnitude)}${units(r.u)}`
  }
  if(isCouple(a.p))return T`M_{${name}}=${fmt(a.couple)}${torque(r)}`
  if(!a.magnitude)return T`F=0\quad M_{${name}}=0`
  const d=sub(a.a,r.origin),radius=length(d)
  if(!radius||!a.offset)return T`${arm}=0\quad M_{${name}}=0`
  const angle=Math.atan2(Math.abs(cross(d,a.force)),dot(d,a.force))*180/Math.PI
  const tail=Math.abs(angle-90)<1e-9?'':T`\sin ${fmt(angle)}^{\circ}`
  const label=T`${arm}=${fmt(radius)}${tail}`
  return label+(tail?link(angle,radius,a.offset)+fmt(a.offset):'')+units(r.l)
}
function moment(r:Rig,a:Action,narrow:boolean){
  const name=id(r.origin.id)
  const head=r.config?.magnitude?T`|M_{${name}}|`:T`M_{${name}}`
  if(r.ask==='arm')return source(r,a)
  if(r.ask==='extension'||r.ask==='force'&&a.p.kind!=='spring')return source(r,a)
  if(r.ask==='force'&&a.p.kind==='spring')return T`F=k\Delta L=${fmt(a.p.k as number)}\times ${bracket(a.delta!)}${link(a.p.k as number,a.delta!,a.signed!)}${fmt(a.signed!)}${units(r.u)}`
  if(r.ask==='sum'||r.ask==='balance'||r.ask==='reaction'&&r.loads.length>1){
    const terms=r.loads.map(x=>x.m)
    const sum=terms.map((x,i)=>(i&&x>=0?'+':'')+fmt(x)).join('')
    if(r.ask==='balance')return T`\sum F=(${fmt(r.total.f.x)},${fmt(r.total.f.y)})${units(r.u)}\quad\sum M_{${name}}=${fmt(r.total.m)}${torque(r)}`
    return T`\sum ${head}${sum.length>(narrow?11:22)?'':'='+sum}${link(...terms,r.total.m)}${fmt(r.total.m)}${torque(r)}`
  }
  if(a.p.fx!==undefined&&r.components){
    const d=sub(a.a,r.origin)
    return T`${head}=${fmt(d.x)}\cdot ${bracket(a.force.y)}-${bracket(d.y)}\cdot ${bracket(a.force.x)}${link(d.x,d.y,a.force.x,a.force.y,a.m)}${fmt(a.m)}${torque(r)}`
  }
  if(a.offset!==undefined&&a.magnitude>0){
    const sign=a.m<0&&!r.config?.magnitude?'-':''
    return T`${head}=${sign}${fmt(a.magnitude)}\times ${fmt(a.offset)}${link(a.magnitude,a.offset,a.m)}${fmt(r.config?.magnitude?Math.abs(a.m):a.m)}${torque(r)}`
  }
  return T`${head}=${fmt(a.m)}${torque(r)}`
}
function symbol(c:Channel){
  const x=id(c.a.id)
  if(c.mode==='couple')return 'M_{'+x+',R}'
  if(c.p.kind==='cable')return 'T'
  if(c.p.kind==='force'||c.p.kind==='load')return id(c.id).replace(/(\d+)$/, '_{$1}')
  return 'R_{'+x+(c.mode==='axial'?'':c.mode)+'}'
}
function moments(r:Rig,narrow:boolean){
  const parts=r.loads.filter(a=>a.m!==0).map(a=>{
    const sign=a.m>0?'+':'-'
    if(a.offset===undefined)return sign+fmt(Math.abs(a.couple))
    if(link(a.magnitude,a.offset)!=='=')return sign+fmt(Math.abs(a.m))
    return sign+fmt(a.magnitude)+T`\times `+fmt(a.offset)
  })
  const t=parts.join('')
  if(t&&t.replace(/\\times /g,'×').length<=(narrow?15:34))return t
  return r.total.m>=0?'+'+fmt(r.total.m):fmt(r.total.m)
}
function reactions(r:Rig,narrow:boolean){
  const nonzero=r.channels.filter(c=>c.r!==0)
  const head=T`\sum M_{${id(r.origin.id)}}`
  if(nonzero.length===1){
    const c=nonzero[0]!,L=c.r
    const coefficient=Math.abs(L)===1?L<0?'-':'':fmt(L)
    return T`${head}=${coefficient}${symbol(c)}${moments(r,narrow)}=0`
  }
  return T`\sum F_x=0\quad\sum F_y=0\quad ${head}=0`
}

export function MathLine({source}:{source:string}){
  // Only internally constructed operators, numerical values and whitelisted
  // letters are passed to the same KaTeX renderer used by the lecture.
  return <span className="grg-equation" dangerouslySetInnerHTML={{__html:tex(source)}}/>
}
export function Working({v,zh,hidden,invite}:{v:Layout;zh:boolean;hidden:boolean;invite?:string|undefined}){
  const {r,stage}=v,t=text(zh),a=r.selected
  if(hidden){
    if(!invite)return null
    const instruction=predictLabel(r,zh)
    return instruction===invite?null:<div className="grg-help">{instruction}</div>
  }
  if(!stage)return null
  const balance=stage===3
  const warning=stage===3&&!r.solution.answers.length?problem(r,zh):''
  const math=balance?reactions(r,v.narrow):a?stage===1?source(r,a):moment(r,a,v.narrow):''
  const formula=!!math
  const result=balance&&r.solution.answers.length>0
  const selected=balance?r.result:undefined
  const others=r.solution.answers.filter(x=>x!==selected&&(x.value===0||v.narrow&&x.channel.p.kind==='pin'&&selected?.channel.p.kind==='cable'))
  return <>
    {warning?<div role="note" className="grg-notice">{
      r.solution.status==='lift'||r.solution.status==='slack'?t('约束方向不允许 · 当前姿态无法静止','Incompatible reaction · no static equilibrium'):
      r.solution.status==='inconsistent'?t('合力与力矩无法同时平衡','Force and moment cannot both balance'):warning
    }</div>:
      <div className="grg-working">
        {formula&&<MathLine source={math}/>}
        {result&&selected&&selected.value===0&&<strong data-chalk-id={selected.channel.id}>{reactionName(selected,zh,r)}</strong>}
      </div>}
    {balance&&others.length>0&&<div className="grg-other">
      {others.map(x=><span key={x.channel.id+x.channel.mode}
        data-chalk-id={x.channel.id}>{reactionName(x,zh,r)}</span>)}
    </div>}
    {stage===1&&r.beams.length>1&&<div className="grg-model">{t('各杆刚接，按同一个物体计算。','The members are rigidly joined into one body.')}</div>}
  </>
}
