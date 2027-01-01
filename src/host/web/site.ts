/**
 * 读一门网上的课：先读他给的那一页，再顺着「大纲」「日程」「讲义」「作业」多读几页。不花钱，直接从这台电脑去读。
 *
 * - 只读公开的网页（`probe` 逐跳查地址），不带任何登录信息。
 * - 只读同一门课的：网址要在同一个网站、同一个文件夹下。学校的网站常把往年的课挂在旁边，读混了就不是这门课了。
 * - 免费读不到的，才用搜索时已经付过钱、一起带回来的正文。
 */
import { createHash } from 'node:crypto'

import { probe } from '../textbooks/public-web.js'
import { pageOf, plainPage, sizeOf, THIN } from './page.js'
import type { Link, Page, Row } from './page.js'
import { isVideoSite, videoOf } from './video.js'

export type SiteTrouble = 'web-link' | 'web-pdf' | 'web-closed' | 'web-thin' | 'web-video'
export class SiteError extends Error { constructor(readonly code: SiteTrouble) { super(code) } }
export interface Part { readonly title: string; readonly url: string; readonly rows: readonly Row[] }
/** `by`：字是从哪来的。`deepseek` 是花了他的钱读的。 */
export interface Site { readonly title: string; readonly url: string; readonly by: 'direct' | 'deepseek'; readonly parts: readonly Part[] }
export type Reader = (url: string, options: { readonly signal: AbortSignal }) => Promise<{ readonly url: string; readonly text: string }>

const MOST_PAGES = 8
const AT_ONCE = 3
const MOST_CHARS = 160_000
const MOST_PER_PAGE = 60_000
const PATIENCE = 28_000

const OUTLINE = /\b(syllabus|schedule|calendar|course[ -]?(outline|plan|content)s?|lectures?|weekly|timetable)\b|大纲|日程|安排|进度|教学计划|课程内容|课程目录/i
const NOTES = /\b(notes?|readings?|materials?|slides|resources|textbook|modules?|units?|chapters?)\b|讲义|课件|笔记|教材|资料/i
const WORK = /\b(labs?|assignments?|homeworks?|hw\d*|projects?|psets?|problem sets?|exercises?)\b|作业|实验|习题|练习|项目/i
const NOT_PAGE = /\.(pdf|zip|t?gz|tar|rar|7z|pptx?|docx?|xlsx?|mp4|mov|webm|mp3|png|jpe?g|gif|svg|ics|ipynb|py|c|h|java|csv|json|xml|txt)$/i
const NOT_COURSE = /\b(log[ -]?in|sign[ -]?(in|up)|register|piazza|gradescope|canvas|slack|discord|zoom|staff|privacy|contact|accessib|donate|copyright)\b|登录|注册|隐私|联系我们/i

export function linkOf(raw: string): URL | undefined {
  try {
    const text = raw.trim()
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port || !/[^.]\.[^.]/.test(url.hostname)) return undefined
    url.hash = ''
    return url
  } catch { return undefined }
}
/** 这门课自己的文件夹。给的就是大纲页时，往上走一层。 */
function folderOf(url: URL): string {
  const parts = url.pathname.replace(/[^/]*$/, '').split('/').filter(Boolean)
  while (parts.length > 1 && /^(syllabus|schedule|index|home|calendar|pages|lectures?|overview|week|\d{1,2})$/i.test(parts.at(-1)!)) parts.pop()
  return parts.length > 0 ? `/${parts.join('/')}/` : '/'
}
const pathWords = (path: string): string => { try { return decodeURI(path).replace(/[-_/.]/g, ' ') } catch { return path } }
/** 接着读哪几页：大纲在前，讲义和作业在后。 */
export function nextPages(links: readonly Link[], home: URL, most = MOST_PAGES - 1): { readonly title: string; readonly url: string }[] {
  const folder = folderOf(home)
  const seen = new Set([home.href.replace(/\/(index\.html?)?$/, '')])
  const found: { title: string; url: string; rank: number }[] = []
  for (const { text, href } of links) {
    let url: URL
    try { url = new URL(href, home) } catch { continue }
    url.hash = ''
    const key = url.href.replace(/\/(index\.html?)?$/, '')
    if (url.hostname !== home.hostname || !/^https?:$/.test(url.protocol) || url.port || !url.pathname.startsWith(folder) || NOT_PAGE.test(url.pathname) || seen.has(key)) continue
    const said = `${text} ${pathWords(url.pathname.slice(folder.length - 1))}`
    if (text.length > 120 || NOT_COURSE.test(said)) continue
    const rank = OUTLINE.test(said) ? 0 : WORK.test(said) ? 1 : NOTES.test(said) ? 2 : 3
    if (rank === 3) continue
    seen.add(key)
    found.push({ title: text, url: url.href, rank })
  }
  // 大纲全要；作业页常有十几个，一样样来，别把讲义挤掉
  const of = (rank: number) => found.filter((one) => one.rank === rank)
  const [outline, work, notes] = [of(0), of(1), of(2)]
  const rest = Array.from({ length: Math.max(work.length, notes.length) }, (_, i) => [work[i], notes[i]]).flat().filter((one) => one !== undefined)
  return [...outline, ...rest].slice(0, most).map(({ title, url }) => ({ title, url }))
}

