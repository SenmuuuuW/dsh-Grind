// @vitest-environment jsdom
/** 打字框旁边的数学符号：点一下插在光标那里，焦点不丢；键盘、输入法、忙的时候都不出错。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Tell } from '../src/client/lecture/views/tell.js'
import { setLocale } from '../src/client/text.js'
import { AnswerRow } from '../src/client/ui/answer.js'
import { SymbolTopic } from '../src/client/ui/symbol-pad.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement
const sent = vi.fn<(text: string) => void>()
beforeEach(() => { setLocale('zh'); sent.mockClear(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { if (pad()) await press(toggle()); await act(async () => root.unmount()); host.remove() })

const find = <T extends HTMLElement = HTMLElement>(what: string): T | null => host.querySelector<T>(what)
const box = (): HTMLTextAreaElement => find<HTMLTextAreaElement>('textarea')!
const toggle = (): HTMLElement => find('[data-dt2-wb-act="symbols"]')!
const pad = (): HTMLElement | null => find('.dt2-sym')
const sign = (show: string): HTMLButtonElement => find<HTMLButtonElement>(`[data-dt2-symbol="${show}"]`)!
const tip = (): HTMLElement | null => find('[data-dt2-symbol-tip]')
/** 光标在哪，画成一竖。 */
const seen = (): string => `${box().value.slice(0, box().selectionStart)}|${box().value.slice(box().selectionEnd)}`

const show = async (props: Partial<Parameters<typeof AnswerRow>[0]> = {}, topic = ''): Promise<void> => {
  await act(async () => { root.render(<SymbolTopic.Provider value={topic}><AnswerRow symbols placeholder="写在这里" send="发送" onSend={sent} {...props} /></SymbolTopic.Provider>) })
}
/** 和真的点一样：没人拦着，按下去时焦点就到按钮上了。 */
const press = async (el: HTMLElement): Promise<void> => {
  await act(async () => {
    if (el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))) el.focus()
    el.click()
  })
}
const write = async (text: string, at = text.length, to = at): Promise<void> => {
  await act(async () => {
    box().focus()
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), text)
    box().setSelectionRange(at, to)
    box().dispatchEvent(new Event('input', { bubbles: true }))
    document.dispatchEvent(new Event('selectionchange'))
  })
}
const key = async (name: string, more: KeyboardEventInit = {}): Promise<boolean> => {
  let left = true
  await act(async () => { left = document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more })) })
  return left
}

describe('面板收着和打开', () => {
  it('平时只有一个按钮；点开后焦点还在打字框，换一道题也还开着，关了就都关', async () => {
    await show()
    expect(pad()).toBeNull()
    box().focus()
    await press(toggle())
    expect(pad()).not.toBeNull()
    expect(document.activeElement).toBe(box())
    expect(localStorage.getItem('dsh-diagnostic-tutor:symbols')).toBe('1')
    await act(async () => root.unmount())
    root = createRoot(host)
    await show()
    expect(pad()).not.toBeNull()
    await press(toggle())
    expect(pad()).toBeNull()
    expect(localStorage.getItem('dsh-diagnostic-tutor:symbols')).toBe('0')
  })
  it('起课名、加单元这些打字框没有这个按钮，打 alpha 也不提示', async () => {
    await show({ symbols: false })
    await write('alpha')
    expect([toggle(), tip()]).toEqual([null, null])
  })
  it('学什么，哪一组就排最前面', async () => {
    await show({}, '信号与系统')
    await press(toggle())
    expect(find('[role="tab"]')!.dataset.dt2Symbols).toBe('calculus')
    expect(find('[role="tab"][aria-selected="true"]')!.dataset.dt2Symbols).toBe('calculus')
  })
  it.each([['zh', '数学符号', '根号', '希腊字母'], ['en', 'Math symbols', 'square root', 'Greek']] as const)('%s 的界面，按钮、符号和分组都有名字', async (locale, name, sqrt, greek) => {
    setLocale(locale)
    await show()
    await press(toggle())
    expect(toggle().title).toBe(name)
    expect(sign('√▮').getAttribute('aria-label')).toBe(sqrt)
    expect(find('[data-dt2-symbols="greek"]')!.textContent).toBe(greek)
    for (const tab of ['common', 'greek', 'calculus', 'sets']) {
      await press(find(`[data-dt2-symbols="${tab}"]`)!)
      for (const one of host.querySelectorAll('.dt2-sym-key')) expect(one.getAttribute('aria-label')).toBeTruthy()
    }
    await press(find('[data-dt2-symbols="common"]')!)
  })
})

