import {useMemo,useState} from 'react'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import {world} from '../../../model/lecture/chalk/solid-space.js'
import {boreSize,dimensions,equation,label} from '../../../model/lecture/chalk/solid-explain.js'
import {Controls} from './solid-controls.js'
import {MainView,SectionView,ThreeViews} from './solid-stage.js'

const css=`
.sc-solid{color:var(--chalk-ink);font-size:14px;line-height:1.5;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.sc-solid *{box-sizing:border-box;min-width:0}
.sc-solid b{font-weight:600}
.sc-solid small{font-size:12px;color:var(--chalk-sub)}
.sc-solid button,.sc-solid select,.sc-solid input{font:inherit;color:inherit;line-height:1.4}
.sc-solid button,.sc-solid select,.sc-solid .sc-number input{border:1px solid var(--chalk-line);background:var(--chalk-paper);border-radius:7px;padding:4px 9px}
.sc-solid button,.sc-solid select{cursor:pointer}
.sc-solid button:disabled{opacity:.48;cursor:default}
.sc-solid button:hover,.sc-solid button[aria-pressed=true]{color:var(--chalk-blue);border-color:currentColor}
.sc-solid :focus-visible{outline:2px solid var(--chalk-blue);outline-offset:2px}
.sc-solid .sc-summary{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:center;justify-content:center}
.sc-solid .sc-summary button{display:inline-flex;align-items:center;font-size:13px;padding:2px 1px;border:none;background:none;gap:6px;min-height:26px}
.sc-solid .sc-summary button[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}
.sc-solid .sc-cue{display:inline-block;width:10px;height:10px;border-radius:2px;flex-shrink:0;outline:1px solid color-mix(in srgb,var(--chalk-ink) 16%,transparent)}
.sc-solid .sc-layout{display:grid;grid-template-columns:minmax(0,1fr);align-items:center}
.sc-solid .sc-layout.sc-pair{grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:8px}
.sc-solid .sc-layout.sc-triad{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px}
.sc-solid .sc-main{position:relative}
.sc-solid .sc-film{position:relative}
.sc-solid canvas,.sc-solid .sc-links{display:block;width:100%;height:auto}
.sc-solid canvas[tabindex]:active{cursor:grabbing!important}
.sc-solid .sc-links,.sc-solid .sc-axes{position:absolute;pointer-events:none}
.sc-solid .sc-links{inset:0}
.sc-solid .sc-axes{left:1px;top:0}
.sc-solid .sc-nav small{flex:1;padding-left:5px}
.sc-solid .sc-nav{display:flex;align-items:center;gap:4px;margin-top:3px}
.sc-solid .sc-nav button{padding:2px 6px;min-width:29px;min-height:28px;font-size:13px}
.sc-solid .sc-plane{text-align:center;color:var(--chalk-sub);margin:2px 0 0;font-size:13px}
.sc-solid .sc-plane i{display:inline-block;width:14px;height:8px;transform:skew(-25deg);border:1.5px solid #df873e;margin:0 7px 1px 0}
.sc-solid .sc-section{text-align:center}
.sc-solid .sc-values{display:grid;gap:2px;font-size:13px}
.sc-solid .sc-values>div{color:var(--chalk-sub)}
.sc-solid .sc-views{display:grid;grid-template-columns:1fr 1fr;gap:3px 4px;align-items:center;font-size:13px;text-align:center}
.sc-solid .sc-views .sc-first{color:var(--chalk-sub);font-size:12px}
.sc-solid .sc-views .sc-film{border-bottom:1px solid var(--chalk-line)}
.sc-solid .sc-adjust{display:grid;gap:9px;padding:12px 2px 0;margin-top:10px;border-top:1px solid var(--chalk-line)}
.sc-solid .sc-lane,.sc-solid .sc-edit,.sc-solid .sc-actions,.sc-solid .sc-number{display:flex;align-items:center;gap:7px}
.sc-solid .sc-actions,.sc-solid .sc-edit{flex-wrap:wrap;font-size:13px}
.sc-solid .sc-actions button{min-width:30px}
.sc-solid .sc-lane input[type=range]{flex:1;accent-color:var(--chalk-blue);margin:0;height:28px}
.sc-solid .sc-number{gap:3px;font-size:13px}
.sc-solid .sc-number input{width:88px;padding:4px 6px}
.sc-solid .sc-edit select{max-width:45%}
.sc-solid .sc-edit>span:first-child{flex:1}
.sc-solid .sc-edit>span:first-child,.sc-solid .sc-lane>span:first-child{font-size:13px;color:var(--chalk-sub)}
.sc-solid .sc-adjust [role=alert]{font-size:13px;color:var(--chalk-hot)}
.sc-solid.sc-small .sc-layout{grid-template-columns:100%;gap:6px}
.sc-solid.sc-small .sc-section{display:grid;grid-template-columns:53% 1fr;align-items:center;text-align:left;gap:4px}
.sc-solid.sc-small .sc-axes{width:68px;height:68px}
.sc-solid.sc-small .sc-actions{gap:5px}
.sc-solid.sc-small .sc-actions button{padding:5px 8px}
.sc-solid.sc-small .sc-summary{gap:0 9px}
.sc-solid.sc-small .sc-summary button{min-height:28px}
.sc-solid .sc-main:only-child{width:100%;max-width:480px;justify-self:center}
.sc-solid .sc-spread{width:100%;max-width:360px;margin:12px auto 0}
`
const pigments={enamel:'#6190df',brass:'#dc9c4c',jade:'#4bb7aa',steel:'#92afcd'}
export function View(props:ChalkViewProps){
  const {scene,zh,hidden,narrow,edit,pick}=props
  const w=useMemo(()=>world(scene),[scene]),p=w.plane
  const editable=!!edit&&!hidden
  const [local,select]=useState<{scene:string;id:number}>()
  const all=w.bodies.flatMap(b=>[{part:b.part,id:b.id,title:dimensions(b,w.unit,zh),tone:pigments[b.finish]},
    ...b.holes.map(h=>({part:h.part,id:h.id,title:boreSize(h,w.unit,zh),tone:'transparent'}))])
  const active=hidden?[]:scene.parts.flatMap((p,i)=>scene.focus?.includes(p.id)?[i]:[])
  const chosen=all.find(i=>editable&&local?.scene===scene.id&&i.id===local.id)??all.find(i=>active.includes(i.id))??all[0]!
  const choose=(i:number)=>{
    const part=scene.parts[i]
    if(part){
      if(editable){select({scene:scene.id,id:i});edit({focus:[part.id]})}
      pick?.(part.id)
    }
  }
  const shared={w,zh,narrow,active,editable,hidden,pick:choose}
  const slice=!!p&&!hidden,views=w.views&&!hidden
  const cameraAxis=p?p.eye.join('.'):'no'
  return <div className={`sc-solid${narrow?' sc-small':''}`}>
    <style>{css}</style>
    <div className="sc-summary">{all.map(d=><button type="button" key={d.id} data-chalk-id={d.part.id}
      aria-label={`${d.part.id} ${d.title}`} aria-pressed={active.includes(d.id)} onClick={()=>choose(d.id)}>
      <i className="sc-cue" style={{background:d.tone,...d.part.kind==='hole'?{borderRadius:'50%',border:'1.5px solid currentColor'}:{}}}/>
      {d.title}
    </button>)}</div>
    {p&&<div className="sc-plane" data-chalk-id={p.part.id}>
      <i/>{label(p.part,zh)} · {equation(p)}{w.unit?' '+w.unit:''}
    </div>}
    <div className={`sc-layout${slice?' sc-pair':views?' sc-triad':''}`}>
      <MainView key={scene.id+cameraAxis+String(editable)} {...shared}/>
      {slice?<SectionView {...shared}/>:views?<ThreeViews {...shared}/>:null}
    </div>
    {slice&&views&&<div className="sc-spread"><ThreeViews {...shared}/></div>}
    {editable&&<Controls {...props} w={w} chosen={chosen.part}/>}
  </div>
}
