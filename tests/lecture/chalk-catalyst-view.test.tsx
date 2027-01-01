import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { engine } from '../../src/model/lecture/chalk/catalyst.js'
import { View } from '../../src/client/lecture/chalk/catalyst.js'
import type { Chalk, ChalkViewProps } from '../../src/model/lecture/chalk/types.js'
import { solve } from '../../src/model/lecture/chalk/catalyst-state.js'
import { percent } from '../../src/model/lecture/chalk/catalyst-reading.js'

const task='催化剂，X⇌Y，kf=0.3/s，kr=0.7/s，催化后 4 倍，起初只有 Y，1.4 秒后的占比是多少？'
const profile='催化反应，反应物自由能 6，产物自由能 0，未催化峰顶 46，催化后峰顶 25 kJ/mol。'
function lesson(text:string):Chalk{
  const q=engine.plan({text,zh:true,context:'',id:'study'})
  const d=q?.steps[0]?.do
  if(d?.type!=='chalk')throw Error(q?.why??'missing scene')
  return d
}
function view(scene:Chalk,options:Partial<ChalkViewProps>={}){
  return renderToStaticMarkup(<View scene={scene} narrow zh hidden={false} {...options}/>)
}
const hands={edit:()=>{},predict:()=>{}}

describe('energy and amount use distinct horizontal coordinates',()=>{
  it('draws a pure concept with no kinetic measurement or duration',()=>{
    const q=lesson('为什么催化剂不能让平衡移动？')
    const html=view(q)
    expect(html).toContain('反应进程')
    expect(html).toContain('G° · 示意') // the qualitative arrow is not an energy reading
    expect(html).not.toMatch(/kJ\/mol|⁻¹|产物占比随时间|[\d.] s\b/)
    expect(html).toContain('data-chalk-id="pair"')
    expect(html).toContain('data-chalk-id="route"')
    const pre=view(q,{...hands,hidden:true})
    expect(pre).not.toMatch(/催化后|保持不变|高度差|调节|更快|role="slider"/)
  })
  it('withholds solved time data from markup, accessibility labels and controls',()=>{
    const q=lesson('先猜一下，'+task)
    const s=solve(q)
    const pre=view(q,{...hands,hidden:true,guess:44})
    expect(pre).toContain('时间 · s')
    expect(pre).toContain('你的预测')
    expect(pre).not.toContain(percent(s.final!.regular.b))
    expect(pre).not.toContain(percent(s.final!.faster!.b))
    expect(pre).not.toMatch(/平衡|>30%|ΔG|催化后|K ≈|当前|反应进程|调节/)
    expect(pre.match(/role="slider"/g)).toHaveLength(1)
    const post=view(q,{...hands,guess:44})
    expect(post).toContain(percent(s.final!.faster!.b))
    expect(post).toContain('你的预测')
    expect(post).toContain('沿时间轴移动')
  })
  it('shows a bare scale while predicting equilibrium, never its calculated level',()=>{
    const q=lesson('催化后，K=3，先猜平衡时的占比')
    const pre=view(q,{...hands,hidden:true})
    expect(pre).toContain('K = 3')
    expect(pre).not.toMatch(/K ≈|ΔG|circle|G°|催化后|katex/)
    const after=view(q,{guess:35})
    expect(after).toContain('你的预测')
    expect(after).toContain('75%')
    expect(after).toContain('katex')
  })
  it('shares a matched scale for current and equilibrium fluxes',()=>{
    const q={...lesson(task),focus:['pair'],at:73}
    const html=view(q,{narrow:false,zh:false})
    expect(html).toContain('Reaction coordinate')
    expect(html).toContain('Time · s')
    expect(html).toContain('Forward and reverse fluxes now and at equilibrium')
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
    expect(view(q)).toContain('平衡时')
  })
  it('only uses measured free energy numbers and a movable peak when given',()=>{
    const q=lesson(profile)
    const after=view(q,hands)
    expect(after).toContain('正向势垒 40 → 19')
    expect(after).toContain('逆向势垒 46 → 25')
    expect(after).toContain('aria-label="催化后的峰顶"')
    expect(after).not.toContain('产物占比随时间')
    const pre=view(q,{...hands,hidden:true})
    expect(pre).not.toMatch(/势垒|峰顶|催化后|ΔG°|调节|role="slider"/)
  })
  it('allows completing missing classroom values without showing made-up defaults',()=>{
    const q=lesson('为什么酶能加快反应？')
    const html=view(q,hands)
    expect(html).toContain('填上条件')
    expect(html).toContain('逆向看')
    expect(html).not.toContain('type="range"')
    expect(html).not.toContain('产物占比随时间变化')
  })
})
