/**
 * 把一个网页拆成一行行字、几个小标题和里面的链接。只要字，不跑网页里的脚本。
 *
 * - 课程网站的日程多半是一张表：一行一讲，格子用「 | 」隔开，导师看得出哪天讲什么、读什么。
 * - 导航栏、页脚的字不要，里面的链接要留着：「日程」「作业」常常只在导航栏里。
 */
export interface Row { readonly text: string; /** 小标题，1 最大。 */ readonly level?: 1 | 2 | 3 | undefined }
export interface Link { readonly text: string; readonly href: string }
export interface Page { readonly title: string; readonly rows: Row[]; readonly links: Link[] }

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '·', copy: '©', times: '×', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', rarr: '→', larr: '←', le: '≤', ge: '≥', ne: '≠', minus: '−', deg: '°', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', theta: 'θ' }
const decode = (text: string): string => text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name: string) => {
  if (!name.startsWith('#')) return NAMED[name] ?? NAMED[name.toLowerCase()] ?? whole
  const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
  return (code === 9 || code === 10 || code === 13 || code > 31) && code < 0x110000 && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : ' '
})
const tidy = (text: string): string => text.replace(/[\p{Cc}\u200b-\u200f\ufeff]/gu, ' ').replace(/\s+/g, ' ').trim()

/** 别处拿来的一小段字：`&amp;` 换回来，多的空白去掉。 */
export const wordsOf = (text: string): string => tidy(decode(text))

/** 空格子多的表，两头会剩一串竖线。一个个数过去，不用正则：几千个空格子能把正则卡死。 */
function trimBars(text: string): string {
  let [from, to] = [0, text.length]
  while (from < to && ' |'.includes(text[from]!)) from += 1
  while (to > from && ' |'.includes(text[to - 1]!)) to -= 1
  return text.slice(from, to)
}

const MUTE = /^(script|style|noscript|template|iframe|object|select|button)$/
const ASIDE = /^(nav|footer|aside)$/
const BLOCK = /^(address|article|aside|blockquote|body|br|caption|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|html|li|main|nav|ol|p|pre|section|summary|table|tbody|thead|tfoot|tr|ul)$/
/** 一个标签写到哪为止，引号里的「>」不算。太长或者引号没配对的，就到下一个「>」。 */
const LONGEST = 8000
function tagEnd(html: string, from: number): number {
  let quote = ''
  for (let i = from; i < Math.min(html.length, from + LONGEST); i += 1) {
    const one = html[i]!
    if (quote) { if (one === quote) quote = '' } else if (one === '"' || one === "'") quote = one
    else if (one === '>') return i
  }
  return html.indexOf('>', from)
}
interface Tag { readonly name: string; readonly close: boolean; readonly attributes: string }
/** 从头到尾扫一遍，不回头：别人的网页写得再怪，也不会把 DSH 卡住。 */
export function scan(html: string, onWords: (words: string) => void, onTag: (tag: Tag, at: number) => void, epub = false): void {
  const open = new Set<string>()
  let svg = 0
  for (let at = 0; at < html.length;) {
    const next = html.indexOf('<', at)
    if (!svg && next !== at) onWords(html.slice(at, next < 0 ? undefined : next))
    if (next < 0) return
    at = next
    if (html.startsWith('<!--', at)) { const end = html.indexOf('-->', at + 4); if (end < 0) return; at = end + 3; continue }
    if (epub && html.startsWith('<![CDATA[', at)) {
      const end = html.indexOf(']]>', at + 9)
      if (end < 0) return
      // 行末会统一解码实体，CDATA 里的 &lt; 等要保留原文。
      if (!svg) onWords(html.slice(at + 9, end).replaceAll('&', '&amp;'))
      at = end + 3
      continue
    }
    const head = /^<(\/?)((?:[a-z_][\w.-]*:)?[a-z][a-z\d-]*)/i.exec(html.slice(at, at + 80))
    if (!head && !/^<[!?]/.test(html.slice(at, at + 2))) { if (!svg) onWords('<'); at += 1; continue }
    const end = tagEnd(html, at + (head?.[0].length ?? 2))
    if (end < 0) return
    const attributes = html.slice(at + (head?.[0].length ?? 2), end)
    at = end + 1
    if (!head) continue
    const qualified = head[2]!.toLowerCase()
    const name = qualified.slice(qualified.indexOf(':') + 1)
    if (name === 'svg') {
      if (!attributes.endsWith('/')) svg = Math.max(0, svg + (head[1] ? -1 : 1))
      continue
    }
    if (svg) continue
    if (!MUTE.test(name)) { onTag({ name, close: head[1] === '/', attributes }, next); continue }
    if (head[1] || attributes.endsWith('/') || open.has(name)) continue
    // 不要的一整块跳过去。没写结束的，就只当没有这个标签
    const until = new RegExp(`</${qualified.replaceAll('.', '\\.')}`, 'gi')
    until.lastIndex = at
    const found = until.exec(html)
    if (found) at = found.index
    else open.add(name)
  }
}

