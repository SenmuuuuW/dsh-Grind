import {mbHalf,oxygenAt,oxygenFrame,oxygenShare} from '../../../model/lecture/labs/biomol-oxygen.js'
import {share} from '../../../model/lecture/labs/biomol-curve.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {blue,Drag,Guide,ink,muted,paper,poly,spot,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Dot,ochre,print,Trace,Txt} from './p18-ink.js'
import {VerticalGuess} from './drive-paper.js'
import {ActionWord,axes,Cursor,Dots,Grid,Key,violet} from './biomol-paper.js'
import {Globin} from './biomol-globin.js'

export function OxygenBinding({p,t,zh,uid,compact}:SceneProps){
  const marker=useMark(),waiting=waitingForMark(marker)
  const a=oxygenFrame(p,waiting?0:t),target=oxygenAt(p,p.pressure!)
  const g=compact?axes(55,213,317,105,100,100):axes(354,66,258,168,100,100)
  const {X,Y}=g,x1=compact?96:76,x2=compact?304:224,y=compact?89:109,r=compact?.78:.94
  const pressure=waiting?target.pressure:a.pressure
  const line=(half:number,n:number)=>poly(192,f=>[X(f*f*100),Y(100*oxygenShare(f*f*100,half,n))])
  const mean=(v:number)=>(zh?'平均 ':'Mean ')+(waiting?'?':fmt(v,3))+(zh?' 个 O₂':' O₂')
  const hbName='Hb  '+(waiting?'?':share(a.hb,2)),mbName='Mb  '+(waiting?'?':share(a.mb,2))
  const beside=compact?0:305,foot=compact?378:287
  return <>
    <Dots id={uid+'-ink'} size={3.2}/>
    <g {...spot('output',hbName)}><Key x={x1-62} y={24} w={134} text={hbName} c={violet}/></g>
    <g {...spot('mb',mbName)}><Key x={x2-62} y={24} w={134} text={mbName} c={teal} dashed/></g>
    <Globin x={x1} y={y} scale={r} uid={uid} solo={false} zh={zh} value={waiting?undefined:a.hb}/>
    <Globin x={x2} y={y} scale={r} uid={uid} solo zh={zh} value={waiting?undefined:a.mb}/>
    <Txt x={x1} y={compact?163:199} text={mean(a.mean)} size={16.5} w={145} c={violet} bold id="mean"/>
    <Txt x={x2} y={compact?163:199} text={mean(a.mb)} size={16.5} w={145} c={teal} bold id="single"/>
    {!compact&&<Txt x={150} y={230} text={zh?'四条链和一条链的组装示意':'Four globin chains and one chain'} w={278} c={muted} size={16}/>}
    <Txt x={beside+(compact?111:101)} y={compact?192:28} w={compact?204:191} text={`pO₂ = ${fmt(pressure,4)} Torr`} size={17.5} c={ochre} bold id="pressure"/>
    <Txt x={beside+(compact?306:265)} y={compact?192:28} w={compact?174:122} text={`Hb  n = ${fmt(a.h,4)}`} size={16.5} c={ink} bold id="hill"/>
    <Grid g={g} xt={[0,20,40,60,80,100]} yt={[0,25,50,75,100]} yf={v=>v+'%'} yWidth={45} xWidth={34}/>
    {!waiting&&<>
      <Guide x={X(a.half)} u={X(a.half)} y={Y(50)} v={g.bottom} color={violet}/>
      <Guide x={X(mbHalf)} u={X(mbHalf)} y={Y(50)} v={g.bottom} color={teal}/>
      <Trace points={line(a.half,a.h)} id="curve" name={zh?'Hb 氧占有率':'Hb saturation'} c={violet} width={3.5}/>
      <Trace points={line(mbHalf,1)} id="mb-curve" name={zh?'Mb 氧占有率':'Mb saturation'} c={teal} width={2.8} dash="7 4"/>
      {[a.half,mbHalf].map((v,i)=><Dot key={i} x={X(v)} y={Y(50)} c={i?teal:violet} open r={4.5}/>)}
      <Guide x={X(a.pressure)} u={X(a.pressure)} y={Y(100*a.mb)} v={g.bottom} color={ochre}/>
      <path d={`M${X(a.pressure)} ${Y(100*a.mb)-6}l6 6-6 6-6-6Z`} stroke={teal} strokeWidth={2.3} fill={paper}
        {...spot('mb-point','Mb '+share(a.mb,3))}/>
      <Cursor g={g} input={a.pressure} value={100*a.hb} label={hbName}/>
      <Drag cx={X(a.pressure)} cy={Y(100*a.hb)} value={g.unX} control="pressure" r={22} at="end"
        label={zh?'改变氧分压':'Change oxygen pressure'}/>
    </>}
    <VerticalGuess x={X(target.pressure)} y={g.y} h={g.h} zero={g.zero} unit={g.unit} value={target.hb*100}/>
    {[a.half,mbHalf].map((v,i)=>{
      const label=(i?'Mb':'Hb')+' P₅₀ '+fmt(v,4),width=compact?109:154
      const x=(compact?2:310)+width*(i+.5)
      return waiting?<Txt key={i} x={x} y={foot} w={width-4} text={label} c={muted} size={15}/>:
        <ActionWord key={i} x={x} y={foot} w={width} label={label} c={i?teal:violet}
          control="pressure" value={v} active={a.pressure===v}/>
    })}
    {!waiting&&[1,2.8].map((n,i)=><ActionWord key={n} x={(compact?220:12)+(i+.5)*(compact?89:138)} y={foot}
      w={compact?88:132} label={'n = '+n} c={blue} control="hill" value={n} active={n===a.h}/>)}
  </>
}
