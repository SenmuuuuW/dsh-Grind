import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Chalk, ChalkViewProps } from '../../src/model/lecture/chalk/types.js'
import { engine } from '../../src/model/lecture/chalk/wave.js'
import { View } from '../../src/client/lecture/chalk/wave.js'
import { preview } from '../../src/model/lecture/chalk/wave-edits.js'

function render(scene:Chalk,overrides:Partial<ChalkViewProps>={}){
  return renderToStaticMarkup(createElement(View,{scene,zh:true,hidden:false,narrow:true,...overrides}))
}
const base:Chalk={id:'x',type:'chalk',domain:'wave',parts:[
  {id:'string',kind:'medium',speed:6,unit:'cm'},
  {id:'A',kind:'wave',hz:1,amplitude:.025,direction:'right'},
  {id:'B',kind:'wave',hz:1,amplitude:.025,direction:'left'},
  {id:'P',kind:'probe',x:1},
],at:48,guess:'这个点的合位移是多少？'}
describe('classroom wave renderer',()=>{
  it('hides computed answers, curves, rates and accessible descriptions before a guess',()=>{
    const answer=engine.study(base,true).prediction!
    expect(answer.value).toBeCloseTo(2.5)
    const html=render(base,{hidden:true,predict:()=>undefined,edit:()=>undefined})
    expect(html).toContain('role="slider"')
    expect(html).toContain('data-chalk-id="A"')
    expect(html).not.toMatch(/波节|波腹|驻波|相差|竖直速度|包络|读数|Instantaneous|<circle|data-chalk-id="P"|<input/)
    expect(html).not.toContain(answer.reason)
    expect(html).not.toContain('aria-valuetext="2.5')
    const shown=render(base,{guess:-1})
    expect(shown).toContain('波节')
    expect(shown).toContain('振动图')
    expect(shown).toContain('预测 −1 cm')
    expect(shown).toContain('相差 3.5 cm')
    expect(shown).toContain('data-chalk-id="P"')
  })
  it('uses the same scale in comparisons and supports keyboard adjustment',()=>{
    const other=preview(base,{set:[{id:'A',amplitude:.1}]})
    const html=render(base,{peer:other,edit:()=>undefined})
    expect(html).toContain('12.5')
    expect(html).toContain('aria-label="移动测点 x"')
    expect(html).toContain('aria-label="移动时刻 t"')
    expect(html).toContain('移到波节')
    expect(html).not.toContain('NaN')
  })
  it('renders high-frequency local beats separately, without claiming a wavelength or generating audio',()=>{
    const scene:Chalk={type:'chalk',domain:'wave',id:'local',parts:[
      {id:'clock',kind:'medium',local:true,unit:'relative'},
      {id:'a',kind:'wave',amplitude:1,hz:440},{id:'b',kind:'wave',amplitude:1,hz:441},
    ]}
    const html=render(scene,{zh:false,edit:()=>undefined,narrow:false})
    expect(html).toContain('Beat frequency')
    expect(html).toContain('1 Hz')
    expect(html).toContain('Adjust time on envelope')
    expect(html).toContain('Silent')
    expect(html).not.toMatch(/Wavelength|Slide probe|<audio|<script|Infinity|NaN/)
  })
  it('handles a muted source or an invalid scene as readable output',()=>{
    const s=preview(base,{set:[{id:'A',amplitude:0},{id:'B',amplitude:0}]})
    expect(render(s)).not.toMatch(/NaN|Infinity/)
    expect(engine.study(s,true).prediction).toBeUndefined()
    expect(render({...s,parts:[]})).toContain('role="alert"')
  })
})
