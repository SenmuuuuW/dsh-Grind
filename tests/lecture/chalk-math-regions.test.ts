import { describe, expect, it } from 'vitest'
import type { Chalk, Inquiry } from '../../src/model/lecture/chalk/types.js'
import { engine, conflict } from '../../src/model/lecture/chalk/math.js'
import { mathState } from '../../src/model/lecture/chalk/math-state.js'
import { simulate, substitute } from '../../src/model/lecture/chalk/math-lesson.js'
import { formula } from '../../src/model/lecture/chalk/math-expression.js'
import { divide } from '../../src/model/lecture/chalk/math-regions.js'
import { rootsOf } from '../../src/model/lecture/chalk/math-polynomial.js'

const ask=(text:string,previous?:Chalk,context=''):Inquiry=>({text,previous,context,id:'S',zh:/[\u4e00-\u9fff]/.test(text)})
function lesson(text:string,previous?:Chalk,context=''){
  const q=ask(text,previous,context)
  const plan=engine.plan(q)
  expect(plan?.steps.length,plan?.why??text).toBeGreaterThan(0)
  if(previous)expect(plan?.steps[0]?.do.type,text).toBe('revise')
  let scene=previous
  const frames=plan!.steps.map(({say,do:d})=>{
    scene=d.type==='chalk'?d:simulate(scene!,d)
    const current=substitute(scene)
    expect(engine.check(current),text).toEqual([])
    const state=mathState(current,q.zh)
    const mark=state.marks.at(-1)!
    return {say,scene,mark,region:mark.region!,study:engine.study(current,q.zh),plots:state.plots}
  })
  return {frames,...frames.at(-1)!}
}
const polynomial=(s:string)=>formula(s).coefficients!

