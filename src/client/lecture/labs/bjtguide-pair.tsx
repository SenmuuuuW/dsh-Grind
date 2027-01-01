import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {currentSplit,differential} from '../../../model/lecture/labs/bjtguide-pair.js'
import {Drag,Guide,blue,faint,muted,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Label} from './step-paper.js'
import {Wire,navy} from './devices-paper.js'
import {PairCircuit} from './bjtguide-paper.js'
import {Response,num} from './bjtguide-curve.js'

// 只在纸面近似写数，极弱支路保留有效数字，两边共用同一个尾源上限。
function reading(name:string,v:number,it:number){
  const s=Math.abs(v)
  const d=Number(s.toFixed(6))>=it&&s<it?8:6
  const n=s<1e-4?num(v,4):fmt(v,d).replace('-','−')
  return name+(Number(n.replace('−','-'))===v?' = ':' ≈ ')+n+' mA'
}
export function DiffPair(scene:SceneProps){
  const {p,t,zh,compact,trying,counterpart:peer}=scene,hide=waitingForMark(useMark())
  const a=differential(p,t),limit=Math.max(a.it,peer?.it??0),rail=scene.rulers?.find(c=>c.key==='it')
  const span=rail?rail.max-rail.min:5
  const ink=(v:number)=>hide?navy:v===0?blue:v>0?teal:muted
  const left=ink(a.vd),right=ink(-a.vd)
  const polarity=a.vd===0?'vC₁ = vC₂':a.vd>0?'vC₁ < vC₂':'vC₁ > vC₂'
  const tail=`IT = ${num(a.it)} mA`,thermal=`${num(a.vt)} mV`
  const input=`vd = ${num(hide?a.target:a.vd)} mV`,output=hide?'ΔI = ? mA':reading('ΔI',a.delta,a.it)
  return <g>
    {!compact&&<Guide x={341} u={341} y={20} v={297} dash={false} color={faint}/>}
    <g transform={compact?'translate(40 0) scale(.8)':'translate(3 22) scale(.83)'}>
      <PairCircuit zh={zh} ink={{left,right,arrow1:1.3+4.6*a.i1/a.it,arrow2:1.3+4.6*a.i2/a.it,hide}} tail={tail}/>
      <Label x={200} y={50} size={16} width={91} text="VT" tone={muted}/>
      <Label x={200} y={72} size={16.5} width={94} text={thermal} id="thermal" tone={muted}/>
      <Label x={83} y={200} width={159} size={18} strong text={hide?'RC₁ = RC₂':polarity} id={hide?'matched':'polarity'} tone={navy}/>
      {trying&&!hide&&<>
        <Wire d="M166 187l6 -6 6 6m-12 14l6 6 6 -6" width={2.3} tone={blue}/>
        <Drag cx={200} cy={194} r={24} control="it" fixed value={(_,py)=>a.it+(194-py)*span/128}/>
      </>}
    </g>
    {hide?<Label x={compact?200:169} y={compact?219:267} width={290} size={18} strong text="vd = vB₁ − vB₂" tone={blue} id="drive"/>:
      [a.i1,a.i2].map((i,k)=><Label key={k} x={compact?99+202*k:171} y={compact?219:254+k*31} width={compact?192:278}
        strong size={18} text={reading(k?'IC₂':'IC₁',i,a.it)} tone={k?right:left} id={k?'i2':'i1'}/>)}
    <Response scene={scene} x0={-200} x1={200} y0={-limit} y1={limit}
      probe={a.vd} target={a.target} value={a.delta} read={v=>currentSplit(a.it,v,a.vt).delta}
      variable="vd" relation="ΔI = IC₁ − IC₂" input={input} output={output}
      tangent={{x:2*a.vt,y:a.it,word:`${zh?'原点斜率':'Slope at zero'} = ${num(a.g0)} mS`}}/>
  </g>
}
