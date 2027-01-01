/** Resolve a circle to the exact drawing it belongs to, including a
 * companion figure on the same beat. Never borrow an unplayed ID. */
import type { Circled, Segment } from './types.js'

export function pointedBoard(prior:readonly Segment[],spot:Circled|undefined) {
  if(!spot)return
  const ids=new Set<string>()
  for(const m of [spot,...spot.more??[]]){
    const [section,index,side]=m.at.split(':')
    const row=prior.find(p=>p.id===section&&!p.dropped)?.steps[Number(index)]
    const a=side==='v'?row?.beside:row?.do
    if(!a)return
    if('target' in a)ids.add(a.target)
    else if('id' in a)ids.add(a.id)
    else return
  }
  return ids.size===1?[...ids][0]:undefined
}
