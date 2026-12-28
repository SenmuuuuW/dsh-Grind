// @vitest-environment jsdom
/** 文件夹导入：筛选、排序、分批照片、拖拽遍历、超额挑选，以及主页与选教材页的入口。 */
import type { ReactElement } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { captureDrop, collectDrop, collectFolderInput, isIgnoredPath, MAX_DEPTH, MAX_SCAN_ENTRIES, mergeFolderPlans, MOST_PHOTOS, planFolder } from '../../src/client/book/folder.js'
import type { DropEntry } from '../../src/client/book/folder.js'
import { resetSheetsForTests } from '../../src/client/book/sheets.js'
import { addFolders, borrowTray, resetTrayForTests, takeKept, traysNow, trayState } from '../../src/client/book/tray.js'
import { FindBooks } from '../../src/client/course/find-books.js'
import { resetCourseForTests } from '../../src/client/course/state.js'
import { Home } from '../../src/client/study/home.js'
import { resetStudyForTests } from '../../src/client/study/state.js'
import { setLocale } from '../../src/client/text.js'
import { MAX_BOOKS } from '../../src/model/book/types.js'
import type { Book } from '../../src/model/book/types.js'
import { localDay } from '../../src/model/course/types.js'
import type { Course } from '../../src/model/course/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const makeFile = (name: string, relativePath?: string, type = ''): File => {
  const f = new File(['x'], name, type ? { type } : undefined)
  if (relativePath !== undefined) Object.defineProperty(f, 'webkitRelativePath', { value: relativePath, configurable: true })
  return f
}

const fileEntry = (name: string, file = makeFile(name), spy?: () => void): DropEntry => ({
  isFile: true,
  isDirectory: false,
  name,
  file: (ok) => { spy?.(); ok(file) },
})

const dirEntry = (name: string, batches: readonly (readonly DropEntry[])[], readSpy?: () => void): DropEntry => ({
  isFile: false,
  isDirectory: true,
  name,
  createReader: () => {
    let at = 0
    return {
      readEntries: (ok) => {
        readSpy?.()
        const batch = batches[at] ?? []
        at += 1
        ok(batch)
      },
    }
  },
})

const dropEvent = (entries: readonly (DropEntry | File)[], useFilesFallback = false): Event => {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  const dataTransfer = useFilesFallback
    ? { types: ['Files'], files: entries, items: [], dropEffect: 'none' }
    : {
        types: ['Files'],
        files: [],
        dropEffect: 'none',
        items: entries.map((one) => (one instanceof File
          ? { kind: 'file', webkitGetAsEntry: (): DropEntry | null => null, getAsFile: (): File | null => one }
          : { kind: 'file', webkitGetAsEntry: (): DropEntry | null => one, getAsFile: (): File | null => null })),
      }
  Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
  return event
}

const makeBook = (id: string, name: string): Book => ({
  v: 1, id, name, kind: 'pdf', pages: 10, blank: [], tall: 1.4, addedAt: '2026-12-28T00:00:00.000Z',
  chapters: [{ title: '第 1 章', level: 1, from: 1, to: 10 }],
})

const makeCourse = (locale: 'zh' | 'en' = 'zh'): Course => ({
  v: 1, sessionId: 'c1', kind: 'long', topic: locale === 'zh' ? '线性代数' : 'Linear algebra', locale, createdAt: '2026-12-28T00:00:00.000Z',
  rounds: [], lastLesson: 0, textbooks: { step: 'own' },
})

let uploads: string[]
let seq: number
const cleanup: (() => void)[] = []

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  Element.prototype.scrollTo = () => {}
  Element.prototype.scrollIntoView = () => {}
  uploads = []
  seq = 0
  setLocale('zh')
  vi.stubGlobal('fetch', async (url: string) => {
    const parsed = new URL(url, 'http://localhost')
    const path = parsed.pathname.replace('/diagnostic-tutor/', '')
    if (path === 'book/add') {
      const name = parsed.searchParams.get('name') ?? 'unknown.pdf'
      uploads.push(name)
      seq += 1
      const id = `b${String(seq).padStart(10, '0')}`
      return { ok: true, status: 200, json: async () => ({ ok: true, book: makeBook(id, name) }) }
    }
    const body = path === 'study/recall' ? { today: localDay(), cards: [], coming: [] }
      : path === 'study/topics' ? { topics: [] }
      : path === 'book/list' ? { books: [] }
      : path === 'book/eyes' ? { ways: { others: [], draws: true, mac: true } }
      : path.startsWith('course/') ? { ok: true }
      : { topic: null, view: null }
    return { ok: true, status: 200, json: async () => ({ ok: true, ...body }) }
  })
  resetStudyForTests()
  resetTrayForTests()
  resetSheetsForTests()
  resetCourseForTests()
})

