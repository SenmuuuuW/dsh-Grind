/** 把往年卷子接到课里：开课时一张张编好号；导师指出漏认的题，照它说的开头几个字去卷子上找，找得到才算。 */
import { keyOf, MAX_PAPERS, questionOf } from '../../model/book/exam.js'
import type { CourseExam, ExamPaper, ExamQuestion, FoundPaper } from '../../model/book/exam.js'
import { findChars, lineText } from '../../model/book/find.js'
import { shortName } from '../../model/book/types.js'
import type { BookPage, PageLine } from '../../model/book/types.js'
import type { Books } from './shelf.js'

/** 开课时带来的几份卷子。有一份找不到就是 undefined。 */
export async function broughtExam(books: Books, ids: readonly string[]): Promise<CourseExam | undefined> {
  const files: CourseExam['files'] = []
  const papers: ExamPaper[] = []
  for (const id of new Set(ids)) {
    const [book, found] = [await books.get(id), await books.exam(id)]
    if (!book || !found) return undefined
    files.push({ id, name: book.name, kind: book.kind, pages: book.pages })
    // 一份文件里只有一张，就用文件名；装订着好几张的，用每张自己的标题
    const own: readonly FoundPaper[] = found.papers.length > 0 ? found.papers : [{ from: 1, to: book.pages, questions: [] }]
    for (const { name, from, to, questions } of own.slice(0, MAX_PAPERS - papers.length)) {
      const key = keyOf(papers.length)
      papers.push({ key, book: id, name: (own.length > 1 && name) || shortName(book.name, 40, 40), from, to, questions: questions.map((one, i) => ({ id: `${key}${i + 1}`, ...one })) })
    }
  }
  return { files, papers }
}

export interface Missed { readonly book: string; readonly sheet: number; readonly starts: string; readonly topic: string }
/** 照导师说的把漏认的题补上，前一题的边也跟着让开。已有的题编号不变。找不到的写清楚是哪一条。 */
export async function withMissed(books: Books, exam: CourseExam, missed: readonly Missed[]): Promise<{ readonly exam: CourseExam; readonly placed: readonly { readonly id: string; readonly topic: string }[]; readonly issues: readonly string[] }> {
  const issues: string[] = []
  const placed: { id: string; topic: string }[] = []
  let papers = exam.papers
  for (const id of new Set(missed.map(({ book }) => book))) {
    const own = missed.filter(({ book }) => book === id)
    if (!exam.files.some((file) => file.id === id)) { issues.push(`"missed": no past paper "${id}"`); continue }
    const spots: { at: [number, number]; topic: string }[] = []
    for (const { sheet, starts, topic } of own) {
      const page = await books.page(id, sheet)
      const line = page && findChars(page, starts)?.[0]?.line
      if (line === undefined) issues.push(`"missed": ${JSON.stringify(starts)} is not on sheet ${sheet} of ${id}; copy the first words of the question exactly`)
      else spots.push({ at: [sheet, line], topic })
    }
    const before = papers.filter((paper) => paper.book === id)
    // 以前补过的也要一起算上
    const added = before.flatMap(({ questions }) => questions.filter(({ by }) => by === 'tutor').map(({ at }) => at))
    const found = await books.exam(id, [...added, ...spots.map(({ at }) => at)])
    if (!found) { issues.push(`"missed": ${id} is no longer on this computer`); continue }
    papers = papers.map((paper) => {
      if (paper.book !== id) return paper
      const now = found.papers.length === before.length ? found.papers[before.indexOf(paper)] : found.papers.find(({ from }) => from === paper.from)
      if (!now) return paper
      let last = Math.max(0, ...paper.questions.map((one) => Number(one.id.slice(1))))
      return { ...paper, questions: now.questions.map((one): ExamQuestion => paper.questions.find(({ at }) => at.join() === one.at.join()) ? { ...one, id: paper.questions.find(({ at }) => at.join() === one.at.join())!.id, ...(added.some((at) => at.join() === one.at.join()) ? { by: 'tutor' as const } : {}) } : { ...one, id: `${paper.key}${(last += 1)}`, by: 'tutor' }) }
    })
    for (const { at, topic } of spots) {
      const question = papers.flatMap(({ book, questions }) => (book === id ? questions : [])).find((one) => one.at.join() === at.join())
      if (question) placed.push({ id: question.id, topic })
      else issues.push(`"missed": sheet ${at[0]} of ${id} is not inside any paper; it may be the answers`)
    }
  }
  return { exam: { ...exam, papers }, placed, issues }
}

/** 给导师看的一页卷子：每题开头写上它的编号。 */
export function numbered(exam: CourseExam, book: string, no: number, { lines }: BookPage): string {
  const ids = new Map(exam.papers.flatMap((paper) => (paper.book === book ? paper.questions : [])).filter(({ at }) => at[0] === no).map(({ id, at }) => [at[1], id]))
  return lines.map(({ runs }, i) => `${ids.has(i) ? `[${ids.get(i)}] ` : ''}${lineText({ runs })}`).join('\n')
}

/** 一题印着的字，一块一块的。白板上要圈的话，得在这几块里。 */
export async function linesOn(books: Books, exam: CourseExam, id: string): Promise<{ lines: PageLine[] }[] | string> {
  const found = questionOf(exam, id)
  if (!found) return `no question "${id}" in the past papers`
  const out: { lines: PageLine[] }[] = []
  for (const { page, x, y, w, h, low } of found.question.cuts) {
    const own = await books.page(found.paper.book, page)
    if (!own) return `the paper with "${id}" is no longer on this computer; draw instead`
    out.push({ lines: own.lines.filter((line) => { const [middle, runs] = [line.y + line.h / 2, line.runs]; const at = Math.min(...runs.map(([left]) => left)); return middle >= y && middle <= (low ?? y + h) && at >= x - 0.01 && at <= x + w }) })
  }
  return out
}
