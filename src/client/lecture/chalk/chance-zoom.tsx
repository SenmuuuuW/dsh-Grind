import { useId } from 'react'
import { tex } from '../../ui/tex.js'
import type { Result } from '../../../model/lecture/chalk/chance-model.js'
import { eq, exact, numeric, parse, pct, ratio, type Mass } from '../../../model/lecture/chalk/chance-mass.js'
import { left, right, notation, count, why, independentText } from '../../../model/lecture/chalk/chance-report.js'
import type { SpaceProps } from './chance-space.js'

const blue='var(--chalk-blue)',hot='var(--chalk-hot)',paper='var(--chalk-paper)'
const eqLine=(value:string)=>value.replace(/%/g,'\\%').replace(/^≈/,'\\approx ').replace(/^<10⁻¹⁰/,'<10^{-10}').replace(/e([+-]?\d+)/g,'\\times10^{$1}')
function plain(q:Mass) {
  if(q.d===1n)return String(q.n)
  const displayed=String(numeric(q))
  if(displayed.length<=8&&eq(q,parse(displayed)))return eqLine(displayed)
  if(exact(q).length<=9)return String(q.n)+'/'+String(q.d)
}
const formatFraction=(top:string,bottom:string)=>'\\dfrac{'+top+'}{'+bottom+'}'
const fraction=(q:Mass)=>formatFraction(String(q.n),String(q.d))
/** Terms here come exclusively from reduced rationals, never from labels or request text. */
export function numericSteps(a:Result):string[] {
  if(!a.answer)return []
  const percent=pct(a.answer)
  const result=eqLine(percent)
  if(a.op==='independent')return [eqLine(pct(a.product!)),a.independent?'=':numeric(a.product!)>numeric(a.answer)?'>':numeric(a.product!)<numeric(a.answer)?'<':'\\ne',result]
  const terms:string[]=[]
  const scale=a.asProbability&&!a.expected
  const top=scale?pct(a.numer):plain(a.weight(a.numer)),bottom=scale?pct(a.denom):plain(a.weight(a.denom))
  if(top&&bottom&&!/[≈</]/.test(top+bottom)&&top.length<12&&bottom.length<12&&(!scale||a.op==='conditional'))terms.push(formatFraction(eqLine(top),eqLine(bottom)))
  const q=a.answer
  if(q.d!==1n&&exact(q).length<11&&fraction(q)!==terms[0]&&(!terms.length||percent.startsWith('≈')))terms.push(fraction(q))
  terms.push(result)
  return terms
}
function Equation({a,zh}:SpaceProps) {
  const terms=numericSteps(a)
  if(a.op==='independent'&&!a.independent&&pct(a.answer!).replace('≈','')===pct(a.product!).replace('≈',''))return <div>{independentText(a,zh)}</div>
  if(a.op==='independent')return <div className="ch-pair">
    <span>{zh?'P(交集)':'P(both)'} <b>{pct(a.answer!)}</b>{a.independent?' = ':' ≠ '}{zh?'两者乘积':'Product'} {pct(a.product!)}</span>
    <b className="ch-blue">{a.independent?zh?'独立':'Independent':zh?'不独立':'Dependent'}</b>
  </div>
  return <div className="ch-equation">
    <b>{notation(a)}</b>
    <div className="ch-wrap ch-number">
      {terms.map((part,i)=><span key={i} className={i===terms.length-1?'ch-blue':''}
        dangerouslySetInnerHTML={{__html:tex((i&&!/^(?:\\approx|<)/.test(part)?'=':'')+part)}}/>)}
    </div>
  </div>
}

