// @vitest-environment jsdom
/** 小毛病由程序补好，不退回整段；推导、术语卡、大括号、对比上的字也圈得了。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { LecturePlayer } from '../../src/client/lecture/player.js'
import { Board } from '../../src/client/lecture/views/board.js'
import { setLocale } from '../../src/client/text.js'
import { idFor, mendAction, mendPour } from '../../src/host/lecture/mend.js'
import { checkTex } from '../../src/host/lecture/tools.js'
import { bitWith } from '../../src/model/lecture/bits.js'
import { checkSteps } from '../../src/model/lecture/check.js'
import { ActionSchema } from '../../src/model/lecture/schema.js'
import type { Action, DeriveAction, Segment, TermAction, VersusAction } from '../../src/model/lecture/types.js'

const derive: DeriveAction = { type: 'derive', id: 'ex', lines: [{ tex: '(x+3)^2=49', why: '两边都是平方' }, { tex: 'x+3=\\pm 7', why: '49 有两个平方根' }] }
const term: TermAction = { type: 'term', id: 't', word: '要约', en: 'offer', def: '内容具体确定，并且表明一经承诺就受约束的意思表示。' }
const versus: VersusAction = { type: 'versus', id: 'v', left: { title: '用索引', points: ['只读 4 页'] }, right: { title: '全表扫描', points: ['每行先转成数字', '读 10000 页'] } }
const mark = (target: string, snippet: string, note?: string): Action => ({ type: 'mark', target, snippet, style: 'circle', ...(note === undefined ? {} : { note }) })
const issues = (...actions: Action[]): string[] => checkSteps({ kind: 'answer', steps: actions.map((action) => ({ say: '看这里。', do: action })), onBoard: new Map(), checkTex }).map(({ step, message }) => `${step} ${message}`)

describe('小毛病由程序补好', () => {
  it('编号写成中文或带撇号，换成合格的；同样的字换出来一样，后面还对得上', () => {
    const drawn = mendAction({ type: 'plane', id: '图', vectors: [{ name: "a'", x: 1, y: 2 }] }) as { id: string; vectors: { name: string; label: string }[] }
    const later = mendAction({ type: 'vector', target: '图', name: 'c', combo: [{ of: "a'", by: 2 }] }) as { target: string; combo: { of: string }[] }
    expect(ActionSchema.safeParse(drawn).success && ActionSchema.safeParse(later).success).toBe(true)
    expect([later.target, later.combo[0]!.of]).toEqual([drawn.id, drawn.vectors[0]!.name])
    // 画面上原来写什么，还写什么
    expect(drawn.vectors[0]!.label).toBe("a'")
    expect(idFor('周一')).not.toBe(idFor('周二'))
    expect(idFor('good_1')).toBe('good_1')
    expect(mendAction({ type: 'area', target: 'g', from: 1, to: 3 })).toEqual({ type: 'area', target: 'g', from: 1, to: 3 })
  })
  it('没说怎么圈就画圈；只有一行的推导写成一个式子', () => {
    expect(mendAction({ type: 'mark', target: 'a', snippet: '好' })).toMatchObject({ style: 'circle' })
    expect(mendAction({ type: 'mark', target: 'a', snippet: '好', style: 'underline' })).toMatchObject({ style: 'underline' })
    const one = mendAction({ type: 'derive', id: 'b', lines: [{ tex: '$z=2$', why: '第 3 个方程' }] })
    expect(one).toEqual({ type: 'write', id: 'b', text: '$$z=2$$\n第 3 个方程' })
    expect(issues(one as Action, mark('b', '第 3 个'))).toEqual([])
    expect(mendAction(derive)).toEqual(derive)
  })
})

describe('圈得到的地方多了', () => {
  it('在哪一块上：公式按画出来的样子比，空格和 $ 不算', () => {
    expect([bitWith(derive, '\\pm 7'), bitWith(derive, '±7'), bitWith(derive, '$(x+3)^{2}$'), bitWith(derive, '两个平方根')]).toEqual(['x1', 'x1', 'x0', 'y1'])
    expect([bitWith(term, 'Offer'), bitWith(term, '内容具体确定'), bitWith(versus, '每行先转成数字'), bitWith(versus, '全表扫描')]).toEqual(['en', 'def', 'r0', 'r'])
  })
  it('有这几个字就放行，没有就把原文给导师看；图和数表还是不行', () => {
    expect(issues(derive, term, versus, mark('ex', '\\pm 7'), mark('t', '内容具体确定'), mark('v', '只读 4 页'))).toEqual([])
    expect(issues(term, mark('t', '承诺方'))[0]).toMatch(/^2 snippet "承诺方" is not in "t"; copy it exactly from one of: \["要约","offer"/)
    expect(issues({ type: 'table', id: 'n', rows: [['天', '份'], ['周一', '64']] }, mark('n', '64'))[0]).toMatch(/it is a table.*"light"/)
  })
})

describe('画出来', () => {
  let root: Root
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    Element.prototype.scrollTo = () => undefined
    window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia
    setLocale('zh')
    root = createRoot(document.body.appendChild(document.createElement('div')))
  })
  afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })

  it('圈边上的一句接在那一块底下，还没讲到时先占着地方', () => {
    const steps = [derive, term, versus, mark('ex', '\\pm 7', '两个都要'), mark('t', '内容具体确定', '一问'), mark('v', '每行先转成数字', '顺序没了')].map((action) => ({ say: '看这里。', do: action }))
    const segment: Segment = { v: 1, id: 's1', sessionId: 'a', seq: 1, kind: 'lesson', title: '圈', steps, createdAt: '' }
    const show = (step: number): void => {
      const player = new LecturePlayer()
      player.load([segment], { segmentId: 's1', step })
      act(() => { root.render(<Board player={player} view={player.getView()} onReply={async () => {}} />) })
    }
    show(2)
    const at = (selector: string): Element | null | undefined => document.querySelector(selector)?.querySelector('.dt2-wb-aside')
    expect(at('.dt2-wb-derive li:nth-child(1)')).toBeNull()
    expect(at('.dt2-wb-derive li:nth-child(2)')?.textContent).toBe('两个都要')
    expect(at('.dt2-wb-term')?.getAttribute('aria-hidden')).toBe('true')
    expect(at('.dt2-wb-versus td + td')?.textContent).toBe('顺序没了')
    expect(document.querySelector('.dt2-wb-marks')).toBeNull()
  })
})

it('现场图的单项与字符串数组也能接入，题中数字名、括号文字和结构校验不变',()=>{
  const v={kind:'vertex',id:'007',label:'[1,2]'}
  const a=mendAction({type:'chalk',id:'站点',domain:'graph',parts:JSON.stringify([v]),focus:'007'})
  expect(ActionSchema.parse(a)).toMatchObject({id:idFor('站点'),parts:[v],focus:['007']})
  const move={id:'007',label:'[3]'}
  const b=mendAction({type:'revise',target:'站点',add:'[{"kind":"vertex","id":"2"}]',set:move})
  expect(ActionSchema.parse(b)).toMatchObject({target:idFor('站点'),add:[{kind:'vertex',id:'2'}],set:[move]})
  const bad=JSON.stringify([{kind:'vertex',id:'v',click:{run:'not a field'}}])
  expect(ActionSchema.safeParse(mendAction({type:'chalk',domain:'graph',id:'v',parts:bad})).success).toBe(false)
})
describe('滴定的方向照这一段的话来', () => {
  const lab = (params: unknown = [{ key: 'acid', value: 0.1 }]) => ({ type: 'physics', id: 'curve', model: 'titration', params })
  const order = (say: string, params?: unknown): unknown => {
    const [step] = mendPour([{ say, do: lab(params) }]) as { do: { params: { key: string; value: number }[] } }[]
    return step!.do.params.find(({ key }) => key === 'order')?.value
  }
  it.each([
    '每滴盐酸带来 0.0050 mmol 的 H⁺，正好换走同样多的 OH⁻。', '取 20 mL 氢氧化钠，用同浓度的盐酸一点点加进去。', '把盐酸滴进氢氧化钠溶液。', '再滴一滴，加入的盐酸就过量了；每滴盐酸 0.05 mL。',
    'Each drop of HCl removes a little base.', 'Adding hydrochloric acid slowly to NaOH.',
  ])('酸滴进碱：%s', (say) => expect(order(say)).toBe(1))
  it.each([
    '用氢氧化钠滴定盐酸，看 pH 怎么变。', '锥形瓶里装 25 mL 盐酸，每滴氢氧化钠 0.05 mL。', '加入酚酞指示剂，再看酸碱滴定的曲线。', '酸碱滴定快到终点时要一滴一滴加。', 'Adding NaOH drop by drop to the acid.',
  ])('碱滴进酸或没说清，不动：%s', (say) => expect(order(say)).toBeUndefined())
  it('导师自己写了方向，听导师的', () => expect(order('每滴盐酸 0.05 mL。', [{ key: 'order', value: 0 }])).toBe(0))
})
