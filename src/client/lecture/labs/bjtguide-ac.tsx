import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {acState,acStep,biasAxis,gainLimit} from '../../../model/lecture/labs/bjtguide-ac.js'
import {Guide,blue,faint,muted,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {Label} from './step-paper.js'
import {navy} from './devices-paper.js'
import {Hybrid} from './bjtguide-paper.js'
import {Response,num} from './bjtguide-curve.js'

function SmallSignal({scene,follower}:{scene:SceneProps;follower:boolean}){
  const {p,t,zh,compact,trying,counterpart:peer,rulers}=scene,hide=waitingForMark(useMark())
  const a=acState(p,follower),step=hide?0:acStep(t)
  const key=follower?'re':'rc',r=follower?'RE':'RC',rail=rulers?.find(c=>c.key===key)
  const load=`${r} = ${num(a.load)} kΩ`
  const ic=rulers?.find(c=>c.key==='ic')??biasAxis(p)
  const x0=Math.min(ic.min,a.ic,peer?.ic??a.ic),x1=Math.max(ic.max,a.ic,peer?.ic??a.ic)
  // 同一道题拖动电阻时，取这把电阻尺的基准作下界。负载减小时不会把较小的增益画得更高。
  const reference=!follower&&!peer&&rail&&rail.initial<=rail.max?rail.initial:0
  const limit=Math.max(gainLimit(p,follower,x1),peer?gainLimit(peer,follower,x1):reference?gainLimit({rc:reference,vt:a.vt},false,x1):0)
  const gm=`gm = ${num(a.gm)} mS`,pi=`rπ = ${num(a.rpi)} kΩ`
  const ratio=follower?'ve/vb':'vo/vb'
  const formula=follower?'(β + 1) RE / Rin':'−gm RC'
  const gain=fmt(a.gain,6),equals=hide||Number(gain)===a.gain?'=':'≈'
  const input=`IC = ${num(a.ic)} mA`,output=`${ratio} ${equals} ${hide?'?':gain.replace('-','−')} V/V`
  const entries=hide?[`β = ${num(a.beta)}`,`VT = ${num(a.vt)} mV`,load]:[gm,pi,load]
  return <g>
    {!compact&&<Guide x={341} u={341} y={20} v={297} dash={false} color={faint}/>}
    <g transform={compact?'translate(40 0) scale(.8)':'translate(1 15) scale(.84)'}>
      <Hybrid follower={follower} zh={zh} step={step} hide={hide} loadWord={load} piWord={hide?'rπ':pi}
        {...(trying&&!hide?{onLoad:{key,value:a.load,span:rail?rail.max-rail.min:5}}:{})}/>
      {!hide&&<g>
        <Label x={177} y={24} width={125} size={17} text={`β=${num(a.beta)}`} id="beta" tone={muted}/>
        <Label x={177} y={50} width={125} size={16} text={`VT=${num(a.vt)} mV`} id="vt" tone={muted}/>
        {!follower&&<Label x={318} y={235} width={138} size={17} strong text="Rin = rπ" tone={blue} id="rin"/>}
      </g>}
      {follower&&<g>
        <Label x={136} y={187} width={235} size={19} text={hide?'vπ = vb − ve':'Rin = rπ + (β + 1) RE'} tone={navy} id="inputRule"/>
        {!hide&&<Label x={136} y={218} width={236} size={21} strong text={`Rin = ${num(a.rin)} kΩ`} id="rin" tone={blue}/>}
      </g>}
    </g>
    {entries.map((line,i)=><Label key={i} x={compact?67+i*133:i===2?170:85+169*i} y={compact?219:i===2?287:255}
      width={compact?129:160} size={compact?17:18} tone={hide?muted:[warm,blue,teal][i]!} text={line} strong={!hide} id={(hide?['beta','vt',key]:['gmValue','piValue',key])[i]!}/>)}
    <Response scene={scene} x0={x0} x1={x1} y0={follower?0:-limit} y1={follower?1:0} probe={a.ic} target={a.ic}
      variable="ic" input={input} output={output} value={a.gain} read={ic=>acState({...p,ic},follower).gain}
      relation={hide?(zh?'电压增益':'Voltage gain'):'Av = '+formula}/>
  </g>
}
export function CeEquiv(props:SceneProps){return <SmallSignal scene={props} follower={false}/>}
export function EmitterFollower(props:SceneProps){return <SmallSignal scene={props} follower/>}
