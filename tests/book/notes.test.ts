/** Markdown 和 txt：标题当目录，代码、公式照原文，图片只留一句。 */
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { crc32, deflateRawSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'

import { PicksSchema } from '../../src/model/course/schema.js'
import { DraftBooks } from '../../src/model/book/textbook.js'
import { BOOK_PREFIX } from '../../src/host/book/http.js'
import { textBook } from '../../src/host/book/notes.js'
import { plainOffice } from '../../src/host/book/plain-office.js'
import { Books, MAX_BYTES, typeOf } from '../../src/host/book/shelf.js'
import { COURSE_PREFIX } from '../../src/host/course/http.js'
import { ACCEPT, bareName, isPaged, officeOf } from '../../src/model/book/formats.js'
import { pageText } from '../../src/model/book/find.js'
import { picksOf, toggled } from '../../src/model/book/pick.js'
import type { Book } from '../../src/model/book/types.js'
import { pageName } from '../../src/model/book/types.js'
import { boot } from '../boot.js'
import { fakeOffice, readsAs } from './shelf.js'

let own: string
beforeEach(async () => { own = await mkdtemp(join(tmpdir(), 'dtnotes-')) })
afterEach(() => rm(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }))

const VUE = `---
title: 不要的
---
# Vue 核心基础

开头这一段。

## 1. 响应式 \`ref\`

用 **ref** 包一个值，见[官网](https://vuejs.org)。

\`\`\`python
# 这是注释，不是标题
def f():
    return __init__
\`\`\`

![依赖图](./img/a.png)

### 1.1 为什么要 .value

$$E = mc^2$$

## 2. 计算属性 ##

<!-- ## 藏起来的 -->
| 写法 | 什么时候算 |
|---|---|
| computed | 用到才算 |

[image1]: <data:image/png;base64,AAAA>
`
const make = (text: string | Buffer, name = 'a.md') => textBook(Buffer.from(text as string), 'b0123456789', name)

