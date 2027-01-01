/**
 * 网上配图的走查：真实宿主、真实浏览器、会找图的假导师，一分钟左右。宿主这样起：
 *   DTUTOR_MOCK_SEES=1 DTUTOR_E2E_PRELOAD=$PWD/tools/e2e/lib/fake-web.mjs DTUTOR_E2E_ROOT=/tmp/<目录> bash tools/e2e/run-m1.sh --mock
 * 再运行 DTUTOR_E2E_ROOT=/tmp/<目录> node tools/e2e/picture-walk.mjs
 * 看六件事：学习者选去哪里找；导师看得见找来的图；贴上板、圈得准；看大图；花钱的那次只发搜索词；存成文件时全网的图不带走。
 * 隔离目录里先放一个空文件 real-wiki，维基百科就用真的。
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { until } from './lib/cdp.mjs'
import { $, check, click, fill, finish, media, overflow, page, records, root, shot, signal, size, toHome, waitFor } from './lib/walk.mjs'

const ask = (path, body) => page.eval(async (to, data) => (await fetch(`/diagnostic-tutor/${to}`, data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {})).json(), path, body)
const step = async (...acts) => { for (const act of acts) if (await $(`[data-dt2-wb-act="${act}"]:not(:disabled)`)) { await click(`[data-dt2-wb-act="${act}"]`); return true } return false }
const show = (selector) => page.eval((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), selector)
/** 浅色、深色、窄屏各看一眼，窄屏不能横着滚。 */
const looks = async (name, at) => { if (at) await show(at); await shot(name); await media('dark'); await sleep(200); await shot(`${name}-dark`); await size(520); await sleep(300); if (at) await show(at); await shot(`${name}-narrow`); const wide = await overflow(); await size(1360); await media('light'); await sleep(200); return wide }

