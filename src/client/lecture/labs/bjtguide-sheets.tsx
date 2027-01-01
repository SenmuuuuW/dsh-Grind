import {collectorWave,swingLimit,type GuideState} from '../../../model/lecture/labs/bjtguide-principles.js'
import {Arrow,Guide,Pin,Tag,blue,faint,muted,poly,spot,teal,warm} from './paper.js'
import {Ground,Junction,Wire,navy} from './devices-paper.js'
import {Label,Tap} from './step-paper.js'
import {Npn,Port,Resistor,Sweep} from './bjtguide-paper.js'

export type Part={a:GuideState;trying:boolean}
export function Bias({a,trying}:Part){
  const {m,k,zh}=a,divider=m===6,separate=m===7
  const base=divider?'R₁':'RB',low=k===0||k===1,high=k>=2
  const active=low?blue:navy,collector=high?teal:navy
  return <g>
    <Wire d={separate?'M87 29h40M253 29h40':'M107 29H273'}/>
    {separate?<g>
      <Tag x={107} y={18} size={18} color={blue} strong>VBB</Tag>
      <Tag x={273} y={18} size={18} color={teal} strong>VCC</Tag>
    </g>:<g>
      <Tag x={190} y={16} size={18} strong color={navy}>VCC</Tag>
      <Wire d="M190 20V29"/><Junction x={190} y={29}/>
    </g>}
    <Wire d="M107 29V132H231" tone={active} width={low?3.3:2.4}/>
    <Resistor x={107} y={71} word={base} id="baseBias" tone={active} hot={k===0}/>
    <Tag x={72} y={77} size={19} strong color={active}>{base}</Tag>
    {divider&&<Tag x={140} y={76} size={17} color={blue}>I₁</Tag>}
    <Arrow x1={107} y1={96} x2={107} y2={121} color={blue} width={2.8}/>
    <Arrow x1={134} y1={132} x2={201} y2={132} color={blue} width={3}/>
    <Tag x={164} y={121} size={17} color={blue} strong>IB</Tag>
    <Wire d="M273 29V94" tone={collector} width={high?3.35:2.4}/>
    <Resistor x={273} y={60} size={34} id="collectorR" word="RC" tone={collector} hot={k===2}/>
    <Tag x={310} y={66} size={19} color={collector} strong>RC</Tag>
    <Arrow x1={243} y1={40} x2={243} y2={81} color={teal} width={3}/>
    <Tag x={217} y={66} size={17} color={teal} strong>IC</Tag>
    <Wire d="M273 90H372" tone={teal}/><Junction x={273} y={90} tone={teal}/>
    <Port x={372} y={90} word="vC" id="output" color={teal}/>
    <Tag x={353} y={81} color={teal} size={18} strong>vC</Tag>
    <Npn x={231} y={132} word="NPN" id="npn" emitter={k===3?teal:navy}/>
    <Tag x={215} y={119} size={17} strong color={blue}>B</Tag>
    <Tag x={290} y={116} size={17} strong color={teal}>C</Tag>
    <Tag x={290} y={170} size={17} strong color={navy}>E</Tag>
    <Wire d="M273 170V224" tone={k===3?teal:navy}/>
    <Ground x={273} y={224}/>
    <g {...spot('input',zh?'输入耦合电容，隔断直流':'Input coupling capacitor, open for DC')}>
      <Wire d="M15 132H50M60 132H107M50 117V147M60 117V147" tone={muted} width={2.3}/>
      <Port x={15} y={132} word="vi" id="signal" color={muted}/>
      <Tag x={19} y={115} size={18} color={muted}>vi</Tag>
      <Tag x={55} y={167} size={16} color={muted}>Ci</Tag>
    </g>
    <Junction x={107} y={132} tone={blue}/>
    {divider?<g>
      <Wire d="M107 132V224"/>
      <Arrow x1={107} y1={139} x2={107} y2={165} color={blue} width={2.7}/>
      <Tag x={135} y={162} size={17} color={blue}>I₂</Tag>
      <Resistor x={107} y={191} word="R₂" id="lowerR" tone={active} hot={low}/>
      <Tag x={71} y={197} size={18} color={active} strong>R₂</Tag>
      <Ground x={107} y={224}/>
      <Resistor x={273} y={199} size={33} id="emitterR" word="RE" tone={navy} hot={k===3}/>
      <Tag x={310} y={205} size={18} strong color={navy}>RE</Tag>
    </g>:<g>
      <Label x={104} y={199} width={182} size={16} text={zh?'Ci 对直流开路':'Ci blocks DC'} tone={muted}/>
      <Label x={104} y={224} width={182} size={17} strong text={(separate?'VBB':'VCC')+' → RB → B'} tone={blue}/>
    </g>}
    {trying&&<>
      <Tap x={119} y={84} w={104} h={92} control="time" value={1.5} label={zh?'追踪基极':'Trace the base'}/>
      <Tap x={279} y={60} w={96} h={78} control="time" value={3} label={zh?'追踪集电极':'Trace the collector'}/>
      <Tap x={278} y={196} w={93} h={80} control="time" value={4.5} label={zh?'追踪射极':'Trace the emitter'}/>
    </>}
  </g>
}