it('只有一个大标题的，小标题才是章；代码里的 # 不算，缩进和公式不动', () => {
  const { book, pages } = make(VUE, '01-Vue 核心基础.md')
  expect(book).toMatchObject({ kind: 'text', name: '01-Vue 核心基础.md', pages: 3, blank: [] })
  expect(book.chapters.map(({ title, level, from, to }) => [title, level, from, to])).toEqual([['Vue 核心基础', 1, 1, 1], ['1. 响应式 ref', 1, 2, 2], ['2. 计算属性', 1, 3, 3]])
  const all = pages.map(pageText).join('\n')
  expect(all).toContain('# 这是注释，不是标题\ndef f():\n    return __init__')
  expect(all).toContain('$$E = mc^2$$')
  expect(all).toContain('[图片：依赖图]')
  expect(all).toContain('| computed | 用到才算 |')
  expect(all).not.toMatch(/不要的|藏起来|base64/)
})
it('长的一章按小节分段，小节也进目录；大标题底下没有字的并到后面', () => {
  const long = '这一段讲得很细，一句一句地说清楚。'.repeat(60)
  const { book } = make(`# 上篇\n## 甲\n${long}\n## 乙\n${long}\n# 下篇\n${long}`)
  expect(book.chapters.map(({ title, level }) => [title, level])).toEqual([['上篇', 1], ['甲', 2], ['乙', 2], ['下篇', 1]])
  expect(make('标题\n===\n\n字\n\n小的\n---\n字\n\n再一个\n---\n字').book.chapters.map(({ title }) => title)).toEqual(['标题', '小的', '再一个'])
})
it('公式里的小于号、星号、下划线不当成记号；Obsidian 的贴图也留一句', () => {
  const { book, pages } = make('## 当 $a<b$ 且 $c>d$ 时 <b>重</b>\n$x__y$ 和 $p**q$，$a <b> c$ ![[示意.png]]\n## `a<b>` 与 **粗**\n字')
  expect(book.chapters.map(({ title }) => title)).toEqual(['当 $a<b$ 且 $c>d$ 时 重', 'a<b> 与 粗'])
  expect(pageText(pages[0]!)).toContain('$x__y$ 和 $p**q$，$a <b> c$ [图片：示意.png]')
})
it('没有标题的拿头几个字当目录；txt 认「第几章」；GBK 也读得出', () => {
  const plain = make(Array.from({ length: 6 }, (_, i) => `第${i}段开头，${'字'.repeat(900)}`).join('\n\n')).book
  expect(plain.chapters).toHaveLength(plain.pages)
  expect(plain.chapters[0]!.title).toMatch(/^第0段开头，字+…$/)
  expect(make('第一章 温度\n第二章 热\n\n第一章 温度\n冷热的程度。\n第二章 热\n怎么跑。', 'a.txt').book.chapters.map(({ title }) => title)).toEqual(['第一章 温度', '第二章 热'])
  const gbk = Buffer.from([0xb5, 0xda, 0xd2, 0xbb, 0xd5, 0xc2, 0x20, 0xce, 0xc2, 0xb6, 0xc8, 0x0a, 0xc0, 0xe4, 0xc8, 0xc8])
  expect(textBook(gbk, 'b0123456789', 'a.txt').pages.map(pageText)).toEqual(['第一章 温度\n冷热'])
})
it('放上书架：重复放还是同一份，不叫 Office，也没有图；空的、不是字的说清楚', async () => {
  const office = fakeOffice()
  const dir = join(own, 'books')
  const books = new Books(office.office, dir, readsAs())
  const book = await books.receive((async function* () { yield Buffer.from(VUE) })(), '笔记.md', Buffer.byteLength(VUE))
  expect(await books.add(Buffer.from(VUE), '别的名字.md')).toEqual(book)
  await books.draw(book.id, [1])
  expect(await books.picture(book.id, 1)).toBeUndefined()
  expect((await books.article(book.id))?.found.parts).toEqual([])
  expect([office.converted, office.drawn, await readdir(dir), (await readdir(join(dir, book.id))).sort()]).toEqual([[], [], [book.id], ['book.json', 'text.json']])
  expect(pageName(book, 2, 3)).toBe('第 2–3 段')
  await expect(books.add(Buffer.from('\n \n---\n'), 'a.md')).rejects.toMatchObject({ code: 'empty' })
  await expect(books.add(Buffer.from([65, 0, 66]), 'a.txt')).rejects.toMatchObject({ code: 'type' })
  await expect(books.check(MAX_BYTES.text + 1, MAX_BYTES.pdf, 'a.md')).rejects.toMatchObject({ code: 'heavy' })
})
it('放映版、带宏的 PPT 和 OpenDocument 都认；讲 PDF 的笔记还是笔记', () => {
  const [zip, old] = ['504b0304', 'd0cf11e0'].map((head) => Buffer.from(head, 'hex')) as [Buffer, Buffer]
  expect(['a.ppsx', 'a.PPTM', 'a.odp', 'a.docm', 'a.odt', 'a.pps'].map((name) => typeOf(name.endsWith('pps') ? old : zip, name))).toEqual(['pptx', 'pptx', 'odp', 'docx', 'odt', 'ppt'])
  expect([typeOf(old, 'a.ppsx'), typeOf(zip, 'a.md'), typeOf(Buffer.from('文件开头写着 %PDF-1.7'), 'a.md'), typeOf(Buffer.from('%PDF-1.7'), 'a.md')]).toEqual([null, null, 'text', 'pdf'])
  expect([officeOf('a.key'), isPaged('a.md'), bareName('3.5 节'), bareName('课件.ppsx'), bareName('笔记.md')]).toEqual([undefined, false, '3.5 节', '课件', '笔记'])
})

