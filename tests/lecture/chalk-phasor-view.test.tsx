import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { engine } from '../../src/model/lecture/chalk/phasor.js'
import { View } from '../../src/client/lecture/chalk/phasor.js'
function html(text:string,hidden=false,zh=true){
  const r=engine.plan({text,zh,id:'x',context:''})
  const scene=r?.steps[0]!.do as Chalk
  return renderToStaticMarkup(<View scene={scene} narrow zh={zh} hidden={hidden} predict={hidden?()=>{}:undefined}/>)
}
describe('AC lecture board',()=>{
  it('withholds solved angles, current, direction and pulse information before prediction',()=>{
    const s='交流电源 100 V，ω=100 rad/s，电阻 30 Ω 串联电感 400 mH，谁超前？'
    const a=html(s,true)
    expect(a).toContain('30 Ω')
    expect(a).toContain('data-chalk-id="L"')
    expect(a).not.toMatch(/53\.13|2 A|120 W|160 var|电流方向/)
    expect(html(s)).toContain('53.1°')
  })
  it('displays the phase sum, frequency sweep, singularity and signed power explanations',()=>{
    expect(html('并联 LC 的相量，U=100 V，ω=100 rad/s，L=400 mH，C=250 μF')).toContain('KCL')
    expect(html('串联 LC，U=100 V，ω=100 rad/s，L=400 mH，C=250 μF')).toContain('无有限读数')
    expect(html('10 V，f=100Hz，串联 R=30Ω，L=40mH，求功率因数')).toContain('1.959 W')
    expect(html('RL series circuit using a 120 V RMS, 60 Hz source, R=10 Ω and L=0.1 H.',false,false)).toMatch(/Current lags/)
  })
})
