/**
 * 一门课存成一个文件发给别人，别人放进来就有同样的课。
 *
 * - 写进去的只有路线：课名、单元、每一节的标题、目标、要点、时长、第几天，和照着哪份资料的第几页。
 * - 不写进去：学习者的回答、错题、进度、聊天、讲法、本机的路径，还有书和卷子的文件。
 * - 书由收到的人放自己的那一份。编号由文件内容算，同一个文件直接认得出；不是同一个文件的，拿目录对页码，对不上就不用。
 * - 两边都用，不带 zod；格式的校验在 `schema.ts`。
 */
import type { Book, BookKind, Chapter, CourseBook, Span } from '../book/types.js'
import type { Locale } from '../lecture/types.js'
import type { Course, CourseKind, PlanLesson } from './types.js'

export const SHARED_FORMAT = 'dsh-grind-course'
export const SHARED_VERSION = 1

/** 这门课照着的一份资料：叫什么、有哪些章节、用了哪几页。没有正文。 */
export interface SharedBook {
  id: string; name: string; kind: BookKind; pages: number; shift?: number | undefined
  chapters: Chapter[]; picks: Span[]
  /** 这一份是论文。 */
  article?: true | undefined
  /** 网上的课才有。 */
  url?: string | undefined
}
/** `pages.book` 是 `books` 里的第几份，从 0 数起。 */
export interface SharedLesson extends Omit<PlanLesson, 'id' | 'pages' | 'exam'> { pages?: { book: number; from: number; to: number } | undefined }
export interface SharedCourse {
  format: typeof SHARED_FORMAT; v: typeof SHARED_VERSION
  topic: string; kind: CourseKind; locale: Locale
  lessons: SharedLesson[]
  books?: SharedBook[] | undefined
}

/** 收到的人还没放进来的一份资料，和哪几节要用它。 */
export interface Lack extends SharedBook { lessons: { id: string; from: number; to: number }[] }
/** 这门课是别人排的。`lacks` 是还缺的资料。 */
export interface FromOther { at: string; lacks: Lack[] }

const lessonOf = ({ kind, title, en, ask, goal, points, minutes, day, unit, importance }: Omit<SharedLesson, 'pages'>): Omit<SharedLesson, 'pages'> => ({
  kind, title, ...(en === undefined ? {} : { en }), ...(ask === undefined ? {} : { ask }), goal, points: [...points], minutes, day, ...(unit === undefined ? {} : { unit }), ...(importance === undefined ? {} : { importance }),
})
const bookOf = ({ id, name, kind, pages, shift, chapters, picks, article, source }: CourseBook): SharedBook => ({
  id, name: (article?.title || name).slice(0, 200), kind, pages, ...(shift === undefined ? {} : { shift }), chapters: chapters.map(({ title, level, from, to }) => ({ title: title.slice(0, 200), level, from, to })), picks: picks.map(([from, to]) => [from, to]),
  ...(article ? { article: true as const } : {}), ...(source && /^https?:\/\/\S{1,1990}$/.test(source.url) ? { url: source.url } : {}),
})

/** 别人给的课里还缺的资料，再发给下一个人时也要带上，不然页码就断在这里。 */
function booksOf({ books = [], fromOther }: Pick<Course, 'books' | 'fromOther'>): SharedBook[] {
  return [...books.map(bookOf), ...(fromOther?.lacks ?? []).map(({ lessons: _, ...book }) => book)]
}

/** `topic`：学习者给这门课改过名字的，用改过的。 */
export function packCourse(course: Pick<Course, 'kind' | 'locale' | 'topic' | 'books' | 'plan' | 'fromOther'>, topic = course.topic): SharedCourse {
  const books = booksOf(course)
  const missing = new Map((course.fromOther?.lacks ?? []).flatMap(({ id, lessons }) => lessons.map((one) => [one.id, { book: id, from: one.from, to: one.to }] as const)))
  return {
    format: SHARED_FORMAT, v: SHARED_VERSION, topic, kind: course.kind, locale: course.locale,
    lessons: (course.plan?.lessons ?? []).map((lesson) => {
      const pages = lesson.pages ?? missing.get(lesson.id)
      const book = pages ? books.findIndex(({ id }) => id === pages.book) : -1
      return { ...lessonOf(lesson), ...(pages && book >= 0 ? { pages: { book, from: pages.from, to: pages.to } } : {}) }
    }),
    ...(books.length > 0 ? { books } : {}),
  }
}

/** 放进来以后的样子：课号重新编，资料先都算缺，认出一份补一份。 */
export function unpackCourse({ topic, kind, locale, lessons, books = [] }: SharedCourse, at: string): Pick<Course, 'topic' | 'kind' | 'locale' | 'lastLesson'> & { lessons: PlanLesson[]; fromOther: FromOther } {
  const used = lessons.map((lesson, i) => ({ id: `l${i + 1}`, pages: lesson.pages }))
  return {
    topic, kind, locale, lastLesson: lessons.length,
    lessons: lessons.map((lesson, i) => ({ id: `l${i + 1}`, ...lessonOf(lesson) })),
    fromOther: { at, lacks: books.map((book, no) => ({ ...book, lessons: used.flatMap(({ id, pages }) => (pages?.book === no ? [{ id, from: pages.from, to: pages.to }] : [])) })) },
  }
}

/* --------------------------------------------------------- 是不是同一本 */

const plain = (title: string): string => title.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
/** 目录里至少对上这么多条，才敢说是同一本。 */
const ENOUGH = 3
const MOST = 0.8

/**
 * 手上这一份和原来那份差几张。同一个文件差 0 张；同一本书、扫描得不一样的，照目录算出差几张；不是同一本就没有。
 * `given`：学习者说「就是这一份」。目录认不出来的，张数一样才信。
 */
export function sheetsApart(was: SharedBook, now: Pick<Book, 'id' | 'pages' | 'chapters'>, given = false): number | undefined {
  if (now.id === was.id) return 0
  const last = Math.max(...was.picks.map(([, to]) => to))
  const first = Math.min(...was.picks.map(([from]) => from))
  const fits = (apart: number): number | undefined => (first + apart >= 1 && last + apart <= now.pages ? apart : undefined)
  // 「习题」「小结」每章都有，同名的不能拿来对
  const once = (chapters: readonly Chapter[]): Map<string, number> => {
    const all = chapters.map(({ title, from }) => [plain(title), from] as const).filter(([title]) => title !== '')
    return new Map(all.filter(([title]) => all.filter(([other]) => other === title).length === 1))
  }
  const [before, after] = [once(was.chapters), once(now.chapters)]
  if (before.size >= ENOUGH && after.size >= ENOUGH) {
    const gaps = [...before].flatMap(([title, from]) => (after.has(title) ? [after.get(title)! - from] : []))
    const counts = new Map<number, number>()
    for (const gap of gaps) counts.set(gap, (counts.get(gap) ?? 0) + 1)
    const [apart, times] = [...counts].sort(([, a], [, b]) => b - a)[0] ?? [0, 0]
    return times >= ENOUGH && times >= before.size * MOST ? fits(apart) : undefined
  }
  return given && now.pages === was.pages ? 0 : undefined
}
export const shifted = (spans: readonly Readonly<Span>[], apart: number): Span[] => spans.map(([from, to]) => [from + apart, to + apart])
