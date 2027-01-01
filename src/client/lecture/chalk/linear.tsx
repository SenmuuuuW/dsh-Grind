import {useState} from 'react'
import {frame, insert, itemLabel, limit, swap, validValue} from '../../../model/lecture/chalk/linear-core.js'
import type {Entry, Lane, Operation} from '../../../model/lecture/chalk/linear-core.js'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'

const style=`
.gl-railview{max-width:642px;margin:auto;color:var(--chalk-ink);font-size:14px;line-height:1.4;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.gl-railview *{box-sizing:border-box}
.gl-railview .gl-verb{text-align:center;letter-spacing:.02em;font-weight:550;margin:0 auto 3px}
.gl-railview .gl-row{padding-block:8px}
.gl-railview .gl-head{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;padding-bottom:6px}
.gl-railview .gl-head strong{font-size:15px;font-weight:600}
.gl-railview .gl-dim,.gl-railview .gl-head small,.gl-railview summary{font-size:12px;color:var(--chalk-sub)}
.gl-railview .gl-head .gl-dim{margin-inline-start:auto}
.gl-railview .gl-path{display:grid;align-items:center;grid-template-columns:minmax(0,16%) minmax(0,1fr) minmax(0,16%);gap:4px}
.gl-railview .gl-lane{display:flex;align-items:stretch;justify-content:space-around;gap:5px;min-height:65px;padding:6px 4px;
 border-block:2px solid color-mix(in srgb,var(--chalk-ink) 65%,transparent)}
.gl-railview .gl-lane.gl-stack{border-left:3px solid color-mix(in srgb,var(--chalk-ink) 65%,transparent);border-radius:9px 0 0 9px;justify-content:flex-end}
.gl-railview .gl-lane.gl-queue{justify-content:flex-start}
.gl-railview .gl-slot{display:flex;flex:1 1 0;flex-direction:column;justify-content:center;align-items:center;min-width:0;
 max-width:96px;padding:4px 3px 5px;border:1px solid var(--chalk-line);border-bottom-width:3px;border-radius:7px;
 background:color-mix(in srgb,var(--chalk-ink) 3%,transparent);font:inherit;font-weight:580;line-height:1.3;
 color:var(--chalk-ink);text-align:center;white-space:normal}
.gl-railview .gl-slot span{max-width:100%;overflow-wrap:anywhere;word-break:normal}
.gl-railview .gl-slot small{font-size:12px;color:var(--chalk-sub);font-weight:450}
.gl-railview .gl-slot[data-cue]{border-color:currentColor;background:color-mix(in srgb,currentColor 8%,transparent)}
.gl-railview [data-cue=in]{color:var(--chalk-blue)}
.gl-railview [data-cue=out]{color:var(--chalk-hot)}
.gl-railview .gl-slot[data-cue=peek]{color:var(--chalk-green);border-style:dashed}
.gl-railview .gl-slot[data-cue] small{color:inherit}
.gl-railview button.gl-slot{cursor:pointer;touch-action:manipulation}
.gl-railview .gl-slot[aria-pressed=true]{outline:2px solid var(--chalk-blue);outline-offset:2px}
.gl-railview .gl-end{font-size:12px;color:var(--chalk-sub);text-align:center;min-width:0}
.gl-railview .gl-end b{font-size:13px;color:var(--chalk-ink);font-weight:550}
.gl-railview .gl-flow{color:var(--chalk-blue);margin:auto;display:block;max-width:100%}
.gl-railview .gl-pocket{display:flex;align-items:center;gap:3px;justify-content:center;min-width:0;flex-direction:column}
.gl-railview .gl-pocket .gl-slot{width:100%;min-width:0}
.gl-railview .gl-pocket svg{color:var(--chalk-hot)}
.gl-railview .gl-hollow{font-size:13px;color:var(--chalk-sub);text-align:center;align-self:center;margin:auto;min-width:0}
.gl-railview .gl-more{flex:none;display:grid;align-content:center;text-align:center;line-height:1.2;min-width:0;font-size:12px;color:var(--chalk-sub)}
.gl-railview summary{cursor:pointer;padding:6px 0}
.gl-railview .gl-edit{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:9px}
.gl-railview .gl-edit input,.gl-railview .gl-edit button{font:inherit;color:var(--chalk-ink);min-width:0;max-width:100%;
 border:1px solid var(--chalk-line);background:var(--chalk-paper);border-radius:8px;min-height:39px;padding:6px 10px}
.gl-railview .gl-edit input{font-size:16px;flex:1 1 90px;width:88px}
.gl-railview .gl-edit button{font-size:13px;cursor:pointer;touch-action:manipulation}
.gl-railview .gl-edit button:disabled{opacity:.5;cursor:default}
.gl-railview .gl-edit button:first-of-type{color:var(--chalk-blue)}
.gl-railview .gl-picks{display:flex;gap:6px;flex-wrap:wrap;align-items:stretch;padding:5px}
.gl-railview .gl-picks .gl-slot{flex:0 0 60px}
.gl-railview .gl-note{font-size:12px;color:var(--chalk-sub);margin-top:6px}
.gl-railview .gl-end[data-cue=peek]{color:var(--chalk-green)}
.gl-railview .gl-end[data-cue=peek] b{color:inherit}
@media(prefers-reduced-motion:no-preference){
 .gl-railview .gl-slot[data-cue=in]{animation:gl-arrive .22s ease-out}
 .gl-railview .gl-pocket{animation:gl-arrive .22s ease-out}
 .gl-railview .gl-pocket[data-left=true]{--gl-dx:12px}
 @keyframes gl-arrive{from{transform:translateX(var(--gl-dx,10px));opacity:.65}to{transform:none;opacity:1}}
}
`