let broken
try {
  await toHome()
  await fill('textarea[name="topic"]', '大学物理：波动光学（网上配图）')
  await sleep(200)
  await click('[data-dt2-action="start-topic"]')
  await waitFor('[data-dt2-batch="basics"]', '开始了', 30_000)
  const id = await page.eval(() => document.querySelector('[data-dt2-root="course"]').dataset.dt2Session)
  const state = async () => (await ask(`course/state?sessionId=${id}`)).view
  const board = async () => (await ask(`lecture/state?sessionId=${id}--l1`)).view
  await until(async () => (await state()).asking, '摸底题', signal, 30_000)
  await ask('course/basics', { sessionId: id, answers: [{ question: '你现在的基础是？', answer: '大二' }, { question: '用处', answer: null }] })
  await waitFor('[data-dt2-batch="tutor"]', '导师的题', 20_000)
  await until(() => page.eval(() => { const el = [...document.querySelectorAll('.dt2-choice')].find((one) => one.innerText.includes('看懂实验')); el?.click(); return Boolean(el) }), '选项', signal, 10_000)
  await sleep(400)
  if (await $('[data-dt2-action="picked"]')) await click('[data-dt2-action="picked"]')
  if (await until(() => $('[data-dt2-book-choice="2"]'), '书', signal, 6000).catch(() => null)) await click('[data-dt2-book-choice="2"]')
  await waitFor('[data-dt2-course="draft"]', '课排好了', 30_000)
  await until(async () => !(await ask(`course/state?sessionId=${id}`)).tutorRunning, '导师说完了', signal, 15_000)

  check('收起来就看得到现在去哪里找', (await $('[data-dt2-photos-now]')) === '网上配图维基百科' || /网上配图\s*维基百科/.test(await $('[data-dt2-photos-now]') ?? ''), await $('[data-dt2-photos-now]') ?? '没有')
  await click('.dt2-route-ways > summary')
  await waitFor('[data-dt2-ways="pictures"]')
  check('默认不花钱', (await $('[data-dt2-ways="pictures"]')).includes('不花钱'))
  await click('[data-dt2-photos="web"]')
  await until(async () => (await $('[data-dt2-ways="pictures"]')).includes('0.005 元'), '写出价钱', signal, 5000)
  check('选「全网」写着价钱和次数', /0\.005 元.*最多 6 次/s.test(await $('[data-dt2-ways="pictures"]')))
  check('选择的地方不横着滚', (await looks('p1-choice', '[data-dt2-ways="pictures"]')).length === 0)

  await click('[data-dt2-action="confirm-plan"]')
  await click('[data-dt2-open^="l1:"]')
  await waitFor('.dt2-hero-sound', '这一节备好了', 45_000)
  await click('.dt2-hero-sound [data-dt2-listen="mute"]')
  await click('[data-dt2-wb-act="play"]')
  await waitFor('[data-dt2-photo="ready"] img', '图贴上了', 20_000)
  const sent = (await records()).filter(({ pictures }) => pictures > 0)
  check('导师看得见找来的图', sent.length > 0, `${sent[0]?.pictures ?? 0} 张`)
  for (let i = 0; i < 30 && !(await page.eval(() => document.querySelector('.dt2-wb-photo .dt2-wb-area') !== null)); i += 1) { await sleep(300); await step('resume', 'play') }
  await sleep(900)
  const fit = await page.eval(() => { const [frame, ring] = ['.dt2-wb-photo-frame', '.dt2-wb-photo .dt2-wb-area'].map((sel) => document.querySelector(sel).getBoundingClientRect()); return [(ring.x - frame.x) / frame.width, (ring.y - frame.y) / frame.height, ring.width / frame.width, ring.height / frame.height].map((n) => Math.round(n * 100)) })
  check('圈在导师说的那一块', fit.every((n, i) => Math.abs(n - [14, 58, 72, 34][i]) <= 2), fit.join())
  check('贴着图的白板不横着滚', (await looks('p2-board', '.dt2-wb-photo')).length === 0)
  await click('[data-dt2-photo-act="large"]')
  await sleep(300)
  check('看大图铺得开', await page.eval(() => { const box = document.querySelector('.dt2-wb-photo-large[open] img')?.getBoundingClientRect(); return box !== undefined && box.width > 900 }))
  await shot('p3-large')
  await click('.dt2-wb-photo-large[open] button')
  check('收得起来', (await page.eval(() => document.querySelector('.dt2-wb-photo-large[open]'))) === null)

  await until(async () => (await board()).segments.filter(({ kind }) => kind === 'lesson').length === 2, '第二段备好了', signal, 40_000)
  for (let i = 0; i < 80 && !(await $('[data-dt2-wb-ask="open"]')); i += 1) { await sleep(300); await step('resume', 'next-part', 'skip', 'play') }
  await waitFor('.dt2-wb-photo small', '第二张图')
  const from = await page.eval(() => [...document.querySelectorAll('.dt2-wb-photo small')].at(-1).innerText)
  check('全网搜来的写着来自哪个网站', from.includes('来自 示例大学物理实验室'), from)
  await page.eval(() => [...document.querySelectorAll('.dt2-wb-photo')].at(-1).scrollIntoView({ block: 'center' }))
  await shot('p4-web')
  const calls = (await readFile(join(root, 'deepseek-calls.jsonl'), 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
  check('花钱的只有一次，只发了搜索词', calls.length === 1 && JSON.stringify(calls[0].body) === JSON.stringify({ type: 'text_to_image', query: '双缝干涉 蓝光 条纹 实验照片', count: 20 }), JSON.stringify(calls.map(({ body }) => body)))

  const file = await page.eval(async (key) => (await fetch('/diagnostic-tutor/share/lesson', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }) })).text(), `${id}--l1`)
  const kept = Object.values(JSON.parse(/<script[^>]*id="lesson"[^>]*>([\s\S]*?)<\/script>/.exec(file)?.[1] ?? '{"pictures":{}}').pictures)
  check('存成文件：维基的图带着，全网的只留网址', kept.length === 2 && kept.every(({ site, src }) => (site ? src === '' : src.startsWith('data:image/'))), JSON.stringify(kept.map(({ title, site, src }) => [title, site, src.length])))
} catch (error) { broken = error; await shot('p-broken').catch(() => {}) }
await finish(broken)
