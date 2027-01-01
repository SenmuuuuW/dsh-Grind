/** 讲法的检查：新词先用后说、不报幕、不哄人、不让人一直光听着。示范和真的示范课都得过自己的关。 */
import { describe, expect, it } from 'vitest'

import { LECTURE_PROTOCOL } from '../../src/host/lecture/protocol.js'
import { checkTex } from '../../src/host/lecture/tools.js'
import { checkSteps } from '../../src/model/lecture/check.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { englishOf, sheetOf } from '../../src/model/lecture/sheet.js'
import { checkTalk, mentions, unsaid } from '../../src/model/lecture/talk.js'
import type { TalkInput } from '../../src/model/lecture/talk.js'
import type { LessonCard, LessonSheet, Segment, Step } from '../../src/model/lecture/types.js'
import { cost } from '../../tools/lessons/cost.js'
import { reach } from '../../tools/lessons/reach.js'

const card: LessonCard = {
  want: '想知道这场免费的演唱会，到底花了你多少', stuck: '只看掏出去的钱，是 0 元，可是下午本来能挣 200', because: '一个下午只能用一次，去了这边就没了那边',
  words: [{ word: '机会成本', en: 'opportunity cost', plain: '为了选这个，放掉的最好的那一个' }], try: '免费奶茶要排两小时队',
}
const notes: LessonSheet = { words: [{ word: '机会成本', en: 'opportunity cost', def: '选择一样东西时，放弃的选项中价值最高的那一个。' }], learned: ['能算出一个选择的机会成本'] }
const open: Step[] = [{ say: '星期六下午，你有空。朋友送你一张演唱会的票，奶茶店老板也问你能不能去帮忙。', do: { type: 'write', id: 'a', text: '演唱会：票价 0 元' } }, { say: '去奶茶店能挣 200。' }]
const ask: Step = { say: '你去哪边？', do: { type: 'ask', question: '你去哪边？' } }
const part = (steps: Step[], more: Partial<Segment> = {}): Segment => ({ v: 1, id: 's1', sessionId: 'a', seq: 1, kind: 'lesson', title: '只有一个下午', steps, createdAt: '', card, ...more })
const check = (more: Partial<TalkInput>): string[] => checkTalk({ kind: 'lesson', title: '只有一个下午', steps: [...open, ask], wonder: ['学这个有什么用？'], card, before: [], ...more }).map(({ step, message }) => `${step} ${message}`)

