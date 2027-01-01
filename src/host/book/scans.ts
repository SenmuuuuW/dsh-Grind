/**
 * 照着图认字：扫描的页、拍的照片。请谁认、认哪几页，都是学习者点了头才开始。
 *
 * - 平常请他在 DSH 里选的模型看图（`seer.ts`），哪种电脑都一样。模型给字，字印在哪由程序在图上量。
 * - 模型用不了时，Mac 上还能用系统自带的（`eyes.ts`）。
 * - 认完一页存一页。学习者走开了就停下，回来接着认，不背着他花额度。出了岔子也停下，说清楚是什么，认好的都在。
 */
import { alignLines } from '../../model/book/align.js'
import { inkRows } from '../../model/book/ink.js'
import type { Book, ReadBy, Reader, Reading, ReadTrouble, ReadWays, Span } from '../../model/book/types.js'
import type { Eyes } from './eyes.js'
import { readHand } from './hand.js'
import { grayOf, turnedPng } from './png.js'
import { scannedLines, tidy } from './scan.js'
import { ReadError } from './seer.js'
import type { Seer } from './seer.js'
import type { Books, ReadPage } from './shelf.js'

/** 模型一次看几页。 */
const AT_ONCE = 3
/** Mac 一批认几页，画页也一批画这么多。 */
const BATCH = 6
/** 界面这么久没来问，就当学习者走开了。窗口被挡住时，浏览器一分钟才让它问一次。 */
const WAITED_MS = 75_000
const MAC = 'Mac'

interface Job { readonly by: ReadBy; readonly wanted: readonly number[]; readonly halt: AbortController; asked: number; busy: boolean; trouble?: ReadTrouble | undefined }

export class Scans {
  readonly #jobs = new Map<string, Job>()

  constructor(private readonly books: Books, private readonly seer: Seer, private readonly eyes: Eyes, private readonly draws: () => boolean) {}

  /** 学习者自己手写的一张，抄成文字给他核对。 */
  hand(by: ReadBy, png: Uint8Array, signal: AbortSignal): Promise<string[]> { return readHand(this.seer, this.eyes, by, png, signal) }
  async ways(): Promise<ReadWays> { return { ...await this.seer.choices(), draws: this.draws(), mac: this.eyes.ready() } }

  /** 学习者点了头：请 `by` 认第 `from` 张到第 `to` 张里还没认的。 */
  async start(id: string, by: ReadBy, from: number, to: number, picks?: readonly Span[]): Promise<{ readonly book: Book; readonly now?: Reading | undefined } | undefined> {
    const book = await this.books.get(id)
    const wanted = book?.scan?.todo.filter((no) => no >= from && no <= to && (!picks || picks.some(([a, b]) => no >= a && no <= b))) ?? []
    const job = this.#jobs.get(id)
    if (book && wanted.length > 0 && (!job || job.trouble !== undefined)) this.#jobs.set(id, { by, wanted, halt: new AbortController(), asked: 0, busy: false })
    return this.look(id)
  }
  /** 界面来问认到哪了。问着才认，没人问就停。 */
  async look(id: string): Promise<{ readonly book: Book; readonly now?: Reading | undefined } | undefined> {
    const job = this.#jobs.get(id)
    // 出了岔子，也等手上那几页收拾好了才说。先记下来再去看书：一个字都没认出来的，这时已经收走了
    const trouble = job?.busy ? undefined : job?.trouble
    const book = await this.books.get(id)
    if (!book || !job) return book && { book }
    job.asked = Date.now()
    if (!job.busy && job.trouble === undefined) { job.busy = true; void this.#run(id, job) }
    const todo = new Set(book.scan?.todo)
    return { book, now: { done: job.wanted.filter((no) => !todo.has(no)).length, of: job.wanted.length, by: job.by === 'mac' ? MAC : job.by.name, ...(trouble === undefined ? {} : { trouble }) } }
  }
  /** 先停在这。认好的留着，正在认的那几页不要了。 */
  async halt(id: string): Promise<void> {
    const job = this.#jobs.get(id)
    if (!job) return
    this.#jobs.delete(id)
    job.halt.abort()
    await this.books.settle(id)
  }

  async #run(id: string, job: Job): Promise<void> {
    const todo = new Set((await this.books.get(id))?.scan?.todo)
    const left = job.wanted.filter((no) => todo.has(no))
    const going = (): boolean => !job.halt.signal.aborted && job.trouble === undefined && Date.now() - job.asked <= WAITED_MS
    try { await (job.by === 'mac' ? this.#mac(id, left, going) : this.#model(id, job, job.by, left, going)) } catch (error) { job.trouble = error instanceof ReadError ? error.code : 'failed' }
    if (job.halt.signal.aborted) return
    const faint = await this.books.settle(id).catch(() => undefined)
    job.trouble ??= faint
    const rest = (await this.books.get(id))?.scan?.todo ?? []
    // 没认完、也没出岔子，是学习者走开了：留着，他回来接着认
    if (job.trouble === undefined && !rest.some((no) => job.wanted.includes(no))) this.#jobs.delete(id)
    job.busy = false
  }

  async #mac(id: string, left: readonly number[], going: () => boolean): Promise<void> {
    for (let at = 0; at < left.length && going(); at += BATCH) {
      const now = left.slice(at, at + BATCH)
      // 这一批认不了，就当这几页没有字，不来回重试
      const seen = await this.eyes.read(this.books.fileOf(id), now).catch(() => new Map() as Awaited<ReturnType<Eyes['read']>>)
      await this.books.learn(id, new Map(now.map((no) => [no, { lines: scannedLines(seen.get(no) ?? []) }])), MAC)
    }
  }

  async #model(id: string, job: Job, by: Reader, left: readonly number[], going: () => boolean): Promise<void> {
    const book = await this.books.get(id)
    if (!book) return
    let next = 0
    const one = async (): Promise<void> => {
      while (next < left.length && going()) {
        const at = next
        next += 1
        if (at % BATCH === 0) void this.books.draw(id, left.slice(at, at + BATCH))
        try { await this.books.learn(id, new Map([[left[at]!, await this.#page(id, book, left[at]!, by, job.halt.signal, at === 0)]]), by.name) } catch (error) { job.trouble ??= error instanceof ReadError ? error.code : 'failed'; return }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, one))
  }
  async #page(id: string, { name, pages }: Book, no: number, by: Reader, signal: AbortSignal, first: boolean): Promise<ReadPage> {
    let png: Uint8Array | undefined = await this.books.picture(id, no) ?? await this.books.picture(id, no)
    // 头一张就画不出来，是整份都画不了；中间有一张画不出来，当它没有字，别卡在这
    if (!png) { if (first) throw new ReadError('no-picture'); return { lines: [] } }
    const asked = { no, of: pages, name }
    let seen = await this.seer.read(by, png, asked, signal)
    const { turn } = seen
    const turned = turn === 0 ? undefined : turnedPng(png, turn)
    // 横着拍的：转正了再请它抄一遍
    if (turned) { png = turned; seen = await this.seer.read(by, turned, asked, signal) }
    const gray = grayOf(png)
    const { lines } = alignLines(seen.lines.map(tidy), gray ? inkRows(gray) : [])
    return { lines, ...(turned && turn !== 0 ? { turn, png: turned } : {}) }
  }
}
