// 会去网上找图的导师：主题里写着「网上配图」的课给 `picture-walk.mjs` 用。先找、看过再挑、圈出要看的地方；第二段花钱再搜一次。
import { LESSON } from './lecture-script.mjs'

const tool = (name, args) => ({ kind: 'tool', name, args })
const write = (id, text) => ({ type: 'write', id, text })
const PLAN = { note: '先看条纹长什么样，再算它为什么这样排。', lessons: [
  { kind: 'lesson', title: '双缝干涉', en: 'Double-slit interference', ask: '两条缝都打开，屏上为什么反而出现暗的地方？', goal: '能说出条纹间距跟什么有关', points: ['双缝干涉（double-slit interference）：两列光叠在一起，屏上出现明暗条纹', '条纹间距 $\\Delta x=\\frac{\\lambda L}{d}$：波长越长，条纹越宽'], minutes: 15, day: 1, unit: '波动光学（Wave optics）' },
] }
const LOOKS = { query: 'double-slit interference pattern', see: 'with one slit closed there is a single broad band; with both slits open the same band is cut into fine bright and dark fringes' }
const BLUE = { query: '双缝干涉 蓝光 条纹 实验照片', see: 'blue fringes lie closer together than red ones, so the spacing depends on the wavelength', web: true }
const first = (pick) => ({
  kind: 'lesson', title: '多开一条缝，反而出现暗纹', covers: [1],
  card: { ...LESSON[0].card, want: '想知道两条缝都打开以后，屏上会看到什么', words: [{ word: '双缝干涉', en: 'double-slit interference', plain: '两列光叠在一起，有的地方更亮，有的地方抵消变暗' }], see: [] },
  wonder: ['学这个有什么用？', '为什么中间最亮？'],
  steps: [
    { say: '先看真的照片。上半张只开一条缝，下半张两条缝都开。', do: { type: 'picture', id: 'real', pick, label: '同一套装置：上面关掉一条缝，下面两条都开' } },
    { say: '看下面这一条。多进来了一倍的光，却多出一道一道暗的地方。', do: { type: 'mark', target: 'real', snippet: '下面的条纹', style: 'circle', area: { x: 14, y: 58, w: 72, h: 34 }, note: '多出来的暗纹' } },
    { say: '光加上光，怎么会变暗？这就是要弄清楚的事。', do: write('ask', '两条缝都开：光多了，为什么有的地方反而是黑的？') },
  ],
})
const second = (pick) => ({
  kind: 'lesson', title: '条纹有多宽', covers: [2], last: true,
  notes: { words: [{ word: '双缝干涉', en: 'double-slit interference', def: '两列相干光叠加，在屏上形成等距的明暗条纹。' }], learned: ['条纹间距跟波长成正比'], careful: ['两条缝靠得越近，条纹越宽。'] },
  steps: [
    { say: '换成蓝光再拍一次，亮纹靠得更近了。', do: { type: 'picture', id: 'blue', pick, label: '同一套双缝，换成蓝光' } },
    { say: '蓝光的波长短。间距正好跟波长成正比。', do: write('gap', '条纹间距：$\\Delta x=\\frac{\\lambda L}{d}$') },
    { say: '你来说：换成波长更长的红光，条纹会变宽还是变窄？', do: { type: 'ask', question: '换成红光，条纹会变宽还是变窄？', options: ['变宽', '变窄'], answer: '变宽', replies: ['对，波长越长，间距越大。', '正好相反：间距跟波长成正比，波长变长，间距也变大。', '看式子：波长在分子上，它变大，间距也变大。'] } },
  ],
})

export function decidePicture({ state, results, next, open }) {
  if (!state.includes('网上配图')) return undefined
  const early = /prepare lesson (l\d+) before/.exec(next)?.[1]
  const lesson = early ?? open
  if (next.includes('Call course_ask now')) return tool('course_ask', { questions: [{ question: '学它是想用来做什么？', options: ['看懂实验', '考试'], newcomer: true }] })
  if (/course_plan now/.test(next)) return tool('course_plan', PLAN)
  if (!early && !/Call whiteboard_teach (again )?now/.test(next)) return { kind: 'text', text: '好了，去白板上看吧。' }
  const later = !early && /- s\d+ \[lesson\]/.test(state) || next.includes('again')
  // 两段可能在同一轮里备：第二段要的是花钱搜来的那几张
  const found = results.filter((text) => /"pick":"p/.test(text) && (!later || text.includes('"site":"'))).at(-1)
  if (!found) return results.some((text) => text.includes('"results":[]')) ? { kind: 'text', text: '（假模型）没找到图。' } : tool('whiteboard_pictures', later ? BLUE : LOOKS)
  const picks = [...found.matchAll(/"pick":"([^"]+)","title":"([^"]*)"/g)].map(([, pick, title]) => ({ pick, title }))
  const { pick } = picks.find(({ title }) => /slit and double|^Slits/i.test(title)) ?? picks[0]
  return tool('whiteboard_teach', { ...(later ? second(pick) : first(pick)), lesson })
}
