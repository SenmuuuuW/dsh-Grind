import {useId,useMemo} from 'react'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import {deg,machine,pretty,tau,type Node} from '../../../model/lecture/chalk/linkage-machine.js'
import {pose} from '../../../model/lecture/chalk/linkage-solve.js'
import {path} from '../../../model/lecture/chalk/linkage-path.js'
import {pair,readout,spec} from '../../../model/lecture/chalk/linkage-teach.js'
import {Controls} from './linkage-controls.js'
import {GearStage} from './linkage-gears.js'
import {LinkStage} from './linkage-links.js'
import {Plot} from './linkage-plot.js'
import type {Drawing} from './linkage-tools.js'

const css=`
.lk-board{font-size:14px;line-height:1.52;font-variant-numeric:tabular-nums;color:var(--chalk-ink);overflow-wrap:anywhere}
.lk-board *{box-sizing:border-box;min-width:0}
.lk-board small{display:block;text-align:center;font-size:12px;color:var(--chalk-sub)}
.lk-board svg.lk-panel{width:100%;height:auto;display:block;margin:auto;overflow:hidden;max-width:650px;user-select:none;-webkit-user-select:none}
.lk-board svg.lk-panel [role=slider]:active{cursor:grabbing!important}
.lk-board :focus-visible{outline:2px solid var(--chalk-blue);outline-offset:2px}
.lk-board [role=slider]:focus-visible{outline-offset:0}
.lk-board button,.lk-board select,.lk-board input{font:inherit;color:inherit;line-height:1.4}
.lk-board button,.lk-board select,.lk-board input{background:var(--chalk-paper);border:1px solid var(--chalk-line);padding:4px 7px;border-radius:7px}
.lk-board button,.lk-board select{cursor:pointer}
.lk-board button:hover,.lk-board button[aria-pressed=true]{color:var(--chalk-blue);border-color:currentColor}
.lk-board button:disabled{cursor:default;opacity:.5}
.lk-board .lk-list,.lk-board .lk-specs,.lk-board .lk-actions,.lk-board .lk-display{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 18px}
.lk-board .lk-list button,.lk-board .lk-specs button{padding:1px 3px;border:none;background:none;font-size:13px}
.lk-board .lk-list button{display:flex;flex-direction:column;align-items:center}
.lk-board .lk-list b{font-weight:570}
.lk-board .lk-list button span,.lk-board .lk-specs button:not(:hover,[aria-pressed=true]){color:var(--chalk-sub)}
.lk-board .lk-list button[aria-pressed=true],.lk-board .lk-specs button[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}
.lk-board .lk-specs{gap:4px 9px}
.lk-board .lk-display{padding:8px 0 2px;gap:0 9px}
.lk-board .lk-display b{font-weight:580;color:var(--chalk-blue)}
.lk-board .lk-display i{font-style:normal;color:var(--chalk-sub)}
.lk-board .lk-display span{white-space:normal}
.lk-board .lk-gears small{margin:6px auto}
.lk-board .lk-link-wrap{display:grid;gap:4px;grid-template-columns:minmax(0,1fr);align-items:center}
.lk-board .lk-tools{margin-top:11px;padding:10px 1px 1px;display:grid;gap:8px;border-top:1px solid var(--chalk-line);font-size:13px}
.lk-board .lk-row{display:flex;align-items:center;justify-content:center;gap:6px}
.lk-board .lk-row select{flex:0 1 auto;max-width:170px}
.lk-board .lk-value{display:inline-flex;align-items:center;gap:3px}
.lk-board .lk-tools input{width:85px;padding:4px 5px}
.lk-board .lk-actions{gap:7px 9px}
.lk-board .lk-actions:empty{display:none}
.lk-board .lk-actions input{width:72px}
.lk-board .lk-tools [role=alert]{color:var(--chalk-hot)}
.lk-board.lk-narrow .lk-list{gap:5px 10px}
.lk-board.lk-narrow .lk-value input{width:73px}
.lk-board.lk-narrow .lk-row{gap:5px}
.lk-board .lk-fix{color:var(--chalk-hot)}
`
function Label({n,cfg}:{n:Node;cfg:Drawing}){
  const {zh,m,select,active,hidden}=cfg,t=pair(zh)
  let name=spec(n,m.length,zh)
  if(n.kind==='crank')name=`${t('曲柄','Crank')} ${n.base?.id??'O'}–${n.id} ${pretty(n.r)}${m.length}`
  if(n.kind==='pivot'&&n.p.x===0&&n.p.y===0)return null
  if(n.kind==='pivot')name=`${n.id} ${name}`
  if(n.kind==='point'&&hidden)return null
  return <button type="button" data-chalk-id={n.id} onClick={()=>select(n.id)} aria-pressed={active===n.id}>{name}</button>
}
function Reading(cfg:Drawing){
  const {zh,p,m,hidden}=cfg,t=pair(zh),gear=m.output.kind==='gear'
  const input=gear?t('输入转角','Drive turn'):t('输入角','Input')
  const inAngle=pretty((gear?p.delta:p.input)/deg)
  const result=m.output.kind==='gear'&&m.quantity==='rpm'?`${m.output.id} ${pretty(m.output.gain*p.delta/tau)} ${t('圈','turns')}`:readout(m,p,zh)
  return <div className="lk-display" aria-live="off">
    <span>{input} {inAngle}°</span>
    {!gear&&m.source.kind==='crank'&&m.rpm!==undefined&&<span>{pretty(m.rpm)} rpm</span>}
    {!hidden&&<><i>→</i><b>{result}</b></>}
  </div>
}
export function View(props:ChalkViewProps){
  const {zh,scene,hidden,narrow,pick,edit}=props,t=pair(zh)
  const m=useMemo(()=>machine(scene),[scene])
  const p=useMemo(()=>pose(m),[m])
  const route=useMemo(()=>path(m),[m])
  const active=hidden?undefined:scene.focus?.find(id=>m.byId.has(id))
  const uid='link'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const select=(id:string)=>{
    if(!hidden)edit?.({focus:[id]})
    pick?.(id)
  }
  const cfg:Drawing={...props,m,p,uid,active,route,select}
  const links=!!m.links.length
  return <div className={`lk-board${narrow?' lk-narrow':''}`}>
    <style>{css}</style>
    {!!m.gears.length&&<GearStage {...cfg}/>}
    {links&&<div className="lk-specs">
      {m.ordered.filter(n=>n.kind!=='gear').map(n=><Label key={n.id} cfg={cfg} n={n}/>)}
    </div>}
    {links&&<LinkStage {...cfg}/>}
    <Reading {...cfg}/>
    {links&&<Plot {...cfg}/>}
    {!hidden&&links&&route.blocked&&<small className="lk-fix">
      {t('逐角试算，无法装合的区间断开。','Independent angle trials. Gaps cannot be assembled.')}
    </small>}
    {edit&&!hidden&&<>
      {!!m.end&&<small>{links?t('拖动曲柄销或图线，方向键也能逐步转动。','Drag the pin or plot. Use arrows for a single step.'):
        t('按住轮缘旋转，点轮心选零件。','Drag a rim or select a gear by its hub.')}</small>}
      <Controls {...cfg}/>
    </>}
  </div>
}
