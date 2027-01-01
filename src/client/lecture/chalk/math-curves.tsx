import { useId } from 'react'
import type { ReactNode } from 'react'
import { cutsBetween, seq } from '../../../model/lecture/chalk/math-curves.js'
import type { Curve, Operation } from '../../../model/lecture/chalk/math-curves.js'
import { numberStr as n, texNum } from '../../../model/lecture/chalk/math-expression.js'
import type { MathState } from '../../../model/lecture/chalk/math-state.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { bookish } from '../../../model/lecture/chalk/readable.js'
import { acc, blue, Board, clamp, color, dash, green, grid, Handle, hot, ink, InkLine, MathInk, mix, NumberInput, paper, Place, round, sliderStep, span, sub, Tags } from './math-grid.js'
import { insertSamples, regionPaint, RegionReadout } from './math-regions.js'
import { BandPatterns, bandInk, compareKeys, pointName, PointList } from './math-region-key.js'
import { corners, type XY } from '../../../model/lecture/chalk/math-geometry.js'
import { shape, vectorKind } from './math-geometry.js'
import { plotPoints, plotShapes, squareUp, usePlotMarks } from './math-plot-mark.js'
import { RegionEditor } from './math-region-editor.js'
import type { Grid, Tag } from './math-grid.js'

/** A pole does not join its two branches. Never use a common clipping height to
 * turn a large finite value into a horizontal segment at the edge. */
