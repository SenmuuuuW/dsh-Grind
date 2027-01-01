// 课后题的走查用：主题里写着「写过程」的课给 `work-walk.mjs`。小测连着一道写过程的题一起出；交上来的第 2 步写错就指出第 2 步，改对了就说对；
// 要从课后题讲起的那一节，第一句照着状态里写的步数说出来。
import { LESSON } from './lecture-script.mjs'

const tool = (name, args) => ({ kind: 'tool', name, args })
const write = (id, text) => ({ type: 'write', id, text })
const lesson = (title, en, ask, goal, point) => ({ kind: 'lesson', title, en, ask, goal, points: [point], minutes: 10, day: 1 })
const PLAN = { note: '先把配方练熟，再推求根公式。', lessons: [
  lesson('配方法', 'Completing the square', '看着不是平方的式子，怎么变成平方？', '能把二次式配成平方', '配方（completing the square）：加上再减去一次项系数一半的平方'),
  lesson('求根公式', 'Quadratic formula', '每次都配一遍太慢，能不能只配一次？', '能自己推出求根公式', '判别式（discriminant）：根号里面的那一部分'),
] }
const teach = (id, first) => ({
  kind: 'lesson', title: id === 'l1' ? '凑成一个平方' : '只配一次', covers: [1], last: true, lesson: id,
  card: { ...LESSON[0].card, want: '想把式子写成一个平方', words: [{ word: '配方', en: 'completing the square', plain: '凑出一个完整的平方' }], see: [{ what: '补上的那一小块正好是一次项系数一半的平方', with: '白板上的字' }] },
  wonder: ['为什么是一半？'],
  notes: { words: [{ word: '配方', en: 'completing the square', def: '加上再减去一次项系数一半的平方。' }], learned: ['二次式都能配成平方'], careful: ['补了多少，就要减回多少。'] },
  steps: [
    { say: first, do: write('a', '$x^2+6x$') },
    { say: '补上三的平方，再减掉，大小没变，前面三项正好是一个平方。', do: write('b', '$x^2+6x=(x+3)^2-9$') },
  ],
})
const QUIZ = {
  lesson: 'l1', work: '自己写一遍：用配方法解 $x^2 + 6x + 5 = 0$，每一步都写出来。',
  questions: [{ question: '给 x² + 6x 配方，要补上几？', options: ['9', '6', '36'], point: 1, answer: '9', why: '一次项系数 6 的一半是 3，3 的平方是 9。' }, { question: 'x² + 6x 配成平方以后是？', options: ['(x + 3)² − 9', '(x + 6)² − 36'], point: 1, answer: '(x + 3)² − 9', why: '补上 9 再减掉 9，大小不变。' }],
}

export function decideWork({ state, results, next, open }) {
  if (!state.includes('写过程')) return undefined
  const early = /prepare lesson (l\d+) before/.exec(next)?.[1]
  if (next.includes('Call course_ask now')) return tool('course_ask', { questions: [{ question: '下面哪一步你能自己做完？', options: ['给 x² + 6x 配方', '解 x² = 9'], multi: true }] })
  if (/course_plan now/.test(next)) return tool('course_plan', PLAN)
  if (/call course_work now for lesson/.test(next)) {
    // 照状态里写的每一步看：认不出错在第几步，说明状态没把他写的给全
    const wrong = /^(\d+)\) "[^"]*-14/m.exec(state.slice(state.lastIndexOf('handed in and waiting for you')))?.[1]
    return tool('course_work', wrong
      ? { lesson: 'l1', verdict: 'wrong', line: Number(wrong), say: '两边都加了 9 吗？左边补了 9，右边原来是 $-5$。', cause: '只在左边补了 9，右边忘了' }
      : { lesson: 'l1', verdict: 'right', say: '每一步都对，两边同时加 9 这一步写得很清楚。' })
  }
  if (/call course_quiz now for lesson/i.test(next)) return tool('course_quiz', QUIZ)
  const id = early ?? open
  if (early || (/Call whiteboard_teach (again )?now/.test(next) && results.length < 4)) {
    const step = /Begin l2 with the homework of l1[^\n]*line (\d+)/.exec(state)?.[1]
    return tool('whiteboard_teach', teach(id, id === 'l2' && step ? `上次的课后题你写到第 ${step} 步停住了，先从这里讲。左边补了 9，右边也得补 9。` : '看着不是平方的式子，补上一小块就是了。'))
  }
  return { kind: 'text', text: '好了，去白板上看吧。' }
}
