/**
 * 课后题和手写的走查：真实宿主、真实浏览器、假模型，一分钟左右。先用 `DTUTOR_MOCK_SEES=1 run-m1.sh --mock` 起好宿主，再运行
 *   DTUTOR_E2E_ROOT=/tmp/<目录> node tools/e2e/work-walk.mjs
 * 看五件事：小测做完有一道写过程的题；鼠标在手写板上写的，请模型认成文字插进第一步；交上去，导师说出是第几步不对；
 * 第 2 节早就备好的开头，换成从那一步讲起；改对再交，导师说对。认字用的假模型不会真的看图，只核对图里有没有字。
 */
import { setTimeout as sleep } from 'node:timers/promises'

import { until } from './lib/cdp.mjs'
import { $, check, click, fill, finish, media, mouse, overflow, page, records, shot, signal, size, toHome, waitFor } from './lib/walk.mjs'

const ask = async (path, body) => { const reply = await call(path, body); if (!reply.ok) throw new Error(`${path}：${JSON.stringify(reply.error)}`); return reply }
const call = (path, body) => page.eval(async (to, data) => (await fetch(`/diagnostic-tutor/${to}`, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : undefined)).json(), path, body)
const step = async (...acts) => { for (const act of acts) if (await $(`[data-dt2-wb-act="${act}"]:not(:disabled)`)) { await click(`[data-dt2-wb-act="${act}"]`); return true } return false }
const both = async (name) => { await shot(name); await media('dark'); await size(700); await sleep(300); await shot(`${name}-dark`); const wide = await overflow(); await media('light'); await size(1280); await sleep(200); return wide }
const rows = () => page.eval(() => [...document.querySelectorAll('[data-dt2-steps] textarea')].map(({ value }) => value))
const write = async (line, text) => { await page.eval((no, value) => { const box = document.querySelectorAll('[data-dt2-steps] textarea')[no]; box.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, value); box.dispatchEvent(new Event('input', { bubbles: true })) }, line, text); await sleep(80) }
const draw = async (dots) => { const at = await page.eval(() => { const { left, top } = document.querySelector('[data-dt2-pad]').getBoundingClientRect(); return { left, top } }); for (const [i, [x, y]] of dots.entries()) await mouse(i === 0 ? 'mousePressed' : 'mouseMoved', at.left + x, at.top + y); const [x, y] = dots.at(-1); await mouse('mouseReleased', at.left + x, at.top + y); await sleep(60) }

