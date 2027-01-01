/** 一步一行地写过程：前面自己编号，回车写下一步，和导师说的「第几步」对得上。 */
import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'

import { LINE_MAX, LINES_MAX } from '../../model/course/work.js'
import { useSymbols } from '../ui/symbol-pad.js'
import { imageIn } from './desk.js'

const cut = (lines: readonly string[]): string[] => lines.slice(0, LINES_MAX).map((line) => line.slice(0, LINE_MAX))
/** 认好的几行放在光标那一步：那一步空着就从那里开始，写了字就接在后面。 */
export function placed(lines: readonly string[], at: number, added: readonly string[]): { readonly lines: string[]; readonly at: number } {
  const here = lines[at] ?? ''
  const next = here.trim() === '' ? [...lines.slice(0, at), ...added, ...lines.slice(at + 1)] : [...lines.slice(0, at + 1), ...added, ...lines.slice(at + 1)]
  return { lines: cut(next), at: Math.min(LINES_MAX - 1, at + added.length - (here.trim() === '' ? 1 : 0)) }
}

export function Steps({ lines, at, mark, disabled, label, first, onChange, onImage, children }: {
  readonly lines: readonly string[]
  /** 光标在第几步，从 0 数起。放在外面，手写认好的字才知道插在哪。 */
  readonly at: { current: number }
  /** 导师说的那一步。 */
  readonly mark?: number | undefined
  readonly disabled: boolean; readonly label: (no: number) => string; readonly first: string
  readonly onChange: (lines: readonly string[]) => void
  readonly onImage: (file: File) => void
  /** 和打符号的按钮放在一排：手写。 */
  readonly children?: ReactNode
}): ReactNode {
  const list = useRef<HTMLOListElement | null>(null)
  /** 换了行以后，光标要去哪。 */
  const goal = useRef<readonly [row: number, spot: number] | null>(null)
  const rows = lines.length > 0 ? lines : ['']
  /** 光标在哪一步，符号就打进哪一步。还没点过就打进最后一步。 */
  const [near, setNear] = useState(at.current)
  const here = Math.min(near, rows.length - 1)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const signs = useSymbols(input, { on: true, text: rows[here] ?? '', off: disabled })
  useLayoutEffect(() => {
    if (!goal.current) return
    const [row, spot] = goal.current
    goal.current = null
    const box = list.current?.querySelectorAll('textarea')[row]
    box?.focus({ preventScroll: true })
    box?.setSelectionRange(spot, spot)
    box?.scrollIntoView?.({ block: 'nearest' })
  })
  const go = (next: readonly string[], row: number, spot: number): void => { goal.current = [row, spot]; onChange(cut(next)) }
  const onKeyDown = (row: number) => (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (signs.onKeyDown(event) || event.nativeEvent.isComposing || event.keyCode === 229) return
    const { selectionStart: from, selectionEnd: to, value } = event.currentTarget
    if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault()
      if (rows.length < LINES_MAX) go([...rows.slice(0, row), value.slice(0, from), value.slice(to), ...rows.slice(row + 1)], row + 1, 0)
    } else if (event.key === 'Backspace' && from === 0 && to === 0 && row > 0) {
      event.preventDefault()
      const before = rows[row - 1]!
      go([...rows.slice(0, row - 1), before + value, ...rows.slice(row + 1)], row - 1, before.length)
    } else if ((event.key === 'ArrowUp' && from === 0 && row > 0) || (event.key === 'ArrowDown' && to === value.length && row < rows.length - 1)) {
      event.preventDefault()
      const box = list.current?.querySelectorAll('textarea')[row + (event.key === 'ArrowUp' ? -1 : 1)]
      box?.focus()
    }
  }
  const onPaste = (row: number) => (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const file = imageIn(event.clipboardData)
    if (file) { event.preventDefault(); onImage(file); return }
    const pasted = event.clipboardData.getData('text').replace(/\r/g, '').split('\n').filter((line) => line.trim() !== '')
    if (pasted.length < 2) return
    event.preventDefault()
    const { selectionStart: from, selectionEnd: to, value } = event.currentTarget
    const last = pasted.at(-1)!
    go([...rows.slice(0, row), value.slice(0, from) + pasted[0]!, ...pasted.slice(1, -1), last + value.slice(to), ...rows.slice(row + 1)], row + pasted.length - 1, last.length)
  }
  return (
    <>
    <ol ref={list} className="dt2-written" data-dt2-steps={rows.length}>
      {rows.map((line, row) => (
        <li key={row} data-mark={mark === row + 1 ? '' : undefined}>
          <span aria-hidden="true">{row + 1}</span>
          <textarea ref={row === here ? input : undefined} {...signs.box} rows={1} value={line} maxLength={LINE_MAX} readOnly={disabled} spellCheck={false} aria-label={label(row + 1)} placeholder={rows.length === 1 ? first : undefined}
            onFocus={(event) => { at.current = row; input.current = event.currentTarget; setNear(row) }} onChange={(event) => onChange(rows.map((one, i) => (i === row ? event.target.value.replace(/\n/g, ' ') : one)))} onKeyDown={onKeyDown(row)} onPaste={onPaste(row)} />
        </li>
      ))}
    </ol>
    <div className="dt2-work-tools">{signs.node}{children}</div>
    </>
  )
}