/** 自建教材，EPUB 的 mimetype 不压缩。 */
function zipOf(files: Readonly<Record<string, string>>): Buffer {
  const [body, list]: [Buffer[], Buffer[]] = [[], []]
  let at = 0
  for (const [name, text] of Object.entries(files)) {
    const [title, packed] = [Buffer.from(name), name === 'mimetype' ? Buffer.from(text) : deflateRawSync(Buffer.from(text))]
    const same = Buffer.alloc(26)
    same.writeUInt16LE(20, 0); same.writeUInt16LE(name === 'mimetype' ? 0 : 8, 4); same.writeUInt32LE(crc32(Buffer.from(text)), 10); same.writeUInt32LE(packed.length, 14); same.writeUInt32LE(Buffer.byteLength(text), 18); same.writeUInt16LE(title.length, 22)
    const extra = Buffer.alloc(14); extra.writeUInt32LE(at, 10)
    list.push(Buffer.from('504b01021400', 'hex'), same, extra, title)
    const one = Buffer.concat([Buffer.from('504b0304', 'hex'), same, title, packed])
    body.push(one); at += one.length
  }
  const all = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(all.length, 12); end.writeUInt32LE(at, 16)
  return Buffer.concat([...body, all, end])
}
it('放映版和带宏的送去转换前改成普通的，别的文件不动；普通的、坏的原样还', () => {
  const odd = zipOf({ '[Content_Types].xml': '<Override ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideshow.main+xml"/>', 'ppt/a.xml': '<a/>' })
  const made = Buffer.from(plainOffice(odd))
  expect(made.includes('presentationml.presentation.main+xml')).toBe(true)
  // 旧的那份不留着；后面的文件挪了位置，目录里也改了
  const files = (zip: Buffer) => zip.toString('latin1').split('PK\x03\x04').length - 1
  expect([files(odd), files(made)]).toEqual([2, 2])
  const second = made.indexOf(Buffer.from('504b0102', 'hex'), made.indexOf(Buffer.from('504b0102', 'hex')) + 4)
  expect(made.toString('utf8', made.readUInt32LE(second + 42) + 30, made.readUInt32LE(second + 42) + 39)).toBe('ppt/a.xml')
  expect(plainOffice(made)).toBe(made)
  for (const same of [zipOf({ '[Content_Types].xml': '<a/>', b: 'c' }), Buffer.from('504b0304', 'hex'), odd.subarray(0, 60)]) expect(plainOffice(same)).toBe(same)
})

const epub = (version = 3, href = 'text/first%20part.xhtml', files: Record<string, string> = {}) => zipOf({
  mimetype: 'application/epub+zip',
  'META-INF/container.xml': '<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
  'OPS/book.opf': `<package version="${version}.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>运动 &amp; 变化</dc:title><dc:creator>小林</dc:creator></metadata><manifest>
    <item id="b" href="第二章.xhtml" media-type="application/xhtml+xml"/>
    <item id="a" href="${href}" media-type="application/xhtml+xml"/>
    ${version === 3 ? '<item id="toc" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>' : '<item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>'}
    </manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>`,
  'OPS/nav.xhtml': '<nav><a href="text/first%20part.xhtml#one">起点</a></nav>',
  'OPS/toc.ncx': '<ncx><navMap><navPoint><navLabel><text>起点</text></navLabel><content src="text/first%20part.xhtml"/></navPoint></navMap></ncx>',
  'OPS/第二章.xhtml': '<h1>下一站</h1><p>加速度是速度的变化率。</p>',
  'OPS/text/first part.xhtml': '<p>位移 &amp; 速度</p><script>隐藏脚本</script><style>隐藏样式</style><img src="https://example.invalid/a"/>',
  ...files,
})

it.each([2, 3])('EPUB %i 按书内顺序读文字，目录按章选，重开书架仍能读', async version => {
  const bytes = epub(version)
  const office = fakeOffice()
  const books = new Books(office.office, own)
  expect(ACCEPT.split(',')).toContain('.epub')
  expect(bareName('运动.EPUB')).toBe('运动')
  const book = await books.receive((async function* () { yield bytes })(), '运动.EPUB', bytes.length)
  expect(book).toMatchObject({ name: '运动 & 变化 · 小林.epub', kind: 'text', pages: 2, chapters: [{ title: '起点', from: 1, to: 1 }, { title: '下一站', from: 2, to: 2 }] })
  const reopened = new Books(office.office, own)
  expect(pageText((await reopened.page(book.id, 1))!).trim()).toBe('位移 & 速度')
  expect(await reopened.add(bytes, '另一个名字.epub')).toEqual(book)
  expect(office.converted).toEqual([])
})

