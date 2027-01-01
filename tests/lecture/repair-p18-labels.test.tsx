// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import type {ComponentType} from 'react'
import type {Params,SceneProps} from '../../src/model/lecture/physics/types.js'
import {modelOf} from '../../src/model/lecture/physics/registry.js'
import {Hand} from '../../src/client/lecture/physics/drag.js'
import {Race} from '../../src/client/lecture/labs/p18-inertia.js'
import {CartRun} from '../../src/client/lecture/labs/p18-energy.js'
import {Pipe} from '../../src/client/lecture/labs/p18-pipe.js'
import {Double} from '../../src/client/lecture/labs/p18-twins.js'
import {Background} from '../../src/client/lecture/labs/p18-lastscatter.js'
import {setup} from './lab-examples.js'

function picture(Scene:ComponentType<SceneProps>,name:string,changes:Params,part=1,zh=true,compact=true){
  const box=document.createElement('div'),p=setup(name,changes)
  const spec=modelOf(name)!,duration=spec.duration(p),t=duration*part
  box.innerHTML=renderToStaticMarkup(<Hand.Provider value={{zh,controls:spec.controls,p,t,duration,tick:'',change(){}}}>
    <svg><Scene name={name} p={p} t={t} zh={zh} compact={compact} uid="test"/></svg>
  </Hand.Provider>)
  return {box,spot:(id:string)=>box.querySelector<SVGElement>('[data-spot="'+id+'"]')!}
}

it('P14 · all four clocks use ms on the shortest ramp',()=>{
  const {spot}=picture(Race,'rollrace',{length:1e-6,gravity:9.8})
  expect(spot('raceClock').textContent).toContain('0.9035 ms')
  for(const [i,value] of ['0.7559','0.7825','0.9035'].entries())
    expect(spot('finishTime'+i).textContent).toContain(value+' ms')
})

it('P16 · level travel accounts for friction before any compression',()=>{
  const {spot,box}=picture(CartRun,'energytrack',{gravity:10,height:.1},.41)
  expect(spot('flatTravel').textContent).toBe('平地已走 0.08671 m')
  expect(spot('energy3').getAttribute('data-name')).toContain('0.4335 J')
  expect(spot('compression').textContent).toBe('弹簧压缩 x = 0 m')
  expect(box.querySelector('[data-spot=stroke]')).toBeNull()
})

it('P22 · at the outlet only the probe side of the midline can scrub time',()=>{
  for(const compact of [true,false])for(const outlet of [1.5,5]){
    const {box,spot}=picture(Pipe,'bernoulli',{outlet},1,true,compact)
    const clip=box.querySelector('[data-grab=time]')!.closest('[clip-path]')!.getAttribute('clip-path')
    expect(clip).toBe('url(#test-probe)')
    const lip=Number(spot('diameter').getAttribute('cy')),probe=Number(spot('flowProbe').getAttribute('cy'))
    expect(probe-lip).toBeGreaterThanOrEqual(24)
    expect(box.querySelector('#test-probe rect')!.getAttribute('transform')).toContain(' '+(lip+probe)/2+') rotate(0)')
    expect(box.querySelector('[data-grab=outlet]')!.getAttribute('cy')).toBe(String(lip))
  }
})

it('P29 and P76 · keep the independent scales and signed acceleration legible',()=>{
  const {spot}=picture(Double,'doublebob',{gap:.1},.41,false)
  expect(spot('line-scale').textContent).toContain('×')
  for(const id of ['start-rings','bob-size'])expect(Number(spot(id).getAttribute('font-size'))).toBeGreaterThanOrEqual(15)
  const u=picture(Background,'lastscatter',{view:1,lambda:.7,hubble:70},.41)
  expect(u.spot('accel').textContent).toContain('−0.4614')
  expect(u.spot('accel').getAttribute('y')).not.toBe(u.spot('age').getAttribute('y'))
})