const markOf = (rows: readonly Row[]): string => createHash('sha256').update(rows.map(({ text }) => text).join('\n')).digest('hex')
function cut(rows: readonly Row[], most: number): Row[] {
  let size = 0
  return rows.filter(({ text }) => (size += text.length) <= most)
}
/** 解不出来的字太多，说明编码不对或者根本不是字。宁可说没读到，也不把乱码当资料。 */
const garbled = (text: string): boolean => { const lost = text.split('\ufffd').length - 1; return lost > 20 && lost > text.length / 100 }
/** 每一页都有的那几行（菜单、版权）只在第一页留着。 */
function own(rows: readonly Row[], home: ReadonlySet<string>): Row[] { return rows.filter(({ text, level }) => level !== undefined || !home.has(text)) }

export async function readSite(link: URL, outer: AbortSignal, { read = probe, spare }: { readonly read?: Reader; /** 搜索时一起带回来的正文。 */ readonly spare?: { readonly title: string; readonly text: string } | undefined } = {}): Promise<Site> {
  const signal = AbortSignal.any([outer, AbortSignal.timeout(PATIENCE)])
  const backup = (): Site | undefined => {
    const page = spare && plainPage(spare.text.slice(0, MOST_CHARS), spare.title)
    return page && sizeOf(page.rows) >= THIN ? { title: spare.title, url: link.href, by: 'deepseek', parts: [{ title: spare.title, url: link.href, rows: page.rows }] } : undefined
  }
  // 搜到的是一份 PDF，正文也一起带回来了，就用它；没有正文才请他自己下载
  if (/\.pdf$/i.test(link.pathname)) { const saved = backup(); if (saved) return saved; throw new SiteError('web-pdf') }
  let home: Page
  let at: URL
  try {
    const got = await read(link.href, { signal })
    if (garbled(got.text)) throw new Error('garbled')
    at = new URL(got.url)
    const video = videoOf(got.text, at)
    if (video && (video.episodes > 0 || sizeOf(video.rows) >= THIN)) return { title: video.title, url: video.url, by: 'direct', parts: [{ title: video.title, url: video.url, rows: cut(video.rows, MOST_PER_PAGE) }] }
    if (isVideoSite(at)) throw new SiteError('web-video')
    home = pageOf(got.text)
  } catch (error) {
    const saved = backup()
    if (saved) return saved
    if (error instanceof SiteError) throw error
    throw new SiteError(error instanceof Error && error.message === 'a PDF' ? 'web-pdf' : 'web-closed')
  }
  const title = home.title || spare?.title || at.hostname
  const parts: Part[] = [{ title, url: at.href, rows: cut(home.rows, MOST_PER_PAGE) }]
  const marks = new Set([markOf(home.rows)])
  const shared = new Set(home.rows.map(({ text }) => text))
  const queue = nextPages(home.links, at)
  const got: (Part | undefined)[] = []
  await Promise.all(Array.from({ length: AT_ONCE }, async (_, lane) => {
    for (let i = lane; i < queue.length; i += AT_ONCE) {
      if (signal.aborted) return
      const { title: name, url } = queue[i]!
      const page = await read(url, { signal }).then(({ text, url: landed }) => (new URL(landed).hostname === at.hostname && !garbled(text) ? pageOf(text) : undefined), () => undefined)
      const rows = page && own(page.rows, shared)
      if (rows && sizeOf(rows) >= THIN / 2) got[i] = { title: name, url, rows: cut(rows, MOST_PER_PAGE) }
    }
  }))
  let size = sizeOf(parts[0]!.rows)
  for (const part of got) {
    if (!part || marks.has(markOf(part.rows)) || size + sizeOf(part.rows) > MOST_CHARS) continue
    marks.add(markOf(part.rows))
    size += sizeOf(part.rows)
    parts.push(part)
  }
  const saved = backup()
  // 免费读到的只是一句「请打开脚本」之类的，远不如带回来的多
  if (saved && size * 3 < sizeOf(saved.parts[0]!.rows)) return saved
  if (size >= THIN) return { title, url: at.href, by: 'direct', parts }
  if (saved) return saved
  throw new SiteError('web-thin')
}
