/** 导师的提问：点选项，或者自己写。选了选项的，照导师写的答案标出对错；自己写的交给导师看。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { AnswerRow, Choice } from '../../ui/answer.js'
import { TutorFace } from '../../ui/tutor.js'
import { Line, Roomy, Words } from '../../ui/words.js'
import { spot } from '../circle/spots.js'
import type { Item } from '../fold.js'
import { judged, rightOf } from '../../../model/lecture/ask.js'
import { skipExplanation } from '../../../model/lecture/instant.js'
import { aboutCircuits, lowerNames } from '../../../model/lecture/quantity-names.js'
import { shownOf } from '../../../model/lecture/said.js'
import { typedMath } from '../../../model/lecture/typed.js'
import { useLocale, useText } from '../text.js'

/** `[2/3 x^3]_0^4 = 4`：认式子的那一步不收方括号，先换成它收的 (⌊ ⌋)，排好再换回来。 */
const SQUARE = /\[([^[\]\u2e80-\uffef]*[+\-−*/^√][^[\]\u2e80-\uffef]*)\](?:_\(?([-−]?(?:\d+|[a-zA-Zπ∞]))\)?\^\(?([-−]?(?:\d+|[a-zA-Zπ∞]))\)?)?/g
const typesetIn = (text: string): string => (/[⌊⌋]/.test(text) ? typedMath(text) : typedMath(text.replace(SQUARE, (all, inside: string, from?: string, to?: string) => (/[a-zA-Z]{2}/.test(inside) ? all : `(⌊${inside}⌋)${from ? `_(${from})^(${to})` : ''}`)))
  .replace(/\(\\lfloor\s?|\(⌊/g, '[').replace(/\\rfloor\s?\)|⌋\)/g, ']'))