describe('点一下插进去', () => {
  it('插在光标那里，光标停在该接着写的位置，焦点不丢', async () => {
    await show()
    await press(toggle())
    await write('a  b', 2)
    await press(sign('×'))
    expect(seen()).toBe('a ×| b')
    await press(sign('√▮'))
    expect(seen()).toBe('a ×√(|) b')
    expect(document.activeElement).toBe(box())
  })
  it('选中的字放进根号里', async () => {
    await show()
    await press(toggle())
    await write('y=x+1', 2, 5)
    await press(sign('√▮'))
    expect(seen()).toBe('y=√(x+1)|')
  })
  it('快写满了，放不下就不放半个', async () => {
    await show({ maxLength: 6 })
    await press(toggle())
    await write('12345')
    await press(sign('√▮'))
    expect(box().value).toBe('12345')
    await press(sign('×'))
    expect(box().value).toBe('12345×')
  })
  it('正在发送时点不了', async () => {
    await show({ disabled: true })
    await press(toggle())
    expect(sign('×').disabled).toBe(true)
  })
  it('发出去的就是看到的那几个字', async () => {
    await show()
    await press(toggle())
    await write('x')
    await press(sign('≥'))
    await key('Enter')
    expect(sent).toHaveBeenCalledWith('x≥')
  })
})

describe('键盘', () => {
  it('打完 alpha 提示换成 α，按 Tab 就换；面板没开也管用', async () => {
    await show()
    await write('角 alpha')
    expect(tip()!.textContent).toContain('α')
    expect(await key('Tab')).toBe(false)
    expect(seen()).toBe('角 α|')
    expect(tip()).toBeNull()
  })
  it('没什么可换的，Tab 照常走到下一个按钮', async () => {
    await show()
    await write('角')
    expect(await key('Tab')).toBe(true)
  })
  it('写完括号里的，Tab 跳到外面', async () => {
    await show()
    await press(toggle())
    await press(sign('√▮'))
    await write('√(x)', 3)
    expect(await key('Tab')).toBe(false)
    expect(seen()).toBe('√(x)|')
  })
  it('方向键在面板里走，不会翻动后面的课；Esc 回到打字框，不会把提问关掉', async () => {
    const outside = vi.fn()
    await show()
    await press(toggle())
    host.addEventListener('keydown', outside)
    sign('×').focus()
    expect(await key('ArrowRight')).toBe(false)
    expect(document.activeElement).toBe(sign('÷'))
    expect([...host.querySelectorAll<HTMLElement>('.dt2-sym-key')].filter(({ tabIndex }) => tabIndex === 0)).toEqual([sign('÷')])
    outside.mockClear()
    await key('Escape')
    expect(document.activeElement).toBe(box())
    expect(pad()).not.toBeNull()
  })
})

describe('输入法正在拼字', () => {
  const compose = async (kind: 'compositionstart' | 'compositionend'): Promise<void> => { await act(async () => { box().dispatchEvent(new CompositionEvent(kind, { bubbles: true })) }) }
  it('拼到一半不提示，Tab、回车也不抢；字落下来以后照常', async () => {
    await show()
    await compose('compositionstart')
    await write('alpha')
    expect(tip()).toBeNull()
    expect(await key('Tab', { isComposing: true })).toBe(true)
    await key('Enter', { isComposing: true })
    expect(sent).not.toHaveBeenCalled()
    expect(box().value).toBe('alpha')
    await compose('compositionend')
    expect(tip()).not.toBeNull()
  })
  it('拼到一半去点符号：先让焦点离开，拼的字落下来，符号接在后面', async () => {
    await show()
    await press(toggle())
    await compose('compositionstart')
    await write('jiao')
    // 真的浏览器里，焦点一离开输入法就把字放下来
    box().addEventListener('blur', () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box(), '角')
      box().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
      box().dispatchEvent(new Event('input', { bubbles: true }))
    }, { once: true })
    await press(sign('±'))
    expect(seen()).toBe('角±|')
    expect(document.activeElement).toBe(box())
  })
})

it('换你来讲的打字框里也有，插进去的字算进正在写的那一句', async () => {
  const write = vi.fn()
  const side = { lines: [], gaps: [], draft: { text: '面积是 ' }, missed: undefined, covered: false, busy: false, last: undefined, typing: true, write, add: vi.fn(), peek: vi.fn(), close: vi.fn(), finish: vi.fn(), type: vi.fn(), talk: { offer: { ears: [] }, state: 'off', pending: 0, trouble: null, meter: { current: null } } }
  await act(async () => { root.render(<Tell side={side as never} desk={false} />) })
  await press(toggle())
  await act(async () => { box().focus(); box().setSelectionRange(4, 4) })
  await press(sign('π'))
  expect(write).toHaveBeenCalledWith('面积是 π')
})
