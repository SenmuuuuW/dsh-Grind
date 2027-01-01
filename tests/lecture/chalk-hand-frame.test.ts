import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import Storage from '@deepseek-ai/dsh-storage'
import * as domain from '@deepseek-ai/dsh-storage-domain'
import * as json from '@deepseek-ai/dsh-storage-json'
import { expect, it, onTestFinished } from 'vitest'

import { discardable } from '../../src/host/lecture/standing.js'
import { openLectureStore } from '../../src/host/lecture/store.js'
import { elementsOf } from '../../src/model/lecture/elements.js'
import { playedParts, progressOf, stateSummary } from '../../src/model/lecture/guide.js'
import { handFrame, handFrameIssue } from '../../src/model/lecture/hand-frame.js'
import { LectureSchema, SegmentSchema } from '../../src/model/lecture/schema.js'
import type { LectureView } from '../../src/model/lecture/types.js'

async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'grind-frame-'))
  const ctx = new Context()
  onTestFinished(async () => { await ctx.fiber.dispose(); await rm(root, { recursive:true, force:true }) })
  await ctx.plugin(Storage)
  await ctx.plugin(json, { root })
  await ctx.plugin(domain, { backend:'json' })
  const store = await openLectureStore(ctx.storageDomain)
  ctx.effect(() => () => store.close())
  await store.start({sessionId:'a',topic:'两个时间点',locale:'zh'})
  const {segment} = await store.addSegment('a', {
    kind:'lesson',title:'初始水位',last:false,replan:undefined,
    steps:[{say:'先看初始值。',do:{type:'write',id:'start',text:'3 cm'}},
      {say:'过了两秒。',do:{type:'write',id:'later',text:'7 cm'}}],
  })
  const play = (step:number) => store.setCursor('a',{segmentId:segment.id,step})
  const ask = (question:string) => store.setAsked('a',undefined,question)
  const answer = (replyTo:string[]) => store.addSegment('a',{
    kind:'answer',title:'看同一张图',steps:[{say:'从这里开始。'}],replyTo,last:false,replan:undefined,
  })
  return {store,play,ask,answer}
}
const visible = (view:LectureView) => playedParts(view,progressOf(view).current)
  .flatMap(s => s.steps.map(step => step.do?.type === 'write' ? step.do.text : step.say))

it('keeps the question at the step that was visible, even after advancing',async()=>{
  const {play,ask} = await setup()
  await play(0)
  await ask('这里的起点是多少？')
  const advanced = await play(1)
  const view = {...advanced,lecture:LectureSchema.parse(advanced.lecture)}
  expect(visible(view)).toEqual(['3 cm','7 cm'])
  expect(view.lecture.hands?.[0]).toMatchObject({cursor:{segmentId:'s1',step:0}})
  expect(visible(handFrame(view))).toEqual(['3 cm'])
  expect(visible(handFrame(view,['q1']))).toEqual(['3 cm'])
  expect(view.lecture.cursor?.step).toBe(1)
})

it('keeps two pending questions separate when the learner moves back',async()=>{
  const {store,play,ask,answer} = await setup()
  await play(1)
  await store.setAsked('a',{at:'s1:1',words:'后来的水位',spots:['u1-2']},'为什么变高？',2)
  await play(0)
  const both = await ask('这个起点呢？')
  const first = handFrame(both,['q1'])
  expect(first.lecture).toMatchObject({point:2,question:'为什么变高？',asked:{at:'s1:1'}})
  expect(visible(first)).toEqual(['3 cm','7 cm'])
  expect(visible(handFrame(both))).toEqual(['3 cm'])
  expect(handFrame(both).lecture.hands?.map(h => h.id)).toEqual(['q1','q2'])
  const ids = ['q1','q2']
  expect(handFrameIssue(both,ids)).toMatch(/separately/)
  expect(visible(handFrame(both,ids))).toEqual([])
  await expect(answer(ids)).rejects.toThrow(/separately/)
  expect(store.need('a').lecture.hands).toHaveLength(2)
  const left = (await answer(['q2'])).view
  expect(visible(handFrame(left))).toEqual(['3 cm','7 cm'])
  expect(left.lecture.cursor?.step).toBe(0)
  expect((await answer(['q1'])).segment.question).toBe('为什么变高？')
})