describe('讲法的检查', () => {
  it('写得好的一段，一句意见也没有', () => expect(check({})).toEqual([]))

  it('第一段要带备课卡和现成的问题；已经讲了一半的老课不追着要', () => {
    expect(check({ card: undefined, wonder: undefined }).join()).toMatch(/needs "card".*needs "wonder"/)
    expect(check({ card: undefined, wonder: undefined, before: [part([...open, ask], { card: undefined })] })).toEqual([])
  })

  it('新词先用过才说名字；直接讲重点、按书上的来不用等', () => {
    const early = [{ say: '先记住一个词：机会成本。' }, ...open, ask]
    expect(check({ steps: early })[0]).toMatch(/^1 "机会成本" is a new word/)
    expect(check({ title: '什么是机会成本' })[0]).toMatch(/^0 "机会成本".*title/)
    for (const way of ['direct', 'book']) expect(check({ steps: early, title: '什么是机会成本', way })).toEqual([])
    // 短课一段走完好几步，名字放在后半段说，没问题
    expect(check({ steps: [...open, ...open.map(({ say }) => ({ say })), { say: '放掉的这 200，书上叫机会成本。' }, ask] })).toEqual([])
    // 问的是一件具体的事，话里用到的词不算新词；只报了个名字的照旧
    expect(check({ steps: early, title: '什么是机会成本', asked: '去看免费演唱会的机会成本要不要算上路上的一小时' })).toEqual([])
    expect(check({ steps: early, asked: '机会成本' })[0]).toMatch(/is a new word/)
    // 讲过一段以后也不拦
    expect(check({ steps: early, before: [part([...open, ask])] })).toEqual([])
  })

  it('讲法只管用什么话讲：哪一种都不能一上来报幕，也都不能一整节光听', () => {
    const quiet = [1, 2, 3, 4].map((n) => part(open, { id: `s${n}`, seq: n, ...(n > 1 ? { card: undefined } : {}) }))
    for (const way of ['direct', 'story', 'book']) {
      expect(check({ steps: [{ say: '今天我们来学机会成本。' }, ...open, ask], way })[0]).toMatch(/^1 do not announce the lesson/)
      expect(check({ steps: open, before: quiet, way })[0]).toMatch(/only been listening for the last 4 parts/)
    }
    expect(check({ steps: [{ say: '今天我们来学机会成本。' }, ...open, ask], way: 'direct' })[0]).toMatch(/Lead up to it/)
  })

  it('第一笔板书不能是定义；背单词、讲历史的课不管', () => {
    const term: Step = { say: '先看定义。', do: { type: 'term', id: 't', word: '机会成本', en: 'opportunity cost', def: '放弃的选项中价值最高的那一个。' } }
    for (const way of ['direct', 'book']) {
      expect(check({ steps: [term, ...open, ask], way })[0]).toMatch(/^1 a definition is the first thing/)
      expect(check({ steps: [...open, term, ask], way })).toEqual([])
    }
    for (const kind of ['keep', 'past'] as const) expect(check({ steps: [term, ...open, ask], card: { ...card, kind }, way: 'direct' })).toEqual([])
  })

  it('矩阵里原来的数被盖掉，算式得留在板上；填空格不管', () => {
    const table = (cell: string): Step => ({ say: '抄成数表。', do: { type: 'table', id: 'm', style: 'augmented', rows: [['2', '1', '5'], [cell, '-6', '-2']] } })
    const fill: Step = { say: '写回第 2 行。', do: { type: 'fill', target: 'm', row: 2, col: 1, values: ['0', '-6', '-2'] } }
    const derive: Step = { say: '减去 2 倍。', do: { type: 'derive', id: 'd', lines: [{ tex: '4-2\\times2=0', why: '减 2 倍' }, { tex: '0', why: '消掉了' }] } }
    const before = [part([...open, table('4')])]
    expect(check({ steps: [fill, ask], before }).join()).toMatch(/1 this writes over numbers/)
    expect(check({ steps: [derive, fill, ask], before })).toEqual([])
    expect(check({ steps: [fill, ask], before: [part([...open, table('……')])] })).toEqual([])
  })

  it('不报幕，不哄人，不拿「显然」糊弄', () => {
    const say = (text: string): string[] => check({ steps: [{ say: text }, ...open, ask] })
    for (const text of ['今天我们来学习机会成本。', '大家好，欢迎来上课。', '这节课我们看看什么是成本。', 'Today we will learn about cost.']) expect(say(text)[0], text).toMatch(/^1 do not announce|^1 "机会成本"/)
    for (const text of ['今天的油价是 8 块。', '接下来的一个下午，只有你一个人看店。', '学过的人会先算一笔账。']) expect(say(text), text).toEqual([])
    for (const text of ['你真棒！我们接着看。', 'Great job! Next one.']) expect(say(text)[0], text).toMatch(/like talking to a child/)
    for (const text of ['显然，这边更划算。', '可以证明，永远是这样。', 'Obviously it is cheaper.']) expect(say(text)[0], text).toMatch(/skips the reason/)
    // 牛排全熟就叫 well done；「他显然没想过」说的是人，不是拿它当理由
    for (const text of ['想要不带红色，就说 well done。', 'Well done means no pink is left.', '发朋友圈的人显然没打算这样。']) expect(say(text), text).toEqual([])
    expect(say('你已经掌握了这一节。')[0]).toMatch(/more than you know/)
    // 插话的回答也一样要像对大人说话
    expect(checkTalk({ kind: 'answer', title: '', steps: [{ say: '太棒了，这个问题问得好。' }], before: [] })).toHaveLength(1)
  })

  it('学法三种都有讲、有问、有练：能连着听几分钟，只防一直光听、一整节都没轮到他', () => {
    const parts = (count: number, steps = open): Segment[] => Array.from({ length: count }, (_, i) => part(steps, { id: `s${i + 1}`, seq: i + 1, ...(i > 0 ? { card: undefined } : {}) }))
    for (const learn of [undefined, 'listen', 'tell'] as const) {
      expect(check({ steps: open, before: parts(4), learn })[0], String(learn)).toMatch(/only been listening for the last 4 parts/)
      expect(check({ steps: open, before: parts(1), learn }), String(learn)).toEqual([])
    }
    for (const learn of [undefined, 'listen']) expect(check({ steps: open, before: parts(3), learn })).toEqual([])
    // 先自己试的，不用段段都试，连着两段没轮到才提醒
    expect(check({ steps: open, before: parts(1), learn: 'try' })).toEqual([])
    expect(check({ steps: open, before: parts(2), learn: 'try' })[0]).toMatch(/the last 2 parts/)
    // 自己讲一遍的，一个意思讲完再请他讲；带选项的提问不算他自己讲
    const choice: Step = { say: '哪一样是代价？', do: { type: 'ask', question: '哪一样是代价？', options: ['门票', '工钱'], replies: ['门票是 0。', '对，这 200 没了。', '是工钱。'] } }
    expect(check({ steps: [...open, choice], before: parts(1), learn: 'tell' })).toEqual([])
    expect(check({ steps: [...open, choice], before: parts(2), learn: 'tell' })[0]).toMatch(/explain things back/)
    expect(check({ before: parts(2), learn: 'tell' })).toEqual([])
    // 收尾前总得有一次是他自己来的；两三段的短课、已经问过的不管
    for (const learn of [undefined, 'listen'] as const) expect(check({ steps: open, before: parts(2), last: true, notes, learn })[0]).toMatch(/without the learner having answered/)
    expect(check({ steps: open, before: parts(1), last: true, notes })).toEqual([])
    expect(check({ steps: open, before: [...parts(1, [...open, ask]), ...parts(2).slice(1)], last: true, notes })).toEqual([])
  })

  it('中文的课，每个词都要有英文名；最后一段要带课后笔记；选择题要备好回应', () => {
    expect(check({ zh: true })).toEqual([])
    expect(check({ zh: true, card: { ...card, words: [{ word: '机会成本', plain: '放掉的那一个' }] } })[0]).toMatch(/English name.*"机会成本"/)
    expect(check({ last: true })[0]).toMatch(/needs "notes"/)
    expect(check({ zh: true, last: true, notes: { ...notes, words: [{ word: '沉没成本', def: '已经花掉、收不回来的钱。' }] } })[0]).toMatch(/"notes" need the English name.*"沉没成本"/)
    expect(check({ steps: [...open, { say: '选哪个？', do: { type: 'ask', question: '选哪个？', options: ['甲', '乙'] } }] })[0]).toMatch(/needs "replies"/)
  })

  it('大家本来就说英文的词，不用配翻译；写重了只显示一遍；前面叫「词元」后来改叫 token 的，笔记里算一个', () => {
    const token = { word: 'token', def: '模型读写文字时的最小单位。' }
    expect(check({ zh: true, last: true, card: { ...card, words: [{ ...token, plain: '一小块文字' }] }, notes: { ...notes, words: [token] } })).toEqual([])
    expect([englishOf({ word: 'token', en: 'Token' }), englishOf({ word: '梯度下降', en: 'gradient descent' })]).toEqual([undefined, 'gradient descent'])
    const older: Step = { say: '这一小块叫词元，英文是 token。', do: { type: 'term', id: 't', word: '词元', en: 'token', def: '文本切开以后的小块。' } }
    expect(sheetOf([part([older], { card: undefined }), part(open, { card: undefined, sheet: { words: [token], learned: ['一块一块地写'] } })])?.words.map(({ word }) => word)).toEqual(['token'])
  })

  it('「记住这一句」不拿来开讲，一段也只有一张', () => {
    const key = (id: string): Step => ({ say: '记下来。', do: { type: 'write', id, style: 'key', text: '去了这边，就没了那边' } })
    expect(check({ steps: [...open, key('k'), ask] })[0]).toMatch(/^3 a "key" card closes/)
    expect(check({ steps: [...open, key('k'), ask], before: [part([...open, ask])] })).toEqual([])
    expect(check({ steps: [...open, key('k'), key('l'), ask], before: [part([...open, ask])] })[0]).toMatch(/^4 one "key" card/)
  })

  it('认词：英文按整个词，单个汉字不认，加粗的也认', () => {
    expect(mentions('The interests of both', 'interest')).toBe(false)
    expect(mentions('This is called Interest.', 'interest')).toBe(true)
    expect(mentions('再努力一点', '力')).toBe(false)
    expect(unsaid(card, [part([{ say: '好', do: { type: 'write', id: 'x', text: '**机会**成本' } }])])).toEqual([])
    expect(unsaid(card, [part(open)])).toEqual(['机会成本'])
  })

  it('讲课协议里的示范，自己过得了每一道检查', () => {
    const text = /## Example call\n.*\n([\s\S]*?)\n\n## /.exec(LECTURE_PROTOCOL)![1]!
    const args = TeachArgsSchema.parse(JSON.parse(text))
    expect(checkSteps({ kind: args.kind, steps: args.steps, onBoard: new Map(), checkTex })).toEqual([])
    expect(checkTalk({ kind: args.kind, title: args.title, steps: args.steps, wonder: args.wonder, card: args.card, before: [] })).toEqual([])
    expect(args.steps.every(({ do: action }) => action)).toBe(true)
  })
})