function path(f:Curve,g:Grid,marks:Operation[]){
  const xs=insertSamples(f,marks)
  let prev=NaN,start=false,s=''
  for(const [i,value] of (xs??f.samples).entries()){
    const x=xs?value:f.lo+(f.hi-f.lo)*i/(f.samples.length-1),y=xs?f.fn(x):value
    if(!Number.isFinite(y)||Math.abs(y)>1e15||Math.abs(g.Y(y))>1e6){start=false;continue}
    const separate=!start||cutsBetween(f,prev,x)
    s+=(separate?'M':'L')+g.X(x).toFixed(2)+' '+g.Y(y).toFixed(2)
    start=true;prev=x
  }
  return s
}
function frame(state:MathState,w:number,hidden:boolean,peer?:MathState){
  const plots=state.plots.concat(peer?.plots??[])
  const marks=state.marks.concat(peer?.marks??[])
  let left=Math.min(...plots.map(f=>f.lo)),right=Math.max(...plots.map(f=>f.hi))
  let ys:number[]=[]
  for(const f of plots){
    const bands=marks.filter(m=>m.region&&(m.f===f||m.g===f)).flatMap(m=>m.region!.sections)
    // Never let the unbounded tails flatten a small bounded region.
    const interior=bands.flatMap(s=>seq(81,i=>f.fn(s.a+(s.b-s.a)*i/80)))
    const values=(interior.length?interior:f.samples).filter(v=>Number.isFinite(v)&&Math.abs(v)<1e15).sort((a,b)=>a-b)
    const trim=f.cuts.length&&values.length>40?Math.floor(values.length*.035):0
    ys.push(values[trim]!,values[values.length-1-trim]!)
  }
  if(!hidden)for(const m of marks){
    if(m.y!==undefined)ys.push(m.y)
    if(m.second!==undefined)ys.push(m.f.fn(m.second))
    if(m.roots)ys.push(...m.roots.map(x=>m.f.fn(x)))
  }
  if(!hidden)for(const point of [...plotPoints(state),...plotPoints(peer)]){
    const [x,y]=point.ps[0]!
    left=Math.min(left,x);right=Math.max(right,x);ys.push(y)
  }
  for(const o of [...plotShapes(state),...plotShapes(peer)])for(const [x,y] of o.part.kind==='line'?[]:corners(o)){
    left=Math.min(left,x);right=Math.max(right,x);ys.push(y)
  }
  const hasArea=marks.some(m=>m.part.kind==='integral'&&!m.g)
  let bottom=Math.min(...ys),top=Math.max(...ys)
  if(hasArea||Math.abs(bottom)<3*(top-bottom))bottom=Math.min(0,bottom)
  if(hasArea||Math.abs(top)<3*(top-bottom))top=Math.max(0,top)
  ;[bottom,top]=span(bottom,top,.1)
  ;[left,right]=span(left,right,.04)
  return grid(w,w<385?258:Math.min(335,w*.61+36),{left,right,bottom,top},squareUp(state))
}
function band(m:Operation,g:Grid,polarity:number){
  const {part:p,f,g:other}=m,lo=Number(p.from),hi=Number(p.to)
  const n=Number(p.slices??220),dx=(hi-lo)/n
  let plot=''
  for(let i=0;i<n;i++){
    const l=lo+dx*i,r=l+dx,x=(l+r)/2,h=f.fn(x),k=other?.fn(x)??0
    if((h-k)*(p.unsigned?1:Math.sign(dx))*polarity<=0)continue
    const a=p.slices?x:l,b=p.slices?x:r
    const X=(v:number)=>g.X(v).toFixed(2),Y=(v:number)=>g.Y(v).toFixed(2)
    plot+=`M${X(l)} ${Y(f.fn(a))}L${X(r)} ${Y(f.fn(b))}V${Y(other?.fn(b)??0)}L${X(l)} ${Y(other?.fn(a)??0)}Z`
  }
  return plot
}
function Shade({mark:m,g,prefix}:{mark:Operation;g:Grid;prefix:string}){
  const p=m.part,from=Number(p.from),to=Number(p.to)
  return <g>
    {[1,-1].map(v=>{
      const c=p.unsigned?green:v>0?blue:hot
      return <path key={v} fill={'url(#'+prefix+(c===blue?'a':c===hot?'b':'c')+')'}
        d={band(m,g,v)} stroke={c} strokeOpacity={p.slices?.75:0} strokeWidth={.9}/>
    })}
    {[from,to].map((x,i)=><path key={i} d={`M${g.X(x)} ${g.b}V${g.t}`} stroke={ink} strokeDasharray="4 5" strokeWidth={1} opacity={.55}/>)}
  </g>
}
const labelTex=(s:string)=>/^[a-zA-Z](?:\d+)?$/.test(s)?s[0]+(s.length>1?'_{'+s.slice(1)+'}':''):''
const axisName=(p:Curve,axis:'x'|'y')=>{
  const given=p.part[axis+'Label']
  return typeof given==='string'&&given.length<=7?given:axis
}
function label(m:Operation,zh:boolean){
  const name=labelTex(m.f.part.id)||'f'
  if(m.part.kind==='integral'){
    const other=m.g?'-'+(labelTex(m.g.part.id)||'g')+'(x)':''
    const source=name+'(x)'+other
    const fn=m.part.unsigned?'\\left|'+source+'\\right|':other?'\\left('+source+'\\right)':source
    return <MathInk body={'\\int_{'+texNum(Number(m.part.from))+'}^{'+texNum(Number(m.part.to))+'}'+fn+'\\,\\mathrm{d}x\\approx '+texNum(m.value!)}/>
  }
  if(m.part.kind==='vertex')return m.note
  if(m.roots?.length&&m.roots.length<5)return m.roots.map((x,i)=><span key={i} style={{display:'inline-block',marginRight:12}}>{m.roots!.length===1?'':'P'+(i+1)+' '}({n(x)}, {n(m.g?m.f.fn(x):0)})</span>)
  if(m.roots)return m.note
  if(m.slope!==undefined&&m.x!==undefined){
    const at=texNum(m.x)
    const head=m.second!==undefined?
      '\\frac{'+name+'('+texNum(m.second)+')-'+name+'('+at+')}{'+texNum(m.second)+'-('+at+')}':
      name+'^{\\prime}('+at+')'
    return <MathInk body={head+'\\approx '+texNum(m.slope)}/>
  }
  return m.x===undefined?m.note:<MathInk body={name+'('+texNum(m.x)+')\\approx '+texNum(m.y!)}/>
}

