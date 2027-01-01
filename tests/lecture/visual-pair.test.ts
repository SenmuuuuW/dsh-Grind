import { expect, it } from 'vitest'
import { foldBoard, focusOf, pictureOf } from '../../src/client/lecture/fold.js'
import { measurements } from '../../src/host/lecture/physics.js'
import { lessonModels } from '../../src/host/lecture/player.js'
import { actionsOf, checkSteps, elementsOf } from '../../src/model/lecture/check.js'
import { stepAt } from '../../src/model/lecture/guide.js'
import { orderBeats } from '../../src/model/lecture/order.js'
import { CircledSchema, SegmentSchema, StepSchema } from '../../src/model/lecture/schema.js'
import type { LectureView, Segment, Step } from '../../src/model/lecture/types.js'

function part(seq: number, steps: Step[]): Segment {
  return SegmentSchema.parse({ v: 1, id: 's'+seq, sessionId:'a', seq, title:'浮力', kind:'lesson', createdAt:'2026-12-25T00:00:00.000Z', steps })
}
const first: Step = { say: '水把木块向上推。', do: { type:'write', id:'note', text:'排开的水' },
  beside: { type:'physics', id:'wood', model:'buoyancy', at:'end' } }
const old = { say:'接着看。' }

it('同一句的辅助图遵守原有步号，板书、圈问、实验读数、导出说的是同一件东西', () => {
  const segments = [part(1,[old, first])]
  const view = {segments} as LectureView
  expect(StepSchema.safeParse(first).success).toBe(false)
  expect(segments[0]!.steps).toEqual([old,first])
  expect(CircledSchema.safeParse({at:'s1:1:v',spots:['u1'],words:'浮力'}).success).toBe(true)
  expect(stepAt(view,'s1:1:v')?.do).toEqual(first.beside)
  expect(stepAt(view,'s1:1')?.do).toEqual(first.do)
  expect(stepAt(view,'s1:0:v')).toBeUndefined()
  expect(elementsOf(segments).get('wood')).toEqual(first.beside)
  expect(actionsOf(segments)).toEqual([first.beside,first.do])
  expect(measurements(segments[0]!.steps)[0]).toContain('step 2, wood')
  expect(lessonModels(segments)).toEqual(['buoyancy'])
  expect(checkSteps({kind:'lesson',steps:[first],onBoard:new Map(), checkTex:()=>null})).toEqual([])
  const beats=orderBeats(segments,new Map(),new Set())
  expect(beats.map(b=>b.key)).toEqual(['s1:0','s1:1'])
  expect(foldBoard(beats.slice(0,1))[0]?.items).toEqual([])
  const board = foldBoard(beats)
  expect(board[0]?.items.map(item=>item.at)).toEqual(['s1:1:v','s1:1'])
  expect(focusOf(board,beats,1)).toBe('s1:1:v')
  expect(pictureOf(board,beats,1,new Set(['physics']))).toBe('s1:1:v')
})

it('跨段引用同一张图，只复制一份，原图不变，复制的图与新笔记可以分别圈住', () => {
  const parts = [part(1,[first]), part(2,[{ say:'再看看木块。', do:{type:'write',id:'contrast',text:'水面处'},beside:{type:'show',target:'wood'} }])]
  const beats=orderBeats(parts,new Map(),new Set())
  const board=foldBoard(beats)
  expect(board[1]?.items.map(item=>item.at)).toEqual(['s2:0:v','s2:0'])
  expect(focusOf(board,beats,1)).toBe('s2:0:v')
  expect(board[0]?.items[0]?.at).toBe('s1:0:v')
  expect(() => part(2,[{...first,beside:{type:'ask',question:'选哪个？'}}])).toThrow()
  expect(() => part(2,[{...first,beside:{type:'physics',id:'p',model:'buoyancy',guess:'在哪？'}}])).toThrow()
})
