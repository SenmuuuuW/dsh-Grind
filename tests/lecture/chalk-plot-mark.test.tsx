// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe,expect,it,vi } from 'vitest'
import { View } from '../../src/client/lecture/chalk/math.js'
import type { Chalk,Part } from '../../src/model/lecture/chalk/types.js'

const curves:Part[]=[
  {kind:'curve',id:'f',fn:'4-x^2',xMin:-3.2,xMax:3.2},
  {kind:'curve',id:'g',fn:'2*x+1',xMin:-3.2,xMax:3.2},
]
const points:Part[]=[
  {kind:'point',id:'a',x:-3,y:-5,label:'(-3,-5)'},
  {kind:'point',id:'b',x:1,y:3,label:'（1，3）'},
  {kind:'point',id:'z',x:-2,y:0,label:'B (−2, 0)'},
]
const scene=(...parts:Part[]):Chalk=>({type:'chalk',id:'coords',domain:'math',parts:[...curves,...parts]})
const draw=(s:Chalk,narrow=true,hidden=false,peer?:Chalk)=>{
  const d=document.createElement('div')
  d.innerHTML=renderToStaticMarkup(<View scene={s} zh narrow={narrow} hidden={hidden} peer={peer}/>)
  expect(d.querySelector('svg[aria-label]')).toBeTruthy()
  return d
}
const path=(d:HTMLElement,id='f')=>d.querySelector('path[data-chalk-id="'+id+'"]')!.getAttribute('d')!
const pin=(d:HTMLElement,id:string)=>d.querySelector('g[data-chalk-id="'+id+'"]')!.getAttribute('transform')!.slice(10,-1).split(' ').map(Number)
// Compare the marker to the polyline actually sent to the browser, including
// points that lie between two sampled vertices.
function height(d:HTMLElement,id:string,x:number){
  const vertices=path(d,id).slice(1).split('L').map(pair=>pair.split(' ').map(Number))
  const index=vertices.findIndex(([a])=>a!>=x)
  const [x1,y1]=vertices[index-1]!,[x2,y2]=vertices[index]!
  return y1!+(x-x1!)*(y2!-y1!)/(x2!-x1!)
}

describe('on-plot coordinates',()=>{
  it('keeps both intersections and the zero on their own graph at either width',()=>{
    for(const narrow of [true,false]){
      const d=draw(scene(...points),narrow)
      expect(d.querySelectorAll('svg[aria-label]')).toHaveLength(1)
      expect(d.querySelectorAll('svg text[data-chalk-id]')).toHaveLength(3)
      for(const {id} of points){
        const [x,y]=pin(d,id)
        expect(Math.abs(height(d,'f',x!)-y!)).toBeLessThan(.05)
        if(id!=='z')expect(Math.abs(height(d,'g',x!)-y!)).toBeLessThan(.05)
      }
      expect(d.textContent!.split('(−3, −5)')).toHaveLength(2)
      expect(d.textContent).toContain('B (−2, 0)')
      expect(Array.from(d.querySelectorAll('svg text[data-chalk-id]'),t=>t.textContent)).toEqual(['(−3, −5)','(1, 3)','B (−2, 0)'])
    }
  })
  it('reuses solved coordinates but does not merge unrelated points at the same x',()=>{
    const area={id:'area',kind:'integral',enclosed:true,unsigned:true,f:'f',g:'g'}
    const cross={id:'hits',kind:'cross',f:'f',g:'g'}
    for(const marks of [[area],[cross],[area,cross]]){
      const d=draw(scene(...marks,...points,{kind:'point',id:'c',x:1,y:-1}))
      expect(d.textContent!.split('(1, 3)')).toHaveLength(2)
      expect(d.textContent).toContain('c (1, −1)')
      expect(d.querySelector('[data-chalk-id="b"][aria-label]')).toBeTruthy()
      if(marks.includes(area))expect(d.querySelector('[data-math-band]')).toBeTruthy()
    }
  })
  it('leaves the active vertical strip and a moving point usable in a staged region',()=>{
    const s=scene(...points,{kind:'integral',id:'area',enclosed:true,f:'f',g:'g',stage:1,cursor:.5},
      {kind:'sweep',id:'scan',on:'z',field:'x',from:-2,to:-1,steps:8})
    const d=draw({...s,at:4})
    expect(d.querySelector('g[data-chalk-id="area"][aria-label^="x ="]')).toBeTruthy()
    expect(d.textContent).toContain('B (−1.5, 0)')
    expect(d.textContent).not.toContain('B (−2, 0)')
    const hidden=draw(s,true,true)
    expect(hidden.querySelector('[data-math-band],[data-chalk-id="z"],[data-chalk-id="a"],[data-chalk-id="b"]')).toBeNull()
  })
  it('allows wider comparisons without disclosing a prediction in the axes or markup',()=>{
    const other=scene({kind:'point',id:'secret',x:9,y:54,label:'Answer'})
    expect(path(draw(scene(),true,false,other))).toBe(path(draw(other,true,false,scene())))
    const waiting=draw(other,true,true)
    expect(path(waiting)).toBe(path(draw(scene())))
    expect(waiting.innerHTML).not.toMatch(/secret|Answer|\(9, 54\)/)
    expect(waiting.querySelector('select,input')).toBeNull()
  })
  it('draws a segment on the same axes as the curves, never on a second picture',()=>{
    const d=draw(scene(...points,{kind:'segment',id:'ab',from:'a',to:'b'}))
    expect(d.querySelectorAll('svg[aria-label]')).toHaveLength(1)
    expect(d.querySelector('svg[aria-label] [data-chalk-id="ab"]')).toBeTruthy()
  })
  it('retains picking, keyboard movement and exact inputs without stale label text',()=>{
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
    const d=document.createElement('div'),root=createRoot(d),edit=vi.fn(),pick=vi.fn()
    const render=(s:Chalk)=>act(()=>root.render(<View scene={s} zh narrow hidden={false} edit={edit} pick={pick}/>))
    try{
      render(scene(...points))
      const dot=d.querySelector('[data-chalk-id="a"][role="button"]')!
      act(()=>{dot.dispatchEvent(new MouseEvent('click',{bubbles:true}))})
      expect(pick).toHaveBeenCalledWith('a')
      expect(d.querySelector('select')!.value).toBe('a')
      expect(d.querySelector<HTMLInputElement>('input[aria-label=x]')!.valueAsNumber).toBe(-3)
      act(()=>{dot.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'ArrowUp'}))})
      const update=edit.mock.calls[0]![0].set[0]
      expect(update.id).toBe('a')
      expect(update.y).toBeGreaterThan(-5)
      expect(update.x).toBeUndefined()
      render(scene({...points[0]!,...update}))
      expect(d.textContent).not.toContain('(−3, −5)')
      expect(d.textContent).not.toContain('(-3,-5)')
    }finally{act(()=>root.unmount());vi.unstubAllGlobals()}
  })
})
