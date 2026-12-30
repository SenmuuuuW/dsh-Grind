/** 复用 DSH-Grind 原来的书库/PDF/Office/照片解析与扫描页识别（OCR）管线。 */
import { ADVANCED_MATERIAL_MAX_CHARS, AdvancedError } from '../../model/advanced.js'
import type { BookSide } from '../book/mount.js'

export interface ShelfBookInfo {
  readonly id: string
  readonly name: string
  readonly kind: string
  readonly pages: number
  readonly scanTodo: readonly number[]
  readonly blank: number
  readonly addedAt: string
}

export interface BookTextInfo {
  readonly pages: number
  readonly readPages: number
  readonly unreadablePages: readonly number[]
  readonly truncated: boolean
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms) })

export async function shelfBooks(shelf: BookSide | undefined): Promise<ShelfBookInfo[]> {
  if (!shelf) return []
  const list = await shelf.books.list()
  return list.slice(0, 80).map((book) => ({
    id: book.id, name: book.name, kind: book.kind, pages: book.pages,
    scanTodo: book.scan?.todo ?? [], blank: book.blank.length, addedAt: book.addedAt,
  }))
}

export async function extractBookText(shelf: BookSide | undefined, bookId: string, ocr: boolean, signal?: AbortSignal): Promise<{
  readonly id: string
  readonly name: string
  readonly text: string
  readonly info: BookTextInfo
}> {
  if (!shelf) throw new AdvancedError('book-unavailable', '原有书库服务不可用，暂时无法读取 PDF/Word/PPT/照片；仍可粘贴文本。', 503)
  let book = await shelf.books.get(bookId)
  if (!book) throw new AdvancedError('not-found', '找不到这份资料，可能已被删除。', 404)

  const todo = [...(book.scan?.todo ?? [])]
  if (ocr && todo.length > 0) {
    const ways = await shelf.scans.ways()
    const reader = ways.chosen?.sees ? ways.chosen : ways.others[0]
    if (!reader && !ways.mac) throw new AdvancedError('ocr-unavailable', '当前没有可用的图像识别模型：请在 DSH 里选择能看图的模型（或使用支持 Mac 系统识字的电脑）后再试。', 503)
    // 只有用户在确认卡里同意后才走到这里：用学习者自己的模型额度（或 Mac 系统识字）识别未读页。
    const by = reader ?? 'mac'
    await shelf.scans.start(book.id, by, Math.min(...todo), Math.max(...todo))
    const until = Date.now() + 180_000
    let done = false
    while (Date.now() < until) {
      await sleep(1200)
      if (signal?.aborted) {
        await shelf.scans.halt(bookId)
        throw new AdvancedError('cancelled', '已取消未读页识别；已经识别好的页会保留在书库里。', 499)
      }
      const state = await shelf.scans.look(book.id)
      if (state?.now?.trouble !== undefined) throw new AdvancedError('ocr-failed', `未读页识别失败（${state.now.trouble}）；可以稍后重试或改用粘贴文本。`, 502)
      const left = (state?.book.scan?.todo ?? []).filter((no) => todo.includes(no))
      if (left.length === 0) { done = true; break }
    }
    if (!done) throw new AdvancedError('ocr-timeout', '未读页识别超时，已识别的页会保留在书库里。可以稍后重新点击识别未读页。', 504)
    book = await shelf.books.get(bookId) ?? book
  }

  let text = ''
  let readPages = 0
  let truncated = false
  const unreadablePages: number[] = []
  for (let no = 1; no <= book.pages; no += 1) {
    if (signal?.aborted) throw new AdvancedError('cancelled', '已取消资料导入；设计内容保持不变。', 499)
    const page = await shelf.books.page(book.id, no)
    const pageText = page ? page.lines.map((line) => line.runs.map((run) => run[2]).join(' ')).join('\n').trim() : ''
    if (pageText === '') { unreadablePages.push(no); continue }
    const piece = `\n\n[第 ${no} 页]\n${pageText}`
    if (text.length + piece.length > ADVANCED_MATERIAL_MAX_CHARS) { truncated = true; break }
    text += piece
    readPages += 1
  }
  if (text.trim() === '') {
    const hasTodo = (book.scan?.todo.length ?? 0) > 0
    throw new AdvancedError('book-empty', hasTodo
      ? '这份资料没有可提取的文字（像是扫描件或照片）。请先在资料列表里点“识别未读页并导入”，确认后再用模型识别。'
      : '这份资料没有可提取的文字，请检查文件是否清晰或改用粘贴文本。', 422)
  }
  return { id: book.id, name: book.name, text: text.trim(), info: { pages: book.pages, readPages, unreadablePages, truncated } }
}
