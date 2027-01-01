import {clamp} from '../../../model/lecture/labs/lab-kit.js'
import {jointAt,onPin,truss,type Force,type NodeId,type Truss} from '../../../model/lecture/labs/mechanisms-truss.js'
import {Arrow,blue,Drag,Guide,muted,paper,spot,teal,useMark,waitingForMark,warm,type SceneProps} from './paper.js'
import {Txt} from './p18-ink.js'
import {Tap,Threshold} from './step-paper.js'
import {Dimension,Engraving,Grip,halo,Journal,navy,num,paint,signed,wash} from './mechanisms-paper.js'

type Point={x:number;y:number}
type Plate={s:Truss;props:SceneProps;edit:boolean;node:NodeId}
const members=['AC','BC','AB'] as const
const tone=(n:number)=>n>0?teal:n<0?warm:muted
const state=(n:number,zh:boolean)=>n>0?(zh?'拉':'Tension'):n<0?(zh?'压':'Compression'):(zh?'零杆':'Zero')
const forceColor=(f:Force)=>f.member?tone(f.value):f.key==='P'?blue:navy
const point=(a:Point,b:Point,k:number)=>({x:a.x+k*(b.x-a.x),y:a.y+k*(b.y-a.y)})

function Shoe({at,roller,uid}:{at:Point;roller:boolean;uid:string}){
  return <g transform={`translate(${at.x} ${at.y})`}>
    <path d={roller?'M0 -3L-14 15H14Z':'M0 -3L-16 22H16Z'} fill={paint(uid,'steel')} stroke={navy} strokeWidth={1.8}/>
    {roller&&[-9,0,9].map(cx=><circle key={cx} cx={cx} cy={18.5} r={3.1} stroke={navy} strokeWidth={1.6} fill={paper}/>)}
    <rect x={-21} y={23} width={42} height={7} fill={paint(uid,'hatch')}/>
    <path d="M-21 23H21" stroke={navy} strokeWidth={2}/>
  </g>
}
function Strut({a,b,name,n,uid,zh,hide,from}:{a:Point;b:Point;name:string;n:number;uid:string;zh:boolean;hide:boolean;from:number}){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)*180/Math.PI
  const c=hide?navy:tone(n),off=name==='AC'?1:-1
  const offset=name==='AB'?16:20
  const mx=(a.x+b.x)/2+off*dy/d*offset,my=(a.y+b.y)/2-off*dx/d*offset
  const label=hide?name:`${name} · ${state(n,zh)} ${num(Math.abs(n))} kN`
  const j=from>0?a:b,q=from>0?b:a
  const near=point(j,q,Math.min(11/d,.22)),far=point(j,q,Math.min(45/d,.52))
  const first=n>0?near:far,last=n>0?far:near
  const empty=!hide&&!n
  return <g {...spot('bar-'+name,label,'line')} data-bar={name} data-condition={hide?undefined:n>0?'tension':n<0?'compression':'zero'}>
    <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
      {empty?<path d={`M0 0H${d}`} stroke={muted} strokeWidth="4" strokeDasharray="5 6" opacity={.78}/>:
        <>
          <rect x={0} y={-5.75} width={d} height={11.5} fill={paint(uid,hide?'steel':n<0?'copper':'alloy')}
            stroke={navy} strokeWidth={1.8}/>
          <path d={`M3 -2H${d-3}M3 2H${d-3}`} fill="none" stroke={c} opacity={.48} strokeWidth={1.3}/>
        </>}
    </g>
    {!hide&&!!from&&n!==0&&<g data-pin-force={name}>
      <Arrow x1={first.x} y1={first.y} x2={last.x} y2={last.y} color={paper} width={5.8}/>
      <Arrow x1={first.x} y1={first.y} x2={last.x} y2={last.y} color={c} width={3.3}/>
    </g>}
    <g style={halo}>
      <Txt x={mx} y={my+5} text={name} w={33} size={15} bold c={c}/>
    </g>
  </g>
}

