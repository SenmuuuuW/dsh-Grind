import {bypassAt,bypassStage} from '../../../model/lecture/labs/sysarch-bypass.js'
import {Drag,blue,teal,ink,muted,paper,warm,spot,seq,type SceneProps} from './paper.js'
import {navy,line,tint,Keycap,Pointer} from './c01-ink.js'
import {Txt} from './p18-ink.js'
import {Tap} from './step-paper.js'
import {GuessRail,useSheet} from './sysarch-sheet.js'

type Pipe=ReturnType<typeof bypassAt>
type Props={w:number;a:Pipe;zh:boolean;hide:boolean;locked:boolean}

function Cycles({w,a,zh,hide,locked}:Props){
  const small=w===400,left=small?145:210,dx=(w-left-11)/9,X=(k:number)=>left+(k-.5)*dx
  const y=small?61:51,gap=small?37:27
  return <g>
    <Txt x={9} y={23} align="start" w={left-13} size={16} c={muted}
      text={hide||!a.cycle?zh?'依次执行':'In order':zh?`第 ${a.cycle} 拍`:`Cycle ${a.cycle}`}/>
    {seq(9).map(i=>{
      const k=i+1,xx=X(k),on=a.cycle===k
      return <g key={k}>
        {on&&<rect x={xx-dx/2+1} y={5} width={dx-2} height={y+gap*2+10} rx={6} fill={tint(blue,10)} stroke={blue} strokeWidth={1.6}/>}
        <path d={`M${xx-dx/2} 36V${y+2*gap+14}`} stroke={line} strokeDasharray="1 5"/>
        <Txt x={xx} y={24} w={dx-4} text={String(k)} c={on?blue:muted} bold={on}/>
        {!locked&&k<=a.end&&<Tap x={xx} y={19} w={dx} h={37} control="time" value={k}
          label={zh?`跳到第 ${k} 拍`:`Go to cycle ${k}`}/>}
      </g>
    })}
    {a.code.map((code,j)=>{
      const yy=y+gap*j,c=[blue,teal,navy][j]!
      return <g key={j}>
        <Txt text={code} id={'op'+j} w={left-14} x={9} y={yy+6} size={small?16.5:19} bold align="start" c={c}/>
        {j===1&&!locked&&<>
          <path d={`M10 ${yy+12}h${a.load?17:31}`} stroke={c} strokeWidth={2}/>
          <Tap x={left/2} y={yy} w={left-6} h={gap} control="load" value={a.load?0:1} at="keep"
            label={a.load?zh?'第二条改用立即数加法':'Switch row two to ADDI':zh?'第二条改从内存读':'Switch row two to LW'}/>
        </>}
        {seq(a.cycle).map(i=>{
          const k=i+1,stage=bypassStage(j,k,a.ex)
          if(!stage)return null
          const cx=X(k),pause=j===2&&k>4&&k<a.ex,on=j===2&&stage==='EX'
          return <g key={k} {...spot(`i${j}c${k}`,code+' · '+k+' · '+stage+(pause?zh?' 等待':' held':''))}>
            <rect x={cx-dx/2+1.5} y={yy-12} width={dx-3} height={24} rx={4} fill={tint(pause?warm:c,on?22:8)}
              stroke={pause?warm:c} strokeDasharray={pause?'4 3':undefined} strokeWidth={on?2.5:1.2}/>
            <text x={cx} y={yy+5} className="dt2-lab-bare" fontSize={small?14.5:16} textAnchor="middle"
              fill={pause?warm:c} fontWeight={on?730:550}>{stage}</text>
          </g>
        })}
      </g>
    })}
    {!locked&&<>
      <path d={`M${X(a.cycle||1)} 30l-6 7h12Z`} fill={a.cycle?blue:line}/>
      <Drag cx={X(a.cycle||1)} cy={19} r={18} fixed control="time" value={x=>Math.round((x-left)/dx+.5)}
        label={zh?'逐拍看通路':'Scrub pipeline cycles'}/>
    </>}
  </g>
}

