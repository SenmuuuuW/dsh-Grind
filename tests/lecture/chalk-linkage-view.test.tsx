import {renderToStaticMarkup} from 'react-dom/server'
import {describe,it,expect} from 'vitest'
import {View} from '../../src/client/lecture/chalk/linkage.js'
import {frameFor} from '../../src/client/lecture/chalk/linkage-tools.js'
import {machine,deg} from '../../src/model/lecture/chalk/linkage-machine.js'
import {engine} from '../../src/model/lecture/chalk/linkage.js'
import type {Chalk} from '../../src/model/lecture/chalk/types.js'

function first(text:string){
  const action=engine.plan({text,id:'test',context:'',zh:true})?.steps[0]?.do
  if(action?.type!=='chalk')throw Error(text)
  return action
}
function markup(s:Chalk,hidden=false,narrow=true){
  return renderToStaticMarkup(<View scene={s} zh narrow={narrow} hidden={hidden} guess={35} predict={()=>undefined}/>)
}
describe('mechanism drawings',()=>{
  it('keeps numerical predictions out of the structure, labels and plot before revealing',()=>{
    const s=first('先猜，曲柄长 24 mm，连杆长 60 mm，导轨向上偏置 12 mm，曲柄角 40°，滑块位置？')
    expect(engine.study(s,true).prediction?.value).toBeCloseTo(78.2871,4)
    const hidden=markup(s,true),shown=markup(s)
    expect(hidden).not.toContain('78.3')
    expect(hidden).not.toContain('83.14')
    expect(hidden).toContain('沿轨道放置预测位置')
    expect(shown).toContain('78.3')
    expect(shown).toContain('stroke-dasharray="4 2"')
    expect(shown).toContain('data-chalk-id="B"')
    const gears=first('A 轮 18 齿，B 轮 42 齿。A 顺时针 120 转/分钟，B 转得多快？')
    expect(markup(gears,true)).not.toContain('51.4')
    expect(markup(gears)).toContain('51.4')
  })
  it('draws disconnected positions, gear stages and traced curves on either width without nonfinite numbers',()=>{
    for(const text of ['曲柄滑块，曲柄长 24 mm，连杆长 16 mm，输入角 90°','复合轮系','四杆机构 AB=20 BC=55 CD=40 AD=65，连杆中点怎么走？']){
      const s=JSON.parse(JSON.stringify(first(text))) as Chalk
      for(const narrow of [true,false]){
        const html=markup(s,false,narrow)
        expect(html).toMatch(/data-chalk-id=/)
        expect(html).not.toMatch(/NaN|Infinity|undefined/)
      }
      if(text.includes('90°'))expect(markup(s)).toContain('不可达')
    }
  })
  it('uses the nearest revolution for drag input, including reversed geared outputs',()=>{
    const m=machine({...first('曲柄长 14 mm，连杆长 62 mm，输入角 0°'),at:119})
    expect(frameFor(m,-6*deg)).toBe(118)
    expect(frameFor(m,6*deg)).toBe(2)
    const r=machine({...first('A 轮 18 齿，B 轮 36 齿。A 顺时针 120 转/分钟，B 转得多快？'),at:40})
    const gear=r.gears[1]!
    expect(frameFor(r,gear.phase+90*deg,gear.gain,gear.phase)).toBe(60)
  })
})
