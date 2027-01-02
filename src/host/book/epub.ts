/** EPUB 2/3 只读文字。按 spine 的顺序读，目录给章节起名，不用压缩包里的文件顺序。 */
import { posix } from 'node:path'
import { SaxesParser } from 'saxes'

import { type Row, pageOf, scan, wordsOf } from '../web/page.js'
import { MAX_CHAPTERS, type BookPage, type Chapter } from '../../model/book/types.js'
import { CHAPTER, layOut } from './web-book.js'
import { BookError } from './upload.js'
import { epubArchive } from './zip.js'

/** 只在书内找文件。拒绝外部地址、绝对路径和越过书根的引用。 */
function inside(base: string, href: string): string {
  const path = decodeURIComponent(href.split(/[?#]/, 1)[0]!)
  const key = posix.join(posix.dirname(base), path)
  if (!path || /^(?:\/|[a-z][\w+.-]*:)|[\\\p{Cc}]/iu.test(path) || key === '..' || key.startsWith('../')) throw new BookError('broken')
  return key
}

/** XML 自己只认 5 个名字。有的书在目录里写了网页的 `&nbsp;`，照网页的办法换成字，别为它退掉整本。 */
const plain = (text: string): string => text.replace(/&(?!(?:amp|lt|gt|quot|apos);)[a-z]\w*;/gi,
  (name) => wordsOf(name).replace(/&/g, '&amp;').replace(/</g, '&lt;') || ' ')

function xml(text: string, open: (tag: string, attrs: Record<string, string>, depth: number) => void, words?: (tag: string, text: string) => void, close?: (tag: string, depth: number) => void): void {
  const parser = new SaxesParser({ xmlns: true })
  const stack: string[] = []
  parser.on('opentag', ({ local: tag, attributes }) => {
    const attrs: Record<string, string> = Object.create(null)
    for (const { local, uri, value } of Object.values(attributes)) {
      if (!uri) attrs[local] = value
      else if (uri === 'http://www.idpf.org/2007/ops' && local === 'type') attrs['epub:type'] = value
    }
    if (stack.push(tag) > 128) throw new BookError('heavy')
    open(tag, attrs, stack.length)
  })
  parser.on('closetag', () => { close?.(stack.at(-1)!, stack.length); stack.pop() })
  if (words) {
    const take = (text: string): void => words(stack.at(-1) ?? '', text.replace(/\s+/g, ' '))
    parser.on('text', take); parser.on('cdata', take)
  }
  parser.write(plain(text)).close()
}

function isChapter({ text, level }: Row): boolean {
  const label = CHAPTER.exec(text)
  return !!label && (label[1] !== '节' || !level || level === 1)
}

interface Mark { title: string; parent?: Mark }
type Targets = Map<string, Mark>

/** 书架只分章、节两层。更深的标题保留在节名里，同一处的父子目录只切一次。 */
function contents(base: string, text: string, ncx: boolean): Map<string, Targets> {
  const files = new Map<string, Targets>()
  const path: Mark[] = []
  let active = false, caption = 0, title = '', href = '', count = 0
  const item = ncx ? 'navPoint' : 'li'
  const add = (ref: string, mark = path.at(-1)): void => {
    if (!ref || /^(?:\/|[a-z][\w+.-]*:)/i.test(ref)) return
    if (!mark?.title) return
    if (++count > 10_000) throw new BookError('heavy')
    const file = ref.startsWith('#') ? base : inside(base, ref)
    const id = decodeURIComponent(ref.split('#')[1] ?? '')
    const targets = files.get(file) ?? new Map<string, Mark>()
    const existing = targets.get(id)
    if (!existing || path.includes(existing)) targets.set(id, mark)
    files.set(file, targets)
  }
  xml(text, (tag, attrs, depth) => {
    if (tag === 'navMap' && ncx) active = true
    if (tag === 'nav' && !ncx) {
      const type = attrs['epub:type']
      active = type ? type.split(/\s+/).includes('toc') : !attrs.role || attrs.role === 'doc-toc'
    }
    if (!active) return
    if (tag === item) path.push({ title: '' })
    if (!caption && (ncx ? tag === 'text' : tag === 'a' || tag === 'span')) {
      caption = depth
      href = attrs.href ?? ''
      title = ''
    }
    if (tag === 'content' && ncx) add(attrs.src ?? '')
  }, (_, words) => {
    if (caption) title = (title + words).slice(0, 120)
  }, (tag, depth) => {
    if (!active) return
    if (depth === caption) {
      const mark = path.at(-1) ?? { title: '' }
      mark.title = title.trim()
      const parent = path.at(-2)
      if (parent?.title) {
        mark.parent = parent.parent ?? parent
        if (parent.parent) mark.title = (parent.title + ' / ' + mark.title).slice(-120)
      }
      if (!ncx) add(href, mark)
      caption = 0
    }
    if (tag === item) path.pop()
    if (tag === (ncx ? 'navMap' : 'nav')) { active = false; path.length = 0 }
  })
  return files
}

/** 按正文出现顺序切分。沿用网页扫描器跳过注释、脚本和样式。 */
function boundaries(html: string, targets: Targets): Map<number, Mark> {
  const cuts = new Map<number, Mark>()
  const seen = new Set<string>()
  let pre = -1
  scan(html, () => {}, ({ name, close, attributes }, at) => {
    if (name === 'pre') pre = close ? -1 : at
    if (close || seen.size === targets.size) return
    for (const match of attributes.matchAll(/(?:^|\s)([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      if (match[1] !== 'id' && match[1] !== 'xml:id' && !(name === 'a' && match[1] === 'name')) continue
      const id = wordsOf(match[2] ?? match[3] ?? match[4]!)
      const mark = targets.get(id)
      if (id && mark && !seen.has(id)) { cuts.set(pre < 0 ? at : pre, mark); seen.add(id) }
    }
  }, true)
  return cuts
}

export function epubBook(bytes: Uint8Array, filename: string): { name: string; pages: BookPage[]; chapters: Chapter[] } {
  try {
    const read = epubArchive(bytes)
    if (read('mimetype') !== 'application/epub+zip') throw new BookError('type')
    let root = ''
    xml(read('META-INF/container.xml'), (tag, attrs) => {
      if (tag === 'rootfile' && attrs['full-path'] && !root) root = attrs['full-path']
    })
    if (!root) throw new BookError('broken')
    const files = new Map<string, string | null>()
    const fallback = new Map<string, { id: string; href: string }>()
    const spine: string[] = []
    let nav = '', ncx = '', book = '', author = ''
    xml(read(root), (tag, attrs) => {
      const { id, href, idref } = attrs
      if (tag === 'item' && id && href) {
        if (attrs.properties?.split(/\s+/).includes('nav')) nav = inside(root, href)
        else if (attrs['media-type'] === 'application/x-dtbncx+xml') ncx = inside(root, href)
        if (['application/xhtml+xml', 'text/html'].includes(attrs['media-type'] ?? '')) files.set(id, href)
        else if (attrs.fallback) fallback.set(id, { id: attrs.fallback, href })
        else if (attrs['media-type'] === 'image/svg+xml') files.set(id, null)
      }
      if (tag === 'itemref' && idref && attrs.linear !== 'no') spine.push(idref)
      if (files.size + fallback.size > 10_000 || spine.length > 3000) throw new BookError('heavy')
    }, (tag, text) => {
      if (tag === 'title' && !book) book = text.trim()
      if (tag === 'creator' && !author) author = text.trim()
    })
    const toc = nav || ncx
    const contentsByFile = toc ? contents(toc, read(toc), !nav) : new Map<string, Targets>()
    const pages: BookPage[] = [], chapters: Chapter[] = []
    let rows = 0, previous: Mark | undefined, chapter: Chapter | undefined
    let pending: Row[] = [], current: Mark | undefined
    const flush = (): void => {
      if (!pending.length || !current) return
      const group = current.parent ?? current
      const from = pages.length + 1
      pages.push(...layOut([{ rows: pending }]).pages)
      pending = []
      if (group !== previous || !chapter) {
        chapter = { title: group.title.slice(0, 120), level: 1, from, to: pages.length }
        chapters.push(chapter)
      } else chapter.to = pages.length
      if (current.parent) chapters.push({ title: current.title, level: 2, from, to: pages.length })
      previous = group
      if (chapters.length > MAX_CHAPTERS) throw new BookError('heavy')
    }
    for (const id of spine) {
      let target = id
      const seen = new Set<string>()
      while (fallback.has(target)) {
        if (seen.has(target)) throw new BookError('broken')
        seen.add(target)
        target = fallback.get(target)!.id
      }
      for (const key of seen) fallback.get(key)!.id = target
      const href = files.get(target)
      if (href === null) continue
      if (!href) throw new BookError('broken')
      const path = inside(root, href)
      const html = read(path)
      const original = fallback.get(id)
      const targets = (original && contentsByFile.get(inside(root, original.href))) ?? contentsByFile.get(path)
      const cuts = targets && (targets.size > 1 || !targets.has('')) ? boundaries(html, targets) : new Map<number, Mark>()
      const starts = [...cuts.keys(), html.length]
      if (starts[0] !== 0) starts.unshift(0)
      for (let i = 0; i < starts.length - 1; i++) {
        const start = starts[i]!
        const page = pageOf(html.slice(start, starts[i + 1]), 'epub')
        if (!page.rows.length) continue
        rows += page.rows.length
        if (rows > 100_000) throw new BookError('heavy')
        let mark = cuts.get(start) ?? targets?.get('') ?? (cuts.size ? undefined : targets?.values().next().value)
        // 章标题和导语有时在目录锚点之前。
        if (!mark && start === 0 && cuts.size) {
          const next = cuts.get(starts[1]!)
          const first = page.rows[0]!
          if (next?.parent?.title === first.text) mark = next.parent
          else if (isChapter(first) || (first.level === 1 && first.text === next?.title)) mark = next
        }
        // 出版工具会在章中换文件。下一个目录锚点之前的续文仍属上一节。
        for (const row of page.rows) {
          const first = row === page.rows[0]
          const heading = !targets && isChapter(row)
          if (first && mark) {
            if (current !== mark) flush()
            current = mark
          } else if (heading || (first && !targets && row.level === 1) || !current) {
            flush()
            current = { title: row.level || heading ? row.text : page.title || '正文' }
          }
          pending.push(row)
        }
      }
    }
    flush()
    if (!pages.length) throw new BookError('empty')
    const name = book ? [book, author].filter(Boolean).join(' · ').slice(0, 195) + '.epub' : filename
    // 唯一一节勾上就算整章。把它前面的引言单列，才能只选这一节。
    const outline: Chapter[] = []
    chapters.forEach((part, i) => {
      const first = chapters[i + 1]
      outline.push(part)
      if (part.level === 1 && first?.level === 2 && first.from > part.from && chapters[i + 2]?.level !== 2) {
        outline.push({ title: '引言', level: 2, from: part.from, to: first.from - 1 })
      }
    })
    if (outline.length > MAX_CHAPTERS) throw new BookError('heavy')
    return { name, pages, chapters: outline }
  } catch (error) {
    if (error instanceof BookError) throw error
    throw new BookError('broken')
  }
}