function Frame({s,props,edit,node,hide}:Plate&{hide:boolean}){
  const {compact,uid,zh,counterpart}=props,w=compact?400:364,base=compact?147:205
  const L=Math.max(s.L,counterpart?.span??0),h=Math.max(s.h,counterpart?.height??0)
  const k=Math.min((w-88)/L,(base-65)/h)
  // For extremely flat or tall specimens the frame alone needs separate
  // axes to keep the pins apart. The force polygon always stays isotropic.
  const sx=Math.max(k,(w-88)*.55/s.L),sy=Math.max(k,(base-65)*.56/s.h)
  const a={x:(w-sx*s.L)/2,y:base},b={x:w-a.x,y:base},c={x:a.x+sx*s.x,y:base-sy*s.h}
  const pins={A:a,B:b,C:c},axial={AC:s.ac,BC:s.bc,AB:s.ab}
  const resize=sx!==sy
  const P=21+14*s.W/(12+s.W)
  return <g data-truss="">
    <Txt x={w*.15} y={20} w={w*.28} text={`x = ${num(s.x)} m`} c={navy} size={16} id="apex"/>
    <Txt x={w*.5} y={20} w={w*.36} text={`P = ${num(s.W)} kN`} c={blue} bold id="load"/>
    <Txt x={w*.85} y={20} w={w*.28} text={`h = ${num(s.h)} m`} c={navy} size={16} id="height"/>
    <Shoe at={a} roller={false} uid={uid}/>
    <Shoe at={b} roller uid={uid}/>
    {s.x>0&&s.x<s.L&&<>
      <Guide x={c.x} u={c.x} y={c.y} v={base+33} color={muted} width={1.3}/>
      {c.x-a.x>34&&b.x-c.x>18&&<Dimension x1={a.x} x2={c.x} y={base+34}/>}
      {c.x-a.x>66&&b.x-c.x>26&&<Txt x={(a.x+c.x)/2} y={base+28} text="x" w={24} size={15} c={muted}/>}
    </>}
    {members.map(name=>{
      const i=name[0] as NodeId,j=name[1] as NodeId
      return <Strut key={name} uid={uid} a={pins[i]} b={pins[j]} name={name} n={axial[name]} zh={zh} hide={hide}
        from={i===node?1:j===node?-1:0}/>
    })}
    {(['A','B','C'] as const).map(k=>{
      const p=pins[k],side=k==='C'?1:k==='A'?-1:1
      return <g key={k} {...spot('pin-'+k,(zh?'节点 ':'Joint ')+k)}>
        {!hide&&k===node&&<circle cx={p.x} cy={p.y} r={15.5} stroke={blue} strokeWidth={2.2} fill="none" strokeDasharray="3 4"/>}
        <Journal {...p} r={k==='C'?9:7.8} c={k==='C'?blue:navy}/>
        <g style={halo}>
          <Txt x={p.x+side*(k==='C'?24:31)} y={p.y+(k==='C'?-9:5)} w={24} text={k} size={17} c={navy} bold/>
        </g>
        {edit&&k!=='C'&&<Tap {...p} control="time" value={k==='A'?6:9} label={(zh?'看节点 ':'Inspect joint ')+k}/>}
      </g>
    })}
    {s.W>0&&<Arrow x1={c.x} y1={c.y-P-11} x2={c.x} y2={c.y-11} color={blue} width={3.4}/>}
    {edit&&<>
      <Grip {...c} c={blue} space={11}/>
      <Drag cx={c.x} cy={c.y-P-12} control="load" fixed r={16} at="keep" value={(_,v)=>s.W+(v-c.y+P+12)*Math.max(12,s.W)/52}
        label={zh?'上下拖动改变向下荷载':'Drag vertically to change the downward load'}/>
      <Drag cx={c.x} cy={c.y} control="apex" fixed r={20} at="keep" value={x=>clamp((x-a.x)/sx,0,s.L)}
        vertical={{control:'height',value:(_,y)=>Math.max(.01,(base-y)/sy)}} label={zh?'移动顶点 C，左右调 x，上下调高度':'Move C. Left or right for x, up or down for height'}/>
    </>}
    {!hide&&[a,b].map((p,i)=>{
      const force=i?s.rb:s.ra,key=i?'RB':'RA',length=s.W?40*force/s.W:0
      return <g key={key} data-reaction={key}>
        {force>0&&<>
          <Arrow x1={p.x} y1={base+10+length} x2={p.x} y2={base+10} color={paper} width={5.5}/>
          <Arrow x1={p.x} y1={base+10+length} x2={p.x} y2={base+10} color={navy} width={3.2}/>
        </>}
        <Txt x={w*(i?.83:.17)} y={base+65} w={w*.33} size={16} text={`${key} ${num(force)} kN`} c={navy} bold id={key.toLowerCase()}/>
      </g>
    })}
    <Txt x={w/2} y={base+65} w={w*.3} c={muted} text={`L = ${num(s.L)} m`} size={16} id="span"/>
    {resize&&<g style={halo}><Txt x={w*.5} y={base+47} w={w*.38} c={muted} size={13}
      text={zh?'支架示意，非等比':'Frame not to scale'}/></g>}
    {!compact&&<Txt x={w/2} y={304} w={w-14} size={16} c={muted}
      text={zh?'A 铰支 · B 滚支 · 仅 C 受载':'A pinned · B on rollers · Load at C'}/>}
  </g>
}

