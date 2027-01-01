import { renderToStaticMarkup } from 'react-dom/server'
import { describe,expect,it } from 'vitest'
import { View } from '../../src/client/lecture/chalk/signal.js'
import { engine } from '../../src/model/lecture/chalk/signal.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'

function render(s:Chalk,hidden:boolean,zh=true){
  return renderToStaticMarkup(<View scene={s} hidden={hidden} zh={zh} narrow={true}
    edit={()=>{}} predict={()=>{}} guess={0}/>)
}
const ask=(text:string)=>{
  const first=engine.plan({text,context:'',id:'signals',zh:true})?.steps[0]?.do
  if(first?.type!=='chalk')throw Error(text)
  return first
}
describe('signal view',()=>{
  it('hides derived values from the SVG and its accessible labels until reveal',()=>{
    const p=ask('D触发器 CLK=00110011 D=01111000 初值0')
    const before=render(p,true),after=render(p,false)
    expect(before).toContain('Q · n = 2 · ?')
    expect(before).not.toContain('Q · n = 2 · 1')
    expect(before).not.toContain('改用 ↓')
    expect(before).toContain('标出你的预测')
    expect(after).toContain('Q · n = 2 · 1')
    expect(after).toContain('改用 ↓')
    expect(after).toContain('你的预测')
  })
  it('links wires, caption and current convolution products after a serialized replay',()=>{
    const p=ask('离散卷积 x=[1,3,-2,1] h=[2,-1,1]')
    p.at=2
    const html=render(p,false,false)
    expect(html).toContain('data-chalk-id="y"')
    expect(html).toContain('h[2−k]')
    expect(html).toContain('y · n = 2 · -6')
    expect(render(JSON.parse(JSON.stringify(p)) as Chalk,false,false)).toBe(html)
    expect(render(p,true)).not.toContain('h[2−k]')
  })
})
