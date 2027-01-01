import {fiberAt} from '../../../model/lecture/labs/mathlens-rank.js'
import {blue,Drag,faint,muted,paper,seq,spot,teal,useMark,waitingForMark,type SceneProps} from './paper.js'
import {Hatch,ochre,Pick,print,Txt} from './p18-ink.js'
import {space} from './plot-paper.js'
import {coral,Knob,mixInk,plum,points,Prediction,Screen,val,type XY} from './mathlens-ink.js'

type Fiber=ReturnType<typeof fiberAt>
type View={a:Fiber;cx:number;cy:number;unit:number;zh:boolean;uid:string;waiting:boolean}
const u=Math.cos(.62),v=Math.sin(.62),tilt=Math.sin(.6),rise=Math.cos(.6)
const pair=(x:number,y:number)=>`(${val(x)}, ${val(y)})`

function Domain({a,cx,cy,unit,zh,uid,waiting}:View){
  const world=(x:number,y:number,z:number):XY=>[cx+unit*(-v*x+u*y),cy+unit*(tilt*(u*x+v*y)-rise*z)]
  const map=(s:number,z:number,b=a.b)=>world(b-s,s,z)
  const ray=(v:XY,l:string,dx:number,dy:number)=>{
    const [x,y]=v,phi=Math.atan2(y-cy,x-cx)
    return <g>
      <path stroke={print} strokeWidth={1.6} d={`M${cx} ${cy}L${x} ${y}`}/>
      <path transform={`translate(${x} ${y}) rotate(${phi*180/Math.PI})`} d="M0 0l-8 -4v8Z" fill={print}/>
      <Txt x={x+dx} y={y+dy} w={28} text={l} c={print} size={17} bold/>
    </g>
  }
  const d=1.3,height=2.02,plane=points([map(-d,height),map(d,height),map(d,-height),map(-d,-height)])
  const [px,py]=map(a.s,a.z),base=a.height
  // 第二个平面按两面的真实交线分成远、近两半，先后绘制，交线保留在最上层。
  const shelf=(side:number)=>{
    if(base===undefined)return null
    const L=a.b+side*1.12
    return <polygon points={points([map(-d,base),map(d,base),map(d,base,L),map(-d,base,L)])}
      fill={`url(#${uid}-shelf)`} stroke={ochre} strokeWidth={1.3}
      {...spot(side<0?'far':'near',zh?'第二式限定的高度':'Height fixed by the second row')}/>
  }
  return <g>
    {ray(world(4.22,0,0),'x₁',-11,15)}
    {ray(world(0,3.01,0),'x₂',11,11)}
    {ray(world(0,0,3.06),'x₃',0,-5)}
    <circle cx={cx} cy={cy} r={3.4} fill={print}/>
    {!waiting&&<>
      {shelf(-1)}
      <polygon points={plane} fill={a.shape==='plane'?`url(#${uid}-plane)`:mixInk(blue,24)}
        fillOpacity={a.shape==='plane'?.64:.57} stroke={blue} strokeWidth={2.1}
        {...spot('first-plane',zh?'满足第一式的平面':'Plane satisfying the first equation')}/>
      {seq(7).map(i=><path key={i} d={`M${map(-d,(i-3)*.5)}L${map(d,(i-3)*.5)}M${map((i-3)*.38,-height)}L${map((i-3)*.38,height)}`}
        stroke={blue} opacity={.35} strokeWidth={1} fill="none"/>)}
      {shelf(1)}
      {base!==undefined&&<>
        <path d={`M${map(-d,base)}L${map(d,base)}`} stroke={plum} strokeWidth={4.3}
          {...spot('line',zh?'同时满足两式的交线':'Intersection satisfying both equations','line')}/>
        {a.delta!==0&&<path d={`M${map(a.s,base)}L${px} ${py}`} stroke={coral} strokeWidth={2.3} strokeDasharray="4 4"/>}
      </>}
      {(base===undefined||a.delta!==0)&&<path d={`M${map(-1,a.z)}L${map(1,a.z)}`}
        stroke={a.hit?plum:muted} strokeWidth={2.1} strokeDasharray="3 5"/>}
      <Knob x={px} y={py} c={a.hit?plum:coral}/>
      <Drag cx={px} cy={py} r={24} control="time" value={x=>3*(1+((x-cx)/unit+v*a.b)/(u+v))}
        label={zh?'沿平面移动试点，改变 x₂':'Slide the probe along the plane to vary x₂'}/>
    </>}
  </g>
}

