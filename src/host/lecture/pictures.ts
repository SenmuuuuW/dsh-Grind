/**
 * 白板上的网上配图：去哪里找由学习者选，导师挑中的下载到本机。
 *
 * - 三种选择：不找；维基百科（不花钱，`pictures-wiki.ts`，维基连不上就用不了）；全网（先找维基，没有合适的或连不上时用 DeepSeek 搜图，按次从他的账户扣）。
 * - 维基的图只要能自由转发的（公有领域、CC0、CC BY、CC BY-SA），作者、授权和出处跟着图一起存、一起显示。
 *   全网搜来的说不清授权，只给他自己看：写明来自哪个网站，存成文件发给别人时不带走。
 * - 一张图一个文件，放在 DSH 数据目录下的 `diagnostic-tutor/pictures`。断网以后照样能看。
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import type { Context } from '@deepseek-ai/cordis'

import { PAID_PER_LESSON, PICK } from '../../model/lecture/types.js'
import type { Picture, PictureSource } from '../../model/lecture/types.js'
import { bytesAt } from '../textbooks/public-web.js'
import { DeepSeekError, hostDeepSeek } from '../web/deepseek.js'
import type { DeepSeekWeb, ImageHit } from '../web/deepseek.js'
import { isStock, plain, sizeOf, typeOf, unfit } from './pictures-fit.js'
import type { Found } from './pictures-fit.js'
import { glanceOf, ours, PictureError, Wiki } from './pictures-wiki.js'

const LOAD_MS = 15_000
const MAX_BYTES = 3 * 1024 * 1024
/** 一次给导师看这么多张。 */
export const RESULTS = 6
/** 全网搜来的，前面这么多条里能拿到几张算几张。 */
const TRIED = 10
const KEEP_MS = 30 * 60_000
/** 维基连不上以后，这么久以内选「全网」就直接走 DeepSeek，不再每次等超时。 */
const WIKI_DOWN_MS = 10 * 60_000
const HEADERS = { 'user-agent': 'lecture-board/1.0 (picture search for lessons)', accept: '*/*' }

const home = (): string => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'diagnostic-tutor')
type Bytes = (url: string, most: number) => Promise<Buffer>
export interface PictureDeps { readonly dir?: string; readonly send?: typeof fetch; readonly now?: () => number; readonly wait?: (ms: number) => Promise<unknown>; readonly deepseek?: Pick<DeepSeekWeb, 'ready' | 'images'> | undefined; readonly bytes?: Bytes }

/** 只留最近几次搜到的，别越攒越多。 */
function keepLast(map: Map<string, Buffer>, pick: string, bytes: Buffer): void { map.set(pick, bytes); for (const old of [...map.keys()].slice(0, -RESULTS * 4)) map.delete(old) }

export class Pictures {
  /** 这次打开以来搜到过的，挑中了才存下来。 */
  readonly #found = new Map<string, Found>()
  /** 全网搜来的，搜的时候图就已经拿到了。 */
  readonly #held = new Map<string, Buffer>()
  /** 给导师看过的小图。大图拿不到时就用它，不为一次下载失败把整段退回去重写。 */
  readonly #glances = new Map<string, Buffer>()
  /** 维基的图片服务器一次只肯给两张，多了就说等一会儿，所以排成两队要。 */
  readonly #lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()]
  #turn = 0
  /** 同样的话半小时内再搜，直接给上次的：不多问维基，也不收第二次钱。 */
  readonly #asked = new Map<string, { readonly at: number; readonly found: Found[] }>()
  #source: PictureSource = 'wiki'
  #wikiDownUntil = 0
  #spent: Record<string, number> = {}
  readonly #dir: string
  readonly #send: typeof fetch
  readonly #now: () => number
  readonly #wait: (ms: number) => Promise<unknown>
  readonly #wiki: Wiki
  readonly #deepseek: PictureDeps['deepseek']
  readonly #bytes: Bytes

