import {polarAt} from '../../../model/lecture/labs/mathlens-polar.js'
import {blue,Drag,Guide,muted,seq,spot,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Hatch,ochre,print,Txt} from './p18-ink.js'
import {space} from './plot-paper.js'
import {Knob,measure,mixInk,plum,Prediction,Screen,SumLine,val,type XY} from './mathlens-ink.js'

// 停在常用刻度时用十进制整格约分。连续播放时保留有效数字，不把临近分数冒充精确值。
function timesPi(n:number,deg:number,r?:number,u?:number,extra=false){
  if(n===0)return '0'
  const ticks=(v:number)=>Math.round(v*1000)
  const angle=r===undefined
  if([deg,r??0,u??0].every(v=>ticks(v)/1000===v)){
    const area=ticks(u??0)*(2*ticks(r??0)+(extra?ticks(u??0):0))
    let a=ticks(deg)*(angle?1:area),b=angle?180000:360000000000
    let m=a,k=b
    while(k){const rest=m%k;m=k;k=rest}
    a/=m;b/=m
    if(b<=1440)return (a===1?'':a)+'π'+(b===1?'':'/'+b)
  }
  return measure(n,4)+'π'
}

type State=ReturnType<typeof polarAt>
const at=(r:number,a:number):XY=>[r*Math.sin(a),-r*Math.cos(a)]
const to=(r:number,a:number,forward=true)=>r?`A${r},${r} 0 0 ${forward?1:0} ${at(r,a)}`:'L0 0'
const arc=(r:number,angle:number)=>`M${at(r,-angle)}${to(r,angle)}`

// 在每一圈上截出等于内弧的蓝段。余下的斜线部分在右图逐圈等长，恰好拼成三角形。
function Fan({cx,bottom,scale,a,uid,zh,waiting}:{
  cx:number;bottom:number;scale:number;a:State;uid:string;zh:boolean;waiting:boolean
}){
  const {r,h,u,theta}=a,half=theta/2,inner=r*scale,outer=(r+h)*scale,now=(r+u)*scale
  const strip=arc(outer,half)+`L${at(inner,half)}${to(inner,-half,false)}Z`
  const cut=(rad:number)=>inner===0?-half:-half+theta*inner/rad
  const edge=seq(49).map(i=>{
    const rad=inner+(now-inner)*i/48
    return at(rad,cut(rad))
  }).join('L')
  const blueArea=`M${edge}${to(now,-half,false)}L${at(inner,-half)}${to(inner,half)}Z`
  const remainder=`M${edge}${to(now,half)}Z`
  const [ax,ay]=at(Math.max(outer+9,inner+37),half)
  const [rx,ry]=at(inner,-half)
  return <g transform={`translate(${cx} ${bottom})`}>
    {seq(5).map(i=><path key={i} d={arc(outer*(i+1)/5,Math.min(1.12,half+.19))}
      fill="none" stroke={mixInk(print,20)} strokeDasharray="1 4" strokeWidth={1.5}/>)}
    {[-1,1].map(d=><path key={d} d={`M0 0L${at(d===1?Math.hypot(ax,ay):outer+8,d*half)}`}
      stroke={muted} strokeDasharray="5 4" strokeWidth={1.5}/>)}
    <path d={strip} fill={mixInk(blue,5)} stroke={print} strokeWidth={1.9} {...spot('cell',zh?'整个环扇形':'Whole annular sector')}/>
    {!waiting&&u>0&&<>
      {inner>0&&<path d={blueArea} fill={`url(#${uid}-base)`} stroke={blue}
        {...spot('same-arc',zh?'每圈与内弧等长的部分':'A fixed length on each arc')}/>}
      <path d={remainder} fill={`url(#${uid}-extra)`} stroke={ochre} strokeWidth={1.5}
        {...spot('longer',zh?'多出的弧段累积成的面积':'Area from extra arc length')}/>
      <path d={arc(now,half)} stroke={plum} strokeWidth={4} fill="none"
        {...spot('sweep',(zh?'扫到的弧长 ':'Current arc ')+val(a.arc),'line')}/>
    </>}
    <path d={`M0 0L${rx} ${ry}`} stroke={blue} strokeWidth={3}/>
    <circle r={3} fill={print}/>
    <Knob x={rx} y={ry}/>
    <Knob x={ax} y={ay} c={teal} diamond/>
    {!waiting&&<>
      <Drag cx={rx} cy={ry} control="radius" fixed r={21}
        value={(x,y)=>(-x*Math.sin(half)-y*Math.cos(half))/scale}/>
      <Drag cx={ax} cy={ay} control="angle" fixed r={21}
        value={(x,y)=>Math.atan2(Math.max(0,x),Math.max(0,-y))*360/Math.PI}/>
    </>}
  </g>
}

