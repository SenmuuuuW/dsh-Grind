import { describe,expect,it } from 'vitest'
import { unpackDraft } from '../../src/host/lecture/unpack.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { probeAt } from '../../src/model/lecture/chalk/motion-calc.js'

const topic='两颗点电荷在 x 轴，x=-10 cm 放 −2 nC，x=50 cm 放 −2 nC。求 x=10 cm 处的电场方向。'
const ask={kind:'ask',id:'quiz',question:'P 点的合电场朝哪边？',options:['朝右','朝左'],answer:'朝左',
  replies:['近的 M 在左。','朝左。','两支相反，合场大小为 337.5 N/C。']}
const plane={kind:'plane',id:'axis',label:'1 格 = 10 cm',vectors:[
  {name:'M',as:'point',x:-1,y:0,label:'M：−2 nC'},{name:'N',as:'point',x:5,y:0,label:'N：−2 nC'},
  {name:'P',as:'point',x:1,y:0,label:'P'}]}
const table={kind:'table',id:'sources',rows:[
  ['电荷','到 P 的距离','E = kq/r²','方向'],
  ['M：−2 nC，x = −10 cm','0.2 m','450 N/C','朝左'],
  ['N：−2 nC，x = +50 cm','40 cm','112.5','朝右']]}
const term={kind:'term',id:'strength',word:'电场强度',def:'场强大小 E = kQ/r²。',tex:'E=\\dfrac{kQ}{r^{2}}'}
const narrative='M 处 −2 nC 在 x=-10 cm，N 处 −2 nC 在 x=50 cm，P 在 x=10 cm。图上 1 格当 10 cm，M 在 −1、N 在 +5、P 在 +1。'
const note={kind:'write',id:'rule',text:'沿两点连线。'}
const add=(say:string,part:unknown)=>({say,do:{type:'revise',target:'setup',add:[part]}})
const draft=(first:unknown=plane,say=narrative,rows:unknown=table,end:unknown=ask,reason='距离差 2 倍，强度差 4 倍。')=>({
  kind:'lesson',title:'看方向',steps:[
    {say,do:{type:'chalk',id:'setup',domain:'math',parts:[first]}},
    add('正试探电荷的受力方向就是电场方向。',note),
    add(reason,rows),add('点电荷的场强大小 E=kQ/r²，取 k=9\\times10^9。',term),add('两股电场如何合起来？',end)
  ]
})
describe('Whole board actions misplaced in a chalk envelope',()=>{
  it('leaves a true flat construction intact and rejects mixed, unknown or side-effect-bearing actions',()=>{
    const graph={kind:'plane',id:'grid',vectors:[{name:'A',as:'point',x:3,y:1},{name:'B',as:'point',x:0,y:-4}]}
    const good=draft(graph)
    const plain={...good,steps:[{say:'看这两个点。',do:good.steps[0]!.do},add('沿连线。',note)]}
    expect(TeachArgsSchema.parse(unpackDraft(plain)).steps.map(s=>s.do?.type)).toEqual(['plane','write'])
    const flat={...plain,steps:[{say:'术语。',do:{type:'chalk',id:'top',domain:'math',parts:[term]}},{say:'提问。',do:{type:'revise',target:'top',add:[ask]}}]}
    expect(TeachArgsSchema.parse(unpackDraft(flat)).steps.map(s=>s.do?.type)).toEqual(['term','ask'])
    for(const part of [{kind:'point',id:'u',x:7,y:-3},{...plane,unexpected:true},{kind:'picture',id:'img',pick:'elsewhere'}]){
      const q={...plain,steps:[{say:'其他。',do:{type:'chalk',id:'a',domain:'math',parts:[part]}}]}
      expect(unpackDraft(q)).toBe(q)
    }
    for(const op of [{...add('多个',note).do,add:[note,term]},{...add('矛盾',note).do,set:[{id:'P',x:1}]},
      {...add('不明',note).do,target:'other'},{...add('多字段',note).do,add:[{...note,code:'unused'}]}]){
      const q={...plain,steps:[plain.steps[0],{say:'不确定。',do:op}]}
      expect(unpackDraft(q)).toBe(q)
    }
  })
})
