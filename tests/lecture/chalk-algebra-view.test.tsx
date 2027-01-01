import {renderToStaticMarkup} from 'react-dom/server'
import {describe,it,expect} from 'vitest'
import type {Chalk} from '../../src/model/lecture/chalk/types.js'
import {engine} from '../../src/model/lecture/chalk/algebra.js'
import {View} from '../../src/client/lecture/chalk/algebra.js'

function make(text:string,at?:number){
  const p=engine.plan({text,context:'',zh:true,id:'first'})
  const first=p?.steps[0]?.do
  if(first?.type!=='chalk')throw Error(p?.why)
  return {...first,at:at??first.at}
}
function show(scene:Chalk,hidden=false,narrow=true,edit=false){
  return renderToStaticMarkup(<View scene={scene} zh hidden={hidden} narrow={narrow} edit={edit?()=>undefined:undefined}/>)
}
const sample='高斯消元 2x+y+z=5、4x−6y=−2、−2x+7y+2z=9'
describe('equations and the matrix share a single timed state',()=>{
  it('reveals the first real operation only after the prediction, including accessible values',()=>{
    const s=make('先猜，'+sample)
    for(const narrow of [true,false]){
      const hidden=show(s,true,narrow,true),shown=show(s,false,narrow)
      expect(hidden).toContain('R2 · 右侧常数 · −2')
      expect(hidden).not.toMatch(/(?:−|-|&#x2212;)12|唯一解|选择操作|验算/)
      expect(shown).toContain('R2 · 右侧常数 · −12')
      expect(shown).toContain('−8y−2z = −12')
      expect(shown).toContain('4x−6y = −2')
      expect(shown).not.toContain('唯一解')
      expect(shown).toContain('data-chalk-id="R2"')
    }
  })
  it('keeps the clock replayable and distinguishes a contradiction, free parameters and a verified solution',()=>{
    const complete=make(sample,9)
    expect(show(complete)).toContain('代回原式')
    expect(show({...complete,at:1})).toBe(show(make(sample)))
    expect(show(make('x+2y=3，3x+6y=10',2))).toContain('左右矛盾')
    const free=show(make('x+2y-z=7，2x+4y-2z=14',2),false,true,true)
    expect(free).toContain('自由变量 y')
    expect(free).toContain('自由变量 z')
    expect(free).toContain('选择操作')
    expect(show(make('先猜矩阵的秩 [[1,2,0],[2,4,0],[0,1,1]]'),true)).not.toContain('数主元')
  })
})