// 定性几何。用同一坐标变换构造直流约束、选中一族的平坦段和交点，未引入假设量值。
export function LoadLine({a,trying}:Part){
  const {zh,f}=a,l=84,r=358,u=28,b=200
  const X=(x:number)=>l+(r-l)*x,Y=(y:number)=>b-(b-u)*y
  const v=.79-.56*f,i=1-v,x=X(v),y=Y(i)
  const curve=(v:number)=>`M${l} ${b}C${X(.03)} ${b} ${X(.015)} ${Y(v)} ${X(.135)} ${Y(v)}H${X(1.05)}`
  return <g>
    <Arrow x1={l} y1={b} x2={l} y2={5} width={2.4} color={navy}/>
    <Arrow x1={l} y1={b} x2={393} y2={b} width={2.4} color={navy}/>
    <Tag x={102} y={16} size={17} strong color={navy}>IC</Tag>
    <Tag x={371} y={190} size={17} strong color={navy}>VCE</Tag>
    <Tag x={40} y={u+4} size={15.5} color={navy}>VCC/RC</Tag>
    <Tag x={r} y={224} size={16} color={navy}>VCC</Tag>
    {[.18,.36,.54,.72,.9].map((n,j)=><Wire key={j} d={curve(n)} tone={faint} width={1.65}/>)}
    <g {...spot('load',a.rule,'line')}><Guide x={l} y={u} u={r} v={b} dash={false} width={3.1} color={teal}/></g>
    <g {...spot('curve',zh?'当前基极偏置下的输出特性':'Output characteristic at this base bias','line')}>
      <Wire d={curve(i)} tone={blue} width={2.6}/>
    </g>
    <Arrow x1={298} y1={59} x2={298} y2={14} width={2.5} color={blue}/>
    <Label x={345} y={30} text={zh?'IB 增大':'IB rises'} size={16} tone={blue} width={75}/>
    <Guide x={l} u={x} y={y} v={y} color={warm}/><Guide x={x} u={x} y={y} v={b} color={warm}/>
    <Tag x={l-8} y={y+6} anchor="end" size={17} strong color={warm}>ICQ</Tag>
    <Tag x={x} y={224} size={17} color={warm} strong>VCEQ</Tag>
    <Pin x={x} y={y} color={warm} r={7.7} id="point" word="Q (VCEQ, ICQ)"/>
    <Tag x={x+17} y={y-12} color={warm} strong size={19}>Q</Tag>
    {trying&&<Sweep x={x} y={y} left={X(.79)} right={X(.23)} label={zh?'沿负载线拖动 Q':'Drag Q along the load line'}/>}
  </g>
}
const S=(f:number)=>Math.sin(2*Math.PI*f)
export function Waves({a,trying}:Part){
  const {zh,f,m,wave}=a,l=81,r=377,top=57,X=(q:number)=>l+(r-l)*q
  // 共同电源轨。单侧受限时把静态线移近相应一端，保留另一端的完整圆峰。
  const high=179-61*swingLimit,low=179+61*swingLimit
  const gain=m===2?61:m===8?46:42
  const lower=m===9?high+gain*swingLimit:m===10?low-gain*swingLimit:179
  const x=X(f),y=lower-gain*wave.output
  const cursor:[number,number][]=wave.low&&Math.abs(x-X(.25))<61?[[8,193],[214,230]]:
    wave.high&&Math.abs(x-X(.75))<50?(m===9?[[8,143],[163,230]]:[[8,111],[132,230]]):[[8,230]]
  return <g>
    {([[top,'vi',blue],[lower,m===2?'vCE':'vC',teal]] as const).map(([v,label,color])=>
      <g key={label}>
        <Tag x={35} y={v+6} size={18} color={color} strong>{label}</Tag>
        <Guide x={l} y={v} u={r} v={v} color={muted}/>
      </g>)}
    {wave.high&&<>
      <Tag x={42} y={142} size={16} color={muted}>VCC</Tag>
      <Guide x={l} u={r} y={high} v={high} color={faint} dash={false}/>
    </>}
    {wave.low&&<>
      <Tag x={42} y={226} size={15} color={muted}>VCE,sat</Tag>
      <Guide x={l} u={r} y={low} v={low} color={faint} dash={false}/>
    </>}
    {[.25,.5,.75].map(n=><Guide key={n} x={X(n)} u={X(n)} y={8} v={230} color={faint}/>)}
    <polyline points={poly(140,q=>[X(q),top-42*S(q)])} stroke={blue} fill="none" strokeWidth={3.4} {...spot('in',zh?'输入增量':'Input increment','line')}/>
    {(wave.high||wave.low)&&<polyline points={poly(140,q=>[X(q),lower+gain*S(q)])} stroke={muted} fill="none" strokeWidth={1.7} strokeDasharray="4 5"/>}
    <polyline points={poly(140,q=>[X(q),lower-gain*collectorWave(m,q).output])} stroke={teal} fill="none" strokeWidth={3.4} {...spot('waveOut',zh?'集电极电压':'Collector voltage','line')}/>
    {[.25,.75].map(d=>{
      const dx=.25-Math.asin(swingLimit)/(2*Math.PI),sat=d===.25,line=sat?low:high
      return <g key={d}>
        {(sat?wave.low:wave.high)&&<>
          <Guide x={X(d-dx)} u={X(d+dx)} y={line} v={line} color={warm} width={4} dash={false}/>
          <Label x={X(d)} y={line+(m===9?20:-10)} width={117} size={16} strong tone={warm} text={sat?(zh?'饱和':'Saturation'):(zh?'截止':'Cutoff')} id={sat?'sat':'cut'}/>
        </>}
        {trying&&<Tap x={X(d)} y={top-42*S(d)} control="time" value={d*6} w={68} h={44}
          label={sat?(zh?'输入正峰':'Input crest'):(zh?'输入负谷':'Input trough')}/>}
      </g>
    })}
    {cursor.map(([y,v])=>
      <Guide key={y} x={x} y={y} u={x} v={v} dash={false} color={navy}/>)}
    <Pin id="waveIn" x={x} y={top-42*wave.input} color={blue} word="vi" r={6.5}/>
    <Pin id="waveProbe" x={x} y={y} color={teal} word={a.effect} r={6.5}/>
    {trying&&<Sweep x={x} y={y} left={l} right={r} label={zh?'对齐同一时刻':'Read one instant'}/>}
  </g>
}
export function Follower({a,trying}:Part){
  const {f,zh}=a,x=220+159*f
  const mid=128,y=mid-39*S(f)
  return <g>
    <Tag x={125} y={16} size={18} strong color={navy}>VCC</Tag>
    <Wire d="M111 26h28m-14 0V59"/>
    <Tag x={147} y={57} size={17} color={navy}>C</Tag>
    <Npn x={83} y={97} id="npn" word="NPN" collector={navy} emitter={teal}/>
    <Wire d="M16 97H83" tone={blue}/><Port x={16} y={97} word="vb" id="base"/>
    <Tag x={31} y={84} size={19} color={blue} strong>vb</Tag>
    <Tag x={66} y={85} size={16} color={navy}>B</Tag>
    <Wire d="M125 135V215M125 141H182" tone={teal}/>
    <Junction x={125} y={141} tone={teal}/><Port x={182} y={141} word="ve" id="out" color={teal}/>
    <Tag x={173} y={127} size={19} color={teal} strong>ve</Tag>
    <Tag x={108} y={150} size={16} color={navy}>E</Tag>
    <Resistor id="load" x={125} y={181} word="RE" tone={teal}/>
    <Tag x={164} y={187} color={teal} size={17} strong>RE</Tag>
    <Ground x={125} y={215}/>
    <Guide x={220} u={379} y={mid} v={mid} color={muted}/>
    <Tag x={257} y={38} size={17} strong color={blue}>vb</Tag>
    <Tag x={339} y={38} size={17} strong color={teal}>ve</Tag>
    {[0,1].map(i=><g key={i}>
      <Guide x={219+81*i} u={241+81*i} y={32} v={32} color={i?teal:blue} width={3.3} dash={false}/>
      <polyline points={poly(110,q=>[220+159*q,mid-(i?39:61)*S(q)])} stroke={i?teal:blue} strokeWidth={3} fill="none"
        {...spot('wave'+i,i?'ve':'vb','line')}/>
    </g>)}
    <Guide x={x} u={x} y={56} v={199} color={navy} dash={false}/>
    <Pin x={x} y={mid-61*S(f)} id="vb" color={blue} word="vb" r={6.5}/>
    <Pin x={x} y={y} id="ve" color={teal} word="ve" r={5}/>
    <Label x={298} y={222} size={16} width={186} tone={navy} text={zh?'交流增量 · 同相':'AC · in phase'}/>
    {trying&&<Sweep x={x} y={y} left={220} right={379} label={zh?'比较两条波形':'Compare traces'}/>}
  </g>
}
