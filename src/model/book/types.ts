/**
 * 学习者放进来的教材和资料：一本书有几页、目录是什么、每页有哪些字、印的页码是多少。
 *
 * - 页数一律数「第几张」，从 1 数起；书上印的页码往往差几张（封面、目录不算），差多少记在 `shift` 里，只在显示时换算。
 * - 字的位置按这一页宽高的几分之几记，图放大缩小都对得上。
 * - 两边都用，不带 zod。
 */
import type { Locale } from '../lecture/types.js'
import type { ArticlePart, FoundArticle } from './article.js'
import type { FoundExam } from './exam.js'
import { bareName } from './formats.js'

/** `photos`：几张照片拼成的一份。`web`：网上的一门课。`text`：Markdown、txt。后两种只有字，画不出一页的样子。 */
export type BookKind = 'pdf' | 'word' | 'slides' | 'photos' | 'web' | 'text'
export const onlyWords = (kind: BookKind): boolean => kind === 'web' || kind === 'text'
/** 网页从哪来。`by`：免费直接读的，还是花了钱请 DeepSeek 读的。 */
export interface Source { url: string; by: 'direct' | 'deepseek'; /** 一共读了几个网页。 */ from: number }
export const BOOK_ID = /^b[0-9a-f]{10}$/
/** 一门课最多带几份，课本和卷子加起来算。有的教材一章一个文件，所以给得宽一些。 */
export const MAX_BOOKS = 24
// 页码仍校验为安全整数。文件大小由宿主配置决定。
export const MAX_PAGES = Number.MAX_SAFE_INTEGER

/** 目录里的一条。`to` 是讲到第几张为止。 */
export interface Chapter { title: string; level: 1 | 2; from: number; to: number }
export type Span = [from: number, to: number]

export interface Book {
  v: 1
  id: string
  name: string
  kind: BookKind
  pages: number
  /** 第几张减去印的页码。认不出来就没有。 */
  shift?: number | undefined
  chapters: Chapter[]
  /** 这几张上没有能读的字，多半整张是图片。 */
  blank: number[]
  /** 第一页的高是宽的几倍，图还没画好时先照它留地方。 */
  tall: number
  /** 照题号认出来的题。太厚的不认；像往年卷子的，主页上先替学习者归到卷子里。 */
  exam?: FoundExam | undefined
  /** 拆开的论文：叫什么，图、表、公式各在哪。像论文的，主页上先替学习者归到论文里。以前存的没有这一项。 */
  article?: FoundArticle | undefined
  /** 是图、没有字的那几张：一共哪几张，还有哪几张没认字，请谁认的。全认完了 `todo` 是空的。 */
  scan?: { all: number[]; todo: number[]; by?: string | undefined } | undefined
  /** 边读边用的 PDF。done 之前的正文已经连续保存，后面还可以按页点读。旧书没有这一项。 */
  index?: {
    /** done 是从第一页连续读过的页数。挑着读时另外记选了哪些、上次读到哪页。 */
    done: number; preview: number; state: 'reading' | 'paused' | 'ready' | 'stopped' | 'selected'
    picks?: Span[] | undefined; through?: number | undefined
  } | undefined
  /** 网页才有。 */
  source?: Source | undefined
  addedAt: string
}
/** 一门课带着的一份资料，和学习者勾的范围。书后来删掉了，课里的页码也还说得清。 */
export interface CourseBook extends Pick<Book, 'id' | 'name' | 'kind' | 'pages' | 'shift' | 'chapters'> {
  picks: Span[]
  source?: Source | undefined
  /** 这一份是论文，照论文的讲法讲。没有这一项的就是教材。 */
  article?: { title?: string | undefined; parts: ArticlePart[] } | undefined
}
/** 一节课照着哪一份的哪几张讲。 */
/** 学习者带来的一份是什么：教材资料、往年卷子、论文。程序先猜，他说了算。 */
export type PaperRole = 'book' | 'exam' | 'article'
export interface LessonPages { book: string; from: number; to: number }

/** 一行字。`runs` 是从左到右的几截：从哪开始、多宽、写着什么。`loose`：照着图认出来的，不知道印在哪，位置是随便放的，不能拿来剪题、划线。 */
export interface PageLine { y: number; h: number; runs: [x: number, w: number, text: string][]; loose?: true | undefined }
/** 一页。`w`、`h` 是原来的大小，只用来算比例。 */
export interface BookPage { w: number; h: number; lines: PageLine[]; /** 原来是歪着放的，画出来要顺时针转这么多才正。`w`、`h` 是转正以后的。 */ turn?: 90 | 180 | 270 | undefined }

