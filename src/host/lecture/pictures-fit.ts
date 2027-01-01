/** 哪些图能上课堂，哪些不要。只看文字、授权和文件头，不联网；图里到底画了什么，由导师看过再挑。 */
import type { Picture } from '../../model/lecture/types.js'
import { jpegSize } from '../book/photo-pdf.js'

/** 能给导师挑的一张。`shows` 是那篇文章里给它写的图注，比文件自己的说明更切题。 */
export interface Found extends Omit<Picture, 'src'> { readonly pick: string; readonly about: string; readonly url: string }

/** 能自由转发的授权。 */
export const FREE = /^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d)/i
/** 课堂上不该出现的。只看文件名和说明，尽量拦，导师挑的时候还会再看一遍。 */
const UNFIT = /\b(nud(e|es|ity)|naked|topless|erotic\w*|porn\w*|sex(ual)? (act|position)s?|genital\w*|penis|vulva|corpses?|cadavers?|beheadings?)\b|裸体|色情|情色|尸体/i
/** 网站的零件和装饰，什么都讲不明白。 */
const JUNK = /\b(logos?|icons?|wordmark|emblem|ambox|padlock|barnstar|question[ _]book|clip-?art|wallpapers?|avatar|emoji|mascot)\b|图标|徽标|壁纸|表情包|卡通素材/i
/** 卖图的网站：预览图都带水印，也不让转用。 */
const STOCK = /(^|\.)(shutterstock|istockphoto|gettyimages|alamy|dreamstime|123rf|depositphotos|freepik|vecteezy|pngtree|pinterest|adobestock|stock\.adobe|bigstockphoto|canstockphoto|nipic|58pic|588ku|699pic|ibaotu|vcg|quanjing|paixin|huitu|tukuppt)\./i

/** 说的是「一张什么样的图」，不是要找的东西。混在搜索词里会搜到讲摄影、讲显微镜的词条。大写的留着，可能是名字（Real Madrid）。 */
const ABOUT_PICTURES = /\b(high[ -](resolution|quality|res)|close[ -]?ups?|real|actual|realistic|macro|magnified|enlarged|detailed|labell?ed|photo(s|graphs?|graphy|graphic)?|pictures?|pics?|images?|micrographs?|photomicrographs?|illustrations?|diagrams?|of|the|an?)\b/g
/** 只留东西的名字。全去掉了就用原来的。 */
export const nameOf = (query: string): string => query.replace(ABOUT_PICTURES, ' ').replace(/[^\p{L}\p{N}'-]+/gu, ' ').trim() || query

/** 词尾不同也算同一个词（cells 和 cell，mitochondria 和 mitochondrion）。 */
const stem = (word: string): string => word.slice(0, Math.max(3, word.length - 2))
const stems = (text: string): string[] => [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length > 2 && !SMALL.has(word)).map(stem))]
const SMALL = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'its', 'how', 'why', 'what', 'when', 'where', 'which', 'into', 'than', 'then', 'they', 'learner', 'see', 'sees', 'shows', 'show', 'one', 'two', 'has', 'have', 'not', 'but', 'can', 'more'])
/** 标题和说明里有没有提到要找的东西。 */
export function mentions(text: string, name: string): boolean {
  const within = text.toLowerCase()
  return stems(name).some((word) => within.includes(word))
}
/** 提到了要找的东西几个词，占几成。 */
const share = (text: string, words: readonly string[]): number => {
  const within = text.toLowerCase()
  return words.length === 0 ? 0 : words.filter((word) => within.includes(word)).length / words.length
}
/** 越切题越大。说到要让学习者看见的那一点更要紧：讲这件事的词条里，图注常常不再提它的名字。 */
export const fitOf = (text: string, query: string, see: string): number => share(text, stems(query)) + 2 * share(text, stems(see))

export const unfit = (text: string): boolean => UNFIT.test(text) || JUNK.test(text)
export const isStock = (link: string): boolean => { try { return STOCK.test(new URL(link).hostname) } catch { return true } }

/** 说明里带着网页标签，去掉以后收成一行短的。 */
export const plain = (value: unknown, max: number): string => {
  const text = String(value ?? '').replace(/<(style|script)[^>]*>.*?<\/\1>/gis, '').replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|nbsp|thinsp|#160|#0?39);/g, (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', thinsp: ' ', '#160': ' ' })[name] ?? "'")
    .replace(/[\p{Cc}\s]+/gu, ' ').replace(/ ([,.;:)])/g, '$1').trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

export type ImageType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
/** 看文件开头认格式，不信对方说的。只认这四种，都不会带程序。 */
export function typeOf(bytes: Buffer): ImageType | null {
  const head = bytes.toString('latin1', 0, 12)
  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (/^GIF8[79]a/.test(head)) return 'image/gif'
  return head.startsWith('RIFF') && head.endsWith('WEBP') ? 'image/webp' : null
}
/** 从文件头里读宽和高。读不出来就不要这张。 */
export function sizeOf(bytes: Buffer): { readonly width: number; readonly height: number } | undefined {
  try {
    const type = typeOf(bytes)
    if (type === 'image/png') return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
    if (type === 'image/gif') return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) }
    if (type === 'image/webp') {
      const kind = bytes.toString('latin1', 12, 16)
      if (kind === 'VP8X') return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) }
      if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff }
      if (kind === 'VP8L') { const bits = bytes.readUInt32LE(21); return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) } }
      return undefined
    }
    const own = type === 'image/jpeg' ? jpegSize(bytes) : undefined
    return own && { width: own.w, height: own.h }
  } catch { /* 文件不完整 */ }
  return undefined
}