function Predict({compact,zh}:SceneProps){
  const w=compact?400:268,y=compact?248:57
  return <g transform={`translate(${compact?0:370} 0)`} data-assumptions="">
    <Txt x={w/2} y={y} w={w-16} text={zh?'只看底杆 AB 对 A 的力':'How does AB act on A?'} c={navy} bold size={18}/>
    {[-1,1].map(dir=>{
      const cx=w*.48,cy=y+(compact?48:78)*(dir<0?1:2)
      return <g key={dir}>
        <rect x={cx} y={cy-5} width={w*.37} height={10} rx={3} fill={wash(navy,16)} stroke={navy} strokeWidth={1.5}/>
        <Journal x={cx+w*.37} y={cy} r={6}/>
        <Arrow x1={cx+(dir<0?62:10)} y1={cy} x2={cx+(dir<0?10:62)} y2={cy} color={blue} width={3}/>
        <Journal x={cx} y={cy} r={8}/>
        <Txt x={w*.23} y={cy+5} w={w*.407} size={16} text={dir<0?(zh?'受压  −':'Compression  −'):(zh?'受拉  +':'Tension  +')} c={navy}/>
      </g>
    })}
    <Txt x={w/2} y={compact?386:288} w={w-10} size={16} c={muted}
      text={zh?'AB 也可能是零杆。':'AB could also carry zero force.'}/>
  </g>
}

