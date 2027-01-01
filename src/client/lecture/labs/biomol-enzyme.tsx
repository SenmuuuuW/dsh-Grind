import {niceTop} from '../../../model/lecture/physics/controls.js'
import {apparent,inhibition,rateAt,rateFrame} from '../../../model/lecture/labs/biomol-enzyme.js'
import {fmt} from '../../../model/lecture/labs/lab-kit.js'
import {blue,Drag,Guide,muted,poly,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Dot,ochre,print,Trace,Txt} from './p18-ink.js'
import {VerticalGuess} from './drive-paper.js'
import {ActionWord,axes,Cursor,Grid,Key} from './biomol-paper.js'
import {EnzymeMap} from './biomol-enzyme-art.js'

export function EnzymeRate({p,t,zh,compact,uid,counterpart,rulers}:SceneProps){
  const waiting=waitingForMark(useMark()),a=rateFrame(p,waiting?0:t),target=rateAt(p,p.s!)
  const width=compact?400:640,top=Math.max(p.vmax!,counterpart?.vmax??0)
  // 用两次试验合并后的底物尺定轴。拖动 [S] 或暂停回看都不改变横坐标。
  const reach=rulers?.find(c=>c.key==='s')?.max??20
  const maxS=niceTop(Math.max(reach,p.s!,p.km!,a.km,counterpart?.s??0,counterpart?.km??0,
    counterpart?apparent(counterpart).km:0))
  const g=compact?axes(68,211,301,91,maxS,top):axes(392,48,219,161,maxS,top)
  const {X,Y}=g
  const value=(n:number)=>waiting?'?':fmt(n,5)
  const slot=zh?[.19,.18,.19,.245,.195]:[.15,.165,.215,.295,.175]
  const conditions=zh?0:1
  const near=a.mode===4&&fmt(p.alpha!,4)===fmt(p.prime!,4)
  const mode=near&&compact&&!zh?'Mixed':inhibition[a.mode]!.name[conditions]
  const vclass=mode+(near?(p.alpha!>p.prime!?' · α > α′':' · α < α′'):'')
  const sub=waiting?p.s!:a.s
  const curve=(base:boolean)=>poly(180,f=>{
    const s=f*f*maxS,r=rateAt(p,s)
    return [X(s),Y(base?r.free:r.v)]
  })
  return <>
    <Txt x={compact?93:172} y={23} w={compact?180:314} text={vclass} bold size={18} c={print} id="mode"/>
    <Txt x={compact?294:496} y={23} w={compact?205:267} text={`v₀ = ${value(a.v)} μM/s`} c={teal} bold size={18} id="output"/>
    <EnzymeMap a={a} zh={zh} compact={!!compact} alpha={p.alpha!} prime={p.prime!} waiting={waiting} uid={uid}/>
    <Txt x={compact?95:83} y={compact?183:249} w={compact?180:154} text={'Kₘ′ = '+value(a.km)+' mM'} c={blue} size={16.5} bold id="half"/>
    <Txt x={compact?294:255} y={compact?183:249} w={compact?206:183} text={'Vmax′ = '+value(a.vmax)+' μM/s'} c={blue} size={16.5} bold id="limit"/>
    <Grid g={g} xt={[0,.25,.5,.75,1].map(f=>f*maxS)} xf={v=>fmt(v,5)} yt={[0,top/2,top]}
      yf={v=>fmt(v,5)} yWidth={compact?58:55} xWidth={compact?50:45}/>
    {!waiting&&<>
      <Guide x={g.x} y={Y(a.vmax)} u={g.right} v={Y(a.vmax)} color={blue} width={1.65}/>
      {!!a.mode&&<Trace points={curve(true)} c={muted} id="control" name={zh?'无抑制参照':'Uninhibited'} dash="6 5" width={2.15}/>}
      <Trace points={curve(false)} id="curve" name={zh?'初速随底物浓度变化':'Rate versus substrate'} c={teal} width={3.3}/>
      <Guide x={X(a.km)} u={X(a.km)} y={g.bottom} v={Y(a.vmax/2)} color={blue}/>
      <Guide x={g.x} u={X(a.km)} y={Y(a.vmax/2)} v={Y(a.vmax/2)} color={blue}/>
      <Dot x={X(a.km)} y={Y(a.vmax/2)} open c={blue} r={7.6} id="half-point" name={zh?'表观半速点':'Apparent half-rate'}/>
      <Cursor g={g} input={a.s} value={a.v} label={`[S] = ${fmt(sub,5)} mM`}/>
      <Drag cx={X(a.s)} cy={Y(a.v)} control="s" value={g.unX} at="end" r={21}
        label={zh?'沿图改变底物浓度':'Change substrate concentration'}/>
    </>}
    <VerticalGuess x={X(p.s!)} y={g.y} h={g.h} zero={g.zero} unit={g.unit} value={target.v}/>
    <Txt x={compact?110:412} y={compact?349:254} w={compact?213:157} text={'[S] = '+fmt(sub,5)+' mM'}
      c={ochre} bold size={16} id="substrate"/>
    {!waiting&&<Key x={compact?246:499} y={compact?349:254} w={compact?144:135}
      c={a.mode?muted:teal} text={zh?'无抑制':'Uninhibited'} dashed={!!a.mode}/>}
    {!waiting&&inhibition.map(({key,alpha,prime},i)=>{
      const w=width*slot[i]!,x=width*slot.slice(0,i).reduce((n,v)=>n+v,0)+w/2
      return <ActionWord key={i} x={x} y={compact?383:298} w={w} label={key[conditions]}
        control="alpha" value={alpha} second={{key:'prime',value:prime}} active={alpha===p.alpha&&prime===p.prime} size={16}/>
    })}
  </>
}
