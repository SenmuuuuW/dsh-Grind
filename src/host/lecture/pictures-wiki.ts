/**
 * 到维基百科和维基共享资源里找图，不花钱。
 *
 * - 先找到讲这件事的词条，把编辑们配在正文里的图连图注一起拿来：照片、示意图、动图都有，图注说的就是这张图在讲什么。
 *   词条里的图不够挑，才去图库里搜。
 * - 只连 `wikipedia.org` 和 `wikimedia.org`，发出去的只有导师写的几个英文搜索词。
 * - 对方给没留联系办法的程序每分钟 10 次（https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits ）。
 *   所以一个一个地问，自己先数着；快到数了就等一小会儿，要等太久就先不找，请导师下一段再说。
 */
import { createHash } from 'node:crypto'

import { fitOf, FREE, mentions, nameOf, plain, unfit } from './pictures-fit.js'
import type { Found } from './pictures-fit.js'

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php'
const ARTICLE = 'https://en.wikipedia.org/api/rest_v1/page/media-list/'
const COMMONS = 'https://commons.wikimedia.org/w/api.php'
/** 只能要这几档宽度。上板的够清楚也不大；给导师挑的小一点。 */
const WIDTH = 960
const GLANCE = 500
const SEARCH_MS = 8000
const A_MINUTE = 60_000
/** 留一次余地：下载挑中的那张也可能算在里面。 */
const PER_MINUTE = 9
/** 导师备课时等得起这么久。再久就先不找。 */
const LONGEST_WAIT = 12_000
/** 对方说太快了，又没说等多久。 */
const SLOW_DOWN = 20_000
/** 没连上：歇这么久再去问。 */
const REST_MS = 2 * A_MINUTE
/** 词条里有这么多张能用的就够挑了。 */
const ENOUGH = 4
/** 一次问这么多张的作者和授权。 */
const AT_ONCE = 16
/** 同名的唱片、电影一类，讲的不是这件事。 */
const NAMESAKE = /\((\d{4} )?(album|film|song|single|band|novel|book|TV series|video game|surname|company|disambiguation|magazine|comics|EP)\)$/i
const HEADERS = { 'user-agent': 'lecture-board/1.0 (picture search for lessons)', accept: '*/*' }
const INFO = { prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: String(WIDTH), iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription' }

export type PictureTrouble = 'unreachable' | 'busy' | 'off' | 'no-key' | 'no-balance' | 'spent'
export class PictureError extends Error { constructor(readonly code: PictureTrouble) { super(code) } }

interface Page {
  readonly title: string
  readonly index?: number
  readonly pageimage?: string
  readonly description?: string
  readonly imageinfo?: readonly { readonly thumburl?: string; readonly thumbwidth?: number; readonly thumbheight?: number; readonly descriptionurl?: string; readonly extmetadata?: Record<string, { readonly value?: unknown }> }[]
}
interface Listed { readonly file: string; readonly shows: string }

export const ours = (url: string): boolean => { try { const { protocol, hostname } = new URL(url); return protocol === 'https:' && /(^|\.)(wikimedia|wikipedia)\.org$/.test(hostname) } catch { return false } }
/** 同一张图小一点的一份，给导师看。原图本来就小的，没有缩小的那份。 */
export const glanceOf = (url: string): string => (url.includes('/thumb/') ? url.replace(/\/\d+px-([^/]*)$/, `/${GLANCE}px-$1`) : url)
const same = (name: string): string => name.replace(/^File:/i, '').replaceAll('_', ' ')

export class Wiki {
  readonly #times: number[] = []
  #waitUntil = 0
  #because: PictureTrouble = 'busy'

  constructor(private readonly send: typeof fetch, private readonly now: () => number, private readonly wait: (ms: number) => Promise<unknown>) {}

  async search(asked: string, see: string): Promise<Found[]> {
    const query = nameOf(asked)
    const articles = await this.#pages(WIKIPEDIA, { generator: 'search', gsrsearch: query, gsrlimit: '4', prop: 'pageimages|description', piprop: 'name', pilicense: 'free' })
    const about = (articles ?? []).filter(({ title }) => !NAMESAKE.test(title))
    const close = about.filter(({ title, description = '', pageimage = '' }) => mentions(`${title} ${description} ${same(pageimage)}`, query))
    const found = new Map<string, Found>()
    const seen = new Set<string>()
    // 每个词条的头图也算上，图注用词条的名字顶着
    const heads = (close.length > 0 ? close : about).flatMap(({ title, pageimage, description }): Listed[] => (pageimage ? [{ file: same(pageimage), shows: `Main picture of the article "${title}"${description ? ` (${description})` : ''}` }] : []))
    let reached = articles !== undefined
    const take = async (listed: readonly Listed[]): Promise<void> => {
      const fresh = listed.filter(({ file, shows }) => !seen.has(file) && !unfit(`${file} ${shows}`))
        .sort((a, b) => fitOf(`${b.shows} ${b.file}`, query, see) - fitOf(`${a.shows} ${a.file}`, query, see)).slice(0, AT_ONCE)
      if (fresh.length === 0) return
      for (const { file } of fresh) seen.add(file)
      const details = await this.#pages(COMMONS, { titles: fresh.map(({ file }) => `File:${file}`).join('|'), ...INFO })
      reached &&= details !== undefined
      for (const { file, shows } of fresh) {
        const page = details?.find(({ title }) => same(title) === file)
        const one = page && read(page, shows)
        if (one && !found.has(one.pick)) found.set(one.pick, one)
      }
    }
    try {
      // 讲得最近的那篇，正文里配了哪些图；不够挑再看第二篇
      for (const [i, article] of (close.length > 0 ? close : about).slice(0, 2).entries()) {
        if (i > 0 && found.size >= ENOUGH) break
        const listed = await this.#listed(article.title)
        // 正文里写了图注的，用图注，不用顶着的那一句
        const captioned = new Set(listed?.map(({ file }) => file))
        await take([...(listed ?? []), ...(i === 0 ? heads.filter(({ file }) => !captioned.has(file)) : [])])
      }
      if (found.size < ENOUGH) {
        const files = await this.#pages(COMMONS, { generator: 'search', gsrnamespace: '6', gsrsearch: `${query} filetype:bitmap|drawing`, gsrlimit: '8', ...INFO })
        reached &&= files !== undefined
        for (const file of files ?? []) { const one = read(file, ''); if (one && !found.has(one.pick)) found.set(one.pick, one) }
      }
    } catch (error) {
      // 问到一半次数用完了：已经找到的先拿去挑
      if (found.size === 0) throw error
    }
    // 一张都没有，又有一处没回应：说不准是真没有，按连不上算
    if (found.size === 0 && !reached) {
      if (this.#waitUntil <= this.now()) { this.#waitUntil = this.now() + REST_MS; this.#because = 'unreachable' }
      throw new PictureError(this.#because)
    }
    const all = [...found.values()].map((one) => ({ one, fit: fitOf(`${one.title} ${one.about}`, query, see) }))
    // 有沾边的就只给沾边的；都不沾边也交出去，由导师看过再说要不要
    const fit = all.filter(({ fit }) => fit > 0)
    return (fit.length > 0 ? fit : all).sort((a, b) => b.fit - a.fit).map(({ one }) => one)
  }

  /** 词条正文里的图和图注。没写图注的多半是装饰，不要。 */
  async #listed(title: string): Promise<Listed[] | undefined> {
    const reply = await this.#get(`${ARTICLE}${encodeURIComponent(title.replaceAll(' ', '_'))}`) as { items?: readonly { title?: string; type?: string; caption?: { html?: string; text?: string } }[] } | undefined
    return reply?.items?.flatMap(({ title: file = '', type, caption }) => {
      const shows = plain(caption?.html ?? caption?.text, 260)
      return type === 'image' && file && shows ? [{ file: same(file), shows }] : []
    })
  }

  async #pages(base: string, params: Record<string, string>): Promise<Page[] | undefined> {
    const reply = await this.#get(`${base}?${new URLSearchParams({ action: 'query', format: 'json', ...params }).toString()}`) as { error?: unknown; query?: { pages?: Record<string, Page> } } | undefined
    // 图库搜索忙不过来时，状态写着成功，里面是一句「太忙」
    if (!reply || reply.error) return undefined
    return Object.values(reply.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  }

  /** 排队问一次。没回应的给 undefined，别处找到的照样能用。 */
  async #get(url: string): Promise<unknown> {
    await this.#turn()
    try {
      const reply = await this.send(url, { headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(SEARCH_MS) })
      if (reply.status === 429 || reply.status === 503) {
        const told = Number(reply.headers.get('retry-after') ?? 0) * 1000
        this.#waitUntil = this.now() + (told > 0 ? Math.min(told, A_MINUTE) : SLOW_DOWN)
        this.#because = 'busy'
        return undefined
      }
      return reply.ok ? await reply.json() : undefined
    } catch { return undefined }
  }
  async #turn(): Promise<void> {
    while (this.#times.length > 0 && this.now() - this.#times[0]! >= A_MINUTE) this.#times.shift()
    const full = this.#times.length >= PER_MINUTE ? this.#times[this.#times.length - PER_MINUTE]! + A_MINUTE - this.now() : 0
    const delay = Math.max(full, this.#waitUntil - this.now())
    if (delay > LONGEST_WAIT) throw new PictureError(this.#waitUntil > this.now() ? this.#because : 'busy')
    if (delay > 0) await this.wait(delay)
    this.#times.push(this.now())
  }
}

/** 搜到的一条变成能给导师挑的样子；授权不行、太小、不合适的不要。 */
function read(page: Page, shows: string): Found | undefined {
  const { thumburl: url = '', thumbwidth: width = 0, thumbheight: height = 0, descriptionurl = '', extmetadata: meta = {} } = page.imageinfo?.[0] ?? {}
  const license = plain(meta.LicenseShortName?.value, 40)
  const title = plain(page.title.replace(/^File:/, '').replace(/\.\w{3,4}$/, '').replaceAll('_', ' '), 100)
  const about = plain([shows, plain(meta.ImageDescription?.value, 200)].filter(Boolean).join(' — '), 420)
  if (!FREE.test(license) || !ours(url) || !ours(descriptionurl) || width < 300 || height < 150 || height > 3000 || unfit(`${title} ${about}`)) return undefined
  const pick = `p${createHash('sha256').update(url).digest('hex').slice(0, 10)}-${Math.round(width)}x${Math.round(height)}`
  return { pick, url, title, about, by: plain(plain(meta.Artist?.value, 400).split(/ \. | When using | This (?:file|image) /)[0], 80), license, page: descriptionurl }
}