/** 用户点过头的两节示范课，是「讲得好」的样子。检查要是退它，就是检查错了。 */
describe.each([['两个按钮', reach, ['向量', '线性组合']], ['机会成本', cost, ['机会成本']]] as const)('定稿的示范课：%s', (_, lesson, words) => {
  it('从头到尾，没有一段会被退回', () => {
    const before: Segment[] = []
    lesson.parts.forEach(({ title, steps, wonder }, i) => {
      const own = { ...card, words: words.map((word) => ({ word, plain: '…' })) }
      // 这两节课定稿时，还没有「备好的回应」「哪一项对」和「课后笔记」
      const written = steps(null, lesson.parts.map(() => null)).map((step) => (step.do?.type === 'ask' && step.do.options ? { ...step, do: { ...step.do, answer: 'none', replies: [...step.do.options, '跳过'] } } : step))
      expect(checkTalk({ kind: 'lesson', title, steps: written, wonder: [...(i === 0 ? ['学这个有什么用？'] : []), ...(wonder ?? []).map(({ q }) => q)], last: i === lesson.parts.length - 1, notes, card: i === 0 ? own : undefined, before }), title).toEqual([])
      before.push({ ...part(written), id: `s${i + 1}`, seq: i + 1, title, card: i === 0 ? own : undefined })
    })
  })
})