/** 讲电路时打的 gm、vo、RC 是一个量，不是两个字母相乘；1.25 mA、3 kΩ 的单位立着写。 */
const AMOUNT = /(\d)\s*((?:[munpkM]|\\mu ?)?(?:V|A|F|H|Hz|\\Omega)(?:\/(?:[munpkM]?(?:V|A)))?)(?![a-zA-Z_])/g
const inCircuit = (text: string): string => {
  if (!aboutCircuits(text)) return typesetIn(text)
  return typesetIn(lowerNames(text.replace(/(?<=[a-zA-Z\d)])-(?=[a-zA-Z(])/g, ' - '), true, (head, low) => `${head}_${low.length > 1 ? `(${low})` : low}`))
    .split(/(\$[^$]+\$)/).map((piece, i) => (i % 2 === 1
      ? piece.replace(AMOUNT, (_, n: string, unit: string) => `${n}\\ \\mathrm{${unit}}`)
      // 整条式子认不出来的，量名自己也要放低
      : piece.replace(/([a-zA-Z])_(?:\((\w+)\)|([\wπ]))/g, (_, head: string, word?: string, one?: string) => `$${head}_{${word ? `\\mathrm{${word}}` : one}}$`))).join('')
}
/** 学习者打的式子排成式子。键盘上打不出 π 和 √，都是打 pi、sqrt；挨着运算符号的 I1 是 I₁。单位留在外面，不然排成斜的。 */
export const typed = (text: string): string => (text.includes('$') ? text : inCircuit(text
  .replace(/∫\s*\(\s*([^()到]{1,6}?)\s*到\s*([^()到]{1,6}?)\s*\)/g, '∫_($1)^($2) ')
  .replace(/(?<=[\d)]\s*)(?<!\*\s*)\*(?=\s*[\d(])/g, '×').replace(/(?<![a-zA-Z\\])pi(?![a-zA-Z])/g, 'π').replace(/(?<![a-zA-Z])sqrt\s*(?=\()/g, '√')
  .replace(/(?<![a-zA-Z])([A-Z])(\d)(?=\s*[=+\-*/×])|(?<=[=+\-*/×]\s*)([A-Z])(\d)(?![\d.a-zA-Z])/g, (_, a: string, i: string, b: string, j: string) => `${a ?? b}_${i ?? j}`))
  .replace(/(\d)\s*((?:[cmknμ]?m|[mk]?g|[mkM]?[NVAWJ]|[kM]?Hz|k?Pa|s|min|h|Ω)(?:\/[sh])?(?:\^?[23²³])?)\$/g, (_, n: string, unit: string) => `${n}$ ${unit.replace(/\^?2$/, '²').replace(/\^?3$/, '³')}`))
/** 选项都不长，就两个一排，好把图和题放在同一屏。汉字算两格，公式里的命令算一格。 */
export const paired = (options: readonly string[]): boolean => options.length > 2 && options.every((option) => {
  const seen = shownOf(option).replace(/\\(?:[dt]?frac|left|right|text|mathrm|,)|[{}$_^]/g, '').replace(/\\[a-zA-Z]+/g, 'x')
  return !option.includes('\n') && [...seen].reduce((sum, ch) => sum + (/[\u2e80-\uffef]/.test(ch) ? 2 : 1), 0) <= 38
})

/** `shared`：存成文件的课，答完提醒一句，后面回应的是当时那位同学。 */
export function AskCard({ item, shared = false, onReply }: { readonly item: Extract<Item, { kind: 'ask' }>; readonly shared?: boolean; readonly onReply: (segmentId: string, text: string | null) => Promise<void> }): ReactNode {
  const copy = useText()
  const zh = useLocale() === 'zh'
  const [busy, setBusy] = useState(false)
  const reply = async (text: string | null): Promise<void> => {
    setBusy(true)
    try { await onReply(item.segmentId, text) } finally { setBusy(false) }
  }
  const { options = [], question } = item.action
  const open = item.reply === undefined
  const picked = options.some((option) => option === item.reply)
  // 自己写的那种，对不对等导师回，先不把答案摊开
  const right = open || (item.reply !== null && !picked) ? undefined : rightOf(item.action)
  const verdict = judged(item.action, item.reply)
  const markOf = (option: string): string | undefined => (open ? undefined : option === right ? 'right' : option === item.reply ? (verdict === false ? 'wrong' : 'picked') : 'rest')
  return (
    <Roomy><div className="dt2-wb-ask" data-dt2-wb-ask={open ? 'open' : 'closed'}>
      <span className="dt2-wb-tag"><TutorFace size={24} />{copy.askTag}</span>
      <div className="dt2-wb-question" {...spot('q', copy.spots.quote(question))}><Words text={shownOf(question)} /></div>
      {options.length > 0 && <div className="dt2-wb-options" data-pair={paired(options) ? '' : undefined}>{options.map((option, i) => <Choice key={i} index={i} chosen={item.reply === option} disabled={!open || busy} onPick={() => { void reply(option) }} data-mark={markOf(option)}><span {...spot(`o${i}`, copy.spots.quote(option))}><Line text={shownOf(option)} /></span></Choice>)}</div>}
      {open && (
        <AnswerRow symbols hand={!shared} placeholder={options.length > 0 ? copy.replyInstead : copy.replyPlaceholder} send={copy.submit} disabled={busy} onSend={reply}>
          <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-wb-act="skip-ask" disabled={busy} onClick={() => { void reply(null) }}>{copy.skipAsk}</button>
        </AnswerRow>
      )}
      {right !== undefined && <p className="dt2-wb-verdict" role="status" data-right={verdict}>{verdict ? <b>{copy.askRight}</b> : <>{verdict === false && <b>{copy.askWrong}</b>}{copy.askAnswer}<Line text={shownOf(right)} /></>}</p>}
      {!open && !picked && <p className="dt2-wb-yours">{item.reply === null ? copy.skipped : <>{copy.yourAnswer}<Line text={picked ? shownOf(item.reply ?? '') : typed(item.reply ?? '')} /></>}</p>}
      {item.reply === null && right !== undefined && !skipExplanation(item.action) && (
        <p className="dt2-wb-muted" data-dt2-wb-skip-help>
          {zh ? `想知道理由？有导师在时，点「${copy.interrupt}」问“为什么是` : `To ask why, choose “${copy.interrupt}” in a live lesson and ask “How did we get `}
          <Line text={shownOf(right)} />{zh ? '？”' : '?”'}
        </p>
      )}
      {!open && shared && !item.action.replies && <p className="dt2-wb-muted">{copy.sharedNote}</p>}
    </div></Roomy>
  )
}