function Arrow({right=false}:{right?:boolean}){
  return <svg className="gl-flow" width="33" height="13" viewBox="0 0 33 13" aria-hidden="true">
    <path transform={right?'translate(33 0) scale(-1 1)':undefined} d="M30 6.5H3m5-5-5 5 5 5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

function activity(kind:string|undefined,zh:boolean) {
  if(kind==='put')return zh?'放入':'Add'
  if(kind==='take')return zh?'取出':'Remove'
  if(kind==='peek')return zh?'只看，不取':'Look without removing'
  return zh?'按放入顺序编号':'Numbered in arrival order'
}

type Tone='in'|'out'|'peek'
export function View(p:ChalkViewProps){
  const {scene,zh,hidden,narrow}=p
  const [draft,setDraft]=useState('')
  const [first,choose]=useState('')
  const f=frame(scene,hidden)
  const editable=!hidden&&p.edit
  const op=f.event?.kind
  const selection=editable?f.order.find(i=>i.id===first):undefined
  const full=scene.parts.length>limit
  const max=narrow?3:6
  const add=(o:Operation)=>{
    if(!editable||full)return
    const {drop,add,at,focus}=insert(scene,[o])
    editable({add,drop,at,focus})
    choose('')
    if(o.kind==='put')setDraft('')
  }
  const put=()=>{if(validValue(draft.trim()))add({kind:'put',value:draft.trim()})}
  const hit=(e:Entry)=>{
    if(hidden){
      if(f.lanes.length===1)p.predict?.(e.no)
      return
    }
    if(!editable)return
    if(selection&&selection.id!==e.id){
      const patch=swap(scene,selection.id,e.id)
      if(patch)editable({drop:patch.drop,add:patch.add,at:patch.at,focus:patch.focus})
      choose('')
    }else{
      choose(selection?'':e.id)
      p.pick?.(e.id)
    }
  }
  function token(e:Entry,place:string,tone?:Tone){
    const action=!!editable||hidden&&!!p.predict&&f.lanes.length===1
    const selected=hidden?f.lanes.length===1&&p.guess===e.no:(selection?.id===e.id||!!scene.focus?.includes(e.id))
    const props={className:'gl-slot','data-chalk-id':e.id,'aria-label':place+' · '+itemLabel(e),'data-cue':tone}
    const text=<><small>#{e.no}</small><span>{e.text}</span></>
    return action?<button key={e.id} {...props} type="button" aria-pressed={selected} onClick={()=>hit(e)}>{text}</button>:
      <span key={e.id} {...props} data-cue={tone??(selected?'in':undefined)}>{text}</span>
  }
  function lane(l:Lane){
    const stack=l.kind==='stack'
    const title=stack?(zh?'栈':'Stack'):(zh?'队列':'Queue')
    const result=l.result
    const out=op==='take'&&result
    const peek=op==='peek'&&result
    const left=stack?(zh?'栈底':'Base'):(zh?'队首':'Front')
    const right=stack?(zh?'栈顶':'Top'):(zh?'队尾':'Rear')
    const exit=zh?'取出':'Out'
    const pocket=out&&<div key={f.event!.id} className="gl-pocket" data-left={!stack} style={{'--gl-dx':stack?'-12px':'12px'} as React.CSSProperties}>
      <Arrow right={stack}/>{token(out,title+' · '+exit,'out')}</div>
    const show=(e:Entry)=>token(e,title,peek&&peek.id===e.id?'peek':op==='put'&&e.id===f.event?.id?'in':undefined)
    const items=l.items
    const fold=items.length>max
    const recent=stack?Math.max(1,max-3):1
    const older=Math.max(1,max-1-recent)
    const list=items.map(itemLabel).join(' → ')
    const past=l.removed.map(itemLabel).join(' → ')
    const count=zh?'剩 '+items.length+' 项':items.length+' left'
    return <section key={l.kind} className="gl-row" aria-label={title}>
      <div className="gl-head" data-chalk-id={scene.parts[0]!.id} aria-label={title+' · '+count}>
        <strong>{title}</strong>{zh&&<small>{stack?'Stack':'Queue'}</small>}<span className="gl-dim">{count}</span>
      </div>
      <div className="gl-path">
        {!stack&&pocket?pocket:<div className="gl-end" data-cue={!stack&&peek?'peek':undefined}>
          <b>{left}</b>{!stack&&peek&&<div>{zh?'查看':'Peek'}</div>}
        </div>}
        <div className={'gl-lane '+(stack?'gl-stack':'gl-queue')}>
          {!items.length?<span className="gl-hollow">{zh?'空':'Empty'}</span>:fold?<>{items.slice(0,older).map(show)}<span className="gl-more">⋯<br/>+{items.length-recent-older}</span>
            {items.slice(-recent).map(show)}</>:items.map(show)}
        </div>
        {stack&&pocket?pocket:<div className="gl-end" data-cue={stack&&peek?'peek':undefined}>
          <b>{right}</b>{op==='put'?<Arrow/>:stack&&peek?<div>{zh?'查看':'Peek'}</div>:null}
        </div>}
      </div>
      {(fold||l.removed.length>1)&&<details><summary>{zh?'核对完整顺序':'Check the full order'}</summary>
        <div>{left} → {right}　{list||(zh?'空':'Empty')}</div>
        {past&&<div>{exit}　{past}</div>}</details>}
    </section>
  }
  const invalid=!!draft.trim()&&!validValue(draft.trim())
  return <div className="gl-railview">
    <style>{style}</style>
    <div className="gl-verb" data-chalk-id={f.event?.id} aria-label={activity(op,zh)}>{activity(op,zh)}</div>
    {f.lanes.map(lane)}
    {editable&&<>
      <div className="gl-edit">
        <input type="text" aria-label={zh?'元素名或数字':'Item name or number'} placeholder={zh?'名字或数字':'New item'} value={draft}
          aria-invalid={invalid} disabled={full} onChange={e=>setDraft(e.currentTarget.value)}
          onKeyDown={e=>{e.stopPropagation();if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();put()}}}/>
        <button type="button" disabled={full||!validValue(draft.trim())} onClick={put}>{zh?'放入':'Add'}</button>
        <button type="button" disabled={full} onClick={()=>add({kind:'take'})}>{zh?'取出':'Take'}</button>
        <button type="button" disabled={full} onClick={()=>add({kind:'peek'})}>{zh?'只看':'Peek'}</button>
      </div>
      {(invalid||full)&&<div className="gl-note" role="status">{full?(zh?'已到 79 步，撤回后可继续。':'79 operations reached. Undo a step to continue.'):
        (zh?'请用 1 到 32 个可见字符。':'Use 1–32 visible characters.')}</div>}
      {f.order.length>=2&&<details>
        <summary>{selection?(zh?'已选 '+itemLabel(selection)+'，再选一项交换。':'Swap '+itemLabel(selection)+' with another item.'):
          (zh?'交换两项的放入顺序':'Swap two arrivals')}</summary>
        <div className="gl-picks">{f.order.map(e=>token(e,zh?'放入顺序':'Arrival order'))}</div>
      </details>}
    </>}
  </div>
}
