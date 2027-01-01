import { describe, expect, it } from 'vitest'
import { figureProblems, printsAnswer, readFigure, undrawn } from '../src/host/course/figure.js'
import { pictureLine, pictureWords } from '../src/model/course/figure.js'
import type { Figure } from '../src/model/course/figure.js'
import { heard, planned } from './course-flow.js'

const slope = { type: 'chalk', domain: 'incline', parts: [{ id: 'p', kind: 'plane', angle: 37, mu: 0.7, static: 0.8, g: 10 }, { id: 'A', kind: 'block', on: 'p', state: 'rest', m: 2 }] }
const tree = (last: string) => ({ type: 'diagram', nodes: [{ id: 'a', label: '5', row: 0, col: 1 }, { id: 'b', label: '3', row: 1, col: 0 }, { id: 'c', label: last, row: 1, col: 2 }], edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }] })
const asked = { question: '木块静止在倾角 37° 的斜面上，质量 2 kg。它受到的静摩擦力多大？', figure: slope, options: ['12 N', '16 N', '20 N'], answer: '12 N', why: '沿斜面方向两个力平衡，摩擦力等于 $mg\\sin37°$，是 12 N。', point: 1 }
const plain = { question: '哪种力总是阻碍相对运动的趋势？', options: ['静摩擦力', '重力'], answer: '静摩擦力', why: '静摩擦力的方向和相对运动趋势相反。', point: 1 }

describe('小测和课后题带白板图', () => {
  it('画不出来的退回，说清是哪一处；画得出来的收下，编号由程序给', () => {
    expect(readFigure(undefined)).toEqual({ problems: [] })
    expect(readFigure(slope)).toMatchObject({ figure: { type: 'chalk', id: 'q' }, problems: [] })
    expect(readFigure({ type: 'video' }).problems.join()).toContain('figure.type')
    expect(readFigure({ ...slope, parts: [{ id: 'A', kind: 'block', on: 'nowhere', m: 2 }] }).problems).not.toHaveLength(0)
  })

  it('把答案印在图上的退回；几个选项都在图上的是「看图认」，照收', () => {
    const q = { ...asked, question: '根的右孩子是几？', options: ['8.5', '3.5'], answer: '8.5' }
    const drawn = (label: string) => readFigure(tree(label)).figure as Figure
    expect(printsAnswer(drawn('8.5'), q)).toBe('8.5')
    expect(printsAnswer(drawn('?'), q)).toBeUndefined()
    expect(printsAnswer({ ...drawn('8.5'), nodes: [{ id: 'b', label: '3.5' }, { id: 'c', label: '8.5' }] } as unknown as Figure, q)).toBeUndefined()
    expect(figureProblems({ ...q, figure: tree('8.5') }, readFigure(tree('8.5'))).join()).toContain('prints the answer')
  })

  it('有形状又报了具体数的题没带图，点出来；带了图的、纯概念的不提', () => {
    const { figure: _, ...bare } = asked
    expect(undrawn({ lesson: 'l1', questions: [bare, plain] })).toEqual([expect.stringContaining('question 1')])
    expect(undrawn({ lesson: 'l1', questions: [asked, plain] })).toEqual([])
    expect(undrawn({ lesson: 'l1', questions: [plain], work: '质量 2 kg 的木块静止在 37° 的斜面上，求摩擦力。' }).join()).toContain('work')
  })

  it('没带图只退一次；带图的存得下，学习者看得到，课后题也一样', async () => {
    const app = await planned()
    await heard(app, 'l1')
    const { figure: _, ...bare } = asked
    const send = (question: object, more: object = {}) => app.use(app.a, 'course_quiz', { lesson: 'l1', questions: [question, plain], ...more })
    await expect(send(bare)).rejects.toThrow('work_figure')
    await send(asked)
    const { quiz } = (await app.post('/lesson', { lessonId: 'l1' })).view.lessons[0]!
    expect(quiz!.items[0]).toMatchObject({ figure: { type: 'chalk', domain: 'incline' } })
    expect(quiz!.items[0]).not.toHaveProperty('right')
    expect(quiz!.items[1]).not.toHaveProperty('figure')
  })

  it('给导师看的写画了什么，存成文件的用话说', () => {
    const { figure } = readFigure(tree('?'))
    expect(pictureLine({ figure })).toContain('label:5')
    expect(pictureWords({ figure }, true)).toContain('5、3、?')
  })
})
