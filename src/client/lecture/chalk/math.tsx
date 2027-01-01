import { useEffect, useRef, useState } from 'react'
import { mathState } from '../../../model/lecture/chalk/math-state.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { Curves } from './math-curves.js'
import { Geometry } from './math-geometry.js'
import { Data } from './math-data.js'
import { ink, sub } from './math-grid.js'

/** Lay out at the actual board width, including the second frame in a comparison. */
export function View(props:ChalkViewProps){
  const ref=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState<number>()
  useEffect(()=>{
    const element=ref.current
    if(!element||typeof ResizeObserver==='undefined')return
    const measure=()=>{
      const px=Math.floor(element.getBoundingClientRect().width)
      if(px>0)setWidth(px)
    }
    const observer=new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return ()=>observer.disconnect()
  },[])
  const w=Math.max(215,Math.min(720,width??(props.narrow?310:570)))
  const p=props.hidden?{...props,edit:undefined}:props
  let state,peer
  try{
    state=mathState(p.scene,p.zh)
    if(!p.hidden&&p.peer?.domain==='math')peer=mathState(p.peer,p.zh)
  }catch{
    return <p style={{color:sub}}>{p.zh?'这组条件下有对象无法确定，换一个值或回到板书。':'An object is undefined. Change a value or return to the lesson.'}</p>
  }
  return <div ref={ref} style={{maxWidth:720,width:'100%',minWidth:0,marginInline:'auto',color:ink,fontSize:14,lineHeight:1.45,fontVariantNumeric:'tabular-nums'}}>
    {!!state.plots.length&&<Curves p={p} state={state} peer={peer} w={w}/>}
    {!!state.geo.length&&!state.plots.length&&<Geometry p={p} state={state} peer={peer} w={w}/>}
    {state.data.map(series=><Data key={series.part.id} p={p} data={series} w={w}/>)}
  </div>
}
