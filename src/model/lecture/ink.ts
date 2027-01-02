/**
 * 板书文字的解析：把模型写的一小段 Markdown 拆成块，再拆成「一笔一笔出现」的最小单位。
 *
 * 宿主端用它检查「要圈的字在不在这块板书里」，界面用它逐字显示和定位，两边用同一份规则，
 * 所以检查通过的圈，界面一定找得到。不依赖 zod、React 和宿主。
 */
import { struck } from '../text.js'
import { healed, unswallowed } from './heal.js'
import { splitIpa } from './ipa-tap.js'
import { dollared } from './loose.js'
import { scripts } from './unmarked.js'

export interface CharUnit { readonly kind: 'char'; readonly ch: string; readonly bold: boolean; readonly code: boolean; readonly phoneme?: string }
export interface MathUnit { readonly kind: 'math'; readonly tex: string; readonly display: boolean }
/** 公式和音标各自整个算一个单位：一起出现，也只能整个圈住。 */
export type Unit = CharUnit | MathUnit

export type BlockKind = 'heading' | 'text' | 'bullet' | 'number' | 'code' | 'math'
export interface Block { readonly kind: BlockKind; readonly marker?: string; readonly units: readonly Unit[] }

const INLINE = /\$(?!\s)([^$\n]*[^$\s])\$(?!\d)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g

function chars(text: string, bold: boolean, code: boolean): CharUnit[] {
  return Array.from(text, (ch) => ({ kind: 'char', ch, bold, code }))
}

function inline(text: string, bold = false, around = text): Unit[] {
  const out: Unit[] = []
  let last = 0
  const pushPlain = (segment: string): void => {
    for (const part of splitIpa(segment, around)) {
      if (part.kind === 'ipa') out.push({ kind: 'char', ch: part.raw, phoneme: part.key, bold, code: false })
      else out.push(...chars(part.text, bold, false))
    }
  }
  for (const match of text.matchAll(INLINE)) {
    pushPlain(text.slice(last, match.index))
    if (match[1] !== undefined) out.push({ kind: 'math', tex: match[1].trim(), display: false })
    // 粗体里还可能有公式或代码，再拆一层
    else if (match[2] !== undefined) out.push(...inline(match[2], true, around))
    else if (match[3] !== undefined) out.push(...chars(match[3], bold, true))
    last = match.index + match[0].length
  }
  pushPlain(text.slice(last))
  return out
}

/** 模型有时把换行多转义一次。只有整段没有真换行时才还原，避免改坏代码和公式（`\nabla`、`\neq`）。 */
export function normalizeInk(text: string): string {
  const unix = unswallowed(struck(text)).replace(/\r\n?/g, '\n')
  return unix.includes('\n') ? unix : unix.replace(/\\n(?![a-zA-Z])/g, '\n')
}

/** 开头是编号的一行：「1. 先算」「2、再代入」。小数「3.9 kΩ」和并列的数「4、8、9 号还没查」不是编号。 */
function numberedLine(line: string, before: Block | undefined): RegExpExecArray | null {
  const found = /^(\d{1,2})[.)、]\s*(.*)$/.exec(line)
  if (!found || /^\d+\.\d/.test(line)) return null
  if (!/^\d+、\d/.test(line)) return found
  const goesOn = before?.kind === 'number' && Number.parseInt(before.marker ?? '', 10) === Number(found[1]) - 1
  return goesOn || (found[1] === '1' && !/^\d+\s*[、和]/.test(found[2]!)) ? found : null
}

