// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { View } from '../../src/client/lecture/chalk/math.js'
import { engine } from '../../src/model/lecture/chalk/math.js'
import { simulate, substitute } from '../../src/model/lecture/chalk/math-lesson.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'

function markup(scene:Chalk,hidden=false,narrow=true,zh=true){
  const html=renderToStaticMarkup(<View scene={scene} hidden={hidden} narrow={narrow} zh={zh}
    edit={hidden?undefined:()=>{}} predict={hidden?()=>{}:undefined}/>)
  expect(html).not.toMatch(/NaN|Infinity|undefined|(?:width|height| r)="-/)
  const d=document.createElement('div')
  d.innerHTML=html
  expect(d.querySelector('svg')).toBeTruthy()
  return d
}
function lesson(text:string){
  const p=engine.plan({text,context:'',id:'V',zh:true})!
  expect(p?.steps?.length,p?.why).toBeGreaterThan(0)
  return p.steps[0]!.do as Chalk
}
describe('composed mathematical drawings',()=>{
  it('leaves no measured values or derived object labels before a prediction',()=>{
    for(const [question,secret,read] of [
      ['三角形的面积','面积 =','shape'],
      ['均值和中位数','中位数','median'],
      ['定积分','积分','area']
    ] as const){
      const s=lesson(question)
      expect(s.guess).toBeTruthy()
      expect(engine.study(s,true).prediction).toBeTruthy()
      const before=markup(s,true),after=markup(s,false)
      expect(before.outerHTML).not.toContain(secret)
      expect(after.querySelector('[data-chalk-id="'+read+'"]')).toBeTruthy()
      expect(before.querySelector('input')).toBeNull()
    }
    const before=markup(lesson('均值和中位数'),true)
    expect(before.querySelector('rect[role=button]')).toBeTruthy()
    expect(before.querySelectorAll('circle')).toHaveLength(5)
  })
  it('replays the same identities at either width with keyboard affordances',()=>{
    for(const text of [
      '矩阵 [[1,2],[0,1]] 作用在向量 (1,2) 上',
      '直线 y=3x-2 和 y=x² 在哪里相交',
      '最小二乘拟合点 (1,2)，(2,4)，(3,9)',
      '三角形 A(1,1) B(6,2) C(4,7)，点 C 到 AB 的高',
      '给定向量 u=(2,-3), v=(1,4)，把 u 投影到 v',
      'f(x)=x^2 向右平移3个单位',
      '平均数与中位数'
    ]){
      const s=substitute(lesson(text))
      const narrow=markup(s),wide=markup(s,false,false,false)
      const ids=(d:HTMLElement)=>new Set(Array.from(d.querySelectorAll('[data-chalk-id]'),el=>el.getAttribute('data-chalk-id')))
      expect(ids(narrow)).toEqual(ids(wide))
      if(s.parts.some(p=>p.kind==='vector'||p.kind==='point'||p.kind==='series'||p.kind==='scatter')){
        expect(narrow.querySelector('svg [tabindex="0"]')).toBeTruthy()
        expect(narrow.querySelector('input[type=number]')).toBeTruthy()
      }
    }
  })
  it('places poles in separate branches and keeps derived labels attached after a move',()=>{
    const p=markup(lesson('y=1/(x-2) 与 y=0 的交点'))
    expect(p.querySelector('path[data-chalk-id="f"]')!.getAttribute('d')!.match(/M/g)?.length).toBe(2)
    const s=lesson('A(2,3)、B(4,1) 的中点')
    const moved=simulate(s,{type:'revise',target:'V',set:[{id:'B',x:6,y:7}]})
    expect(markup(s).querySelector('[data-chalk-id="M"][aria-label]')!.getAttribute('aria-label')).toContain('(3, 2)')
    expect(markup(moved).querySelector('[data-chalk-id="M"][aria-label]')!.getAttribute('aria-label')).toContain('(4, 5)')
  })
})