describe('areas constructed from the two supplied boundaries',()=>{
  it('tells a request for the outer crossing limits apart from one region only',()=>{
    const given='y=x³−6x 与 y=3x 围成的面积，'
    const all=lesson(given+'为什么从最左边的交点积到最右边会抵消？')
    expect(all.region.total).toBe(true)
    expect(all.region.net).toBeCloseTo(0)
    expect(all.region.area).toBeCloseTo(40.5)
    expect(lesson(given+'只看最左边那块。').region.shown).toBe(1)
  })
  it('shows crossings before measuring each piece, then resolves cancellation',()=>{
    const text='y=x³−6x 与 y=3x 所围图形的总面积和定积分有什么区别？'
    const {frames,region,scene}=lesson(text)
    expect(frames.map(f=>f.region.shown)).toEqual([0,1,2,2])
    expect(frames.map(f=>f.region.total)).toEqual([false,false,false,true])
    expect(frames[0]!.study.facts.join('')).not.toContain('40.5')
    expect(frames[1]!.say).toContain('f − g')
    expect(frames[2]!.say).toContain('g − f')
    expect(region.roots).toEqual([-3,0,3])
    expect(region.sections.map(s=>s.signed)).toEqual([20.25,-20.25])
    expect(region.area).toBe(40.5)
    expect(region.net).toBe(0)
    expect(conflict(ask(text),scene)).toBeUndefined()
    const wrong={...scene,focus:['I'],parts:[...scene.parts.slice(0,2).map(p=>({...p,xMin:-5})),{id:'I',kind:'integral',f:'f',g:'g',from:-4,to:3}]}
    expect(engine.check(wrong)).toEqual([])
    expect(conflict(ask(text),wrong)).toContain('超出')
    expect(scene.example).toBeUndefined()
  })
  it('separates touching lobes without reversing the order',()=>{
    const a=lesson('x² 与 x⁴ 围成的面积')
    expect(a.region.roots).toEqual([-1,0,1])
    expect(a.region.sections.map(s=>s.above)).toEqual([true,true])
    expect(a.region.area).toBeCloseTo(4/15,13)
    expect(a.frames[2]!.study.caption).toContain('相切')
    expect(a.region.net).toBeCloseTo(a.region.area!,13)
  })
  it('recovers repeated roots and an isolated lobe far outside the default axes',()=>{
    const {region,plots}=lesson('the area between (x-90)(x-91)(x-92) and the x-axis')
    expect(region.roots).toEqual([90,91,92])
    expect(region.area).toBe(.5)
    expect(plots[0]!.lo).toBeLessThan(90)
    expect(plots[0]!.hi).toBeGreaterThan(92)
    expect(plots[0]!.hi-plots[0]!.lo).toBeLessThan(3)
    const p=polynomial('(x-20.001)²(x-20.002)³(x-20.003)²')
    expect(rootsOf(p)).toEqual([20.001,20.002,20.003])
    const tiny=divide(polynomial('(x-1.000001)(x-1)(x-.999999)'))
    expect(tiny.area!/5e-25).toBeCloseTo(1,10)
    expect(tiny.net).toBe(0)
  })
  it('keeps every interval of a quartic and true integration limits',()=>{
    const a=lesson('x 的 4 次方减去5x平方加4与横轴围成的面积')
    expect(a.region.roots).toEqual([-2,-1,1,2])
    expect(a.region.area).toBeCloseTo(8,13)
    expect(a.region.net).toBeCloseTo(32/15,13)
    const b=lesson('y=x³−x 在 [2,−1] 上的定积分')
    expect(b.region.sections.map(s=>s.signed)).toEqual([-.25,.25,-2.25])
    expect(b.region.area).toBe(2.75)
    expect(b.region.net).toBe(-2.25)
    expect(lesson('交换上下限',b.scene).region.net).toBe(2.25)
    expect(lesson('求 ∫_{-2}^{2} x³-x dx 的积分').region.area).toBe(5)
  })
  it('does not manufacture an area for coincident, disjoint or singly touching graphs',()=>{
    for(const question of ['求 y=(x-7)²+4 和 y=4 围成的面积','y=x⁴+1 和横轴能围成多大面积？','x(x+1) 与 x²+x 围成的面积']){
      const {region,study,plots}=lesson(question)
      expect(plots.length).toBeGreaterThan(0)
      expect(region.area).toBeUndefined()
      expect(region.sections).toEqual([])
      expect(study.prediction).toBeUndefined()
      expect(study.facts.at(-1)).toMatch(/围不|没有交点/)
    }
    expect(lesson('y=x² 和 y=x² 在 [2,6] 的面积').region.area).toBe(0)
    expect(lesson('x^2+1 和横轴在 [-1, 1] 的面积').region.area).toBeCloseTo(8/3)
  })
  it('retains mixed shorthand, Chinese powers and substituted parameters',()=>{
    expect(lesson('求 y=x³−3x+1 和 2x+1 之间的面积').region.area).toBeCloseTo(12.5)
    expect(lesson('y等于x的三次方减去 9x，它和 x 轴围成多大面积？').region.area).toBe(40.5)
    expect(lesson('求 x(x−5)(x+2) 和横轴围成的面积').region.roots).toEqual([-2,0,5])
    expect(lesson('求（x−4）的四次方−1 与横轴围成的面积').region.roots).toEqual([3,5])
    const a=lesson('求 f(x)=x³ 和 g(x)=kx 围成的面积，k=4')
    const b=lesson('把 k 改成 36',a.scene)
    expect(b.region.roots).toEqual([-6,0,6])
    expect(b.region.area).toBe(648)
    expect(a.scene.vars![0]!.value).toBe(4)
    expect(lesson('把 k 改为 −1',b.scene).region.area).toBeUndefined()
    expect(lesson('面积怎么计算',undefined,'求 y=x(x+3)(x+2) 与 x 轴所围的面积').region.roots).toEqual([-3,-2,0])
  })
  it('applies follow-ups to the same scene, even on its opening frame',()=>{
    const a=lesson('求 y=x³ 和 y=4x 所围的面积')
    const b=lesson('直线换成 6x',a.frames[0]!.scene)
    expect(b.scene.id).toBe(a.scene.id)
    expect(b.region.area).toBeCloseTo(18)
    expect(lesson('g(x)=8x 呢',b.scene).region.area).toBeCloseTo(32)
    expect(lesson('只算第二块呢',b.scene).say).toContain('9')
    expect(lesson('如果按定积分算呢',b.scene).study.prediction?.value).toBe(0)
    const fixed=lesson('改成区间 [0,2]',a.scene)
    expect(fixed.region.area).toBe(4)
    expect(lesson('上限改为 3',fixed.scene).region.area).toBe(10.25)
    expect(engine.plan(ask('只算第六块',a.scene))?.steps).toEqual([])
  })
  it('reuses the polynomial root count for a plain intersection lesson',()=>{
    const {mark}=lesson('y=(x-21)^2(x+13)(x-28) 和横轴有几个交点')
    expect(mark.roots).toEqual([-13,21,28])
    expect(mark.value).toBe(3)
    const changing=lesson('y=x³ 与 y=kx 的交点，k=4')
    expect(lesson('k 改成 121',changing.scene).mark.roots).toEqual([-11,0,11])
    expect(rootsOf(polynomial('x(x-1)^3(x+4)^2'),[0,1])).toEqual([0,1])
    expect(rootsOf(polynomial('(x²-2)^2'))?.[0]).toBeCloseTo(-Math.SQRT2,13)
  })
  it('gives concept-only examples and refuses unsupported or incomplete boundaries',()=>{
    const general=lesson('两条曲线围成的面积怎么求')
    expect(general.scene.example).toBe(true)
    expect(general.frames[0]!.say).toContain('举个例子')
    expect(lesson('x轴和三次函数围成的面积').plots).toHaveLength(1)
    for(const question of ['y=x^3的定积分','y=x^13-3x 与 x 轴围成的面积','y=x^2 和 y=x 和 y=3x 围成面积',
      'y=1/(x-1) 与 x轴围成的面积','y=x³ 与 y=4x 围成的上半部分面积','y=x² 与另一条曲线围成的面积']){
      const plan=engine.plan(ask(question))
      expect(plan?.steps,question).toEqual([])
    }
  })
})
