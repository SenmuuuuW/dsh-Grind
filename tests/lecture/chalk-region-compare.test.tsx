// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {View} from '../../src/client/lecture/chalk/math.js'
import {color,dash} from '../../src/client/lecture/chalk/math-grid.js'
import type {Chalk,Part} from '../../src/model/lecture/chalk/types.js'

const xs:Part[]=[
  {id:'u',kind:'curve',fn:'x^2+3*x-4',xMin:-6,xMax:6,xLabel:'t / s',yLabel:'v / m/s'},
  {id:'v',kind:'curve',fn:'3*x+12',xMin:-6,xMax:6},
  {id:'w',kind:'curve',fn:'3*x-3',xMin:-6,xMax:6},
]
const crosses:Part[]=[{id:'uv',kind:'cross',f:'u',g:'v'},{id:'uw',kind:'cross',f:'u',g:'w'}]
const bands:Part[]=[{id:'big',kind:'integral',f:'v',g:'u',enclosed:true,unsigned:true},
  {id:'small',kind:'integral',f:'w',g:'u',enclosed:true,unsigned:true}]
const read=(parts:Part[],hidden=false,edit=false,zh=true,narrow=true)=>{
  const div=document.createElement('div')
  const scene:Chalk={type:'chalk',id:'plane',domain:'math',parts,focus:['w','small']}
  div.innerHTML=renderToStaticMarkup(<View scene={scene} narrow={narrow} zh={zh} hidden={hidden} edit={edit?()=>{}:undefined}/>)
  expect(div.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
  return div
}
const pins=(d:Element)=>Array.from(d.querySelectorAll('svg text'),t=>t.textContent).filter(s=>/^P\d+$/.test(s!))
const bandsOn=(d:Element)=>Array.from(d.querySelectorAll('[data-math-band]'),x=>x.getAttribute('data-math-band'))
describe('multiple integral objects share a set of visible names',()=>{
  it('keeps the first pair and makes every coordinate point to its own intersection',()=>{
    expect(pins(read([...xs,...crosses]))).toEqual(['P1','P2','P3','P4'])
    const d=read([...xs,...crosses,...bands],false,true)
    expect(pins(d)).toEqual(['P1','P2','P3','P4'])
    expect(bandsOn(d)).toEqual(['A','B'])
    expect(d.querySelectorAll('g[aria-label^="P"]')).toHaveLength(4)
    for(const [index,id] of ['big','small'].entries()){
      const b=d.querySelector('[data-math-band][data-chalk-id="'+id+'"]')!
      const r=d.querySelector('div[data-chalk-id="'+id+'"]')!
      const pat=b.getAttribute('fill')!.slice(5,-1)
      expect(d.querySelector('pattern[id="'+pat+'"] path')!.getAttribute('stroke')).toContain(color(index+1))
      expect(r.querySelector('svg path')!.getAttribute('stroke-dasharray')).toBe(dash(index+1))
      expect(b.getAttribute('aria-label')).toMatch(index?/^B /:/^A /)
      expect(r.textContent).toContain(index?'P3 (−1, −6)':'P1 (−4, 0)')
      expect(r.textContent).toContain(index?'P4 (1, 0)':'P2 (4, 24)')
      expect(r.textContent).toContain(index?'面积 ≈ 1.33':'面积 ≈ 85.3')
      expect(r.textContent?.match(/面积/g)).toHaveLength(1)
      expect(r.textContent).not.toContain('定积分')
    }
    expect(d.textContent).toContain('t / s')
    expect(d.textContent).toContain('v / m/s')
    expect(d.querySelector('svg[aria-label="本段间距放大"]')).toBeTruthy()
    expect([...d.querySelectorAll('button')].map(b=>b.textContent)).toContain('B')
  })
  it('paints the contained band last even if it was requested first, including without separate crosses',()=>{
    const d=read([...xs,...[...bands].reverse()],false,false,false,false)
    expect(bandsOn(d)).toEqual(['B','A'])
    expect(pins(d).sort()).toEqual(['P1','P2','P3','P4'])
    const fills=Array.from(d.querySelectorAll('[data-math-band]'),p=>p.getAttribute('fill'))
    expect(new Set(fills).size).toBe(2)
    expect(d.textContent).toContain('Gap enlarged')
  })
  it('preserves negative signed integrals and the positive geometric area',()=>{
    const other={...bands[1]!,f:'u',g:'w',unsigned:false}
    const d=read([...xs,...crosses,bands[0]!,other])
    const r=d.querySelector('div[data-chalk-id=small]')!
    expect(r.textContent).toContain('面积 ≈ 1.33')
    expect(r.textContent).toContain('定积分')
    expect(r.textContent).toContain('≈ −1.33')
  })
  it('retains the original single-band explanation and does not leak IDs, bounds or measured results on prediction',()=>{
    const d=read([...xs,crosses[0]!,bands[0]!])
    expect(bandsOn(d)).toEqual(['A'])
    expect(d.textContent).toContain('定积分')
    const hidden=read([...xs,...crosses,...bands],true,true)
    expect(bandsOn(hidden)).toHaveLength(0)
    expect(pins(hidden)).toHaveLength(0)
    expect(hidden.querySelectorAll('details,button,input,[data-chalk-id=small],[data-chalk-id=big]')).toHaveLength(0)
    const labels=[...hidden.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).join()
    expect(hidden.textContent+labels).not.toMatch(/P[1-4]|85\.333|1\.333|面积|积分/)
  })
})
