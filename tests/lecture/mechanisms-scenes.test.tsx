import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {Position} from '../../src/client/lecture/labs/paper.js'
import {views} from '../../src/client/lecture/labs/mechanisms.js'
import {models} from '../../src/model/lecture/labs/mechanisms.js'
import {examples} from '../../tools/lessons/labs/mechanisms.js'

type Key=keyof typeof views
const keys=Object.keys(views) as Key[]
function draw(name:Key,t:number,compact:boolean,zh:boolean,phase:'choose'|'place'|'done',extra:Record<string,number>={}){
  const Scene=views[name],q=models[name].study.forecast!,p={...examples[name]!.p!,...extra}
  const axis={...q.scale(p),unit:q.unit}
  return renderToStaticMarkup(<svg><Position.Provider value={{phase,axis,label:q.en,timed:false,describe:String,set:()=>{}}}>
    <Scene uid="drawing" name={name} p={p} t={t} compact={compact} zh={zh}/>
  </Position.Provider></svg>)
}

describe('机构、结构、材料和流体的中英文课堂',()=>{
  for(const key of keys)it(key+' 在两个画幅先保留题设，反馈前不显示解出的几何、力或读数',()=>{
    const lab=models[key],p=examples[key]!.p!,end=lab.spec.duration(p)
    const at=lab.moments(p,end).find(m=>m.key===lab.spec.predictAt)!.t
    for(const zh of [true,false])for(const compact of [true,false]){
      for(const phase of ['choose','place'] as const){
        const before=draw(key,0,compact,zh,phase)
        expect(before).toBe(draw(key,end,compact,zh,phase))
        expect(before).not.toMatch(/data-answer|data-stress|data-fiber|data-shear-field|data-polygon|data-condition|data-force|data-reaction|data-level|data-pressure|data-gap|NaN|Infinity|undefined/)
        if(key==='slidercrank')expect(before).toContain('90°')
        if(key==='pitothead'){
          expect(before).toContain('v = 2 m/s')
          expect(before).toContain('30 kPa')
          expect(before).not.toMatch(/32 kPa|16\.18|8\.09/)
        }
      }
      const revealed=draw(key,at,compact,zh,'done')
      expect(revealed).toContain('data-answer')
      expect(revealed).not.toMatch(/NaN|Infinity|undefined/)
    }
  })
  it('蓝点过孔时图线断开，实心中心读真零，桁架零杆没有轴力箭头',()=>{
    const hole=draw('shafttwist',4,true,true,'done')
    expect(hole).toContain('孔内无材料')
    expect(hole).not.toContain('data-stress')
    expect(draw('shafttwist',4,true,true,'done',{inner:0})).toContain('data-stress="0"')
    const above=draw('jointtruss',9,true,true,'done',{apex:0})
    expect(above.match(/data-condition="zero"/g)).toHaveLength(2)
    expect(above).not.toMatch(/data-pin-force/)
  })
  it('越界后仅保留原值与调整方式',()=>{
    const edges:Record<Key,Record<string,number>>={slidercrank:{rod:25},jointtruss:{span:3},shafttwist:{inner:20},pitothead:{liquid:1000}}
    for(const key of keys){
      const invalid=draw(key,0,true,false,'done',edges[key])
      expect(invalid).toContain('data-constraint')
      expect(invalid).not.toMatch(/data-answer|NaN|Infinity|undefined/)
    }
  })
})
