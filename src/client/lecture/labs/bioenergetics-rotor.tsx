import type { SceneProps } from './paper.js'
import { Tag, faint, ink, muted, paper, seq, spot, useMark, waitingForMark, warm } from './paper.js'
import { fmt } from '../../../model/lecture/labs/lab-kit.js'
import { rotorAt, stateName } from '../../../model/lecture/labs/bioenergetics-rotor.js'
import type { Pocket } from '../../../model/lecture/labs/bioenergetics-rotor.js'
import { Letter, Print, Proton, Rail, Ticket, angleAt, gold, keyline, navy, shade, shaft, slate, violet, wash, mix, smooth } from './bioenergetics-ink.js'

type Rotor=ReturnType<typeof rotorAt>
const full=2*Math.PI
function Axis({angle,id}:{angle:number;id:string}){
  return <g transform={`rotate(${angle})`} data-axis={angle}>
    <circle r={21} stroke={navy} fill="#ec9640" strokeWidth={2.6}/>
    <path d="M-17 0Q-16 -12 0 -32Q16 -12 17 0Q16 18 0 18Q-16 18 -17 0Z" stroke={navy} fill={gold} strokeWidth={2.25}/>
    <path d="M-14 7Q-3 10 15 -2Q16 13 2 16Q-12 16 -14 7" fill={shade(id)}/>
    <path d="M-12 -4Q-10 -10 -3 -18" stroke="white" strokeWidth={3.2} fill="none"/>
    <circle r={5} fill={navy}/>
  </g>
}

/** 按同一观察方向展开共轴的两端。上方的加号只标经过参考线的一个位点。 */
function Ring({a,id}:{a:Rotor;id:string}){
  const rx=a.n===8?21.5:17
  const passing=(a.n-Math.round(a.phase*a.n))%a.n
  return <g>
    <circle r={82} fill={wash} stroke={keyline} strokeWidth={2}/>
    <circle r={40} fill={paper} stroke={keyline} strokeWidth={2}/>
    <g transform={`rotate(${a.angle})`}>
      {seq(a.n).map(i=><g key={i} data-c-subunit={i+1} transform={`rotate(${360*i/a.n}) translate(0 -60)`}>
        <ellipse rx={rx} ry={20.5} fill={i===0?'#ffde84':'#c7a4fc'} stroke={navy} strokeWidth={2.15}/>
        <path d={`M${-rx+3} 6Q3 12 ${rx-1} -5Q${rx+1} 11 6 18Q-8 22 ${-rx+3} 6Z`} fill={shade(id)}/>
        <path d="M-10 -6Q-7 -13 0 -14" stroke="white" strokeWidth={3.5} fill="none"/>
        <circle r={6.5} fill={i===0?gold:'#9076dd'} stroke={navy} strokeWidth={1.7}/>
      </g>)}
    </g>
    <g transform={`translate(${angleAt((passing/a.n+a.phase)*full,60).join(' ')})`}>
      <Proton x={0} y={0} r={11.3}/>
    </g>
    <path d="M-7 -90H7L0 -79Z" fill={warm}/>
    <path d="M-35 -11A37 37 0 0 1 29 -23" stroke={keyline} strokeWidth={2.3} fill="none"/>
    <path d="M21 -22L33 -15 30 -29Z" fill={keyline}/>
    <Axis angle={a.angle} id={id}/>
  </g>
}

function Site({i,state,id,q}:{i:number;state:Pocket;id:string;q:number}){
  const [x,y]=angleAt(i*full/3,59)
  const open=state==='O',loose=state==='L'
  const gap=mix(open?17:loose?9:3,open?9:loose?3:17,q)
  return <g transform={`translate(${x} ${y})`} data-pocket={i} data-state={state}>
    <path d={`M${-gap} -27Q-34 -28 -35 -3Q-38 23 -12 29Q12 36 29 18C46 -10 ${gap+16} -26 ${gap} -27L0 -14Z`}
      fill={open?'#f1e9ff':loose?'#c6dcfc':'#f8d889'} stroke={navy} strokeWidth={2.35}/>
    <path d="M-32 5Q-16 25 15 17Q28 14 31 5Q27 28 3 29Q-25 31 -32 5Z" fill={shade(id)}/>
    <path d="M-28 -7Q-27 -13 -22 -16" stroke="#fff" strokeWidth={3} fill="none"/>
    <Letter y={open?1:-4.5} size={open?22:16}>{state}</Letter>
    {loose&&<Ticket x={0} y={12} size={12} text="ADP+Pᵢ" w={58} h={18} fill={slate}/>}
    {state==='T'&&<Ticket x={0} y={12} size={13} text="ATP" w={41} h={19} fill={gold}/>}
    {i===0&&<g transform="translate(-34 -18)">
      <circle r={13} fill="#e2f1ff" stroke={navy} strokeWidth={2}/><Letter size={14.5}>β₁</Letter>
    </g>}
  </g>
}

function Head({a,id}:{a:Rotor;id:string}){
  return <g>
    <circle r={76} fill={wash}/>
    {seq(3).map(i=><g key={i} transform={`rotate(${120*i})`}>
      <path d="M-20 -31Q-32 -21 -39 -8C-43 8 -34 21 -22 26L-5 20Q-20 4 -9 -18Z" fill={violet} stroke={navy} strokeWidth={2}/>
      <path d="M-28 -15Q-40 1 -29 13" stroke="#fff" opacity=".78" fill="none" strokeWidth={3}/>
    </g>)}
    {seq(3).map(i=><Site key={i} i={i} state={a.site(i)} id={id} q={smooth((a.t%2-1.15)/.85)}/>)}
    <Axis angle={a.angle} id={id}/>
  </g>
}

