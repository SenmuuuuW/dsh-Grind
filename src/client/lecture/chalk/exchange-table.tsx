import { key } from '../../../model/lecture/chalk/exchange-input.js'
import { show, value } from '../../../model/lecture/chalk/exchange-number.js'
import { forecast } from '../../../model/lecture/chalk/exchange-report.js'
import { blue, color, dim, hair, ink, orange, paper, slider, type Props } from './exchange-shared.js'

export function Matrix(p:Props){
  const {a,src,dst,zh,hidden,f,choose,select,guess,predict,edit}=p
  const all=a.states
  const chooseWinner=!!(hidden&&a.ask==='largest'&&predict)
  function pick(i:number,j:number){
    if(chooseWinner){predict!(i);return}
    if(i===j)choose(i)
    else select(i,j)
  }
  return <>
    <div className="ex-strip">
      <table aria-label={zh?'转移矩阵，行是起点，列是终点':'Transition matrix. Rows are sources, columns are destinations.'}>
        <thead><tr>
          <th style={{color:dim}}>{zh?'从 ↓ 到 →':'From ↓ To →'}</th>
          {all.map(({name,id,index:i})=><th key={id} scope="col">
            <button type="button" onClick={()=>pick(i,i)} style={{color:color(i),fontWeight:620}}>{name}</button>
          </th>)}
        </tr></thead>
        <tbody>{all.map(({name,id,index:i})=>{
          const qty=a.onlySteady&&(hidden||f.phase==='inputs')?undefined:f.src[i]
          return <tr key={id}><th scope="row">
            <button type="button" onClick={()=>pick(i,i)} data-chalk-id={id}
              aria-pressed={chooseWinner&&guess===i} style={{color:color(i)}}>
              <span style={{fontWeight:650}}>{name}</span>{qty&&' · '+show(qty)}
            </button>
          </th>
          {all.map(({id:to,index:j,name:dest})=>{
            const m=a.byPair.get(key(i,j)),r=a.matrix[i]![j]!
            const label=hidden&&i===j?(zh?'余量':'rest'):!r.n&&i!==j&&!m?(edit?'+':'—'):show(r,true)
            const focus=!hidden&&i===src&&j===dst
            const aria=name+' → '+dest+' '+(label==='+'?(zh?'添加':'add'):label)
            return <td key={to}>
              <button type="button" aria-label={aria} data-chalk-id={m?.id}
                aria-pressed={focus} disabled={i!==j&&!m&&!edit}
                className={i===j?'ex-self':''} onClick={()=>pick(i,j)}>
                {label}
              </button>
            </td>
          })}
          </tr>
        })}</tbody>
      </table>
    </div>
    <div className="ex-label">{zh?'从左边出发，横着读一行。未转出的留在原处。':'Each row starts on the left. Unsent shares stay at the source.'}</div>
    {chooseWinner&&<button type="button" className="ex-link" onClick={()=>predict!(all.length)} aria-pressed={guess===all.length}>{zh?'并列':'Tie'}</button>}
  </>
}
const asNum=(x:number)=>String(Number(x.toPrecision(6)))
export function Prediction(p:Props){
  const {a,f,zh,width:w,guess,hidden,predict}=p
  const reading=forecast(a,zh)
  if(!reading||reading.choices||hidden&&!predict||!hidden&&(f.at!==a.end||guess===undefined))return null
  const total=value(a.total)
  const x0=24,x1=w-24,y=29
  const clamp=(q:number)=>Math.min(total,Math.max(0,q))
  const x=(q:number)=>x0+(x1-x0)*clamp(q)/total
  const request=(v:number)=>predict?.(Number(v.toPrecision(6)))
  const name=a.states[a.target]!.name
  const announce=zh?'拖动标出 '+name+' 的预测值':'Drag to predict the value for '+name
  const step=a.probability?.01:total/100
  const marker=guess??total/2
  const target=reading.value
  const delta=guess===undefined?undefined:guess-target
  const words=guess===undefined?announce:(zh?'预测 ':'Prediction ')+asNum(guess)
  return <div style={{marginTop:8}}>
    <svg width={w} height={61} viewBox={'0 0 '+w+' 61'}
      {...hidden?slider(0,total,clamp(marker),step,announce,words,request,x0,x1,w):{role:'img','aria-label':words}}>
      <text x={w/2} y="15" textAnchor="middle" style={{fill:ink,fontSize:13,fontWeight:570}}>{words}</text>
      <path d={'M'+x0+' '+y+'H'+x1} stroke={hair} strokeWidth={4} strokeLinecap="round"/>
      {Array.from({length:11},(_,i)=><line key={i} x1={x0+(x1-x0)*i/10} x2={x0+(x1-x0)*i/10}
        y1={y-3} y2={y+3} stroke={dim} opacity={.6}/>)}
      <text x="8" y="54" style={{fill:dim,fontSize:12}}>0</text>
      <text x={w-8} y="54" textAnchor="end" style={{fill:dim,fontSize:12}}>{show(a.total)}</text>
      {guess!==undefined&&<path transform={'translate('+x(guess)+' '+y+')'} d="M-7 -8 L7 -8 L0 4 Z" fill={paper} stroke={orange} strokeWidth="2"/>}
      {!hidden&&<circle cx={x(target)} cy={y} r="5" fill={blue} stroke={paper} strokeWidth="1.5"/>}
    </svg>
    {!hidden&&delta!==undefined&&<div className="ex-label">{zh?'实际 '+asNum(target)+'，'+(delta===0?'两点重合。':'预测'+(delta>0?'偏高 ':'偏低 ')+asNum(Math.abs(delta))+'。')
      :'Actual '+asNum(target)+'. '+(delta===0?'The points coincide.':'Prediction is '+asNum(Math.abs(delta))+(delta>0?' high.':' low.'))}
      {delta!==0&&(zh?' 刚转来的份额要等到下一期才能再转。':' New arrivals move again only in the next period.')}</div>}
  </div>
}
