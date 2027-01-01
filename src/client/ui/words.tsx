/** 导师写的字：代码、`**重点**`，还有 `$x^2$` 这样的公式。课程、提问和表格都用它，不会把 $ 和星号原样露出来。 */
import type { ReactNode } from 'react'
import { createContext, Fragment, useContext } from 'react'

import { splitIpa } from '../../model/lecture/ipa-tap.js'
import { dollared, uncoded } from '../../model/lecture/loose.js'
import { struck } from '../../model/text.js'
import { InlineRichText, RichText } from '../views/rich-text.js'
import { closing, Held, holdable, opening } from './hold.js'
import { IpaButton } from './ipa.js'
import { tex } from './tex.js'

/** 「$5 和 $10」是钱：开头的 $ 后面、结尾的 $ 前面不能是空格，结尾的 $ 后面不能是数字。 */
const MATH = /(\$\$[^$]+\$\$|\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/

/** 题目、选项和解析里的分数、积分按正常大小排。夹在行里的那种小分数，做题的时候得凑近了看。 */
const RoomyContext = createContext(false)
export const Roomy = ({ children }: { readonly children: ReactNode }): ReactNode => <RoomyContext.Provider value>{children}</RoomyContext.Provider>
const TALL = /\\(?:[td]?frac|int|sum|prod|lim)(?![a-zA-Z])/
function Formula({ of }: { readonly of: string }): ReactNode {
  const roomy = useContext(RoomyContext) && TALL.test(of)
  return <span className="dt2-math" dangerouslySetInnerHTML={{ __html: tex(roomy ? `\\displaystyle ${of}` : of) }} />
}

type Plain = (text: string) => ReactNode
const withIpa = (around: string, next: Plain): Plain => (text) => {
  const parts = splitIpa(text, around)
  if (parts.length === 1 && parts[0]!.kind === 'text') return next(text)
  return parts.map((part, i) => (part.kind === 'ipa' ? <IpaButton key={i} raw={part.raw} phoneme={part.key} /> : <Fragment key={i}>{next(part.text)}</Fragment>))
}
const asIs: Plain = (text) => text
function withMath(text: string, plain: Plain): ReactNode {
  const pieces = text.split(MATH)
  const bare = (piece: string): string => piece.replace(/^\$+|\$+$/g, '')
  const tied = (i: number): boolean => i % 2 === 1 && i < pieces.length && holdable(bare(pieces[i]!))
  return pieces.map((piece, i) => {
    if (i % 2 === 0) {
      const from = tied(i - 1) ? closing(piece).length : 0
      const to = tied(i + 1) ? opening(piece.slice(from)).length : 0
      return <Fragment key={i}>{plain(piece.slice(from, piece.length - to))}</Fragment>
    }
    const math = <Formula key={i} of={bare(piece)} />
    if (!tied(i)) return math
    // 夹在两个公式中间、整段都是标点的，算前一个的
    const before = pieces[i - 1]!
    const lead = opening(tied(i - 2) ? before.slice(closing(before).length) : before)
    const tail = closing(pieces[i + 1]!)
    return lead || tail ? <Held key={i}>{lead}{math}{tail}</Held> : math
  })
}

/** 加粗。`2**3**2` 和 `**kwargs` 是代码，不算：开头的星号前面不能是字母数字，里外都不能贴着空格。 */
const BOLD = /((?<![\w)\]*])\*\*(?![\s*])[^*\r\n]*[^*\s]\*\*(?!\w))/
const dress = (plain: Plain, around?: string) => (text: string): ReactNode => {
  const raw = dollared(struck(text))
  const leaf = around === undefined ? plain : withIpa(around, plain)
  return raw.split(BOLD).map((piece, i) => (i % 2 === 1 ? <b key={i}>{withMath(piece.slice(2, -2), leaf)}</b> : <Fragment key={i}>{withMath(piece, leaf)}</Fragment>))
}
const dressed = dress(asIs)

/** 题目、选项、原因：可能有代码块。 */
export const Words = ({ text }: { readonly text: string }): ReactNode => <RichText text={uncoded(text)} plain={dressed} />
/** 课名、目标、要点这类一行的字。`around`：周围上下文（如整张表），用于判断纯 ASCII 音标。 */
export const Line = ({ text, around }: { readonly text: string; readonly around?: string }): ReactNode => <InlineRichText text={uncoded(text)} plain={around === undefined ? dressed : dress(asIs, around)} />

const safe = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 英文要整个词对上，中文照字找；长的先找，免得「线性组合」里只认出「组合」。一个字的太容易撞上，不认。 */
export function termPattern(words: readonly string[]): RegExp | null {
  const known = words.map((word) => word.trim()).filter((word) => word.length > 1).sort((a, b) => b.length - a.length)
  return known.length === 0 ? null : new RegExp(`(${known.map((word) => (/^[\x20-\x7e]+$/.test(word) ? `(?<![A-Za-z0-9])${safe(word)}(?![A-Za-z0-9])` : safe(word))).join('|')})`, 'i')
}
/** 里面的新词能点：点一下，给一句大白话。 */
export function LineWithTerms({ text, words, open, tip, onTap }: { readonly text: string; readonly words: readonly string[]; readonly open: string | null; readonly tip: string; readonly onTap: (word: string) => void }): ReactNode {
  const pattern = termPattern(words)
  if (!pattern) return <Line text={text} />
  const nameOf = (piece: string): string => words.find((word) => word.trim().toLowerCase() === piece.toLowerCase()) ?? piece
  const plain: Plain = (piece) => piece.split(pattern).map((bit, i) => (i % 2 === 1
    ? <button key={i} type="button" className="dt2-term" title={tip} aria-expanded={open === nameOf(bit)} data-dt2-term={nameOf(bit)} onClick={() => onTap(nameOf(bit))}>{bit}</button>
    : bit))
  return <InlineRichText text={uncoded(text)} plain={dress(plain)} />
}