const sections = {
  'OPS/nav.xhtml': `<html xmlns:epub="http://www.idpf.org/2007/ops"><body>
    <nav epub:type="page-list"><a href="text/first%20part.xhtml#one">页码</a></nav>
    <nav epub:type="toc"><ol><li><a href="text/first%20part.xhtml#one">运动</a><ol>
      <li><a href="text/first%20part.xhtml#one">位置</a></li>
      <li><span>速度</span><ol><li><a href="text/first%20part.xhtml#%E5%BF%AB">平均<em>速度</em></a></li></ol></li>
      <li><a href="第二章.xhtml">加速度</a></li>
    </ol></li></ol></nav></body></html>`,
  'OPS/toc.ncx': `<ncx><navMap><navPoint><navLabel><text>运动</text></navLabel><content src="text/first%20part.xhtml#one"/>
    <navPoint><navLabel><text>位置</text></navLabel><content src="text/first%20part.xhtml#one"/></navPoint>
    <navPoint><navLabel><text>速度</text></navLabel><content src="text/first%20part.xhtml#快"/>
      <navPoint><navLabel><text>平均速度</text></navLabel><content src="text/first%20part.xhtml#快"/></navPoint>
    </navPoint>
    <navPoint><navLabel><text>加速度</text></navLabel><content src="第二章.xhtml"/></navPoint>
  </navPoint></navMap></ncx>`,
  'OPS/text/first part.xhtml': `<body><section id="one">位置坐标</section><!-- <a id="快"/> -->
    <script>忽略</script><p data-id="快">位置补充</p><a name="快"/><p>位移除以时间</p></body>`,
}

it.each([2, 3])('EPUB %i 同文件按锚点分节，跨文件仍归同一章，深层标题保留路径', version => {
  const { book, pages } = textBook(epub(version, undefined, sections), 'b', 'a.epub')
  expect(book.chapters).toEqual([
    { title: '运动', level: 1, from: 1, to: 3 },
    { title: '位置', level: 2, from: 1, to: 1 },
    { title: '速度 / 平均速度', level: 2, from: 2, to: 2 },
    { title: '加速度', level: 2, from: 3, to: 3 },
  ])
  expect(pageText(pages[0]!)).toContain('位置补充')
  expect(pageText(pages[1]!).trim()).toBe('位移除以时间')
  expect(picksOf(book, toggled(book.chapters, [], 0))).toEqual([[1, 3]])
  expect(picksOf(book, [2])).toEqual([[2, 2]])
})