export function parseInk(source: string): Block[] {
  const blocks: Block[] = []
  const lines = dollared(normalizeInk(source)).split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? ''
    const trimmed = line.trim()
    if (trimmed === '') continue
    if (trimmed.startsWith('```')) {
      const body: string[] = []
      for (i += 1; i < lines.length && !(lines[i] ?? '').trim().startsWith('```'); i += 1) body.push(lines[i] ?? '')
      blocks.push({ kind: 'code', units: chars(body.join('\n'), false, true) })
      continue
    }
    if (trimmed.startsWith('$$')) {
      let tex = trimmed.slice(2)
      while (!tex.includes('$$') && i + 1 < lines.length) tex += `\n${lines[(i += 1)] ?? ''}`
      blocks.push({ kind: 'math', units: [{ kind: 'math', tex: tex.split('$$')[0]?.trim() ?? '', display: true }] })
      continue
    }
    const heading = /^#{1,4}\s+(.*)$/.exec(trimmed)
    const bullet = /^[-*•]\s+(.*)$/.exec(trimmed)
    const numbered = numberedLine(trimmed, blocks.at(-1))
    if (heading) blocks.push({ kind: 'heading', units: inline(heading[1] ?? '', true, source) })
    else if (bullet) blocks.push({ kind: 'bullet', marker: '•', units: inline(bullet[1] ?? '', false, source) })
    else if (numbered) blocks.push({ kind: 'number', marker: `${numbered[1]}.`, units: inline(numbered[2] ?? '', false, source) })
    else blocks.push({ kind: 'text', units: inline(trimmed, false, source) })
  }
  return blocks
}

/** 一句话里的字和公式。话里的「1.」「-」照原样写，不当成列表。 */
export const lineUnits = (text: string): Unit[] => inline(dollared(struck(text)).replace(/\s*\n\s*/g, ' ').replace(/\$\$/g, '$').trim())

export function unitsOf(blocks: readonly Block[]): Unit[] {
  return blocks.flatMap((block) => block.units)
}

/** 比较时忽略空白、大小写和 Markdown 记号，模型照抄板书时常在这些地方有出入。 */
const plain = (text: string): string => struck(text).replace(/\*\*|\\mathrm(?![a-zA-Z])|[`$\s{}]/g, '').replace(/ː/g, ':').toLowerCase()

/** 找到一段原文对应的单位范围（两端都包含）。找不到返回 null。 */
export function findSnippet(units: readonly Unit[], snippet: string): { from: number; to: number } | null {
  if (plain(snippet) === '') return null
  return found(units, plain(snippet), plain) ?? found(units, looser(dollared(snippet)), looser)
}
/** 没写 $ 的式子排成公式以后，括号、空格、负号的写法会变。照原话找不到，就不看这些再找一次。 */
const SIGN: Readonly<Record<string, string>> = { '\\frac{1}{2}': '½', '\\cdot': '·', '\\times': '×', '\\div': '÷', '\\sqrt': '√' }
const looser = (text: string): string => plain(scripts(text).replace(/\\frac\{1\}\{2\}|\\(?:cdot|times|div|sqrt)(?![a-zA-Z])/g, (all) => SIGN[all]!)).replace(/\\,|\\(?=[a-z])|[()]/g, '').replace(/−/g, '-').replace(/′|″/g, (all) => (all === '′' ? "'" : "''"))
function found(units: readonly Unit[], needle: string, plain: (text: string) => string): { from: number; to: number } | null {
  if (needle === '') return null
  let hay = ''
  const owner: number[] = []
  units.forEach((unit, index) => {
    const piece = plain(unit.kind === 'char' ? unit.ch : unit.tex)
    hay += piece
    for (let i = 0; i < piece.length; i += 1) owner.push(index)
  })
  const at = hay.indexOf(needle)
  if (at < 0) return null
  return { from: owner[at] ?? 0, to: owner[at + needle.length - 1] ?? 0 }
}

/** 整块板书里的公式，宿主端逐个试排。 */
export function formulasIn(source: string): string[] {
  return unitsOf(parseInk(source)).flatMap((unit) => (unit.kind === 'math' ? [unit.tex] : []))
}

/** 一整条都是公式的地方（推导的一行、矩阵的一格），导师多写的 $ 去掉，写坏的补好。 */
export const bareTex = (tex: string): string => healed(tex.trim().replace(/^\$+|\$+$/g, '').trim())

export { plainMath } from './labels.js'

/** 写这一样要花几份工夫：一个字一份，公式按长短算，免得长公式一下子蹦出来。 */
export const weightOf = (unit: Unit): number => (unit.kind === 'char' ? 1 : Math.min(28, Math.max(2, Math.round(unit.tex.replace(/\\[a-zA-Z]+|[{}\s&]/g, '').length * 0.9))))