function ImagePlane({a,cx,cy,unit,zh,uid,waiting}:View){
  const H=2.18*unit,W=Math.min(cx*.239,3.2*unit)
  const X=(v:number)=>cx+unit*v,Y=(v:number)=>cy-unit*v,x=X(a.b),y=Y(a.c),z=Y(a.out)
  const target=zh?'目标 b':'Target b'
  return <g>
    <rect x={cx-W} y={cy-H} width={2*W} height={2*H}
      fill={waiting||!a.k?'none':`url(#${uid}-image)`} stroke={faint}
      {...(!waiting&&a.k?spot('image-plane',zh?'所有输出铺满平面':'Outputs fill the plane'): {})}/>
    {[-1,1].map(i=><path key={i} stroke={mixInk(print,25)} fill="none" strokeDasharray="4 5"
      d={`M${X(i)} ${cy-H}v${2*H}M${cx-W} ${Y(i)}h${2*W}`}/>)}
    <path d={`M${cx-W} ${cy}h${2*W+5} M${cx} ${cy+H}v${-2*H-3}`} stroke={print} strokeWidth={1.6}/>
    <path d={`M${cx+W+6} ${cy}l-8 -4v8Z M${cx} ${cy-H-5}l-4 8h8Z`} fill={print}/>
    {!waiting&&!a.k&&<path d={`M${cx-W} ${cy}h${2*W}`} stroke={teal} strokeWidth={6}
      {...spot('image-axis',zh?'所有输出只在横轴上':'Outputs lie on the horizontal axis','line')}/>}
    {!waiting&&!a.hit&&<path d={`M${x} ${y}V${z}`} stroke={coral} strokeWidth={2.7} strokeDasharray="4 4"
      {...spot('miss',zh?'输出与目标的距离':'Distance to the target','line')}/>}
    <path d={`M${x} ${y-13}l13 13 -13 13 -13 -13Z`} fill={paper} stroke={ochre} strokeWidth={2.8}
      {...spot('target',target+' = '+pair(a.b,a.c))}/>
    {!waiting&&<>
      <circle cx={x} cy={z} r={6} stroke={paper} strokeWidth={1.8} fill={a.hit?plum:coral}
        {...spot('image-point','Ax = '+pair(a.b,a.out))}/>
      <Drag cx={x} cy={y} r={23} control="first" value={px=>(px-cx)/unit}
        vertical={{control:'second',value:(_,py)=>(cy-py)/unit}}
        label={zh?'左右改 b₁，上下改 b₂':'Left and right change b₁, up and down change b₂'}/>
    </>}
    <Txt x={cx} y={cy-H-14} w={2*W+34} text={'b = '+pair(a.b,a.c)} c={ochre} size={17} bold/>
  </g>
}

export function RankFiber({p,t,zh,uid,compact}:SceneProps){
  const {w,h}=space(compact),mark=useMark(),waiting=waitingForMark(mark),a=fiberAt(p,t)
  const row=h-111,xc=w*.265,xo=w*.776,cy=(row+29)/2
  const unit=Math.min((row-54)/5.94,(xc-14)/3.16),out=Math.min((row-92)/4.36,(w-xo-20)/1.85)
  const info={a,zh,uid,waiting}
  const round=(v:number)=>Number(v.toFixed(3))||v
  const about=[a.x,a.y,a.z].some(v=>Math.abs(round(v)-v)>2*Number.EPSILON)
  const input=waiting?(zh?'输入 x ∈ ℝ³':'Input x ∈ ℝ³'):`x ${about?'≈':'='} (${[a.x,a.y,a.z].map(v=>val(round(v))).join(', ')})`
  const output=waiting?(zh?'输出 Ax ∈ ℝ²':'Output Ax ∈ ℝ²'):'Ax = '+pair(a.b,a.out)
  const status=a.shape==='empty'?(zh?'无解':'No solution'):a.shape==='line'?(zh?'解集是直线':'A line of solutions'):
    (zh?'解集是平面':'A plane of solutions')
  const tone=waiting?print:a.hit?plum:coral
  return <g data-mathlens="rankfiber">
    <Screen id={uid+'-image'} c={teal}/><Screen id={uid+'-plane'}/><Hatch id={uid+'-shelf'} c={ochre} tilt={-32} step={8}/>
    <Txt x={xc} y={22} w={w*.5} size={19} bold c={blue} text={`x₁ + x₂ = ${val(a.b)}`} id="first-row"/>
    <Txt x={xo} y={22} w={w*.42} size={19} bold c={ochre} text={`${val(a.k)} · x₃ = ${val(a.c)}`} id="second-row"/>
    <Domain {...info} cx={xc} cy={cy} unit={unit}/>
    <ImagePlane {...info} cx={xo} cy={(row+49)/2} unit={out}/>
    <path transform={`translate(${w*.536} ${cy})`} d="M-11 0H11m-7 -6l7 6 -7 6" stroke={print} strokeWidth={2.8} fill="none"/>
    <Txt x={w*.536} y={cy-13} w={28} c={print} size={18} bold text="A"/>
    <Txt x={xc} y={row} w={w*.50} size={18} bold c={tone} text={input} id="input"/>
    <Txt x={xo} y={row} w={w*.43} size={18} bold c={tone} text={output} id="output"/>
    {mark?<Prediction w={w} h={h} answer={a.nullity}/>:<>
      <path d={`M14 ${h-90}H${w-14}`} stroke={faint} strokeWidth={1.5}/>
      <Txt x={w*.059} y={h-59} w={38} text="k =" c={print} size={19} bold/>
      {[-1,0,1].map((k,i)=><Pick key={k} x={w*(.165+i*.114)} y={h-59} w={w*.113}
        text={val(k)} control="k" value={k} active={a.k===k} c={ochre} size={19}/>)}
      <Txt x={w*.728} y={h-59} w={w*.51} size={19} bold c={a.possible?plum:coral} text={status} id="shape"/>
      <Txt x={w/2} y={h-20} w={w-30} size={20} bold c={print} id="nullity"
        text={zh?`秩 ${a.rank}  +  零空间维数 ${a.nullity}  =  3`:`Rank ${a.rank}  +  nullity ${a.nullity}  =  3`}/>
    </>}
  </g>
}
