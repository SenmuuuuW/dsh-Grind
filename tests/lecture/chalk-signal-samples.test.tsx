import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { View } from '../../src/client/lecture/chalk/signal.js'
import { engine, frameForSample, focusProduct, conflict } from '../../src/model/lecture/chalk/signal.js'
import { indexAt } from '../../src/model/lecture/chalk/signal-network.js'
import { preview } from '../../src/model/lecture/chalk/signal-revise.js'
import { solve, products } from '../../src/model/lecture/chalk/signal-solve.js'
import type { Chalk, Inquiry } from '../../src/model/lecture/chalk/types.js'

const q=(text:string,previous?:Chalk,context=''):Inquiry=>({id:'finite',zh:true,previous,context,text})
function first(text:string,previous?:Chalk,context=''){
  const ask=q(text,previous,context)
  expect(engine.score(ask),text).toBeGreaterThan(1)
  const reply=engine.plan(ask)
  expect(reply?.why,text).toBeUndefined()
  expect(reply?.steps.length,text).toBeGreaterThan(0)
  let s=previous
  const steps=reply!.steps.map(({do:d})=>{
    s=d.type==='chalk'?d:preview(s!,d)
    expect(s.example).not.toBe(true)
    expect(engine.check(s)).toEqual([])
    expect(conflict(ask,s)).toBeUndefined()
    return s
  })
  return steps[0]!
}
const spoken='离散卷积，x[n] 从 n=−2 起按顺序取 5、−3、0、2，h[n] 从 n=1 起是 4、1、−2，其余各项为 0。为什么 y[2] 不等于 8？'
const negative='线性卷积 x[n] 从 n=-4 起为 7、0、9；h[n] 从 n=-1 起是 2、-3。其他值都为零。y[-3]为什么不是18？'
const all=[20,-7,-13,14,2,-4]

