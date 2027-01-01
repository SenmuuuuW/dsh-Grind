import {renderToStaticMarkup} from 'react-dom/server'
import {describe,it,expect} from 'vitest'
import {View} from '../../src/client/lecture/chalk/rig.js'
import {setup} from '../../src/client/lecture/chalk/rig-layout.js'
import {engine} from '../../src/model/lecture/chalk/rig.js'
import {solve} from '../../src/model/lecture/chalk/rig-solve.js'
import type {Chalk} from '../../src/model/lecture/chalk/types.js'

function scene(text:string){
  const plan=engine.plan({text,id:'r',zh:true,context:''})!
  const first=plan.steps[0]!.do as Chalk
  return {...first,at:solve(first).end}
}
function draw(s:Chalk,hidden=false){
  return renderToStaticMarkup(<View scene={s} zh narrow hidden={hidden}/>)
}
describe('the physical board',()=>{
  it('does not expose a solved force, moment or perpendicular before the learner answers',()=>{
    const s=scene('先猜，简支梁长6米，离左支座2米处挂90牛，右支座反力多少？')
    const html=draw(s,true)
    expect(html).not.toContain('30 N')
    expect(html).not.toContain('60 N')
    expect(html).not.toContain('180 ')
    expect(html).not.toContain('class="grg-equation"')
    expect(draw(s)).toContain('30 N')
    const arm=scene('先猜，力臂到底是什么')
    expect(draw(arm,true)).not.toContain('2 m')
    expect(draw(arm)).toContain('2 m')
  })
  it('retains meaningful names, distribution placement and separated supports after serialization',()=>{
    const s=scene('三角形分布载荷的合力作用在什么位置？')
    const html=draw(JSON.parse(JSON.stringify(s)) as Chalk)
    for(const id of ['A','B','AB','R','q'])expect(html).toContain('data-chalk-id="'+id+'"')
    expect(html).toContain('分布载荷')
    expect(html).not.toContain('拉索')
    expect(html).not.toMatch(/(?:NaN|Infinity)/)
  })
  it('shares length and force scale when comparing different lengths and loads',()=>{
    const a=scene('简支梁长度6米，距左端1米处向下60牛，求支反力')
    const b=scene('简支梁长度8米，距左端1米处向下30牛，求支反力')
    const project=(scene:Chalk,peer:Chalk)=>setup(solve(scene),{scene,peer,zh:true,narrow:true,hidden:false},330)
    expect(project(a,b).scale).toBeCloseTo(project(b,a).scale)
    expect(project(a,b).forceScale).toBeCloseTo(project(b,a).forceScale)
  })
})