it('章首引言随整章选中，单选小节不带前后文，同一文件还能开始下一章', () => {
  const { book } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': `<nav><ol><li><a href="text/first%20part.xhtml">运动</a><ol>
      <li><a href="text/first%20part.xhtml#x">位置</a></li>
      <li><a href="text/first%20part.xhtml#v">速度</a></li>
    </ol></li><li><a href="text/first%20part.xhtml#f">力</a></li></ol></nav>`,
    'OPS/text/first part.xhtml': '<p>引言</p><p id="x">坐标</p><p id="v">速度</p><p id="f">力</p>',
  }), 'b', 'a.epub')
  expect(picksOf(book, [1])).toEqual([[2, 2]])
  expect(picksOf(book, [1, 2])).toEqual([[1, 3]])
  expect(picksOf(book, [3])).toEqual([[4, 4]])
})

it.each([2, 3])('EPUB %i 换文件后第一个锚点前的正文接在上一节', version => {
  const { book, pages } = textBook(epub(version, undefined, {
    ...sections,
    'OPS/nav.xhtml': sections['OPS/nav.xhtml'].replace('第二章.xhtml', '第二章.xhtml#new'),
    'OPS/toc.ncx': sections['OPS/toc.ncx'].replace('第二章.xhtml', '第二章.xhtml#new'),
    'OPS/第二章.xhtml': '<p>上节的结尾</p><h2 id="new">加速度</h2>',
  }), 'b', 'a.epub')
  expect(book.chapters.map(c => c.title)).toEqual(['运动', '位置', '速度 / 平均速度', '加速度'])
  expect(pageText(pages[1]!)).toContain('上节的结尾')
  expect(pageText(pages[2]!).trim()).toBe('加速度')
})

it('没有正文目录时按独立回目分章，文件之间的续文归前一回', () => {
  const { book, pages } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': '<nav><a href="end.xhtml">版权</a></nav>',
    'OPS/text/first part.xhtml': '<p>第一回 石猴出世</p><p>山中</p>',
    'OPS/第二章.xhtml': '<p>有石猴</p><p>第二回 拜师</p><p>回看第一回。</p>',
  }), 'b', 'a.epub')
  expect(book.chapters.map(c => c.title)).toEqual(['第一回 石猴出世', '第二回 拜师'])
  expect(pageText(pages[0]!)).toContain('有石猴')
})

it('跳过阅读顺序里的 SVG 封面，缺失的清单项仍报错', () => {
  const cover = '<item id="cover" href="cover.svg" media-type="image/svg+xml"/>'
  const make = (item: string) => epub(3, undefined, {
    'OPS/book.opf': `<package><manifest>${item}<item id="b" href="第二章.xhtml" media-type="application/xhtml+xml"/></manifest>
      <spine><itemref idref="cover"/><itemref idref="b"/></spine></package>`,
    'OPS/cover.svg': '<svg/>',
  })
  expect(textBook(make(cover), 'b', 'a.epub').book.chapters.map(c => c.title)).toEqual(['下一站'])
  expect(() => textBook(make(''), 'b', 'a.epub')).toThrow('broken')
})

it('未列入目录的续文以二级标题开头，仍可随原章选中', () => {
  const { book, pages } = textBook(epub(3, undefined, {
    'OPS/第二章.xhtml': '<h2>第一节 速度</h2><p>上章续文</p>',
  }), 'b', 'a.epub')
  expect(book.chapters.map(c => c.title)).toEqual(['起点'])
  expect(pageText(pages[0]!)).toContain('上章续文')
})

it('超过网页正文阈值的 EPUB 仍保留脚注', () => {
  const { pages } = textBook(epub(3, undefined, {
    'OPS/第二章.xhtml': `<h1>下一站</h1><p>${'长正文'.repeat(150)}</p><footer><aside epub:type="footnote">脚注解释</aside></footer>`,
  }), 'b', 'a.epub')
  expect(pageText(pages[1]!)).toContain('脚注解释')
})

it('目录里写了网页的 &nbsp;，照样读得出来，不认得的照原样留着，不退掉整本', () => {
  const { book } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': `<!DOCTYPE html><html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>
      <li><a href="text/first%20part.xhtml">第&nbsp;1&nbsp;章 速度&mdash;时间 &amp; &eacute;</a></li><li><a href="第二章.xhtml">下一站</a></li></ol></nav></body></html>`,
  }), 'b', 'a.epub')
  expect(book.chapters.map(c => c.title)).toEqual(['第 1 章 速度—时间 & &eacute;', '下一站'])
})

it('按 EPUB 命名空间区分地标和目录，不依赖前缀', () => {
  const { book } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': `<html xmlns:e="http://www.idpf.org/2007/ops"><body>
      <nav e:type="landmarks"><a href="第二章.xhtml">正文</a></nav>
      <nav e:type="toc"><a href="第二章.xhtml">运动</a></nav></body></html>`,
  }), 'b', 'a.epub')
  expect(book.chapters.at(-1)?.title).toBe('运动')
})

it('长文件名截短后仍按 EPUB 导入', async () => {
  const book = await new Books(fakeOffice().office, own).add(epub(), 'x'.repeat(200) + '.epub')
  expect(book.name).toBe('运动 & 变化 · 小林.epub')
})

it('从工作区导入 EPUB，导师只能读勾选的章节', async () => {
  const host = await boot()
  const path = join(host.root, '运动.epub')
  await writeFile(path, epub(3, undefined, { ...sections, 'OPS/text/first part.xhtml': '<p id="one">位置</p><pre><code id="快">    位移除以时间&#10;&#9;速度</code></pre>' }))
  const { body } = await host.call(BOOK_PREFIX + '/import', { path })
  const book = body.book as Book
  const { id } = book
  const a = await host.agent('a')
  const result = await host.call(COURSE_PREFIX + '/start', { sessionId: 'a', kind: 'long', topic: '运动', locale: 'zh', books: [{ id, picks: picksOf(book, [2]) }] })
  expect(result.status).toBe(200)
  expect((await host.use(a, 'book_read', { book: id, from: 2 })).text).toContain('    位移除以时间\n\t速度')
  await expect(host.use(a, 'book_read', { book: id, from: 3 })).rejects.toThrow('not all among')
  await expect(host.use(a, 'book_read', { book: id, from: 1 })).rejects.toThrow('not all among')
})

it('不接收伪装、损坏、越界或超大的 EPUB', () => {
  expect(typeOf(Buffer.from('hello'), 'a.epub')).toBeNull()
  for (const bytes of [epub().subarray(0, 80), epub(3, '../../outside'), epub(2, 'https://example.invalid/x'), zipOf({ mimetype: 'not a book' })]) {
    expect(() => textBook(bytes, 'b', 'a.epub')).toThrow()
  }
  const wrongCount = epub()
  wrongCount.writeUInt16LE(0, wrongCount.length - 12)
  expect(() => textBook(wrongCount, 'b', 'a.epub')).toThrow('broken')
  const bytes = epub()
  bytes.writeUInt32LE(MAX_BYTES.text + 1, bytes.indexOf(Buffer.from('504b0102', 'hex')) + 24)
  expect(() => textBook(bytes, 'b', 'a.epub')).toThrow('heavy')
})

it('导航文件同页的正文按片段分节，单选唯一一节不带引言', () => {
  const { book, pages } = textBook(epub(3, 'nav.xhtml', {
    'OPS/nav.xhtml': '<body><nav><ol><li><a href="#c">运动</a><ol><li><a href="#s">速度</a></li></ol></li></ol></nav><p id="c">导语</p><p id="s">正文</p></body>',
  }), 'b', 'a.epub')
  expect(book.chapters.map(c => c.title)).toEqual(['运动', '引言', '速度', '下一站'])
  expect(pageText(pages[0]!).trim()).toBe('导语')
  expect(picksOf(book, toggled(book.chapters, [], 2))).toEqual([[2, 2]])
  expect(picksOf(book, toggled(book.chapters, [], 0))).toEqual([[1, 2]])
})

it('EPUB 的 CDATA 原样保留代码和正文，示例里的标签不算目录锚点', () => {
  const code = 'if (x < 3 && y > 0)\n    print(\'<b id="快">&lt;</b>\')'
  const { pages } = textBook(epub(3, undefined, {
    ...sections,
    'OPS/text/first part.xhtml': `<p id="one">比较：<![CDATA[a > b]]></p><pre><code><![CDATA[${code}]]></code></pre><p id="快">下一节</p>`,
  }), 'b', 'a.epub')
  expect(pageText(pages[0]!)).toContain('比较：a > b')
  expect(pageText(pages[0]!)).toContain(code)
  expect(pageText(pages[1]!)).toBe('下一节')
})

it('公式只取替代文本，代码保留换行和缩进', () => {
  const code = 'if ready:\n    start()\nfinish()'
  const { pages } = textBook(epub(3, undefined, {
    'OPS/第二章.xhtml': '<h1>例题</h1><p><m:math xmlns:m="http://www.w3.org/1998/Math/MathML" alttext="x²"><msup><mi>x</mi><mn>2</mn></msup></m:math><math><mi>y</mi></math></p><p><math alttext="∅"/></p><p><math alttext="*"/></p><p><math alttext="|x|"/></p><svg><svg></svg><text>图内文字</text></svg><pre><code>' + code + '</code></pre>',
  }), 'b', 'a.epub')
  expect(pageText(pages[1]!)).toContain('x²〔公式未提取〕')
  expect(pageText(pages[1]!)).toContain('∅')
  expect(pageText(pages[1]!)).toContain('*')
  expect(pageText(pages[1]!)).toContain('|x|')
  expect(pageText(pages[1]!)).not.toContain('图内文字')
  expect(pageText(pages[1]!)).toContain(code)
})

it('顺着清单找文字替代文件，低级标题也能分章，循环引用报错', () => {
  const make = (to: string) => epub(3, undefined, {
    'OPS/book.opf': `<package><manifest><item id="a" href="a.bin" fallback="b"/><item id="b" href="b.bin" fallback="${to}"/>
      <item id="c" href="第二章.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>`,
    'OPS/第二章.xhtml': '<h2>Chapter 1</h2><p>甲</p><h2>Chapter 2</h2><p>乙</p>',
  })
  expect(textBook(make('c'), 'b', 'a.epub').book.chapters.map(c => c.title)).toEqual(['Chapter 1', 'Chapter 2'])
  expect(() => textBook(make('a'), 'b', 'a.epub')).toThrow('broken')
})