function Polygon({s,props,edit,node}:Plate){
  const {compact,zh,t,counterpart}=props,dy=compact?241:26,w=compact?400:269
  const forces=onPin(s,node),{part}=jointAt(t),peer=counterpart?truss(counterpart):null
  const limits=(q:Truss)=>[q.ab,node==='C'?q.W:node==='A'?q.ra:q.rb] as const
  const [dx,dyForce]=limits(s),[dx2,dy2]=peer?limits(peer):[0,0]
  const k=Math.min((compact?117:145)/(Math.max(dx,dx2)||1e-12),(compact?92:110)/(Math.max(dyForce,dy2)||1e-12))
  const pts:Point[]=[{x:0,y:0}]
  for(const f of forces){const z=pts.at(-1)!;pts.push({x:z.x+k*f.x,y:z.y-k*f.y})}
  const cx=compact?94:w/2,cy=compact?322:128
  const offsetX=cx-(Math.min(...pts.map(p=>p.x))+Math.max(...pts.map(p=>p.x)))/2
  const offsetY=cy-(Math.min(...pts.map(p=>p.y))+Math.max(...pts.map(p=>p.y)))/2
  const side=node==='A'?1:-1
  return <g transform={`translate(${compact?0:371} 0)`} data-polygon={node}>
    <Txt x={compact?82:42} y={dy} w={compact?153:81} text={zh?'节点平衡':'Joint'} c={navy} bold/>
    {(['C','A','B'] as const).map((j,i)=>{
      const x=w-(compact?176:145)+i*(compact?70:55)
      return <g key={j}>
        <Txt x={x} y={dy} w={39} text={j} c={j===node?blue:muted} size={19} bold={j===node}/>
        {j===node&&<Guide x={x-14} u={x+14} y={dy+7} v={dy+7} dash={false} width={2.5} color={blue}/>}
        {edit&&<Tap x={x} y={dy-5} w={49} h={34} control="time" value={3*(i+1)} label={(zh?'检查节点 ':'Inspect joint ')+j}/>}
      </g>
    })}
    {!dyForce?<Txt x={cx} y={cy+5} w={compact?162:w-20} text={zh?'该点各力为零':'All forces zero'} c={muted} size={16}/>:
      <g transform={`translate(${offsetX} ${offsetY})`}>
        <polygon points={pts.map(p=>`${p.x},${p.y}`).join(' ')} fill={blue} opacity={.06}/>
        {forces.map((f,i)=>{
          if(!f.value)return null
          const a=pts[i]!,b=pts[i+1]!,d=Math.hypot(f.x,f.y),m=point(a,b,.5),colour=forceColor(f)
          const nx=-side*f.y/d,ny=-side*f.x/d,slip=dx?0:3*nx
          const progress=clamp(part-i),cursor=point(a,b,progress)
          return <g key={f.key} {...spot('force-'+f.key,`${f.key} ${num(f.value)} kN`,'line')} data-force={f.key}>
            <g opacity={progress===1?1:.35}>
              <Arrow x1={a.x+slip} y1={a.y} x2={b.x+slip} y2={b.y} width={3.2} color={colour}/>
            </g>
            {progress>0&&progress<1&&<>
              <Guide x={a.x+slip} y={a.y} u={cursor.x+slip} v={cursor.y} color={colour} width={3.3} dash={false}/>
              <circle cx={cursor.x+slip} cy={cursor.y} r={4.8} fill={colour}/>
            </>}
            {d*k>9&&<g style={halo}><Txt x={m.x+nx*19} y={m.y+ny*15+5} w={32} text={f.key} c={colour} size={15} bold/></g>}
          </g>
        })}
        <circle r={3.8} fill={paper} stroke={blue} strokeWidth={1.8}/>
      </g>}
    <g data-answer="">
      {forces.map((f,i)=>{
        const y=compact?287+i*40:231+i*33,x=compact?202:18,c=forceColor(f)
        const detail=f.member?state(f.value,zh):f.value<0?'↓':f.value>0?'↑':''
        const label=compact&&!zh&&f.member&&f.value?(f.value>0?'Pull':'Push'):detail
        return <g key={f.key} {...spot('reading-'+f.key,`${f.key} ${detail} ${num(f.value)} kN`)}>
          <Txt x={x} y={y} align="start" w={32} text={f.key} c={c} bold/>
          <Txt x={x+(compact?72:88)} y={y} w={compact?75:102} text={label} size={16} c={muted}/>
          <Txt x={w-9} y={y} w={compact?78:104} align="end" text={`${f.member?signed(f.value,4):num(Math.abs(f.value),4)} kN`} c={c} bold size={16}/>
        </g>
      })}
    </g>
  </g>
}

export function JointTruss(props:SceneProps){
  const {p,t,compact,uid,zh}=props,m=useMark(),hide=waitingForMark(m)
  const s=truss(p)
  if(!s)return <Threshold w={compact?400:640} h={compact?400:320} label={zh?'顶点投影落在跨度外':'C projects outside the span'}
    value={p.apex!} bound={p.span!} goal="below" now={`x = ${num(p.apex!)} m`} rule={`0 ≤ x ≤ ${num(p.span!)} m`}
    adjust={zh?'移回 C 的投影或增大跨度':'Bring C back or increase the span'}/>
  const at={s,props,edit:!m&&!(props.paired&&!props.trying),node:jointAt(t).node}
  return <g>
    <Engraving uid={uid}/>
    <Frame {...at} hide={hide}/>
    {hide?<Predict {...props}/>:<Polygon {...at}/>}
  </g>
}