// 选择器的三个引脚保留真实候选值。未获选的低优先级输入仍可见，但不会接到输出。
function Mux({w,a,zh,hide,imm,second}:{w:number;a:Pipe;zh:boolean;hide:boolean;imm:number;second:number}){
  const small=w===400,y=small?244:196,dy=small?44:35
  const x=small?181:278,u=x+43,adder=small?307:465,out=w-38
  const inputs=[
    {key:'EX/MEM',v:a.mem&&!a.mem.load?a.mem.n:undefined,rd:a.mem?.rd,address:a.mem?.load},
    {key:'MEM/WB',v:a.wb?.n,rd:a.wb?.rd},
    {key:'ID/EX',v:a.latch,rd:1},
  ]
  const operands=small?107:140,counts=small?145:185
  const title=a.cycle>a.ex?(zh?`第 ${a.ex} 拍 EX 快照`:`EX snapshot · cycle ${a.ex}`):a.selected?(zh?`第 ${a.ex} 拍 · 第三条执行`:`Cycle ${a.ex} · Third EX`):
    hide?zh?'第三条的输入？':'Third input?':a.bubble?zh?'执行级气泡':'EX bubble':
    a.hold?zh?'暂停译码':'Hold ID':zh?'第三条等执行':'Await third EX'
  const bus=a.load?`M[0] = ${second}`:zh?'立即数':'Immediate'
  return <g>
    <Txt x={10} y={y-dy-22} w={x-14} align="start" c={a.bubble||a.hold?warm:navy} size={17} text={title} bold id="probe"/>
    <Txt x={w-10} y={y-dy-22} align="end" w={w-x-19} size={16} text={bus+' · '+(a.forward?zh?'旁路开':'Bypass on':zh?'旁路关':'Bypass off')} c={muted} id="bypass"/>
    <path d={`M${x} ${y-dy-17}L${u} ${y-dy+2}V${y+dy-2}L${x} ${y+dy+17}Z`}
      fill={tint(navy,5)} stroke={navy} strokeWidth={2.3}/>
    {inputs.map((b,i)=>{
      const yy=y+(i-1)*dy,lit=a.selected===b.key,c=lit?teal:b.address?warm:muted
      const value=b.address?zh?'地址':'Addr':b.v===undefined?'—':String(b.v)
      const label=b.key+(b.rd!==undefined?` · x${b.rd}`:'')
      const source=b.rd!==undefined?`x${b.rd}`:''
      return <g key={b.key} {...spot('input'+i,`${b.key} ${source} · ${value}`+(lit?zh?' 已选中':' selected':''))}>
        <Txt x={9} y={yy+5} align="start" w={operands-7} size={16} text={label} c={lit?teal:ink} bold={lit}/>
        <path d={`M${counts+23} ${yy}H${x+6}`} stroke={c} strokeWidth={lit?3.5:1.8} strokeDasharray={i<2&&!a.forward?'3 4':undefined}/>
        <Keycap x={counts} y={yy} w={small?47:67} h={28} value={value} kind={lit?'tint':b.v!==undefined?'plain':'ghost'} tone={c} size={17}/>
        <circle cx={x+6} cy={yy} r={3.8} fill={lit?teal:paper} stroke={c} strokeWidth={1.8}/>
        {lit&&<path d={`M${x+6} ${yy}L${u-6} ${y}H${u}`} fill="none" stroke={teal} strokeWidth={3.5}/>}
      </g>
    })}
    {!a.selected&&<Txt x={x+22} y={y+6} w={23} text="?" size={21} c={navy} bold/>}
    <Pointer x={u} y={y} u={adder-27} v={y} tone={a.selected?teal:line} width={a.selected?3.6:2}/>
    {a.operand!==undefined&&<Txt x={(u+adder-27)/2} y={y-11} w={adder-u-30} text={String(a.operand)} c={teal} size={19} bold id="operand"/>}
    <circle cx={adder} cy={y} r={25} fill={tint(navy,6)} stroke={navy} strokeWidth={2.2}/>
    <Txt x={adder} y={y+6} w={39} text={(imm>=0?'+':'−')+Math.abs(imm)} size={20} bold c={navy}/>
    <Pointer x={adder+26} y={y} u={out+12} v={y} tone={a.selected?navy:line}/>
    <Txt x={out} y={y-11} w={54} text={a.sum===undefined?'?':String(a.sum)} c={navy} size={21} bold id="sum"/>
    <Txt x={(u+w)/2} y={y+dy+7} w={w-u-10} text={hide?zh?'写回 x2':'Write x2':`x1 = ${a.x1}   ·   x2 = ${a.x2}`} id="registers" bold size={18}/>
  </g>
}

export function Bypass({p,t,zh,compact}:SceneProps){
  const {w,h,time,mark,hide}=useSheet(compact,t),a=bypassAt(p,time)
  const summary=a.selected?`${a.selected} → EX`:a.bubble?zh?'等待新值':'Waiting for data':zh?'检查 x1 的来源':'Check x1 sources'
  return <g>
    <Cycles {...{w,a,zh,hide}} locked={!!mark}/>
    <Mux {...{w,a,zh,hide}} imm={p.imm!} second={p.second!}/>
    {mark?<GuessRail w={w} h={h} answer={a.x2}/>:<>
      <Txt x={10} y={h-18} align="start" w={w*.58} text={summary} size={19} c={a.selected?teal:navy} bold id="source"/>
      <Txt x={w-10} y={h-18} w={w*.37} align="end" text={zh?`气泡 ${a.stalls} 拍`:`Bubbles · ${a.stalls}`} c={a.stalls?warm:muted} size={17} id="stalls"/>
    </>}
  </g>
}