function Output({a,x,y,w,h,zh,wait,kind,focus}:{a:Rotor;x:number;y:number;w:number;h:number;zh:boolean;wait:boolean;kind:'atp'|'through';focus:string|undefined}){
  const protons=kind==='through'
  const label=protons?zh?'整圈回流 H⁺':'Full turns · H⁺':zh?'释放 ATP':'ATP released'
  const value=protons?a.protons:a.atp
  const pending=protons&&!wait&&a.t>0&&!a.whole
  const color=protons?warm:shaft
  const n=protons?a.n:3
  const dx=protons?Math.min(16,w/24):Math.min(45,w*.12)
  const dy=Math.min(16.5,h*.043)
  return <g {...spot(kind,label+' '+(wait?'?':value))} data-pool={kind}>
    {focus===kind&&<path d={`M${x-w*.19} ${h*.742}h${w*.38}`} stroke={color} strokeWidth={3.4}/>}
    <Tag x={x} y={y} color={color} strong size={16}>{label}　{wait?'?':pending?'…':value}</Tag>
    {pending&&<Tag x={x} y={y+dy*2} color={muted} size={15}>{zh?'转满一圈再数':'Count at a full turn'}</Tag>}
    {!wait&&seq(value).map(i=>{
      const xx=x+(i%n-(n-1)/2)*dx
      const yy=y+dy*(1.08+Math.floor(i/n))
      return protons?<Proton key={i} x={xx} y={yy} r={dy*.455}/>:
        <g key={i} transform={`translate(${xx} ${yy})`} data-release={i+1}>
          <rect x={-17.7} y={-dy*.423} width={35.4} height={dy*.846} rx={dy*.4} fill={gold} stroke={navy} strokeWidth={1.45}/>
          <Letter size={Math.min(12,dy*.79)}>ATP</Letter>
        </g>
    })}
    {!wait&&!pending&&!value&&<path d={`M${x-8} ${y+dy*1.35}h16`} stroke={muted} strokeWidth={2}/>}
  </g>
}

export function Rotor({p,t,uid,zh,compact,pairHeight,focus}:SceneProps){
  const wait=waitingForMark(useMark())
  const a=rotorAt(p,wait?0:t)
  const w=compact?400:640,h=pairHeight??(compact?400:320),s=compact?h/400:.886
  const left=w*(compact?.247:.216),right=w-left,mid=h*(compact?.43:.412)
  const top=a.site(0),status='β₁ · '+top+' '+stateName(top,zh)
  const angle=fmt(a.angle,1)+'°'
  const rotorName=zh?'F₀ · c 环':'F₀ · c-ring'
  const sitesName=zh?'F₁ · 催化位点':'F₁ · Catalytic sites'
  const cap=compact?h*.162:mid-39
  return <g data-energy="rotor">
    <Print id={uid}/>
    <Tag x={12} y={25} anchor="start" strong size={15}>{zh?'环':'Ring'}</Tag>
    <Rail label={zh?'c 环大小':'Ring size'} x={w*.17} y={34} span={w*.212} n={p.ring!} control="ring" values={['c₈','c₁₀']}/>
    <Tag x={w*.554} y={25} strong size={15}>{zh?'整圈':'Turns'}</Tag>
    <Rail label={zh?'整圈数':'Turns'} x={w*.687} y={34} span={w*.24} start={1} n={p.turns!} control="turns" values={['1','2','3']}/>
    <path d={`M${left} ${mid}H${right}`} stroke={keyline} strokeWidth={3} strokeDasharray="4 7" opacity=".55"/>
    <Tag x={compact?left:w/2} y={cap} color={keyline} size={17} strong>{rotorName}</Tag>
    <Tag x={compact?right:w/2} y={compact?cap:cap+82} color={keyline} size={17} strong>{sitesName}</Tag>
    {!compact&&<Tag x={w/2} y={mid+6} size={16} strong color={shaft}>{zh?'同轴转动':'One shaft'}</Tag>}
    <g transform={`translate(${left} ${mid}) scale(${s})`} {...spot('ring',rotorName+' '+a.n)}>
      <Ring a={a} id={uid}/>
    </g>
    <g transform={`translate(${right} ${mid}) scale(${s})`} {...spot('pocket',status)}>
      <Head a={a} id={uid}/>
    </g>
    <Tag x={left} y={h*.709} size={16.5} strong color={focus==='angle'?shaft:ink}>{zh?'累计转角 ':'Total '} {angle}</Tag>
    <Tag x={right} y={h*.709} size={16.5} strong color={focus==='pocket'?shaft:ink}>{status}</Tag>
    <path d={`M10 ${h*.742}H${w-10}M${w/2} ${h*.771}V${h*.97}`} stroke={faint} strokeWidth={1.5}/>
    <g data-result={!wait&&a.whole===p.turns?a.atp:undefined}>
      <Output {...{a,w,h,zh,wait,focus}} x={left} y={h*.81} kind="through"/>
      <Output {...{a,w,h,zh,wait,focus}} x={right} y={h*.81} kind="atp"/>
    </g>
  </g>
}