function walk(html: string, whole: boolean, epub = false): Page {
  const rows: Row[] = []
  const links: Link[] = []
  let title = ''
  let line = ''
  let level: Row['level']
  let aside = 0, math = 0
  let naming = false
  let link: { href: string; text: string } | undefined
  let formula = false
  let pre = false
  let inCell = false
  const flush = (): void => {
    if (pre) {
      if (line.trim()) rows.push({ text: decode(line) })
    } else {
      const raw = epub && !inCell ? line : trimBars(tidy(line))
      const text = formula || /[\p{L}\p{N}]/u.test(raw) ? wordsOf(raw) : ''
      if (text) rows.push(level === undefined ? { text } : { text, level })
    }
    line = ''
    formula = false
  }
  scan(html, (words) => {
    if (math) return
    if (naming) { title += words; return }
    if (link) link.text += words
    if (whole || aside === 0) line += words
  }, ({ name, close, attributes }) => {
    if (epub && name === 'math') {
      if (close) math = Math.max(0, math - 1)
      else {
        const alt = /(?:^|\s)alttext\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attributes)
        if (!aside && !math) {
          formula = true
          line += (alt?.[1] ?? alt?.[2])?.trim() || '〔公式未提取〕'
        }
        if (!attributes.endsWith('/')) math++
      }
      return
    }
    if (math) return
    if (epub && name === 'pre') { flush(); pre = !close; return }
    if (pre) { if (name === 'br') line += '\n'; return }
    if (name === 'title') { naming = !close && title === ''; return }
    if (name === 'a') {
      if (link) { const text = wordsOf(link.text); if (text) links.push({ text, href: link.href }) }
      const href = close ? undefined : /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes)
      link = href ? { href: decode(href[1] ?? href[2] ?? href[3] ?? '').trim(), text: '' } : undefined
      return
    }
    // 格子里分了几段的，还算同一格
    if (name === 'td' || name === 'th') { if (close) line += ' | '; inCell = !close; return }
    if (BLOCK.test(name)) {
      if (inCell && !/^(tr|table|tbody)$/.test(name)) line += name === 'li' && !close ? ' · ' : ' '
      else { flush(); if (name === 'li' && !close) line = '· ' }
    }
    if (epub ? name === 'nav' : ASIDE.test(name)) aside = Math.max(0, aside + (close ? -1 : 1))
    const heading = /^h([1-4])$/.exec(name)?.[1]
    if (heading && !inCell) level = close ? undefined : Math.min(3, Number(heading)) as 1 | 2 | 3
    if (name === 'tr' || name === 'table') inCell = false
  }, epub)
  flush()
  return { title: wordsOf(title), rows, links }
}

export const sizeOf = (rows: readonly Row[]): number => rows.reduce((sum, { text }) => sum + text.length, 0)
/** 少于这么多字，就当没读到东西：多半靠脚本才显示，或者只有一张图。 */
export const THIN = 400

/** 去掉导航以后几乎不剩什么，说明这个网站把正文也写在导航里，那就全要。 */
export function pageOf(html: string, source: 'web' | 'epub' = 'web'): Page {
  const main = walk(html, false, source === 'epub')
  return source === 'epub' || sizeOf(main.rows) >= THIN ? main : walk(html, true)
}

/** DeepSeek 抓回来的正文是 Markdown，也可能就是一段段字。 */
export function plainPage(text: string, title: string): Page {
  const links: Link[] = []
  const rows = text.split(/\r?\n/).flatMap((raw): Row[] => {
    if (/^[\s:|-]*$/.test(raw)) return []
    const clean = trimBars(tidy(raw.replace(/!\[[^[\]]{0,300}\]\([^()]{0,2000}\)/g, ' ').replace(/\[([^[\]]{1,300})\]\(([^()]{1,2000})\)/g, (_, words: string, to: string) => { links.push({ text: tidy(words), href: to.trim().split(/\s/)[0]!.replace(/^<|>$/g, '') }); return words })
      .replace(/(\*\*|__|`)/g, '')))
    const heading = /^(#{1,4})\s+(.+)$/.exec(clean)
    if (heading) return [{ text: heading[2]!, level: Math.min(3, heading[1]!.length) as 1 | 2 | 3 }]
    const said = clean.replace(/^[-*+]\s+/, '· ')
    return /[\p{L}\p{N}]/u.test(said) ? [{ text: said }] : []
  })
  return { title, rows, links }
}
