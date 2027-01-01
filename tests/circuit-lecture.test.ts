import { expect,it } from 'vitest'
import { circuitLesson,dcTopics } from '../tools/lessons/circuit/lessons.js'
import { branch,meters } from '../tools/lessons/circuit/plans.js'
import { foldBoard } from '../src/client/lecture/fold.js'
import { demosFor } from '../src/host/lecture/demos.js'
import { measurements } from '../src/host/lecture/physics.js'
import { checkTex } from '../src/host/lecture/tools.js'
import { checkSteps } from '../src/model/lecture/check.js'
import { elementsOf } from '../src/model/lecture/elements.js'
import { guessFits,nailed,verdictText } from '../src/model/lecture/guess.js'
import { orderBeats } from '../src/model/lecture/order.js'
import { TeachArgsSchema } from '../src/model/lecture/schema.js'
import type { LectureView, Schematic } from '../src/model/lecture/types.js'
import { checkDCWords,checkDrawing } from '../src/model/circuit/lesson.js'

const blank=(topic:string):LectureView=>({lecture:{v:1,topic,locale:'zh',sessionId:'offline',createdAt:''},segments:[]})
it('6 张板书与题面共用数据，中英讲稿均可播。直流接线说明只给有关的课',()=>{
  for(const zh of [true,false])for(const id of Object.keys(dcTopics)){
    const s=circuitLesson(id,zh)
    const {steps}=TeachArgsSchema.parse({kind:s.kind,title:s.title,steps:s.steps})
    expect(checkSteps({kind:'lesson',steps,onBoard:new Map(),checkTex}),id+' '+zh).toEqual([])
    expect(measurements(steps)).toHaveLength(steps.length-1)
  }
  for(const name of ['电桥','电流表接法','直流电路','基尔霍夫电流定律','KCL','Wheatstone bridge']){
    expect(demosFor(blank(name),undefined,undefined),name).toContain('schematic')
  }
  for(const name of ['电容器充电','交流电路相位','交通枢纽','古诗词赏析','基尔霍夫辐射定律','KCl','Kirchhoff radiation law']){
    // 交流、电容的课也要当场画接线，只是不给它们直流求解的那一套
    expect(demosFor(blank(name),undefined,undefined),name).not.toContain('For actual DC topology')
  }
})
it('先猜给实际读数，改线后重新计算；续讲的副本不能覆盖第一段，回答插话不能改原图',()=>{
  const s=circuitLesson('branch',true)
  const d=s.steps[1]!.do as Schematic
  expect(guessFits(d,[.5])).toBe(true)
  expect(guessFits(d,[.5,.7])).toBe(false)
  expect(nailed(d,[.5])).toBe(true)
  expect(verdictText(d,[1.5],'zh')).toMatch(/0\.5 A.*高了 1 A.*3 V.*6 Ω/)
  const a={...s,steps:s.steps.slice(0,5)}
  const b={...s,id:'open',seq:2,steps:s.steps.slice(5)}
  const onBoard=elementsOf([a])
  expect(onBoard.get('network')).toMatchObject({circuit:branch()})
  expect(measurements(b.steps,onBoard).at(-1)).toMatch(/delivers 0\.75 A.*R3 0\.75 A/)
  expect(elementsOf([a,b]).get('network')).toMatchObject({circuit:branch(false)})
  expect(elementsOf([a,{...b,kind:'answer'}]).get('network')).toMatchObject({circuit:branch()})
  const pages=foldBoard(orderBeats([a,b],new Map(),new Set()))
  expect(pages).toHaveLength(2)
  const drawings=pages.flatMap(p=>p.items).flatMap(i=>i.kind==='schematic'?[i]:[])
  expect(drawings.map(d=>d.moves.length)).toEqual([3,7])
  expect(drawings[1]?.beat).toBe(-1)
  expect(drawings[0]?.action.circuit).toEqual(branch())
})
it('复核口播的表头符号，拒绝越界改线，保护旧灯泡电路',()=>{
  const d:Schematic={type:'schematic',id:'dc',circuit:meters(true)}
  expect(checkDCWords(d,'V1 示数是 −4 V。')).toBeNull()
  expect(checkDCWords(d,'V1 示数是 4 V。')).not.toBeNull()
  expect(checkDrawing(d,{type:'rewire',target:'dc',change:{id:'V1',value:4}})).not.toEqual([])
  expect(checkDrawing(d,{type:'rewire',target:'dc',trace:'X'})).not.toEqual([])
  expect(checkDrawing({...d,circuit:branch(),trace:'kcl-A'})).toEqual([])
  expect(checkDrawing({...d,circuit:branch(),trace:'kcl-X'})).not.toEqual([])
  const old={type:'circuit',id:'a',ohms:[2,3],volts:6,wiring:'series'}
  expect(TeachArgsSchema.safeParse({title:'串联',kind:'lesson',steps:[{say:'把 2 个灯泡串联起来。',do:old}]}).success).toBe(true)
})

it('换路后不能沿用旧读数；回看旧条件与显式单位换算仍能讲',()=>{
  const old:Schematic={type:'schematic',id:'dc',circuit:branch()}
  const now={...old,circuit:branch(false),trace:'kcl-A'}
  expect(checkDCWords(now,'现在 R3 电流是 0.5 A。',old)).not.toBeNull()
  expect(checkDCWords(now,'原来 R3 电流是 0.5 A，现在 R3 电流是 750 mA。',old)).toBeNull()
  // 交过来的是配音念的话，单位已经换成汉字
  expect(checkDCWords(now,'现在 R3 电流是 750 毫安。',old)).toBeNull()
  expect(checkDCWords(now,'现在 R3 电流是 50 毫安。',old)).not.toBeNull()
  expect(checkDCWords(now,'R3 电流是 500 mA。',old)).not.toBeNull()
  const facts=measurements([{say:'断开',do:now}])[0]
  expect(facts).toMatch(/At A .*left 0\.75.*right -0\.75/)
})
