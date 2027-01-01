import type { Edge } from './phasor-net.js'

export type Group=
  | {kind:'one';a:string;b:string;e:Edge}
  | {kind:'series'|'parallel';a:string;b:string;children:Group[]}

function reverse(g:Group):Group{
  if(g.kind==='one')return {...g,a:g.b,b:g.a}
  const children=g.children.map(reverse)
  if(g.kind==='series')children.reverse()
  return {...g,a:g.b,b:g.a,children}
}
function align(g:Group,a:string):Group{return g.a===a?g:reverse(g)}
function join(g:Group,h:Group,kind:'series'|'parallel'):Group{
  return {kind,a:g.a,b:h.b,children:[g,h].flatMap(p=>p.kind===kind?p.children:[p])}
}
/**
 * Reduce only actual parallel pairs or unbranched internal nodes. A bridge is
 * allowed to remain irreducible. Both the sketch and solver use this same tree.
 */
export function reduce(edges:Edge[],a:string,b:string):Group|undefined{
  const pool:Group[]=edges.map(e=>({kind:'one',a:e.a,b:e.b,e}))
  while(pool.length>1){
    let found=false
    for(const g of pool){
      const k=pool.findIndex(h=>h!==g&&(h.a===g.a&&h.b===g.b||h.b===g.a&&h.a===g.b))
      if(k<0)continue
      const h=pool.splice(k,1)[0]!
      pool[pool.indexOf(g)]=join(g,align(h,g.a),'parallel')
      found=true
      break
    }
    if(found)continue
    const degree=new Map<string,Group[]>()
    for(const g of pool)for(const n of [g.a,g.b]){
      if(n!==a&&n!==b)degree.set(n,[...degree.get(n)??[],g])
    }
    for(const [node,neighbors] of degree){
      if(neighbors.length!==2)continue
      const p=neighbors[0]!,q=neighbors[1]!
      const l=p.b===node?p:reverse(p),r=align(q,node)
      if(l.a===r.b)continue
      pool.splice(pool.indexOf(q),1)
      pool[pool.indexOf(p)]=join(l,r,'series')
      found=true
      break
    }
    if(!found)return
  }
  const g=pool[0]
  if(!g||(g.a!==a||g.b!==b)&&(g.a!==b||g.b!==a))return
  return align(g,a)
}