afterEach(async () => {
  await act(async () => { while (cleanup.length) cleanup.pop()!() })
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function render(element: ReactElement): Promise<HTMLElement> {
  const box = document.createElement('div')
  document.body.append(box)
  const root: Root = createRoot(box)
  await act(async () => { root.render(element) })
  cleanup.push(() => root.unmount())
  return box
}

const $ = <T extends Element = HTMLElement>(root: ParentNode, selector: string): T => {
  const el = root.querySelector<T>(selector)
  if (!el) throw new Error(`Missing ${selector}`)
  return el
}
const press = (el: HTMLElement): Promise<void> => act(async () => { el.click() })
const settled = (): Promise<void> => act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

describe('folder helpers', () => {
  it('filters ignored paths and unsupported extensions while keeping natural numeric order', () => {
    expect(isIgnoredPath('.DS_Store')).toBe(true)
    expect(isIgnoredPath('.git/config')).toBe(true)
    expect(isIgnoredPath('sub/._ch1.pdf')).toBe(true)
    expect(isIgnoredPath('__MACOSX/ch1.pdf')).toBe(true)
    expect(isIgnoredPath('sub/~$notes.docx')).toBe(true)
    expect(isIgnoredPath('../secret.pdf')).toBe(true)
    expect(isIgnoredPath('sub/../secret.pdf')).toBe(true)
    expect(isIgnoredPath('sub/ch1.pdf')).toBe(false)

    const folder = collectFolderInput([
      makeFile('ch10.PDF', 'Math/ch10.PDF'),
      makeFile('ch2.docx', 'Math/ch2.docx'),
      makeFile('ch1.pptx', 'Math/ch1.pptx'),
      makeFile('notes.txt', 'Math/notes.txt'),
      makeFile('archive.zip', 'Math/archive.zip'),
      makeFile('.DS_Store', 'Math/.DS_Store'),
      makeFile('config', 'Math/.git/config'),
      makeFile('._ch1.pdf', 'Math/._ch1.pdf'),
      makeFile('ch1.pdf', 'Math/__MACOSX/ch1.pdf'),
      makeFile('~$draft.docx', 'Math/~$draft.docx'),
      makeFile('scan1.JPG', 'Math/scans/scan1.JPG'),
    ], 'Fallback')

    expect(folder).not.toBeNull()
    expect(folder!.name).toBe('Math')
    expect(folder!.skipped).toBe(2)
    expect(folder!.files.map(({ path }) => path)).toEqual(['ch1.pptx', 'ch2.docx', 'ch10.PDF', 'scans/scan1.JPG'])
  })

  it('disambiguates colliding doc names, groups and chunks photos, and merges multiple plans', () => {
    const photos = Array.from({ length: MOST_PHOTOS + 5 }, (_, i) => ({
      file: makeFile(`p${i + 1}.jpg`),
      path: `scans/p${i + 1}.jpg`,
      dir: 'scans',
    }))
    const nestedPhotos = [
      { file: makeFile('a.png'), path: 'a/scans/a.png', dir: 'a/scans' },
      { file: makeFile('b.png'), path: 'b/scans/b.png', dir: 'b/scans' },
    ]
    const planA = planFolder({
      name: 'BookA',
      skipped: 1,
      files: [
        { file: makeFile('notes.pdf'), path: 'week1/notes.pdf', dir: 'week1' },
        { file: makeFile('notes.pdf'), path: 'week2/notes.pdf', dir: 'week2' },
        { file: makeFile('intro.docx'), path: 'intro.docx', dir: '' },
        ...photos,
        ...nestedPhotos,
      ],
    }, (name, count) => `${name} (${count})`)

    expect(planA.items.filter(({ kind }) => kind === 'file').map(({ name, label }) => [name, label])).toEqual([
      ['intro.docx', 'intro.docx'],
      ['week1 - notes.pdf', 'week1/notes.pdf'],
      ['week2 - notes.pdf', 'week2/notes.pdf'],
    ])

    const photoItems = planA.items.filter((one) => one.kind === 'photos')
    expect(photoItems.map(({ name, photos: list }) => [name, list.length])).toEqual([
      ['a - scans (1)', 1],
      ['b - scans (1)', 1],
      ['scans (1/2) (40)', 40],
      ['scans (2/2) (5)', 5],
    ])

    const planB = planFolder({
      name: 'BookB',
      skipped: 2,
      files: [{ file: makeFile('intro.docx'), path: 'intro.docx', dir: '' }],
    }, (name, count) => `${name} (${count})`)

    const merged = mergeFolderPlans([planA, planB], (names) => names.join(', '))
    expect(merged.name).toBe('BookA, BookB')
    expect(merged.skipped).toBe(3)
    expect(merged.items.map(({ id }) => id)).toEqual(merged.items.map((_, i) => `f${i}`))
    expect(merged.items.filter(({ kind }) => kind === 'file').map(({ name, label }) => [name, label])).toEqual([
      ['BookA - intro.docx', 'BookA/intro.docx'],
      ['week1 - notes.pdf', 'BookA/week1/notes.pdf'],
      ['week2 - notes.pdf', 'BookA/week2/notes.pdf'],
      ['BookB - intro.docx', 'BookB/intro.docx'],
    ])
  })

  it('captures and walks multi-batch directories, skips ignored dirs and unsupported file reads, handles fallbacks and depth limit', async () => {
    const gitRead = vi.fn()
    const txtRead = vi.fn()
    const nested = dirEntry('sub', [[fileEntry('ch2.pdf')]])
    const root = dirEntry('Course', [
      [fileEntry('ch1.pdf'), fileEntry('readme.txt', makeFile('readme.txt'), txtRead), dirEntry('.git', [[fileEntry('HEAD')]], gitRead)],
      [nested, fileEntry('ch10.docx')],
    ])
    const direct = makeFile('extra.pdf')
    const capture = captureDrop((dropEvent([direct, root]) as Event & { dataTransfer: DataTransfer }).dataTransfer)
    expect(capture.directFiles).toEqual([direct])
    expect(capture.dirEntries).toEqual([root])

    const got = await collectDrop(capture)
    expect(got.directFiles).toEqual([direct])
    expect(got.folders).toHaveLength(1)
    expect(got.folders[0]!.name).toBe('Course')
    expect(got.folders[0]!.skipped).toBe(1)
    expect(got.folders[0]!.files.map(({ path }) => path)).toEqual(['ch1.pdf', 'ch10.docx', 'sub/ch2.pdf'])
    expect(gitRead).not.toHaveBeenCalled()
    expect(txtRead).not.toHaveBeenCalled()

    // fallback to dataTransfer.files when items is empty
    const fb = captureDrop((dropEvent([direct], true) as Event & { dataTransfer: DataTransfer }).dataTransfer)
    expect(fb.directFiles).toEqual([direct])
    expect(fb.dirEntries).toEqual([])

    // depth limit stops recursion past MAX_DEPTH
    let deep: DropEntry = dirEntry(`d${MAX_DEPTH + 2}`, [[fileEntry('too-deep.pdf')]])
    for (let i = MAX_DEPTH + 1; i >= 1; i -= 1) {
      deep = dirEntry(`d${i}`, [[deep]])
    }
    const deepGot = await collectDrop(captureDrop((dropEvent([deep]) as Event & { dataTransfer: DataTransfer }).dataTransfer))
    expect(deepGot.folders[0]!.files).toEqual([])
  })

  it('caps readAllChildren and collectFolderInput at MAX_SCAN_ENTRIES', async () => {
    const batchSize = 500
    const batches = Array.from({ length: Math.ceil(MAX_SCAN_ENTRIES / batchSize) + 2 }, (_, b) => (
      Array.from({ length: batchSize }, (_, i) => fileEntry(`f-${b * batchSize + i}.pdf`))
    ))
    const readSpy = vi.fn()
    const huge = dirEntry('Huge', batches, readSpy)
    const got = await collectDrop(captureDrop((dropEvent([huge]) as Event & { dataTransfer: DataTransfer }).dataTransfer))
    expect(readSpy).toHaveBeenCalledTimes(Math.ceil(MAX_SCAN_ENTRIES / batchSize))
    expect(got.folders[0]!.files).toHaveLength(MAX_SCAN_ENTRIES)

    const manyFiles = Array.from({ length: MAX_SCAN_ENTRIES + 5 }, (_, i) => makeFile(`doc-${i}.pdf`, `Many/doc-${i}.pdf`))
    const collected = collectFolderInput(manyFiles, 'Fallback')
    expect(collected).not.toBeNull()
    expect(collected!.files).toHaveLength(MAX_SCAN_ENTRIES)
  })
})

describe('folder picker UI and tray integration', () => {
  it('renders folder button and webkitdirectory input without accept on Home and FindBooks', async () => {
    const home = await render(<Home />)
    expect($(home, '[data-dt2-action="put-folder"]').textContent).toContain('放文件夹')
    const homeInput = $<HTMLInputElement>(home, 'input[data-dt2-folder]')
    expect(homeInput.hasAttribute('webkitdirectory')).toBe(true)
    expect(homeInput.hasAttribute('accept')).toBe(false)

    const find = await render(<FindBooks course={makeCourse('zh')} selection={{ step: 'own' }} />)
    expect($(find, '[data-dt2-action="put-folder"]').textContent).toContain('选教材文件夹')
    const findInput = $<HTMLInputElement>(find, 'input[data-dt2-folder]')
    expect(findInput.hasAttribute('webkitdirectory')).toBe(true)
    expect(findInput.hasAttribute('accept')).toBe(false)
    expect(find.textContent).toContain('文件夹')
  })

  it('uploads only supported files in natural order via folder input', async () => {
    const home = await render(<Home />)
    const input = $<HTMLInputElement>(home, 'input[data-dt2-folder]')
    const files = [
      makeFile('ch10.pdf', 'Course/ch10.pdf'),
      makeFile('ignore.txt', 'Course/ignore.txt'),
      makeFile('ch2.pdf', 'Course/ch2.pdf'),
      makeFile('.DS_Store', 'Course/.DS_Store'),
    ]
    await act(async () => {
      Object.defineProperty(input, 'files', { value: files, configurable: true })
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settled()
    expect(uploads).toEqual(['ch2.pdf', 'ch10.pdf'])
  })

  it('adds supported files when dropping a folder onto Home', async () => {
    const home = await render(<Home />)
    const root = dirEntry('Slides', [[fileEntry('lec10.pptx'), fileEntry('lec2.pptx'), fileEntry('notes.md')]])
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([root]))
    })
    await settled()
    expect(uploads).toEqual(['lec2.pptx', 'lec10.pptx'])
  })

  it('shows a single dismissible alert for an empty folder without blocking ready papers', async () => {
    await act(async () => { takeKept(makeBook('b9000000001', 'ready.pdf')) })
    await settled()
    const home = await render(<Home />)
    const empty = dirEntry('Empty', [[fileEntry('notes.txt'), fileEntry('.DS_Store')]])
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([empty]))
    })
    await settled()
    expect(trayState(traysNow())).toBe('ready')
    const failed = home.querySelectorAll('[data-dt2-paper="failed"]')
    expect(failed).toHaveLength(1)
    expect($(failed[0]!, '[role="alert"]').textContent).toContain('没有找到')
    await press($(failed[0]!, '[data-dt2-action="drop-paper"]'))
    expect(home.querySelectorAll('[data-dt2-paper="failed"]')).toHaveLength(0)
  })

  it('opens checklist when folder exceeds remaining slots, supports cancelling, enforces cap, allows swapping and confirming', async () => {
    for (let i = 1; i <= MAX_BOOKS - 2; i += 1) {
      await act(async () => { takeKept(makeBook(`b8${String(i).padStart(9, '0')}`, `existing-${i}.pdf`)) })
    }
    await settled()
    const home = await render(<Home />)

    // cancel flow
    const first = dirEntry('More', [[fileEntry('e.pdf'), fileEntry('f.pdf'), fileEntry('g.pdf')]])
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([first]))
    })
    await settled()
    expect(home.querySelector('[data-dt2-folder-pick="3"]')).not.toBeNull()
    await press($(home, '[data-dt2-action="cancel-folder"]'))
    expect(home.querySelector('[data-dt2-folder-pick]')).toBeNull()
    expect(uploads).toEqual([])

    // swap and confirm flow
    const big = dirEntry('Pack', [[fileEntry('a.pdf'), fileEntry('b.pdf'), fileEntry('c.pdf'), fileEntry('d.pdf')]])
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([big]))
    })
    await settled()

    const card = $(home, '[data-dt2-folder-pick="4"]')
    const boxes = [...card.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    expect(boxes.map(({ checked, disabled }) => [checked, disabled])).toEqual([
      [true, false], [true, false], [false, true], [false, true],
    ])
    expect(uploads).toEqual([])

    // swap item 2 for item 4
    await press(boxes[1]!)
    expect(boxes[3]!.disabled).toBe(false)
    await press(boxes[3]!)
    expect(boxes[1]!.disabled).toBe(true)

    await press($(card, '[data-dt2-action="confirm-folder"]'))
    await settled()
    expect(home.querySelector('[data-dt2-folder-pick]')).toBeNull()
    expect(uploads).toEqual(['a.pdf', 'd.pdf'])
  })

  it('shows a single full card when tray already has MAX_BOOKS', async () => {
    for (let i = 1; i <= MAX_BOOKS; i += 1) {
      await act(async () => { takeKept(makeBook(`b7${String(i).padStart(9, '0')}`, `full-${i}.pdf`)) })
    }
    await settled()
    const home = await render(<Home />)
    addFolders([{ name: 'Extra', files: [{ file: makeFile('x.pdf'), path: 'x.pdf', dir: '' }], skipped: 0 }], (n, c) => `${n} (${c})`, (ns) => ns.join(', '))
    await settled()
    expect(home.querySelector('[data-dt2-folder-pick]')).toBeNull()
    const failed = home.querySelectorAll('[data-dt2-paper="failed"]')
    expect(failed).toHaveLength(1)
    expect($(failed[0]!, '[role="alert"]').textContent).toContain(`最多带 ${MAX_BOOKS} 份`)
  })

  it('adds a multi-subdir folder of 11 PDFs directly without opening the overflow checklist while skipping md/html and ignoring hidden dirs', async () => {
    const examPdfs = Array.from({ length: 10 }, (_, i) => `模拟卷-${i + 1}.pdf`)
    const lessonPdf = '第 01 讲：力学基础.pdf'
    const files = [
      makeFile('syllabus.md', 'Physics/syllabus.md'),
      makeFile('notes.md', 'Physics/notes.md'),
      ...examPdfs.map((name) => makeFile(name, `Physics/真题/${name}`)),
      makeFile('tmp.yml', 'Physics/课件/.cache/tmp.yml'),
      makeFile('01提纲.md', 'Physics/课件/第01讲/01提纲.md'),
      makeFile('01图示.html', 'Physics/课件/第01讲/01图示.html'),
      makeFile(lessonPdf, `Physics/课件/第01讲/${lessonPdf}`),
    ]
    const collected = collectFolderInput(files, 'Fallback')
    expect(collected).not.toBeNull()
    expect(collected!.skipped).toBe(4)
    expect(collected!.files).toHaveLength(11)

    const home = await render(<Home />)
    const input = $<HTMLInputElement>(home, 'input[data-dt2-folder]')
    await act(async () => {
      Object.defineProperty(input, 'files', { value: files, configurable: true })
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settled()
    expect(home.querySelector('[data-dt2-folder-pick]')).toBeNull()
    expect(uploads).toHaveLength(11)
    expect(uploads).toEqual(collected!.files.map(({ file }) => file.name))
  })

  it('ignores async drop results if the component unmounts before directory traversal finishes', async () => {
    let finish!: (entries: readonly DropEntry[]) => void
    let called = false
    const deferred: DropEntry = {
      isFile: false,
      isDirectory: true,
      name: 'Deferred',
      createReader: () => ({
        readEntries: (ok) => {
          if (called) { ok([]); return }
          called = true
          finish = ok
        },
      }),
    }
    const home = await render(<Home />)
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([deferred]))
    })
    await act(async () => { cleanup.pop()!() })
    await act(async () => { finish([fileEntry('late.pdf')]) })
    await settled()
    expect(uploads).toEqual([])
    expect(traysNow().papers).toEqual([])
  })

  it('isolates pending folder state across borrowTray', () => {
    addFolders(
      [{ name: 'HomeFolder', files: Array.from({ length: MAX_BOOKS + 1 }, (_, i) => ({ file: makeFile(`h${i}.pdf`), path: `h${i}.pdf`, dir: '' })), skipped: 0 }],
      (n, c) => `${n} (${c})`,
      (ns) => ns.join(', '),
    )
    expect(traysNow().folder?.name).toBe('HomeFolder')
    const restore = borrowTray('session-desk')
    expect(traysNow().folder).toBeNull()
    restore()
    expect(traysNow().folder?.name).toBe('HomeFolder')
  })

  it('renders English copy for folder controls and alerts', async () => {
    setLocale('en')
    const home = await render(<Home />)
    expect($(home, '[data-dt2-action="put-folder"]').textContent).toContain('Add a folder')
    const empty = dirEntry('EmptyEn', [[fileEntry('notes.txt')]])
    await act(async () => {
      $(home, '[data-dt2-root="home"]').dispatchEvent(dropEvent([empty]))
    })
    await settled()
    expect($(home, '[data-dt2-paper="failed"] [role="alert"]').textContent).toContain('No PDF, Word, PowerPoint or photo files were found')
    const find = await render(<FindBooks course={makeCourse('en')} selection={{ step: 'own' }} />)
    expect($(find, '[data-dt2-action="put-folder"]').textContent).toContain('Choose a folder')
    expect(find.textContent).toContain('Drop your book or folder here')
  })
})