/** 请谁认字：学习者的哪一个模型。`name` 给他看。`mac` 是这台 Mac 自带的。 */
export interface Reader { readonly provider: string; readonly model: string; readonly name: string }
export type ReadBy = Reader | 'mac'
/** 眼下能请谁认。 */
export interface ReadWays {
  /** 学习者在 DSH 里选的那个，和它看不看得了图。 */
  readonly chosen?: (Reader & { readonly sees: boolean }) | undefined
  /** 选的那个看不了图时，还有哪几个能看。 */
  readonly others: readonly Reader[]
  /** 这个 DSH 画不画得出页面。画不出来，就没有图发给模型。 */
  readonly draws: boolean
  /** 这台 Mac 自带的认字能不能用。 */
  readonly mac: boolean
}
export type ReadTrouble = 'no-key' | 'no-balance' | 'busy' | 'cannot-see' | 'no-picture' | 'faint' | 'failed'
/** 正在认，或者停下来了（`trouble` 说为什么）。 */
export interface Reading { readonly done: number; readonly of: number; readonly by: string; readonly trouble?: ReadTrouble | undefined }
/** 大多数页都没有字，就算扫描的。 */
export const SCANNED = 0.8
/** 扫描的，一页都还没认：先认几页，才谈得上学。 */
export const unreadYet = ({ scan, blank, pages }: Pick<Book, 'scan' | 'blank' | 'pages'>): boolean => scan !== undefined && scan.todo.length === scan.all.length && blank.length >= pages * SCANNED

export const lineText = ({ runs }: PageLine): string => runs.map(([, , text]) => text).join('')

type Numbered = Pick<Book, 'kind' | 'shift'>
/** 书上印的页码。前面几张没有印，就没有。 */
export function printedOf({ shift }: Numbered, page: number): number | undefined {
  return shift !== undefined && page > shift ? page - shift : undefined
}
/** 「第 5 页」「PDF 第 7 页」「第 7 张」：说的都是学习者翻得到的那个数。印的页码认不出来时，说清是文件里的第几页。 */
export function pageName(book: Numbered, from: number, to = from, locale: Locale = 'zh'): string {
  const [a, b] = [printedOf(book, from), printedOf(book, to)]
  const printed = a !== undefined && b !== undefined
  const range = printed ? (a === b ? `${a}` : `${a}–${b}`) : from === to ? `${from}` : `${from}–${to}`
  const file = !printed && book.kind === 'pdf' ? 'PDF ' : ''
  if (onlyWords(book.kind)) return locale === 'zh' ? `第 ${range} 段` : `part ${range}`
  if (locale === 'zh') return `${file}第 ${range} ${(book.kind === 'slides' && !printed) || book.kind === 'photos' ? '张' : '页'}`
  return book.kind === 'photos' ? `photo ${range}` : book.kind === 'slides' && !printed ? `slide ${range}` : `${file}p. ${range}`
}
/** 这一份叫什么。论文写它印在上面的题目，文件名常常只是一串数字。 */
export const nameOfBook = ({ name, article }: { readonly name: string; readonly article?: { readonly title?: string | undefined } | undefined }): string => article?.title ?? name
/** 文件名里拿点和下划线当空格用的，换回空格：「The.Princeton.Companion」。本来就有空格的不动，「3.5」「node.js」里的点也不动。 */
function spaced(name: string): string {
  const plain = name.replace(/_+/g, ' ')
  return !/\s/.test(plain) && (plain.match(/(?<=\p{L})\.(?=\p{L})/gu) ?? []).length > 1 ? plain.replace(/\.+(?=[\p{L}\d])/gu, ' ') : plain
}
/** 汉字算一格，字母、数字和空格算半格。 */
const cells = (text: string): number => Array.from(text).reduce((sum, ch) => sum + (/[\u2e80-\uffef]/.test(ch) ? 1 : 0.5), 0)
/** 书名去掉后缀，太长就截短：最多 `most` 个汉字那么宽，不从一个英文词的中间切开。`letters`：要存进白板和卷子的，另外管住一共几个字。 */
export function shortName(name: string, most = 24, letters = most * 2): string {
  const plain = spaced(bareName(name)).trim() || name
  if (cells(plain) <= most && plain.length <= letters) return plain
  let kept = ''
  for (const ch of plain) { if (cells(kept + ch) > most - 1 || kept.length + ch.length > letters - 1) break; kept += ch }
  const word = /^(.*[^\p{L}\d'’-])[\p{Script=Latin}\d'’-]+$/u.exec(kept)?.[1]
  // 正好切在词尾就不用往回退；只有一个长词的，退回去就没剩什么了
  const whole = word !== undefined && /^[\p{Script=Latin}\d'’-]/u.test(plain.slice(kept.length)) && cells(word) > cells(kept) * 0.4 ? word : kept
  return `${whole.replace(/[\s\-–—:：,，、]+$/u, '')}…`
}

/** 挨着的、重叠的并成一段，按先后排好。 */
export function mergeSpans(spans: readonly Readonly<Span>[]): Span[] {
  const out: Span[] = []
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const last = out.at(-1)
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to)
    else out.push([from, to])
  }
  return out
}
export const countPages = (spans: readonly Readonly<Span>[]): number => mergeSpans(spans).reduce((sum, [from, to]) => sum + to - from + 1, 0)
export const within = (spans: readonly Readonly<Span>[], from: number, to = from): boolean => mergeSpans(spans).some(([a, b]) => from >= a && to <= b)