it('缺少标题时不把首段正文放进会随课程分享的目录', () => {
  const { book, pages } = textBook(epub(3, undefined, { 'OPS/nav.xhtml': '<nav/>' }), 'b', 'a.epub')
  expect(book.chapters[0]?.title).toBe('正文')
  expect(pageText(pages[0]!)).toContain('位移 & 速度')
})

it.each(['第二章 力', '力'])('章标题「%s」早于正文锚点时，引言跟着新章', title => {
  const { book, pages } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': '<nav><a href="第二章.xhtml#p">力</a></nav>',
    'OPS/第二章.xhtml': `<h1>${title}</h1><p>引言</p><p id="p">内容</p>`,
  }), 'b', 'a.epub')
  expect(book.chapters.at(-1)).toMatchObject({ title: '力', from: 2, to: 2 })
  expect(pageText(pages[1]!)).toContain('引言')
})

it('长目录全选能存草稿，隔章勾选也能开课', () => {
  const picks = Array.from({ length: 301 }, (_, i) => [2 * i + 1, 2 * i + 1])
  expect(PicksSchema.parse([{ id: 'b0123456789', picks }])[0]?.picks).toEqual(picks)
  const chosen = Array.from({ length: 386 }, (_, i) => i)
  expect(DraftBooks.parse([{ id: 'b0123456789', chosen, range: [1, 386] }])[0]?.chosen).toEqual(chosen)
})