function Ruler({p,a}:{p:SpaceProps;a:Result}){
  const {at,zh,guess}=p
  const hatch=useId().replace(/[^a-zA-Z0-9_-]/g,'')
  if(!a.answer)return null
  const conditional=a.op==='conditional',expanded=conditional&&at>=2
  const k=1000*numeric(ratio(a.denom,a.total)),h=1000*numeric(ratio(a.numer,a.total)),v=1000*numeric(a.answer)
  const you=guess!==undefined&&at>=3&&a.op!=='independent'?guess*10:undefined
  const height=expanded?91:28
  const hText=a.op==='joint'||a.op==='conditional'||a.op==='independent'?left(a)+' ∩ '+right(a):a.op==='union'?left(a)+' ∪ '+right(a):left(a)
  const expected=a.expected&&a.mode==='tree'&&zh?'期望数 ':''
  const header=zh?'全部':'All'
  const name=expanded?(zh?'只看 ':'Within ')+right(a):header
  const conditionText=expanded?name+' · '+count(a,a.denom):''
  const fill=(y:number,width:number)=><g>
    <rect x="0" y={y} width={width} height="23" fill={blue}/>
    <rect x="0" y={y} width={width} height="23" fill={'url(#'+hatch+')'}/>
  </g>
  const tip=(x:number,y:number)=><line x1={x} x2={x} y1={y-3} y2={y+26} stroke={hot} strokeWidth="2" vectorEffect="non-scaling-stroke"/>
  return <figure className="ch-zoom" aria-label={header+' '+count(a,a.total)+' · '+hText+' '+count(a,a.numer)+' · '+conditionText}>
    <figcaption>
      <span className="ch-muted">{header} {expected}{count(a,a.total)}</span>
      <strong className="ch-blue">{hText} · {count(a,a.numer)}</strong>
    </figcaption>
    <svg aria-hidden="true" viewBox={'0 0 1000 '+height} preserveAspectRatio="none" style={{height:height+'px',marginBlock:'5px'}}>
      <defs>
        <pattern id={hatch} width="15" height="8" patternUnits="userSpaceOnUse">
          <path d="M-3 8L8 0 M12 8L23 0" stroke={paper} strokeWidth="1" fill="none" opacity=".42" vectorEffect="non-scaling-stroke"/>
        </pattern>
      </defs>
      {expanded&&<>
        <polygon points={'0,25 '+k+',25 1000,66 0,66'} fill={hot} opacity=".055"/>
        <polygon points={'0,25 '+h+',25 '+v+',66 0,66'} fill={blue} opacity=".1"/>
        <path d={'M0 25V66 M'+k+' 25L1000 66'} stroke={hot} strokeDasharray="4 3" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none"/>
        <path d={'M'+h+' 25L'+v+' 66'} stroke={blue} fill="none" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>
      </>}
      <rect x="0" y="2" width="1000" height="23" fill="var(--ch-faded)"/>
      {conditional&&<rect x="0" y="2" width={k} height="23" fill={hot} opacity=".27"/>}
      {fill(2,h)}
      {expanded&&<>
        <rect x="0" y="66" width="1000" height="23" fill={hot} opacity=".28"/>
        {fill(66,v)}
      </>}
      {a.op==='independent'&&a.product&&at>=2&&tip(1000*numeric(a.product),2)}
      {you!==undefined&&tip(you,expanded?66:2)}
    </svg>
    <figcaption>{expanded?<><span className="ch-red">{conditionText}</span>
      <span className="ch-muted">{zh?'这部分当作 100%':'This becomes 100%'}</span></>
      :a.op==='independent'&&a.product&&at>=2?<span className="ch-red">{zh?'竖线 · 如果独立':'Line · if independent'} {pct(a.product)}</span>
      :<span className="ch-muted">{zh?'按是否满足条件重新排在一起':'Regrouped by event membership'}</span>}
    </figcaption>
  </figure>
}
export function Zoom(p:SpaceProps){
  const {a,zh,at,hidden,guess}=p
  if(hidden||at===0)return null
  if(a.issue)return at>=2?<div className="ch-slip" data-chalk-id={a.askId}>{why(a,zh)}</div>:null
  if(at===2&&a.mode==='count'&&a.op==='conditional'&&a.rows.length===2&&a.cols.length===2){
    const parts=a.atoms.filter((_,i)=>a.keep[i]).map(t=>exact(t.mass))
    if(parts.length===2&&parts.every(t=>t.length<11)){
      const label=(zh?'分母 · ':'Denominator · ')+right(a),sum=parts.join(' + ')+' = '+exact(a.denom)
      return <div className="ch-wrap ch-number" data-chalk-id={a.askId} aria-label={label+' '+sum}>
        <b className="ch-red">{label}</b><span dangerouslySetInnerHTML={{__html:tex(sum)}}/>
      </div>
    }
  }
  return <div data-chalk-id={a.askId}>
    <Ruler p={p} a={a}/>
    {at>=3&&<>
      <div className="ch-answer"><Equation {...p}/></div>
      {guess!==undefined&&a.op!=='independent'&&<div className="ch-red ch-clause">
        {zh?'竖线 · 你标的 ':'Line · your mark '}{guess}%
      </div>}
      {a.op==='conditional'&&<p className="ch-clause">{why(a,zh)}</p>}
    </>}
  </div>
}
