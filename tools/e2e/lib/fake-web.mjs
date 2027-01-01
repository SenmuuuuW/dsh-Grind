/**
 * 走查用的假网络，随宿主一起加载（DTUTOR_E2E_PRELOAD 指到这里）：DeepSeek 的搜索和抓取、几个假的课程网站，都在进程里直接回。
 * 维基百科也是假的；隔离目录里放一个叫 real-wiki 的空文件，就去问真的（看真图摆上去是什么样）。
 * 别的真请求一个都不发，钥匙是假的。发给 DeepSeek 的每一次都记在 deepseek-calls.jsonl 里，只记有没有带钥匙，不记内容。
 */
import dns from 'node:dns/promises'
import { EventEmitter } from 'node:events'
import { appendFileSync, existsSync } from 'node:fs'
import https from 'node:https'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { Readable } from 'node:stream'

import { fringes } from './fringes.mjs'

process.env.DEEPSEEK_API_KEY ??= 'sk-fake-for-walk'
const calls = join(process.env.DSH_HOME ?? '.', '..', 'deepseek-calls.jsonl')
const realWiki = () => existsSync(join(process.env.DSH_HOME ?? '.', '..', 'real-wiki'))
const note = (about) => `${about}。这一讲先说为什么需要它，再看它怎么做到，最后动手改一改。`
const table = (rows) => `<table><tr><th>讲</th><th>内容</th><th>读什么</th><th>作业</th></tr>${rows.map(([topic, read, lab], i) => `<tr><td>${i + 1}</td><td>${topic}</td><td>${read}</td><td>${lab}</td></tr>`).join('')}</table>`
const TOPICS = [['进程和系统调用', '教材第 1 章', '实验 1：写几个小命令'], ['内核怎么组织', '教材第 2 章', ''], ['页表', '教材第 3 章', '实验 2：页表'], ['陷入和中断', '教材第 4 章', '实验 3：陷入'], ['缺页和写时复制', '教材第 4.6 节', '实验 4：写时复制'], ['锁', '教材第 6 章', '实验 5：锁'], ['调度和线程切换', '教材第 7 章', '实验 6：线程'], ['文件系统', '教材第 8 章', '实验 7：文件系统']]
const NAV = '<nav><a href="./index.html">首页</a><a href="./schedule.html">课程日程</a><a href="./labs.html">实验</a><a href="/login">登录</a></nav>'
const site = (title) => ({
  '/': `<title>${title}</title>${NAV}<h1>${title}</h1><p>先会 C 语言，知道指针和结构体。</p>${TOPICS.map(([topic]) => `<h2>${topic}</h2><p>${note(topic).repeat(6)}</p>`).join('')}`,
  '/schedule.html': `<title>日程</title>${NAV}<h1>课程日程</h1>${table(TOPICS)}<p>${note('每周两讲').repeat(8)}</p>`,
  '/labs.html': `<title>实验</title>${NAV}<h1>实验</h1>${TOPICS.filter(([, , lab]) => lab).map(([topic, , lab]) => `<h2>${lab}</h2><p>${note(topic).repeat(5)}</p>`).join('')}`,
})
const guide = site('操作系统工程')
const SITES = {
  'img.example.edu': { '/fringes.png': fringes(900, 560, [90, 190, 255]), '/small.png': fringes(90, 60) },
  'pdos.csail.mit.edu': new Proxy(guide, { get: (all, path) => all[path] ?? all[path.replace(/^.*\//, '/')] ?? all['/'] }),
  'os.example.edu': site('操作系统公开课'),
  'thin.example.edu': { '/': '<title>要跑脚本的课</title><div id="root"></div><script>boot()</script>' },
  'closed.example.edu': {},
}
const text = `# 操作系统原理\n\n${TOPICS.map(([topic], i) => `## 第 ${i + 1} 讲 ${topic}\n\n${note(topic).repeat(5)}`).join('\n\n')}`
const HITS = [
  { title: '操作系统公开课：讲义和实验', url: 'https://os.example.edu/', snippet: '八讲，从进程讲到文件系统，每一讲配一个实验。', content: text, date: '2026-02-20T00:00:00' },
  { title: '操作系统原理（要登录）', url: 'https://closed.example.edu/', snippet: '课程大纲和每周的阅读材料。', content: text, date: null },
]

const IMAGES = [
  { image: { url: 'https://img.example.edu/small.png', thumbnail_url: null, image_alt: '缩略图' }, url: 'https://thin.example.edu/a', title: '太小的一张', snippet: '', site_name: '' },
  { image: { url: 'https://img.example.edu/fringes.png', thumbnail_url: null, image_alt: '蓝光的双缝条纹，比红光密' }, url: 'https://optics.example.edu/blue', title: '蓝光双缝干涉实验照片', snippet: '同一套双缝，换成蓝光，亮纹靠得更近。', site_name: '示例大学物理实验室' },
]
/** 假的维基百科：一篇词条，里面配了一张条纹照片和一张人像。 */
const info = (title, about) => ({ title: `File:${title}`, imageinfo: [{ thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${title}/960px-${title}`, thumbwidth: 800, thumbheight: 520, descriptionurl: `https://commons.wikimedia.org/wiki/File:${title}`, extmetadata: { LicenseShortName: { value: 'CC BY-SA 3.0' }, Artist: { value: 'Example Lab' }, ImageDescription: { value: about } } }] })
const wiki = (url) => {
  if (url.hostname === 'upload.wikimedia.org') return new Response(fringes())
  if (url.pathname.includes('/media-list/')) return Response.json({ items: [{ title: 'File:Slits.png', type: 'image', caption: { html: 'Same double-slit assembly; in the top image one slit is closed' } }, { title: 'File:Portrait.png', type: 'image', caption: { html: 'Portrait of the author' } }] })
  return Response.json({ query: { pages: url.hostname.startsWith('commons') ? { 1: info('Slits.png', 'Single slit and double slit'), 2: info('Portrait.png', 'A portrait') } : { 1: { index: 1, title: 'Double-slit experiment', description: 'Physics experiment', pageimage: 'Slits.png' } } } })
}

const own = { fetch: globalThis.fetch, get: https.get, lookup: dns.lookup }
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
  if (/(^|\.)wiki[mp]edia\.org$/.test(url.hostname) && !realWiki()) return wiki(url)
  if (!/(^|\.)deepseek\.com$/.test(url.hostname)) return own.fetch(input, init)
  if (!url.pathname.startsWith('/v1/tools/')) throw new TypeError('走查里不连 DeepSeek')
  const body = JSON.parse(init.body)
  appendFileSync(calls, `${JSON.stringify({ path: url.pathname, body, signed: Object.keys(init.headers).some((name) => /^(authorization|x-api-key)$/i.test(name)) })}\n`)
  await new Promise((resolve) => setTimeout(resolve, 700))
  if (body.type === 'text_to_image') return Response.json({ results: IMAGES })
  return Response.json(url.pathname.endsWith('/search') ? { results: HITS.map((hit) => ({ summary: '', site_name: '', site_icon: '', authority: 3, rerank_score: 2, ...hit })) } : { title: '要跑脚本的课', content: text })
}
// 和开着代理软件的电脑一样，域名解析成虚拟地址
dns.lookup = async (host, options) => (Object.hasOwn(SITES, host) ? [{ address: '198.18.0.9', family: 4 }] : own.lookup(host, options))
https.get = (url, options, done) => {
  if (!Object.hasOwn(SITES, url?.hostname ?? '')) return own.get(url, options, done)
  const page = SITES[url.hostname][url.pathname]
  setTimeout(() => done(Object.assign(Readable.from(page ? [Buffer.from(page)] : []), { statusCode: page ? 200 : 403, headers: { 'content-type': url.pathname.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' } })), 250)
  return Object.assign(new EventEmitter(), { destroy() {} })
}
syncBuiltinESMExports()