export function Polar(scene:SceneProps){
  const {p,t,zh,uid,compact,counterpart}=scene,{w,h}=space(compact)
  const mark=useMark(),waiting=waitingForMark(mark),a=polarAt(p,waiting?0:t)
  const other=counterpart?polarAt(counterpart,6):a
  const maxR=Math.max(a.r+a.h,other.r+other.h),maxAngle=Math.max(a.theta,other.theta)
  const bottom=h-131,cx=w*.248,left=w*.545,right=w-23
  const scale=Math.min((bottom-67)/maxR,(cx-14)/Math.sin(maxAngle/2)/maxR,
    (bottom-86)/Math.max(.01,a.r,other.r))
  const maxU=Math.max(a.h,other.h),scaleX=(right-left)/maxU
  const scaleY=(bottom-70)/Math.max((a.r+a.h)*a.theta,(other.r+other.h)*other.theta)
  const end=left+a.h*scaleX,x=left+a.u*scaleX
  const base=bottom-a.inner*scaleY,tip=bottom-(a.r+a.h)*a.theta*scaleY,y=bottom-a.arc*scaleY
  const radians=timesPi(a.deg/180,a.deg)
  const labels=zh?['内弧 × 宽','多出的面积','已扫面积']:['Inner arc × u','Extra area','Area swept']
  return <g data-mathlens="polarcell">
    <Screen id={uid+'-base'}/><Hatch id={uid+'-extra'} c={ochre} step={7} tilt={40}/>
    <Txt x={w*.247} y={24} w={w*.48} size={19} c={print} bold text={`r = ${val(a.r)},  Δr = ${val(a.h)}`} id="radii"/>
    <Txt x={w*.753} y={24} w={w*.47} size={18} c={teal} bold text={`Δθ = ${val(a.deg)}° ${radians.startsWith('≈')?'':'= '}${radians}`} id="angle"/>
    <Fan cx={cx} bottom={bottom} scale={scale} a={a} uid={uid} zh={zh} waiting={waiting}/>
    <Txt x={cx} y={bottom+27} w={w*.47} c={plum} size={17} bold
      text={waiting?(zh?'从内沿扫到外沿':'Sweep outwards'):(zh?'已扫宽度 ':'Swept ')+'u = '+val(a.u)} id="width"/>
    <Txt x={(left+right)/2} y={52} w={w*.483} c={plum} size={17} bold
      text={waiting?(zh?'弧长':'Arc length'):(zh?'弧长 ':'Arc ')+'(r+u)Δθ'+(a.arc?'≈':'=')+val(a.arc)} id="arc"/>
    {seq(5).map(i=><Guide key={i} x={left} u={right} y={bottom-(bottom-70)*i/4} v={bottom-(bottom-70)*i/4}
      color={mixInk(print,21)} width={1}/>)}
    <path d={`M${left} 64V${bottom}H${right+8}`} fill="none" stroke={print} strokeWidth={1.8}/>
    <path d={`M${left} 62l-4 8h8Z M${right+10} ${bottom}l-8 -4v8Z`} fill={print}/>
    <Txt x={left} y={bottom+27} w={66} c={blue} size={17} text="u = 0"/>
    <Txt x={right-25} y={bottom+27} w={88} size={17} c={print} text={val(maxU,5)}/>
    {!waiting&&<>
      <path d={`M${left} ${base}L${end} ${tip}V${bottom}`} fill="none" stroke={print} strokeWidth={1.8} strokeDasharray="5 4"/>
      <rect x={left} y={base} width={x-left} height={bottom-base} fill={`url(#${uid}-base)`} stroke={blue} strokeWidth={1.5}
        {...spot('rectangle',zh?'按内弧算出的矩形面积':'Rectangle using inner arc')}/>
      <path d={`M${left} ${base}L${x} ${y}V${base}Z`} stroke={ochre} fill={`url(#${uid}-extra)`} strokeWidth={1.7}
        {...spot('triangle',zh?'弧长多出的三角形':'Triangle of added arc length')}/>
      <path d={`M${x} ${bottom}V${y}`} stroke={plum} strokeWidth={3.5}/>
      <Knob x={x} y={y} c={plum}/>
      <Drag cx={x} cy={y} control="time" value={px=>6*(px-left)/(end-left)}
        label={zh?'沿半径扫过圆弧':'Sweep through the radii'}/>
    </>}
    {mark?<Prediction w={w} h={h} answer={a.ratio}/>:<SumLine w={w} h={h} items={[
      {label:labels[0]!,text:timesPi(a.rectangle,a.deg,a.r,a.u),color:blue,id:'inner-area'},
      {label:labels[1]!,text:timesPi(a.extra,a.deg,0,a.u,true),color:ochre,id:'extra-area'},
      {label:labels[2]!,text:timesPi(a.ratio,a.deg,a.r,a.u,true),color:print,id:'total-area'},
    ]}/>}
  </g>
}
