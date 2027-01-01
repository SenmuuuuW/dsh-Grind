/** 选项按钮和写回答的一行，白板提问、举手提问和复习出题都用它们。 */
import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react'
import { useRef, useState } from 'react'

import { HandDesk, imageIn } from '../write/desk.js'
import type { Written } from '../write/from-board.js'
import { useWriteText } from '../write/text.js'
import { Icon } from './icons.js'
import { useSymbols } from './symbol-pad.js'

export function Choice({ index, chosen = false, disabled, onPick, children, ...data }: {
  readonly index: number; readonly chosen?: boolean; readonly disabled: boolean; readonly onPick: () => void; readonly children: ReactNode
  readonly [key: `data-${string}`]: unknown
}): ReactNode {
  // 没说对错的（摸底可以选好几个）选中就打勾；判过对错的，勾只给对的那一项。勾和叉占了字母的位置，字母挪到右边：解析里会提到它
  const mark = data['data-mark']
  // 鼠标停着没动，题目自己出来压在它下面，不算指着这一项
  const [near, setNear] = useState(false)
  const icon = mark === 'right' ? 'check' : mark === 'wrong' ? 'close' : chosen && mark === undefined ? 'check' : undefined
  return (
    <button type="button" className="dt2-choice" aria-pressed={chosen} disabled={disabled} onClick={onPick} onPointerMove={({ movementX, movementY }) => { if (movementX || movementY) setNear(true) }} onPointerLeave={() => setNear(false)} {...data} data-near={near ? '' : undefined} data-letter={mark !== undefined && icon ? String.fromCharCode(65 + index) : undefined}>
      <span className="dt2-choice-key" aria-hidden="true">{icon ? <Icon name={icon} size={16} /> : String.fromCharCode(65 + index)}</span>
      <span>{children}</span>
    </button>
  )
}

/** 回车发送，Shift 加回车换行。发送失败时写好的字留着。 */
export function AnswerRow({ placeholder, send, maxLength = 2000, disabled = false, autoFocus = false, symbols = false, hand = false, start = '', onSend, onDraft, children }: {
  readonly placeholder: string; readonly send: string; readonly maxLength?: number; readonly disabled?: boolean; readonly autoFocus?: boolean
  /** 这里会写到式子：旁边给一个打数学符号的按钮。 */
  readonly symbols?: boolean
  /** 不方便打字的能手写、放照片，认成文字再发。在白板上写好了来问的，打开时就带着。 */
  readonly hand?: boolean | Written
  /** 一打开就写在里面的字。 */
  readonly start?: string
  readonly onSend: (text: string) => Promise<void> | void
  /** 正在写的字，边写边告诉外面。 */
  readonly onDraft?: ((text: string) => void) | undefined
  /** 放在发送按钮左边的次要按钮。 */
  readonly children?: ReactNode
}): ReactNode {
  const brought = typeof hand === 'boolean' ? undefined : hand
  const [draft, setDraft] = useState(brought?.text ?? start)
  const write = useWriteText()
  const input = useRef<HTMLTextAreaElement | null>(null)
  const [desk, setDesk] = useState((brought?.strokes.length ?? 0) > 0)
  /** 手写板收起来时上面的字，再打开接着写。 */
  const ink = useRef(brought?.strokes)
  const [given, setGiven] = useState<File>()
  const text = draft.trim()
  const signs = useSymbols(input, { on: symbols, text: draft, off: disabled })
  const change = (next: string): void => { setDraft(next); onDraft?.(next.trim()) }
  /** 认好的字插在光标那里，打的字和写的字就能混着来。 */
  const put = (lines: readonly string[]): void => {
    const [from, to] = [input.current?.selectionStart ?? draft.length, input.current?.selectionEnd ?? draft.length]
    const added = lines.join('\n')
    change(`${draft.slice(0, from)}${added}${draft.slice(to)}`.slice(0, maxLength))
    requestAnimationFrame(() => { input.current?.focus({ preventScroll: true }); input.current?.setSelectionRange(from + added.length, from + added.length); input.current?.scrollIntoView?.({ block: 'nearest' }) })
  }
  const onPaste = (event: ClipboardEvent): void => { const file = hand === false ? undefined : imageIn(event.clipboardData); if (file) { event.preventDefault(); setGiven(file); setDesk(true) } }
  const [left, setLeft] = useState(false)
  const [nudged, setNudged] = useState(0)
  const submit = (): void => { if (disabled) return; if (left) setNudged((n) => n + 1); else if (text) void onSend(text) }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (signs.onKeyDown(event) || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    submit()
  }
  const row = (
    <form className="dt2-answer-row" onSubmit={(event) => { event.preventDefault(); submit() }}>
      <textarea ref={input} {...signs.box} autoFocus={autoFocus} className="dt2-answer-text" rows={1} value={draft} maxLength={maxLength} readOnly={disabled} placeholder={placeholder} aria-label={placeholder} onChange={(event) => change(event.target.value)} onKeyDown={onKeyDown} onPaste={onPaste} />
      {signs.node}
      {hand !== false && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-hand="open" aria-label={desk ? write.close : write.open} title={desk ? write.close : write.open} aria-expanded={desk} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={() => { setGiven(undefined); setDesk(!desk) }}><Icon name="write" /></button>}
      {children}
      <button type="submit" className={text ? 'dt2-btn dt2-btn-icon dt2-btn-accent' : 'dt2-btn dt2-btn-icon'} aria-label={send} title={send} disabled={disabled || (!text && !left)}><Icon name="send" /></button>
    </form>
  )
  if (hand === false) return row
  return (
    <div className="dt2-write">
      {desk && <HandDesk disabled={disabled} start={ink.current} onKeep={(strokes) => { ink.current = strokes }} given={given} onLeft={setLeft} nudged={nudged} onText={put} onClose={() => { setGiven(undefined); setDesk(false) }} />}
      {row}
    </div>
  )
}