export function Curves({state,peer,p,w}:{state:MathState;peer?:MathState|undefined;p:ChalkViewProps;w:number}){
  const {zh,edit,hidden,asked}=p,plots=state.plots,marks=state.marks
  const prefix='dt2-math'+useId().replace(/[^a-z0-9]/ig,'')
  const g=frame(state,w,hidden,peer),{X,Y}=g
  const tags:Tag[]=[],points:ReactNode[]=[],body:ReactNode[]=[]
  const keys=compareKeys(hidden?[]:marks)
  const layers:{area:number;nodes:ReactNode[]}[]=[]
  const probes=marks.filter(m=>m.part.kind==='probe')
  const [a,b]=probes
  const strip=!hidden&&probes.length===2&&a&&b&&a.f!==b.f&&a.x===b.x&&
    probes.every(m=>state.scene.focus?.includes(m.part.id))
  if(strip){
    const x=X(a.x!),from=Y(a.y!),to=Y(b.y!)
    body.push(<g key="gap" pointerEvents="none" data-strip="">
      <path d={'M'+x+' '+from+'V'+to} stroke={green} strokeWidth={12} opacity={.18}/>
      <path d={'M'+x+' '+from+'V'+to} stroke={green} strokeWidth={3.5}/>
    </g>)
  }
  const hideCurves=hidden&&!asked&&marks.some(m=>m.part.kind==='cross')
  const hideMeasure=hidden&&marks.some(m=>m.part.kind==='probe')
  const keyStep=sliderStep(g.right-g.left)
  for(const f of plots){
    const first=f.samples.findIndex(v=>Number.isFinite(v))
    if(!hideCurves&&first>=0)body.push(<path key={f.part.id} d={path(f,g,marks)} stroke={color(f.serial)} strokeWidth={2.45}
      fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash(f.serial)}
      {...acc(f.part.id,f.part.id+'(x) = '+String(f.part.fn),p)}/>)
  }
  for(const [idx,m] of marks.entries()){
    const key=keys.get(m)
    const id=m.part.id,c=key?bandInk(key):marks.length>1?color(idx+1):green
    if(m.region){
      if(!hidden||asked){
        const fill=regionPaint(m,p,g,prefix,tags,key)
        // A containing region goes underneath its smaller neighbour regardless of author order.
        layers.push({area:m.region.area??0,nodes:fill.body});points.push(...fill.over)
      }
      continue
    }
    if(m.part.kind==='integral'){
      const a=Number(m.part.from),b=Number(m.part.to),axis=clamp(Y(0),g.t+5,g.b-5)
      if(!hidden||asked)body.unshift(<g key={id} {...acc(id,hidden?'':m.note,p)}><Shade mark={m} g={g} prefix={prefix}/></g>)
      for(const [i,v] of [a,b].entries()){
        const attr=i?'to':'from'
        const name=(i?(zh?'上限':'Upper limit'):(zh?'下限':'Lower limit'))+' '+n(v)
        const lo=Math.max(m.f.lo,m.g?.lo??m.f.lo),hi=Math.min(m.f.hi,m.g?.hi??m.f.hi)
        if(hidden)tags.push({x:X(v),y:axis,text:n(v),c:ink,id})
        points.push(<Handle key={id+attr} id={id} x={X(v)} y={axis} c={c} name={name} value={v} pick={p.pick}
          move={edit?(x,y,k)=>edit({set:[{id,[attr]:clamp(round(k?v+(x||y)*keyStep:g.valX(x),keyStep/10),lo,hi)}]}):undefined}/>)
      }
      continue
    }
    if(hidden){
      if(m.x!==undefined&&!(asked&&m.part.kind==='vertex')){
        const x=m.x
        body.push(<path key={id} stroke={sub} strokeDasharray="4 4" d={`M${X(x)} ${g.b}V${g.t}`}/>)
        if(hideMeasure&&p.predict){
          points.push(<Place key={id} x={g.l} y={g.t} w={g.r-g.l} h={g.b-g.t} label={m.label}
            move={(_,y,arrow)=>p.predict?.(round(arrow?(p.guess??0)+arrow*sliderStep(g.top-g.bottom):g.valY(y),sliderStep(g.top-g.bottom)/10))}/>)
          if(p.guess!==undefined)points.push(<circle key={id+'prior'} cx={X(x)} cy={clamp(Y(p.guess),g.t,g.b)} fill={hot} r={6} pointerEvents="none"/>)
        }
      }
      continue
    }
    if(m.roots){
      for(const [i,x] of m.roots.entries()){
        const y=m.g?m.f.fn(x):0,where='('+n(x)+', '+n(y)+')'
        const pin=key?pointName(key,i):'P'+(i+1)
        if(key||m.roots.length>1&&m.roots.length<5){
          // The tag starts just to the right of the crossing. Put it on the
          // less crowded side of the two local branches, leaving tiny gaps visible.
          const right=x+17/g.dx,h=Y(y)
          const yy=key?[m.f,m.g].map(f=>Y(f?.fn(right)??0)).filter(Number.isFinite):[]
          const room=(dy:number)=>Math.min(...yy.map(v=>Math.abs(v-(h+dy))))
          const lower=key&&h+16<=g.b+2&&room(12)>room(-14)
          tags.push({x:X(x),y:h,text:pin,id,c,up:!lower})
        }
        points.push(<g key={id+i} {...acc(id,key?pin+' '+where:where,p)}>
          <path d={`M${X(x)} ${Y(y)}V${clamp(Y(0),g.t,g.b)}`} stroke={c} strokeDasharray="3 3"/>
          <circle cx={X(x)} cy={Y(y)} r={5} fill={c} stroke={paper} strokeWidth={2}/>
        </g>)
      }
      continue
    }
    if(m.x===undefined||m.y===undefined)continue
    const x=m.x,y=m.y,slope=m.slope
    const at='('+n(x)+', '+n(y)+')'
    if(m.part.kind==='vertex')body.push(<path key={id+'symmetry'} d={`M${X(x)} ${g.b}V${g.t}`} stroke={c} strokeWidth={1.3} strokeDasharray="4 4"/>)
    if(slope!==undefined){
      const line=(u:number)=>Y(y+slope*(u-x))
      body.push(<path key={id} d={`M${g.l} ${line(g.left)}L${g.r} ${line(g.right)}`}
        stroke={c} strokeWidth={2.1} strokeDasharray={m.second===undefined?undefined:'7 4'}/>)
      const stop=m.second??x+(x>(g.left+g.right)/2?-1:1)*Math.min(74/g.dx,60/(g.dy*Math.max(.01,Math.abs(slope))))
      const rise=line(stop)
      if(rise>=g.t&&rise<=g.b){
        body.push(<path key={id+'leg'} d={`M${X(x)} ${Y(y)}H${X(stop)}V${rise}Z`} stroke={mix(c,70)} strokeDasharray="3 3" fill={mix(c,9)}/>)
        if(m.second!==undefined)points.push(<circle key={id+'B'} cx={X(stop)} cy={rise} r={4.7} stroke={paper} strokeWidth={1.8} fill={c}/>)
      }
    }
    if(!strip||!probes.includes(m))body.push(<path key={id+'axis'} d={`M${X(x)} ${clamp(Y(0),g.t,g.b)}V${Y(y)}H${clamp(X(0),g.l,g.r)}`} stroke={sub} strokeWidth={1.2} strokeDasharray="4 4" fill="none"/>)
    if(strip&&probes.includes(m)){
      if(m===a)tags.push({x:X(x),y:Y(Math.max(a.y!,b.y!)),text:'x = '+n(x),c:green,id,up:true})
    }else if(m.part.kind!=='vertex')tags.push({x:X(x),y:Y(y),text:at,c:ink,id})
    points.push(<Handle id={id} key={id} x={X(x)} y={Y(y)} name={id+' '+at} value={x} c={c} pick={p.pick}
      move={edit&&m.part.kind!=='vertex'?(u,v,k)=>{
        const target=clamp(round(k?x+(u||v)*keyStep:g.valX(u),keyStep/10),m.f.lo,m.f.hi)
        if(Number.isFinite(m.f.fn(target)))edit({set:[{id,x:target}]})
      }:undefined}/>)
    if(m.part.kind==='probe'&&p.guess!==undefined)points.push(<circle key={id+'guess'} cx={X(x)} cy={clamp(Y(p.guess),g.t,g.b)} r={6} fill="none" stroke={hot} strokeDasharray="3 2"/>)
  }
  const legend=plots.map(f=><InkLine key={f.part.id} id={f.part.id} p={p} sample={f.serial}>
    {labelTex(f.part.id)?null:f.part.id+' · '}<MathInk body={(labelTex(f.part.id)?labelTex(f.part.id)+'(x)':'y')+'='+f.tex}/>
  </InkLine>)
  const axis=plots[0]!
  const strokes:[XY,XY][]=[],drawn=plotShapes(state).filter(o=>!hidden||['polygon','segment'].includes(o.part.kind))
  for(const [i,o] of drawn.entries()){
    const {id,kind}=o.part,c=vectorKind(o)?color(i+plots.length):kind==='segment'?ink:kind==='polygon'?green:color(i+plots.length)
    body.push(<g key={'shape:'+id} {...acc(id,o.note,p)}>{shape(o,g,c,false,false,tags,drawn,strokes,false)}</g>)
    if(vectorKind(o))tags.push({x:X(o.ps[1]![0]),y:Y(o.ps[1]![1]),text:String(o.part.label??(bookish(id)?id:'')),c,id})
  }
  const told=hidden?undefined:drawn.find(o=>state.scene.focus?.includes(o.part.id))??drawn.findLast(o=>o.value!==undefined)
  const overlay=usePlotMarks(state,p,g,tags,keys)
  return <div>
    <div style={{display:'flex',gap:'2px 20px',flexWrap:'wrap',alignItems:'center'}}>{legend}</div>
    <Board g={g} name={zh?'函数曲线与坐标':'Functions and coordinates'} xLabel={axisName(axis,'x')} yLabel={axisName(axis,'y')}
      over={<>{points}{overlay.marks}<Tags tags={tags} w={g.w} h={g.h} strokes={strokes}/></>}>
      <defs>{[blue,hot,green].map((c,i)=><pattern key={c} id={prefix+'abc'[i]} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={i===1?'rotate(-30)':'rotate(30)'}>
        <rect width="6" height="6" fill={mix(c,12)}/><path d="M1 0V6" stroke={mix(c,40)} strokeWidth={1.3}/>
      </pattern>)}<BandPatterns keys={keys} prefix={prefix}/></defs>
      {layers.sort((a,b)=>b.area-a.area).map(v=>v.nodes)}{body}
    </Board>
    {overlay.extra}
    {told&&<InkLine id={told.part.id} p={p}>{told.note}</InkLine>}
    {strip&&<div style={{display:'flex',flexWrap:'wrap',gap:'2px 20px'}}>
      {probes.map(m=><InkLine key={m.part.id} id={m.part.id} p={p}>{label(m,zh)}</InkLine>)}
    </div>}
    {!hidden&&marks.map(m=>{
      if(strip&&probes.includes(m))return null
      const use=keys.get(m)
      if(m.region)return <RegionReadout key={m.part.id} m={m} p={p} g={g} use={use}/>
      if(use&&m.roots)return use.inline?null:<PointList key={m.part.id} m={m} use={use} p={p}/>
      return <InkLine key={m.part.id} id={m.part.id} p={p}>
      {label(m,zh)}{m.sum!==undefined?' · '+m.part.slices+(zh?' 个矩形 ≈ ':' rectangles ≈ ')+n(m.sum):''}
    </InkLine>})}
    {edit&&marks.filter(m=>m.region).map(m=><RegionEditor key={m.part.id} m={m} p={p} use={keys.get(m)}/>)}
    {edit&&<div style={{display:'flex',gap:'6px 12px',flexWrap:'wrap'}}>
      {overlay.editor}
      {plots.flatMap(f=>f.part.kind==='shift'?['dx','dy','sx','sy'].map(k=><NumberInput key={f.part.id+k} value={Number(f.part[k]??(k.startsWith('s')?1:0))}
        label={k} onChange={value=>edit({set:[{id:f.part.id,[k]:value}]})}/>):[])}
      {marks.filter(m=>!m.region).flatMap(m=>{
        const fields=m.part.kind==='integral'?['from','to','slices']:['x','h']
        const labels:Record<string,string>=zh?{from:'下限',to:'上限',slices:'矩形数',x:'x',h:'Δx'}:{from:'From',to:'To',slices:'Slices',x:'x',h:'Δx'}
        return fields.filter(k=>typeof m.part[k]==='number'&&!state.scene.parts.some(r=>r.kind==='sweep'&&r.on===m.part.id&&r.field===k))
          .map(k=><NumberInput key={m.part.id+k} value={Number(m.part[k])} label={(marks.length>1?m.part.id+' ':'')+labels[k]}
            onChange={value=>edit({set:[{id:m.part.id,[k]:value}]})}/>)
      })}
    </div>}
  </div>
}
