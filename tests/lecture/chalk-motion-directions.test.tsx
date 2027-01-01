// @vitest-environment jsdom
import { describe,expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { engine } from '../../src/model/lecture/chalk/motion.js'
import { probeAt } from '../../src/model/lecture/chalk/motion-calc.js'
import { View } from '../../src/client/lecture/chalk/motion.js'

function sample(stage?:number,q=1,x=.2):Chalk{
  return {domain:'motion',type:'chalk',id:'field',focus:['L'],parts:[
    {id:'L',kind:'charge',q:3,x:0,y:0},{id:'R',kind:'charge',q:12,x:.6,y:0},
    {id:'point',kind:'probe',x,y:0,q,...(stage===undefined?{}:{stage})}
  ]}
}
function paper(scene:Chalk,hidden=false){
  return renderToStaticMarkup(<View scene={scene} zh narrow hidden={hidden}/>)
}
describe('Staged electrostatic fields',()=>{
  it('shows positions, then direction symbols only, with no implicit relative scale',()=>{
    const initial=sample(0)
    expect(engine.check(initial)).toEqual([])
    expect(paper(initial)).not.toMatch(/向左|向右|N\/C|nN|合场|E₁|E₂/)
    const s=sample(3),unequal=sample(3)
    unequal.parts[1]!.q=30
    for(const scene of [s,unequal]){
      const info=engine.study(scene,true),html=paper(scene)
      expect(engine.check(scene)).toEqual([])
      expect(info.prediction).toBeUndefined()
      expect(html).toMatch(/E₁ · 向右/)
      expect(html).toMatch(/E₂ · 向左/)
      expect(html+JSON.stringify(info)).not.toMatch(/N\/C|nN|合场|抵消|相等|零场|F =|k=/)
      expect(paper(scene,true)).not.toMatch(/E₁|E₂|向左|向右|nN|N\/C/)
    }
    expect(paper(s).replaceAll('12 nC','30 nC')).toEqual(paper(unequal))
  })
  it('keeps the field independent of probe charge and distinguishes a near miss from cancellation',()=>{
    const probe=sample(2,7),p=probe.parts[2]!
    expect(probeAt(probe,p).E).toEqual({x:0,y:0})
    expect(engine.study(probe,true).prediction).toMatchObject({value:0,unit:'N/C'})
    expect(paper(probe)).toContain('0 N/C · 无方向')
    const a=sample(2,7,.200001),b=sample(2,1,.200001)
    expect(probeAt(a,a.parts[2]!).E.x).toBeLessThan(0)
    expect(engine.study(a,true).prediction).toEqual(engine.study(b,true).prediction)
    expect(paper(sample(1,7))).not.toMatch(/E₂|合场|nN/)
    expect(engine.study(sample(undefined,7,.1),true).prediction?.unit).toBe('nN')
    expect(paper(sample(undefined,7,.1))).toContain('nN')
  })
  it('applies to point fields off axis and refuses a moving, negative or uniform-field probe',()=>{
    const off=sample(3,2)
    off.parts[2]!.y=.15
    expect(engine.check(off)).toEqual([])
    expect(paper(off)).toContain('右上方')
    expect(paper(off)).not.toMatch(/N\/C|nN|合场|F =/)
    const velocity=sample(3),uniform=sample(1)
    velocity.parts[2]!.vx=2
    uniform.parts.push({kind:'uniform',id:'u',ex:2})
    for(const scene of [sample(0,-1),sample(3,0),uniform,velocity])
      expect(engine.check(scene).length).toBeGreaterThan(0)
  })
})
