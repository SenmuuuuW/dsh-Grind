/**
 * 打字框里的数学符号：一个小按钮，点开是一块符号面板；打完 `alpha` 会提示换成 α。
 *
 * - 点符号时光标一直留在打字框里。插进去用的是浏览器自己的「输入文字」，所以能撤销。
 * - 输入法正在拼字时，先让它把字落下来再插，不去动拼到一半的字。
 * - 面板开着没有，存在这台电脑上，几个打字框一起变。
 */
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject, SyntheticEvent } from 'react'
import { createContext, Fragment, useContext, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'

import { filled, groupsFor, namedBefore, SYMBOLS, wayOut } from '../../model/symbol-keys.js'
import type { SymbolGroup, SymbolKey } from '../../model/symbol-keys.js'
import { useLocale } from '../text.js'
import { Icon } from './icons.js'

const COPY = {
  zh: { name: '数学符号', out: '跳出括号', turn: (sign: string) => `换成 ${sign}`, groups: { common: '常用', greek: '希腊字母', calculus: '微积分和信号', sets: '集合 逻辑 几何' } },
  en: { name: 'Math symbols', out: 'Leave the bracket', turn: (sign: string) => `Change to ${sign}`, groups: { common: 'Common', greek: 'Greek', calculus: 'Calculus, signals', sets: 'Sets, logic, shapes' } },
} satisfies Record<'zh' | 'en', { groups: Record<SymbolGroup, string>; [name: string]: unknown }>

/** 正在学的是什么，用来决定哪一组排最前面。 */
export const SymbolTopic = createContext('')

const KEY = 'dsh-diagnostic-tutor:symbols'
let open: boolean | undefined
const listeners = new Set<() => void>()
const isOpen = (): boolean => {
  if (open === undefined) try { open = localStorage.getItem(KEY) === '1' } catch { open = false }
  return open
}
function setOpen(next: boolean): void {
  open = next
  // 存不下来（比如无痕窗口）也没关系，这一次照样生效
  try { localStorage.setItem(KEY, next ? '1' : '0') } catch { /* 忽略 */ }
  for (const listener of [...listeners]) listener()
}
const useOpen = (): boolean => useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener) } }, isOpen, () => false)

/** 上次翻到哪一组。换了主题就重新从最用得上的那组开始。 */
let last: { readonly topic: string; readonly group: SymbolGroup } | undefined

/** 按键上的字：`^{…}` 升上去，`_{…}` 降下来，`▮` 画成一个空格子。 */
function Face({ show }: { readonly show: string }): ReactNode {
  const plain = (text: string): ReactNode => text.split('▮').map((bit, i) => <Fragment key={i}>{i > 0 && <i />}{bit}</Fragment>)
  return show.split(/((?:[_^]\{[^}]*\})+)/).map((piece, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{plain(piece)}</Fragment>
    const [low, high] = ['_', '^'].map((mark) => piece.split(`${mark}{`)[1]?.split('}')[0])
    return low !== undefined && high !== undefined ? <span key={i}><sup>{plain(high)}</sup><sub>{plain(low)}</sub></span> : low !== undefined ? <sub key={i}>{plain(low)}</sub> : <sup key={i}>{plain(high!)}</sup>
  })
}

/** 方向键在一排按钮里走。上下照看到的行走，走到头就停住。 */
function walk(event: KeyboardEvent<HTMLElement>): HTMLElement | undefined {
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>('button')]
  const at = all.indexOf(event.target as HTMLElement)
  const here = all[at]
  if (!here) return undefined
  const rows = (way: 1 | -1): HTMLElement | undefined => {
    const past = all.filter((one) => (one.offsetTop - here.offsetTop) * way > 0)
    const line = way > 0 ? past[0]?.offsetTop : past.at(-1)?.offsetTop
    return past.filter((one) => one.offsetTop === line).sort((a, b) => Math.abs(a.offsetLeft - here.offsetLeft) - Math.abs(b.offsetLeft - here.offsetLeft))[0]
  }
  switch (event.key) {
    case 'ArrowRight': return all[at + 1] ?? here
    case 'ArrowLeft': return all[at - 1] ?? here
    case 'ArrowDown': return rows(1) ?? here
    case 'ArrowUp': return rows(-1) ?? here
    case 'Home': return all[0]
    case 'End': return all.at(-1)
    default: return undefined
  }
}

function Pad({ id, off, hold, onKey, onBack, out }: { readonly id: string; readonly off: boolean; readonly hold: (event: MouseEvent) => void; readonly onKey: (key: SymbolKey) => void; readonly onBack: () => void; readonly out: ReactNode }): ReactNode {
  const zh = useLocale() === 'zh'
  const copy = COPY[zh ? 'zh' : 'en']
  const topic = useContext(SymbolTopic)
  const groups = groupsFor(topic)
  const [group, setGroup] = useState<SymbolGroup>(last?.topic === topic ? last.group : groups[0]!)
  /** Tab 进来时停在哪个符号上。 */
  const [near, setNear] = useState(0)
  const pick = (next: SymbolGroup): void => { last = { topic, group: next }; setGroup(next); setNear(0) }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const next = walk(event)
    if (!next) return
    // 听课时方向键是上一步、下一步，在这里走的不算
    event.preventDefault()
    next.focus()
  }
  return (
    <div id={id} className="dt2-sym" role="group" aria-label={copy.name} onMouseDown={hold} onKeyDown={(event) => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); onBack() } }}>
      <div className="dt2-sym-top">
        <div className="dt2-sym-tabs" role="tablist" aria-label={copy.name} onKeyDown={onKeyDown}>
          {groups.map((one) => <button key={one} type="button" role="tab" className="dt2-sym-tab" aria-selected={one === group} tabIndex={one === group ? 0 : -1} data-dt2-symbols={one} onFocus={() => pick(one)} onClick={() => pick(one)}>{copy.groups[one]}</button>)}
        </div>
        {out}
      </div>
      <div className="dt2-sym-keys" role="tabpanel" aria-label={copy.groups[group]} onKeyDown={onKeyDown}>
        {SYMBOLS[group].map((key, i) => <button key={key.show} type="button" className="dt2-sym-key" title={key.name[zh ? 0 : 1]} aria-label={key.name[zh ? 0 : 1]} tabIndex={i === near ? 0 : -1} disabled={off} data-dt2-symbol={key.show} onFocus={() => setNear(i)} onClick={() => onKey(key)}><span><Face show={key.show} /></span></button>)}
      </div>
    </div>
  )
}