it('allows related questions on one step and retains legacy hands without inventing a frame',async()=>{
  const {play,ask,answer} = await setup()
  const before = await play(0)
  expect(handFrame(before)).toBe(before)
  const old = {...before,lecture:{...before.lecture,raised:true,question:'以前的问题'}}
  expect(handFrame(old,['q1'])).toBe(old)
  await ask('单位是什么？')
  const same = await ask('初值呢？')
  expect(handFrameIssue(same,['q1','q2'])).toBeUndefined()
  const stored = SegmentSchema.parse((await answer(['q1','q2'])).segment)
  expect(stored.answeredHands?.map(h=>h.cursor?.step)).toEqual([0,0])
})

it('replays a nested answer from its original parent, never a prepared later step',async()=>{
  const {store,play,ask,answer} = await setup()
  await play(0)
  await ask('这里从哪来？')
  const {segment} = await answer(['q1'])
  await store.setAnchor('a',segment.id,'s1:0')
  await store.setCursor('a',{segmentId:segment.id,step:0})
  await ask('解释里的这里呢？')
  const moved = await play(1)
  expect(visible(handFrame(moved))).toEqual(['3 cm','从这里开始。'])
  const stale = {...moved,segments:moved.segments.filter(s=>s.kind!=='answer')}
  expect(visible(handFrame(stale))).toEqual([])
})

it('protects a pending step when a learner rewinds during a replan',async()=>{
  const {store,play,ask} = await setup()
  const add = async () => (await store.addSegment('a',{kind:'lesson',title:'下一段',last:false,replan:undefined,
    steps:[{say:'先看这里。'},{say:'再往下。'}]})).segment
  const next = await add()
  const later = await add()
  await store.setCursor('a',{segmentId:next.id,step:0})
  await ask('这个量怎么变了？')
  const back = await play(0)
  expect(discardable(back).map(s=>s.id)).toEqual([later.id])
})

it('an edited circuit keeps its original voltage without borrowing the later diagram or another hand’s edit',async()=>{
  const {store,ask,answer} = await setup()
  const {segment} = await store.addSegment('a',{kind:'lesson',title:'电阻两端',last:false,replan:undefined,
    steps:[
      {say:'电源是 8 V。',do:{type:'chalk',domain:'circuit',id:'loop',parts:[
        {kind:'source',id:'E',a:'a',b:'0',value:8},
        {kind:'resistor',id:'R',a:'a',b:'0',value:16},
      ]}},
      {say:'换成 24 V。',do:{type:'revise',target:'loop',set:[{id:'E',value:24}]}},
      {say:'还没讲到的图。',do:{type:'plane',id:'future',vectors:[{name:'later',x:1,y:1}]}},
    ]})
  const play = (step:number) => store.setCursor('a',{segmentId:segment.id,step})
  const board = (v:LectureView) => elementsOf(playedParts(v,progressOf(v).current),true)
  await play(0)
  const edit = {type:'revise' as const,target:'loop',set:[{id:'R',value:32}]}
  await store.setAsked('a',undefined,'换了电阻以后呢？',undefined,undefined,edit)
  const both = await ask('原来回路的电流呢？')
  expect(handFrameIssue(both,['q1','q2'])).toBeTruthy()
  await expect(answer(['q1','q2'])).rejects.toThrow(/separately/)
  const moved = await play(2)
  const current = handFrame(moved)
  expect(current.lecture.hands?.[0]?.edit).toBeUndefined()
  expect(moved.lecture.hands?.[0]?.edit).toEqual(edit)
  expect(stateSummary(current)).not.toContain('Changed copy')
  const target = handFrame(moved,['q1'])
  expect(stateSummary(target)).toContain('Changed copy of #loop')
  expect(board(target).get('loop')).toMatchObject({parts:[{value:8},{value:16}]})
  expect(board(target).has('future')).toBe(false)
  expect(board(moved).get('loop')).toMatchObject({parts:[{value:24},{value:16}]})
})