let broken
try {
  await toHome()
  await fill('textarea[name="topic"]', '一元二次方程（写过程）')
  await sleep(200)
  await click('[data-dt2-action="start-topic"]')
  await waitFor('[data-dt2-batch="basics"]', '开始了', 30_000)
  const id = await page.eval(() => document.querySelector('[data-dt2-root="course"]').dataset.dt2Session)
  const said = async () => (await first(2))?.steps[0].say ?? ''
  const state = async () => (await ask(`course/state?sessionId=${id}`)).view
  const first = async (no) => (await ask(`lecture/state?sessionId=${id}--l${no}`)).view?.segments[0]
  await until(async () => (await state()).asking, '摸底题', signal, 30_000)
  await ask('course/work/switch', { sessionId: id, on: true })
  await ask('course/basics', { sessionId: id, answers: [{ question: '你现在的基础是？', answer: '学过一点' }] })
  await ask('course/answers', { sessionId: id, roundId: (await state()).asking.id, answers: ['解 x² = 9'] })
  await until(() => page.eval(() => { const no = [...document.querySelectorAll('[data-dt2-book-choice]')].at(-1); no?.click(); return Boolean(no) }), '问要不要照着书学', signal, 15_000)
  await waitFor('[data-dt2-course="draft"]', '课排好了', 30_000)
  await until(async () => !(await ask(`course/state?sessionId=${id}`)).tutorRunning, '导师说完了', signal, 15_000)
  await click('[data-dt2-action="confirm-plan"]:not(:disabled)')
  await click('[data-dt2-open^="l1:"]')
  await waitFor('.dt2-hero-sound', '这一节备好了', 20_000)
  await click('.dt2-hero-sound [data-dt2-listen="mute"]')
  const heard = async () => Boolean((await ask(`lecture/state?sessionId=${id}--l1`)).view.lecture.finishedAt)
  for (let i = 0; i < 60 && !(await heard()); i += 1) { await step('play', 'resume', 'just-listen', 'next-part', 'skip'); await sleep(400) }
  await until(async () => (await state()).lessons[0].quiz, '听完出小测', signal, 20_000)
  check('小测和课后题一起出好了', Boolean((await state()).lessons[0].work))
  await until(async () => (await heard()) && !(await ask(`course/state?sessionId=${id}`)).tutorRunning, '听完了，导师也歇下了', signal, 20_000)
  const quiz = (await state()).lessons[0].quiz
  for (const [index, { options }] of quiz.items.entries()) await ask('course/quiz/answer', { sessionId: id, lessonId: 'l1', no: quiz.no, index, choice: Math.max(options.indexOf('9'), options.indexOf('(x + 3)² − 9')) })
  await until(() => first(2), '第 2 节提前备好了', signal, 30_000)
  check('没交之前，第 2 节照常开头', (await said()).startsWith('看着不是平方'))

  await page.eval(() => document.querySelector('[data-dt2-mode="work"]')?.click())
  await waitFor('[data-dt2-work="writing"]', '课后题页面')
  await click('[data-dt2-hand="open"]')
  await waitFor('[data-dt2-pad]', '手写板')
  await draw([[40, 40], [60, 60], [80, 80]])
  await draw([[80, 40], [60, 60], [40, 80]])
  await draw([[110, 60], [150, 60]])
  await waitFor('[data-dt2-hand-by]:not(:disabled)', '能请谁认')
  check('手写板三笔都在', (await $('[data-dt2-pad]')) !== null && await page.eval(() => document.querySelector('[data-dt2-pad]').getAttribute('data-dt2-pad')) === '3')
  await click('[data-dt2-hand-by]:not(:disabled)')
  await until(async () => (await rows())[0] === 'x² + 6x = -5', '认好的字进了第一步', signal, 20_000)
  check('手写的认成文字，插进第一步', true)
  check('写题的页面不横向滚动', (await both('w1-write')).length === 0)
  await page.eval(() => { const box = [...document.querySelectorAll('[data-dt2-steps] textarea')].at(-1); box.focus(); box.setSelectionRange(box.value.length, box.value.length); box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })
  await sleep(150)
  await write(1, '(x + 3)² = -14')
  await click('[data-dt2-action="work-stuck"]')
  await waitFor('li[data-mark]', '导师看完了', 30_000)
  check('标的是第 2 步', (await $('li[data-mark]')).includes('-14'), (await $('li[data-mark]')).replace(/\s+/g, ' '))
  await until(async () => (await said()).includes('第 2 步停住了'), '第 2 节的开头重写了', signal, 30_000)
  check('早就备好的第 2 节，换成从停住的那一步讲起', true, await said())
  check('回话的页面不横向滚动', (await both('w2-review')).length === 0)

  await click('[data-dt2-action="work-edit"]')
  await sleep(300)
  check('接着上次写的改', (await rows()).join('|') === 'x² + 6x = -5|(x + 3)² = -14')
  await write(1, '(x + 3)² = 4')
  await click('[data-dt2-action="work-send"]')
  await until(async () => (await state()).lessons[0].work.turns.at(-1).review?.verdict === 'right', '导师说对了', signal, 30_000)
  await until(async () => (await said()) !== '' && !(await said()).includes('停住了'), '开头又换回来了', signal, 30_000)
  check('改对以后，第 2 节不再说他停在哪', true, await said())
  await sleep(500)
  await shot('w3-right')
  check('页面没有报错', (await page.eval(() => window.errs.length)) === 0, await page.eval(() => window.errs.join(' ; ')))
  console.log(`假模型一共被叫 ${(await records()).length} 次`)
} catch (error) {
  broken = error
  for (const { at, action, courseState } of (await records()).slice(-4)) console.log(at, JSON.stringify(action).slice(0, 200), (courseState ?? '').split('\n').filter((line) => /^(Next|Open lesson|Begin)/.test(line)).join(' / ').slice(-400))
}
await finish(broken)