export interface Symbols {
  /** 放进打字框的 props 里。 */
  readonly box: Readonly<Record<'onSelect' | 'onInput' | 'onCompositionEnd', (event: SyntheticEvent<HTMLTextAreaElement>) => void>> & { readonly onCompositionStart: () => void }
  /** 这一下按键归符号管，打字框自己就不用再管了。 */
  readonly onKeyDown: (event: KeyboardEvent) => boolean
  /** 按钮和面板，紧跟在打字框后面。 */
  readonly node: ReactNode
}

/** `text` 是打字框里现在的字。`on` 为假的打字框（起课名、加单元）什么都不出现。 */
export function useSymbols(input: RefObject<HTMLTextAreaElement | null>, { on, text, off }: { readonly on: boolean; readonly text: string; readonly off: boolean }): Symbols {
  const copy = COPY[useLocale()]
  const id = useId()
  const shown = useOpen() && on
  /** 光标在第几个字后面。选中了一段、正在拼字时是 null，不提示。 */
  const [at, setAt] = useState<number | null>(null)
  const composing = useRef(false)
  const asked = useRef(false)
  const track = ({ selectionStart, selectionEnd }: HTMLTextAreaElement): void => setAt(composing.current || selectionStart !== selectionEnd ? null : selectionEnd)

  // 自己点开的，看不全就挪出来；上次开着留下来的不挪，免得一出题页面就跳
  useEffect(() => {
    if (shown && asked.current) document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' })
    asked.current = false
  }, [shown, id])

  const type = (from: number, to: number, words: string, caret: number): void => {
    const el = input.current
    if (!el || el.readOnly) return
    el.focus({ preventScroll: true })
    if (words === '') { el.setSelectionRange(caret, caret); track(el); return }
    // 放不下就不放，免得插进去半个
    if (el.maxLength >= 0 && el.value.length - (to - from) + words.length > el.maxLength) return
    el.setSelectionRange(from, to)
    if (!document.execCommand?.('insertText', false, words)) {
      el.setRangeText(words, from, to, 'end')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }
    el.setSelectionRange(caret, caret)
    track(el)
  }
  const press = ({ show, put = show }: SymbolKey): void => {
    const el = input.current
    if (!el) return
    const { selectionStart: from, selectionEnd: to } = el
    const { words, caret } = filled(put, el.value.slice(from, to))
    type(from, to, words, from + caret)
  }
  const named = on && !off && at !== null ? namedBefore(text, at) : undefined
  const swap = (): void => {
    if (!named || at === null) return
    const { words, caret } = filled(named.key.put ?? named.key.show)
    type(named.from, at, words, named.from + caret)
  }
  const out = shown && !off && !named && at !== null ? wayOut(text, at) : undefined
  const leave = (): void => { if (out !== undefined) type(out, out, '', out) }
  /** 鼠标、手指点下去时光标不离开打字框。正在拼字就放它离开：输入法会先把字落下来。 */
  const hold = (event: MouseEvent): void => { if (!composing.current) event.preventDefault() }

  const box: Symbols['box'] = {
    onSelect: ({ currentTarget }) => track(currentTarget),
    onInput: ({ currentTarget }) => track(currentTarget),
    onCompositionStart: () => { composing.current = true; setAt(null) },
    onCompositionEnd: ({ currentTarget }) => { composing.current = false; track(currentTarget) },
  }
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing || event.keyCode === 229 || (!named && out === undefined)) return false
    event.preventDefault()
    if (named) swap()
    else leave()
    return true
  }
  if (!on) return { box, onKeyDown, node: null }
  return {
    box, onKeyDown,
    node: (
      <>
        {named && <button type="button" className="dt2-sym-tip" tabIndex={-1} aria-label={copy.turn(named.key.show.replace('▮', ''))} title={copy.turn(named.key.show.replace('▮', ''))} data-dt2-symbol-tip="" onMouseDown={hold} onClick={swap}><b><Face show={named.key.show} /></b><kbd>Tab</kbd></button>}
        <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-wb-act="symbols" aria-label={copy.name} title={copy.name} aria-expanded={shown} aria-controls={shown ? id : undefined} onMouseDown={hold} onClick={() => { asked.current = !shown; setOpen(!shown) }}><Icon name="math" /></button>
        {shown && <Pad id={id} off={off} hold={hold} onKey={press} onBack={() => input.current?.focus({ preventScroll: true })} out={out !== undefined && <button type="button" className="dt2-sym-tip" tabIndex={-1} data-dt2-symbol-out="" onClick={leave}>{copy.out}<kbd>Tab</kbd></button>} />}
      </>
    ),
  }
}
