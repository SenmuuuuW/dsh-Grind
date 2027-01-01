// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe,expect,it } from 'vitest'
import { View } from '../../src/client/lecture/chalk/math.js'
import { engine } from '../../src/model/lecture/chalk/math.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { simulate } from '../../src/model/lecture/chalk/math-lesson.js'

function scenes(text:string){
  const out:Chalk[]=[]
  for(const {do:a} of engine.plan({text,context:'',id:'areaBoard',zh:true})!.steps)
    out.push(a.type==='chalk'?a:simulate(out.at(-1)!,a))
  return out
}
function draw(scene:Chalk,hidden=false,narrow=true,zh=true){
  const d=document.createElement('div')
  d.innerHTML=renderToStaticMarkup(<View scene={scene} narrow={narrow} zh={zh} hidden={hidden} edit={()=>{}}/>)
  expect(d.querySelector('svg')).toBeTruthy()
  expect(d.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
  return d
}

describe('the board reveals exactly the measured bands',()=>{
  it('links the same ids at each step and conceals answers while guessing',()=>{
    const frames=scenes('f(x)=x³ 和 g(x)=7x 所围成的面积')
    const pictures=frames.map(s=>draw(s))
    expect(pictures.map(d=>d.querySelectorAll('[data-math-band]').length)).toEqual([0,1,2,2])
    expect(pictures[1]!.querySelector('g[role=button]')!.getAttribute('aria-label')).toContain('间距')
    expect(pictures[2]!.textContent).not.toContain('24.5')
    expect(pictures[3]!.textContent).toContain('24.5')
    const scene={...frames.at(-1)!,guess:'两块加起来是多少？'}
    expect(engine.check(scene)).toEqual([])
    const hidden=draw(scene,true)
    // Pixel coordinates in SVG path data can coincidentally include 24.5.
    // Check every exposed string instead, including accessible names.
    expect(hidden.textContent).not.toContain('24.5')
    const labels=Array.from(hidden.querySelectorAll('*')).flatMap(el=>Array.from(el.attributes))
      .filter(a=>/^(?:aria-|title|data-|alt|value)/.test(a.name)).map(a=>a.value).join(' ')
    expect(labels).not.toContain('24.5')
    expect(hidden.querySelectorAll('[data-math-band],input,details,[data-chalk-id="area"]')).toHaveLength(0)
    expect(hidden.querySelectorAll('path[data-chalk-id="f"],path[data-chalk-id="g"]')).toHaveLength(2)
  })
  it('keeps the small section and its own magnified gap when areas differ sharply',()=>{
    for(const narrow of [true,false]){
      const d=draw(scenes('y=(x-17)(x-18)(x+2) 和横轴包围的面积').at(-1)!,false,narrow,false)
      expect(d.querySelectorAll('[data-math-band]')).toHaveLength(2)
      expect(d.querySelector('svg[aria-label="Magnified gap"]')).toBeTruthy()
      expect(d.querySelectorAll('input[type=text]')).toHaveLength(2)
    }
  })
  it('does not round adjacent x ticks into the same displayed position',()=>{
    const d=draw(scenes('求 (x-10.001)(x-10.002)(x-10.003) 与横轴的面积').at(-1)!)
    const values=Array.from(d.querySelectorAll('svg text'),el=>el.textContent!).filter(x=>x.startsWith('10.'))
    expect(values.length).toBeGreaterThanOrEqual(3)
    expect(new Set(values).size).toEqual(values.length)
  })
  it('keeps a near miss in view without painting a fictitious band',()=>{
    const d=draw(scenes('求 y=(x-43)^2+2 与 y=1 围成的面积').at(-1)!)
    expect(d.querySelectorAll('[data-math-band]')).toHaveLength(0)
    expect(d.textContent).toContain('没有交点')
    expect(d.querySelector('path[aria-label="间距 ≈ 1"]')).toBeTruthy()
    expect(d.textContent).toContain('43')
  })
})