  constructor({ dir = home(), send = fetch, now = Date.now, wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) }), deepseek, bytes = (url, most) => bytesAt(url, { most }) }: PictureDeps = {}) {
    this.#dir = dir; this.#send = send; this.#now = now; this.#wait = wait; this.#deepseek = deepseek; this.#bytes = bytes
    this.#wiki = new Wiki(send, now, wait)
  }

  /** 读一次学习者的选择。没存过就是找维基。 */
  async open(): Promise<this> {
    const saved = await this.#read<{ pictures?: unknown }>('settings.json')
    this.#source = saved?.pictures === false ? 'off' : saved?.pictures === 'web' ? 'web' : 'wiki'
    this.#spent = await this.#read<Record<string, number>>('pictures-paid.json') ?? {}
    return this
  }
  get source(): PictureSource { return this.#source }
  get on(): boolean { return this.#source !== 'off' }
  /** 有没有登录 DeepSeek 或者填过钥匙，能不能选「全网」。 */
  async canPay(): Promise<boolean> { return await this.#deepseek?.ready() ?? false }
  async choose(source: PictureSource): Promise<void> {
    this.#source = source
    this.#wikiDownUntil = 0
    // 以前的版本只认 true 和 false：退回旧版时，「全网」会当成找维基，不会变成关掉
    await this.#save('settings.json', JSON.stringify({ pictures: source === 'off' ? false : source === 'web' ? 'web' : true }))
  }

  /** `see`：要让学习者在图里看见什么，切题的排前面。 */
  async search(query: string, see = ''): Promise<Found[]> {
    if (!this.on) throw new PictureError('off')
    return this.#once(`wiki ${query.toLowerCase()}`, async () => (await this.#wiki.search(query, see)).slice(0, RESULTS))
  }

  /**
   * 按学习者选的方式找图。`forceWeb`：导师看过维基的结果后，明确想再搜一次全网。
   * 选了「全网」时，维基没有合适的、连不上或问得太快，都直接用 DeepSeek 搜；
   * 维基连不上以后先记住一会儿，下次不再等它超时。选「维基百科」时不会自动花钱。
   */
  async searchFor(query: string, see: string, lesson: string, forceWeb = false): Promise<{ readonly found: Found[]; readonly via: 'wiki' | 'web' }> {
    if (this.#source === 'off') throw new PictureError('off')
    if (forceWeb) return { found: await this.searchWeb(query, lesson), via: 'web' }
    if (this.#source !== 'web') return { found: await this.search(query, see), via: 'wiki' }
    if (this.#now() >= this.#wikiDownUntil) {
      try {
        const found = await this.search(query, see)
        if (found.length > 0) {
          this.#wikiDownUntil = 0
          return { found, via: 'wiki' }
        }
      } catch (error) {
        if (!(error instanceof PictureError)) throw error
        if (error.code !== 'unreachable' && error.code !== 'busy') throw error
        if (error.code === 'unreachable') this.#wikiDownUntil = this.#now() + WIKI_DOWN_MS
      }
    }
    return { found: await this.searchWeb(query, lesson), via: 'web' }
  }

  /** 这节课还能花钱搜几次。 */
  left(lesson: string): number { return this.#source === 'web' ? Math.max(0, PAID_PER_LESSON - (this.#spent[lesson] ?? 0)) : 0 }
  /** 用 DeepSeek 搜全网，从他的账户扣一次钱。 */
  async searchWeb(query: string, lesson: string): Promise<Found[]> {
    if (this.#source !== 'web' || !this.#deepseek) throw new PictureError('off')
    return this.#once(`web ${query.toLowerCase()}`, async () => {
      if (this.left(lesson) === 0) throw new PictureError('spent')
      let hits: ImageHit[]
      try { hits = await this.#deepseek!.images(query, AbortSignal.timeout(LOAD_MS * 2)) } catch (error) {
        const code = error instanceof DeepSeekError ? error.code : 'failed'
        throw new PictureError(code === 'no-key' || code === 'no-balance' || code === 'busy' ? code : 'unreachable')
      }
      // 没搜到东西不收钱
      if (hits.length > 0) await this.#pay(lesson)
      const fit = hits.filter(({ page, title, about }) => !isStock(page) && !unfit(`${title} ${about}`)).slice(0, TRIED)
      const got = await Promise.all(fit.map((hit) => this.#fetched(hit)))
      return got.flatMap((one) => one ?? []).slice(0, RESULTS)
    })
  }

  /** 给导师看的那一份：小一点，挑的时候够看清。 */
  async glance(pick: string): Promise<Buffer | undefined> {
    const held = this.#held.get(pick) ?? this.#glances.get(pick)
    const found = this.#found.get(pick)
    if (held || !found) return held
    try { const bytes = await this.#load(glanceOf(found.url)); keepLast(this.#glances, pick, bytes); return bytes } catch { return undefined }
  }

  /** 把挑中的都拿到手。返回没拿到的和原因，写给导师看。 */
  async keep(picks: readonly string[]): Promise<Map<string, string>> {
    const missing = new Map<string, string>()
    await Promise.all([...new Set(picks)].map(async (pick) => {
      if (await this.read(pick)) return
      const found = this.#found.get(pick)
      if (!found) { missing.set(pick, `picture "${pick}" is unknown; use a pick from the latest whiteboard_pictures result, or draw instead`); return }
      try { await this.#download(found) } catch { missing.set(pick, `picture "${pick}" could not be downloaded; pick another one or draw instead`) }
    }))
    return missing
  }

  async read(pick: string): Promise<Picture | undefined> { return PICK.test(pick) ? this.#read<Picture>(join('pictures', `${pick}.json`)) : undefined }

  async #once(key: string, find: () => Promise<Found[]>): Promise<Found[]> {
    for (const [old, { at }] of this.#asked) if (this.#now() - at > KEEP_MS) this.#asked.delete(old)
    const had = this.#asked.get(key)
    if (had) return had.found
    const found = await find()
    for (const one of found) this.#found.set(one.pick, one)
    this.#asked.set(key, { at: this.#now(), found })
    return found
  }
  async #pay(lesson: string): Promise<void> {
    const rest = Object.entries(this.#spent).filter(([key]) => key !== lesson).slice(-60)
    this.#spent = { ...Object.fromEntries(rest), [lesson]: (this.#spent[lesson] ?? 0) + 1 }
    await this.#save('pictures-paid.json', JSON.stringify(this.#spent)).catch(() => undefined)
  }

  /** 全网的图不知道有多大、打不打得开，先拿到手再给导师挑。 */
  async #fetched({ urls, page, site, title, about }: ImageHit): Promise<Found | undefined> {
    for (const url of urls) {
      const bytes = await this.#bytes(url, MAX_BYTES).catch(() => undefined)
      const size = bytes && sizeOf(bytes)
      if (!bytes || !size) continue
      const { width, height } = size
      if (width < 320 || height < 180 || width > 9999 || height > 9999 || height > width * 3 || width > height * 5) continue
      const pick = `p${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}-${width}x${height}`
      keepLast(this.#held, pick, bytes)
      return { pick, url, title: plain(title, 100) || site, about: plain(about, 420), by: '', license: '', page, site: plain(site, 40) }
    }
    return undefined
  }

  #load(url: string): Promise<Buffer> {
    const lane = this.#turn++ % this.#lanes.length
    const job = this.#lanes[lane]!.then(() => this.#fetch(url))
    this.#lanes[lane] = job.catch(() => undefined)
    return job
  }
  async #fetch(url: string, tries = 3): Promise<Buffer> {
    if (!ours(url)) throw new Error('refused')
    const reply = await this.#send(url, { headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(LOAD_MS) })
    const told = Number(reply.headers.get('retry-after') ?? 1) || 1
    if ((reply.status === 429 || reply.status === 503) && tries > 0 && told <= 5) { await this.#wait(told * 1000); return this.#fetch(url, tries - 1) }
    if (!reply.ok || Number(reply.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('refused')
    const bytes = Buffer.from(await reply.arrayBuffer())
    if (bytes.length > MAX_BYTES) throw new Error('refused')
    return bytes
  }
  async #download({ pick, url, title, by, license, page, site }: Found): Promise<void> {
    // 动图的大图常常超过 3 MB，拿小一号的；看过的那份就在手里
    const bytes = this.#held.get(pick) ?? await this.#load(url).catch((error: unknown) => { const seen = this.#glances.get(pick); if (seen) return seen; if (glanceOf(url) === url) throw error; return this.#load(glanceOf(url)) })
    const type = typeOf(bytes)
    if (!type) throw new Error('not a picture')
    const picture: Picture = { title, by, license, page, ...(site ? { site } : {}), src: `data:${type};base64,${bytes.toString('base64')}` }
    await this.#save(join('pictures', `${pick}.json`), JSON.stringify(picture))
  }

  async #read<T>(name: string): Promise<T | undefined> { try { return JSON.parse(await readFile(join(this.#dir, name), 'utf8')) as T } catch { return undefined } }
  async #save(name: string, text: string): Promise<void> {
    const file = join(this.#dir, name)
    await mkdir(join(file, '..'), { recursive: true, mode: 0o700 })
    await writeFile(`${file}.part`, text, { mode: 0o600 })
    await rename(`${file}.part`, file)
  }
}

/** 随插件打开：全网那一种，用学习者自己在 DSH 里登录的 DeepSeek。 */
export const openPictures = (ctx: Context): Promise<Pictures> => new Pictures({ deepseek: hostDeepSeek(ctx) }).open()