it('跨文件的小节续文归原节，无链接的父章引言可单选', () => {
  const { book, pages } = textBook(epub(3, undefined, {
    'OPS/nav.xhtml': '<nav><ol><li><span>第二章 力</span><ol><li><a href="text/first%20part.xhtml#s">速度</a></li></ol></li><li><a href="第二章.xhtml#a">加速度</a></li></ol></nav>',
    'OPS/text/first part.xhtml': '<h1>第二章 力</h1><p>引言</p><p id="s">速度</p>',
    'OPS/第二章.xhtml': '<h2>第二节 速度</h2><p>续文</p><p id="a">加速度</p>',
  }), 'b', 'a.epub')
  expect(picksOf(book, [2])).toEqual([[2, 2]])
  expect(pageText(pages[1]!)).toContain('续文')
  expect(pageText(pages[1]!)).not.toContain('引言')
})

it('目录指向原资源时，替代文件也有独立章节', () => {
  const { book } = textBook(epub(3, undefined, {
    'OPS/book.opf': '<package><manifest><item id="a" href="a.bin" fallback="b"/><item id="b" href="第二章.xhtml" media-type="application/xhtml+xml"/><item id="n" href="nav.xhtml" properties="nav"/></manifest><spine><itemref idref="a"/></spine></package>',
    'OPS/nav.xhtml': '<nav><a href="a.bin">替代内容</a></nav>',
    'OPS/第二章.xhtml': '<p>文字</p>',
  }), 'b', 'a.epub')
  expect(book.chapters[0]?.title).toBe('替代内容')
})
