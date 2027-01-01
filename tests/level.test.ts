/** 摸底：自己写的「没学过」要听得懂，每道问会不会的题都留一个出口。别的科目、只是学得不够的，不能误认。 */
import { describe, expect, it } from 'vitest'

import { forNewcomer, NONE_YET, saysNever, skipped, withWayOut } from '../src/model/course/level.js'
import { isNewcomer } from '../src/model/course/types.js'
import { start } from './course-flow.js'

describe('听懂「这门课没学过」', () => {
  it.each([
    ['数理统计', '大三，概率论学过，数理统计没学过'],
    ['量子力学', '从来没接触过'],
    ['有机化学', '零基础'],
    ['日语入门', '第一次学'],
    ['Python 编程', '纯小白，一点都不会'],
    ['宏观经济学', '没学过，只听说过几个词'],
    ['世界近代史', '高中没学过世界近代史'],
    ['乐理', '完全不懂乐理，但是会弹一点吉他'],
    ['Linear algebra', 'I have never studied it'],
    ['Organic chemistry', "I haven't learned any organic chemistry"],
    ['Spanish', 'complete beginner'],
    ['Microeconomics', 'I took calculus but I am completely new to microeconomics'],
  ])('%s：%s', (topic, said) => { expect(saysNever(said, topic)).toBe(true) })

  it.each([
    ['数理统计', '学过一部分，后面几章没学过'],
    ['数理统计', '微积分没学过'],
    ['微积分', '没学过多少'],
    ['微积分', '不是没学过，就是忘光了'],
    ['有机化学', '无机化学学过，有机化学学过一点，机理没怎么学过'],
    ['Python 编程', '用过，想从头补扎实'],
    ['世界近代史', '有些没学过'],
    ['Linear algebra', "I haven't studied it properly"],
    ['Statistics', 'I learned it years ago, never used it since'],
    ['Linear algebra', 'Not a complete beginner'],
    ['Physics', 'I have not studied calculus'],
  ])('%s：%s，不算', (topic, said) => { expect(saysNever(said, topic)).toBe(false) })

  it('标准题点的和自己写的，都算；没答的不算', () => {
    const course = { kind: 'long' as const, locale: 'zh' as const, topic: '数理统计' }
    expect(isNewcomer({ ...course, basics: [{ question: '基础？', answer: '完全没接触过' }] })).toBe(true)
    expect(isNewcomer({ ...course, basics: [{ question: '基础？', answer: '大三，数理统计没学过' }] })).toBe(true)
    expect(isNewcomer({ ...course, basics: [{ question: '基础？', answer: null }] })).toBe(false)
  })
})

describe('每道问会不会的题都有出口', () => {
  const knows = { question: '下面哪些你能自己做？', options: ['配平方程式', '算物质的量'], multi: true }
  it('程序加上「这些都还没学过」；导师自己写了类似的一项，就用它那一项', () => {
    expect(withWayOut(knows, 'zh')).toMatchObject({ options: [...knows.options, NONE_YET.zh], none: NONE_YET.zh })
    expect(withWayOut({ ...knows, options: ['配平方程式', '都没学过'] }, 'zh')).toMatchObject({ options: ['配平方程式', '都没学过'], none: '都没学过' })
    expect(withWayOut({ question: 'Which of these can you do?', options: ['Solve a system', 'None of these'] }, 'en')).toMatchObject({ none: 'None of these', options: ['Solve a system', 'None of these'] })
  })
  it('问打算、问考纲的不加', () => {
    expect(withWayOut({ question: '下面这几环，你现在最想弄明白哪些？', options: ['怎么过缝', '怎么再兴奋'] }, 'zh').none).toBeUndefined()
    expect(withWayOut({ question: '你想用它做什么？', options: ['考研', '写论文'] }, 'zh').none).toBeUndefined()
    expect(withWayOut({ question: '学校用哪份考纲？', options: ['人教版', '北师大版'], newcomer: true }, 'zh').none).toBeUndefined()
  })
  it('说了都没学过，后面同一类的不再一题题问；问底子的、谁都答得上的照问', () => {
    const [a, b] = [withWayOut(knows, 'zh'), withWayOut({ ...knows, question: '哪一步会卡住？' }, 'zh')]
    const before = withWayOut({ ...knows, question: '初中化学还记得哪些？', before: true }, 'zh')
    expect(skipped([a, b, before], 0, NONE_YET.zh)).toEqual([null])
    expect(skipped([a, b], 0, '配平方程式')).toEqual([])
    expect(skipped([before, a], 0, NONE_YET.zh)).toEqual([])
  })
  it('一点没学过的人：留下谁都答得上的，和最多两道问底子的', () => {
    const before = { ...knows, before: true }
    expect(forNewcomer([knows, before, before, before, { ...knows, newcomer: true }])).toHaveLength(3)
  })
})

describe('走一遍真的摸底', () => {
  it('自己写「没学过」的人，不再被拿这门课的术语考；问先修的照问', async () => {
    const it = await start('long')
    await it.use(it.a, 'course_ask', { questions: [
      { question: '下面哪些你会算？', options: ['左极限', '右极限'] },
      { question: '学极限要用到函数，函数这块你能做到哪些？', options: ['看得懂函数图', '会解不等式'], before: true },
      { question: '学它是为了什么？', options: ['考试', '工作'], newcomer: true },
    ] })
    const { view } = await it.post('/basics', { answers: [{ question: '你现在的基础是？', answer: '高一，极限和导数没学过' }, { question: '想学到哪？', answer: null }] })
    expect(view.asking!.questions.map(({ question }) => question)).toEqual(['学极限要用到函数，函数这块你能做到哪些？', '学它是为了什么？'])
  })
  it('学过一些的人，三道都问，前两道带着出口', async () => {
    const it = await start('long')
    await it.use(it.a, 'course_ask', { questions: [{ question: '下面哪些你会算？', options: ['左极限', '右极限'] }, { question: '学它是为了什么？', options: ['考试', '工作'], newcomer: true }] })
    const { view } = await it.post('/basics', { answers: [{ question: '你现在的基础是？', answer: '学过一部分，不成体系' }, { question: '想学到哪？', answer: null }] })
    expect(view.asking!.questions.map(({ options, none }) => [options.length, none])).toEqual([[3, NONE_YET.zh], [2, undefined]])
  })
})
