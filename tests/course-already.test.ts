/** 开头那句话里说过的，标准题不再问一遍。 */
import { describe, expect, it } from 'vitest'

import { basicBatch } from '../src/client/course/basics.js'
import { alreadySaid } from '../src/model/course/already.js'
import { sprintMinutes } from '../src/model/course/sprint.js'
import type { Course } from '../src/model/course/types.js'

const course = (topic: string, kind: Course['kind'], locale: Course['locale'] = 'zh'): Course => ({ topic, kind, locale }) as unknown as Course
const [WHEN, HOURS, ROOM] = ['什么时候考？', '一共能拿出几小时？', '现在能留多少时间？']

describe('开头说过的', () => {
  it.each([
    ['明天期末考定积分的应用，只有一个半小时', '明天', '一个半小时'],
    ['下周三考概率论，还剩 6 小时能看书', '下周三', '6 小时'],
    ['明早就考试了，还有两小时就考', '明天', '两小时'],
    ['高数期中在 12 月 5 号', '12 月 5 号', undefined],
    ['概率论复习', undefined, undefined],
  ])('%s', (topic, when, hours) => expect([alreadySaid(topic, WHEN, 'zh'), alreadySaid(topic, HOURS, 'zh')]).toEqual([when, hours]))
  it.each(['一辆车 2 小时走 100 千米，速度多大', '今天想考虑一下学什么', '今天看到考古新闻，想了解碳十四', '电池还有 3 分钟耗尽时电压多大'])('题目里的时间不当成他的时间：%s', (topic) => {
    expect([WHEN, HOURS, ROOM].map((question) => alreadySaid(topic, question, 'zh'))).toEqual([undefined, undefined, undefined])
  })
  it('英文也认', () => {
    expect(alreadySaid('Calculus final tomorrow, I only have 2 hours', 'When is the exam?', 'en')).toBe('tomorrow')
    expect(alreadySaid('Calculus final tomorrow, I only have 2 hours', 'How many hours do you have in all?', 'en')).toBe('2 hours')
  })
  it('不问的那几道记成他的回答，选了速通照样算得出有多少分钟', () => {
    const topic = '明天期末考定积分的应用，只有一个半小时'
    const batch = basicBatch(course(topic, 'review'), '速通复习')
    expect(batch.questions.map(({ question }) => question)).toEqual(['这次怎么复习？', '现在是什么感觉？', '想考到什么程度？'])
    expect(batch.told).toEqual([{ question: WHEN, answer: '明天' }, { question: HOURS, answer: '一个半小时' }])
    expect(sprintMinutes({ kind: 'review', locale: 'zh', basics: [{ question: '这次怎么复习？', answer: '速通复习' }, ...batch.told!] })).toBe(90)
  })
  it('自己写了要速通的，连第一句也不用问', () => {
    const batch = basicBatch(course('速通线性代数，后天考', 'review'), undefined)
    expect(batch.questions[0]!.question).toBe(HOURS)
    expect(batch.told!.map(({ answer }) => answer)).toEqual(['速通复习', '后天'])
  })
  it('没说的照旧都问', () => expect(basicBatch(course('CPU 怎么取数据', 'short'), undefined).questions).toHaveLength(5))
})