describe('signed sample indices in finite linear convolution',()=>{
  it('separates input starts, amplitudes, the query and a proposed answer',()=>{
    const s=first(spoken),t=solve(s),p=t.byId.get('y')!
    expect(t.origin).toBe(-1)
    expect(t.end).toBe(5)
    expect(t.wire.get('y')).toEqual(all)
    expect([s.at,indexAt(t),t.atWire('y')]).toEqual([3,2,14])
    expect(products(t,p,t.at).map(a=>[a.k,indexAt(t)-a.k,a.left,a.right,a.term])).toEqual([
      [-1,3,-3,-2,6],[0,2,0,1,0],[1,1,2,4,8],
    ])
    expect(engine.study(s,true).prediction?.value).toBe(14)
    expect(engine.study(s,true).facts.join(' ')).toContain('x[-1] × h[3] = 6')
    const response=engine.plan(q(spoken))!.steps
    expect(response[0]!.say).not.toContain('14')
    expect(response.at(-1)!.say).toContain('y[2] = 14')
    expect(response.at(-1)!.say).toContain('x[-1] × h[3] = 6')
    const reverse=engine.plan(q(spoken.replace('不等于 8','不等于 6')))!.steps
    expect(reverse[1]!.say).toContain('x[-1] = -3')
    expect(reverse.at(-1)!.say).toContain('x[1] × h[1] = 8')
    expect(solve(first(spoken.replace('不等于 8','不等于 -715'))).wire.get('y')).toEqual(all)
    // A teacher may build the graph in parts. The source origin is already a checkable fact.
    const partial={...s,parts:[s.parts[0]!]}
    expect(conflict(q(spoken),partial)).toBeUndefined()
    expect(conflict(q(spoken),{...partial,parts:partial.parts.map(p=>({...p,start:0}))})).toBeTruthy()
  })
  it('support starts at the sum of the two origins, including when the entire output is negative or positive in time',()=>{
    const s=first(negative),t=solve(s)
    expect(t.wire.get('y')).toEqual([14,-21,18,-27])
    expect([t.origin,indexAt(t),t.atWire('y')]).toEqual([-5,-3,18])
    expect(frameForSample(s,-5)).toBe(0)
    expect(frameForSample(s,-2)).toBe(3)
    expect(()=>frameForSample(s,-1)).toThrow()
    const t2=solve(first('线性卷积 x[n] 从 n=10 起是 5、1；h[n] 从 n=16 起是 1、4。n=27 时为什么不是 20？'))
    expect([t2.origin,t2.at,t2.atWire('y')]).toEqual([26,1,21])
    expect(t2.wire.get('y')).toEqual([5,21,4])
  })
  it('binds parallel lists of input indices and values before reading the requested output',()=>{
    const prompt='x[n] 在 n=0、1、2 依次是 1、4、−2，h[n] 在 n=0、1 依次是 3、1，别处都为 0。'
    const s=first(prompt+'线性卷积的 y[2] 怎么算？'),t=solve(s)
    expect(t.wire.get('y')).toEqual([3,13,-2,-2])
    expect([indexAt(t),t.atWire('y')]).toEqual([2,-2])
    expect(products(t,t.byId.get('y')!,t.at).map(a=>[a.k,a.term])).toEqual([[1,4],[2,-6]])
    expect(solve(first('求 y[1]。',undefined,prompt+'信号与系统，离散卷积')).atWire('y')).toBe(13)
    expect(solve(first('y[n] 在 n=1 时是多少？',s)).atWire('y')).toBe(13)
    const repeated=prompt.replace('n=0、1、2','n=0、n=1、n=2')
    expect(solve(first(repeated+'卷积 y[1] 呢？')).atWire('y')).toBe(13)
    expect(solve(first(prompt+'线性卷积求 n=0 的值')).atWire('y')).toBe(3)
    for(const tail of ['别处都为 8','别处非零','其余取一']){
      expect(engine.plan(q(prompt.replace('别处都为 0',tail)+'求线性卷积 y[1]。'))?.steps).toEqual([])
    }
    const shifted='h[n] 在 n=2、3 处分别是 [2,5]；x[n] 当 n=−3、−2、−1 时，取值依次为 -3、1、8。别处均为零。'
    const alt=first(shifted+'为什么 y[0] 不是 2？',undefined,'离散卷积')
    const z=solve(alt)
    expect([z.origin,indexAt(z),z.atWire('y')]).toEqual([-1,0,-13])
    expect(z.wire.get('y')).toEqual([-6,-13,21,40])
    expect(solve(first('再看 y[1] 呢？',alt)).atWire('y')).toBe(21)
    expect(conflict(q(shifted+'求线性卷积 y[0]。'),{...alt,parts:alt.parts.map(p=>p.id==='x'?{...p,start:-2}:p)})).toBeTruthy()
  })
  it('never sorts, deduplicates or interpolates an invalid index list',()=>{
    for(const declaration of [
      'n=0、1.5','n=0、k=1、2 依次是 4、5、6','n=0、1、3 依次是 4、5、6','n=1、0、2 分别是 4、5、6','n=-1、-1、0 分别是 4、5、6',
      'n=-1、0、1 依次为 4、5','n=1、2 依次为 4、5、6','n=1、2.5 依次为 4、5','n=1、2 依次为',
    ]){
      const text='线性卷积 x[n] 在 '+declaration+'；h[n] 在 n=0、1 依次为 1、4，别处都为 0。求 y[1]。'
      const reply=engine.plan(q(text))
      expect(reply?.steps,text).toEqual([])
      expect(reply?.why,text).toBeTruthy()
    }
  })
  it('supports a common origin, bracket notation, and a question separate from its two arrays',()=>{
    expect(solve(first('离散卷积：x[n] 和 h[n] 都从 n=-2 起，分别是 [4,2] 和 [1,0.5]，求 y[-3]。')).wire.get('y')).toEqual([4,4,1])
    expect(solve(first('卷积 x[n]=[3,4]（从n=-3起），h[n]=[1,-1]（从n=2起），求 y[0]。')).atWire('y')).toBe(1)
    const prompt='x[n] 从 n=−2 起按顺序取 5、−3、0、2，h[n] 从 n=1 起是 4、1、−2，其余各项为 0。'
    expect(solve(first(prompt+'求 y[2]',undefined,'信号与系统，线性卷积')).atWire('y')).toBe(14)
    expect(solve(first('那 y[2] 呢？',undefined,prompt+'离散卷积')).atWire('y')).toBe(14)
    expect(solve(first('Discrete linear convolution: x[n] starts at n=1 with values [1,4,-3], h[n] starts at n=-1 with values [4,5]. Other samples are 0. Why is y[1] not 16?')).atWire('y')).toBe(21)
  })
  it('revises absolute indices and amplitudes on the same board without changing the source scene',()=>{
    const s=first(spoken)
    const again=first('那 y[-1] 呢？',s)
    expect([again.id,again.at]).toEqual([s.id,0])
    expect(solve(again).atWire('y')).toBe(20)
    expect(solve(first('往右移一格',again)).atWire('y')).toBe(-7)
    const diff=first('把 x[-1] 改成 7，再问 y[1]。',s)
    expect(solve(diff).atWire('y')).toBe(-3)
    const shift=first('把 h 的起点改成 n=-1，看 y[-1]。',diff)
    expect(solve(shift).atWire('y')).toBe(-3)
    expect(indexAt(solve(shift))).toBe(-1)
    expect(solve(s).wire.get('y')).toEqual(all)
    expect(engine.plan(q('改 x[17] 为 0',s))?.steps).toEqual([])
  })
  it('an uttered pair moves to k+j, highlights only that column, and clears on the next query',()=>{
    const s=first(spoken),p=first('x[-2] 和 h[2] 为什么要相乘？',s)
    expect(solve(p).at).toBe(1)
    expect(indexAt(solve(p))).toBe(0)
    expect(p.parts.find(t=>t.id==='y')?.column).toEqual([-2,2])
    const html=renderToStaticMarkup(<View scene={p} zh narrow hidden={false}/>)
    expect(html).toContain('data-pair="-2,2" data-current-pair="true"')
    expect(engine.study(p,true).caption).toContain('x[-2] × h[2]')
    expect(engine.plan(q('y[1] 里 x[-2] 和 h[2] 怎么配对？',s))?.why).toBeTruthy()
    expect(()=>focusProduct(s,-4,3)).toThrow()
    const again=first('y[0] 呢？',p)
    expect(engine.study(again,true).caption).not.toContain('x[-2] × h[2]')
  })
  it('declines ambiguous, out-of-range, nonzero-tail or unsupported conditions',()=>{
    for(const text of [
      '线性卷积 x[n] 从 n=1.5 起是 7、9，h[n]从 n=-2 起是 1、5，求 y[0]。',
      '线性卷积 x[n] 从 n=-2 起是 7、9，h[n]=[1,5]，求 y[0]。',
      spoken.replace('其余各项为 0','其余各项为 6'),spoken+' 还要乘 5。',spoken+' 也算 y[-1]。',
      spoken.replace('y[2]','y[7]'),spoken.replace('y[2]','y[-5]'),spoken.replace('y[2]','y[0.5]'),
      '离散卷积 x=[7,2,...] h=[-3,5]','离散卷积 x=[7,2]，求 y[1]。',
      '线性卷积 x=[3,5] h=[-2,7]，做循环卷积','离散卷积 y[8] 为什么不是 5？',
    ]) {
      const answer=engine.plan(q(text))
      expect(answer?.steps,text).toEqual([])
      expect(answer?.why,text).toBeTruthy()
    }
  })
  it('aligns the signed pair labels in the visible sheet and never renders the result in hidden SVG or aria',()=>{
    const s=first(spoken)
    const display=(scene:Chalk,hidden:boolean)=>renderToStaticMarkup(<View scene={scene} zh narrow hidden={hidden}/>)
    const before=display(s,true),after=display(s,false)
    expect(before).toContain('x[-2] = 5')
    expect(before).toContain('h[3] = -2')
    expect(before).not.toMatch(/data-overlap|data-pair|y\[2\] = 14|y · n = 2 · 14|x\[-1\] ×/)
    expect(after).toContain('data-pair="-1,3"')
    expect(after).toContain('x[-1] × h[3] = 6')
    expect(after).toContain('y[2] = 14')
    expect(display(JSON.parse(JSON.stringify(s)) as Chalk,false)).toBe(after)
    expect(display({...s,at:0},false)).toContain('data-pair="-2,1"')
  })
})
