// @vitest-environment jsdom
/** 公式后面的逗号、句号不能掉到下一行开头：和公式捆在一起。 */
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { parseInk, unitsOf } from '../src/model/lecture/ink.js'
import { heldUnits } from '../src/client/lecture/views/write.js'
import { Line } from '../src/client/ui/words.js'

const holdsOf = (html: string): string[] => {
  const root = document.createElement('div')
  root.innerHTML = html
  return [...root.querySelectorAll('.dt2-held')].map((one) => {
    for (const math of one.querySelectorAll('.dt2-math, .dt2-wb-math')) math.textContent = '式'
    return one.textContent ?? ''
  })
}
const textOf = (html: string): string => { const root = document.createElement('div'); root.innerHTML = html; for (const math of root.querySelectorAll('.dt2-math, .dt2-wb-math')) math.textContent = '式'; return root.textContent ?? '' }

describe('公式和贴着的标点', () => {
  const line = (text: string): string => renderToStaticMarkup(<Line text={text} />)
  it('题目、选项里的一行字：后面的标点、前面的左括号跟着公式走，字一个不少', () => {
    const html = line('分别流入 $0.8$ 和 $1.5$，汇合（$I_1$、$I_2$）。流过多少？')
    expect(holdsOf(html)).toEqual(['式，', '（式、', '式）。'])
    expect(textOf(html)).toBe('分别流入 式 和 式，汇合（式、式）。流过多少？')
  })
  it('很长的式子自己也要换行，不捆', () => {
    expect(holdsOf(line('得到 $a+b+c+d+e+f+g+h+i+j+k+l+m+n=0$，完了'))).toEqual([])
  })
  it('没有公式的字不动', () => {
    expect(holdsOf(line('先看，再说。'))).toEqual([])
  })
  it('板书一个字一个字写的，也捆，而且编号不变', () => {
    const [block] = parseInk('算得 $I=2$，所以（$U$）对。')
    const html = renderToStaticMarkup(<>{heldUnits(block!.units, 3)}</>)
    expect(holdsOf(html)).toEqual(['式，', '（式）'])
    const root = document.createElement('div'); root.innerHTML = html
    expect([...root.querySelectorAll<HTMLElement>('[data-u]')].map((one) => Number(one.dataset.u))).toEqual(unitsOf([block!]).map((_, i) => i + 3))
  })
})
