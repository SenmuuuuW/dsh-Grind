import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { engine } from '../../src/model/lecture/chalk/quantum.js'
import { View } from '../../src/client/lecture/chalk/quantum.js'

function render(text:string,hidden:boolean,zh=true){
  const response=engine.plan({text,context:'',zh,id:'a'})
  const s=response?.steps[0]?.do as Chalk
  if(!s)throw Error(response?.why??text)
  return renderToStaticMarkup(<View scene={s} narrow hidden={hidden} zh={zh} predict={hidden?()=>{}:undefined}/>)
}
describe('quantum view',()=>{
  it('keeps data on the question and hides thermal answers even from labels',()=>{
    const text='E=[0,15,43] meV，g=[1,2,7], T=300 K'
    const a=render(text,true)
    expect(a).toContain('43')
    expect(a).not.toMatch(/38\.49|21\.426|3\.446113|5\.5%/)
    const b=render(text,false)
    expect(b).toContain('38.49%')
    expect(b).toContain('21.4')
    expect(b).toContain('data-chalk-id="E2"')
  })
  it('does not reveal probability or trial counts on the sphere and optical circuit',()=>{
    for(const text of ['初态+z，绕y轴转60°，测量z，重复73次','MZI 50:50 相移120°，重复73次']){
      const a=render(text,true,false)
      expect(a).not.toMatch(/75%|25%|25 pp|73 trials|r = \(/)
      expect(render(text,false,false)).toContain('75%')
    }
  })
  it('reports a blocked postselection instead of showing a zero bar',()=>{
    const a=render('初态 +z，沿z测量只留负支，再沿x测量',false)
    expect(a).toContain('条件概率未定义')
  })
})
