import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Line, LineWithTerms, termPattern, Words } from '../src/client/ui/words.js'
import { InlineRichText, RichText } from '../src/client/views/rich-text.js'
import { normalizeModelText } from '../src/model/text.js'

const prompt = '在 Python 中依次执行下面两行代码后，变量 a 里保存的值是多少？请用一两句话说说你的判断。'
const raw = prompt + '\\n```python\\na = 5\\na = a + 3\\n```'

describe('normalizeModelText', () => {
  it('repairs the double-escaped Python question', () => {
    expect(normalizeModelText(raw)).toBe(prompt + '\n```python\na = 5\na = a + 3\n```')
  })

  it('converts escaped CRLF as one newline and preserves indentation', () => {
    expect(normalizeModelText('```py\\r\\nif a:\\r\\n\\tprint(a)\\r\\n```'))
      .toBe('```py\nif a:\n\tprint(a)\n```')
  })

  it.each([
    '第一行\n第二行有 \\n 和 \\t',
    'print("a\\nb")',
    '```python\nprint("a\\nb")\n```',
    '已有换行\n```python\\nprint(a)\\n```',
  ])('leaves %j unchanged', (text) => {
    expect(normalizeModelText(text)).toBe(text)
  })
})

describe('RichText', () => {
  const render = (text: string) => renderToStaticMarkup(<RichText text={text} />)

  it.each([
    ['normalized', normalizeModelText(raw)],
    ['legacy double-escaped', raw],
  ])('renders the %s question with exactly one two-line code block', (_, text) => {
    const html = render(text)
    expect(html).toContain(prompt)
    expect(html.match(/<pre\b/g)).toHaveLength(1)
    expect(html).toMatch(/<pre[^>]*><code>a = 5\na = a \+ 3<\/code><\/pre>/)
    expect(html).not.toContain('\\n')
    expect(html).not.toContain('```')
  })

  it('renders inline code outside fences and keeps backticks and indentation inside', () => {
    const html = render('看 `a` 和 `b`\r\n```js\r\n  a = `b`\r\n```\r\n再看 `c`')
    expect(html).toContain('看 <code>a</code> 和 <code>b</code>')
    expect(html).toContain('<code>  a = `b`</code></pre>')
    expect(html).toContain('再看 <code>c</code>')
  })

  it('preserves plain text, line breaks and unmatched markers', () => {
    const text = '  **原文**\n第二行 `未闭合\n```python\na = 5'
    expect(render(text)).toBe(`<span class="dt2-rich-text">${text}</span>`)
  })

  it('escapes HTML in plain text, inline code and fenced code', () => {
    const html = render('<script>1</script> `<script>2</script>`\n```html\n<script>3</script>\n```')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;1&lt;/script&gt;')
    expect(html).toContain('<code>&lt;script&gt;2&lt;/script&gt;</code>')
    expect(html).toContain('<code>&lt;script&gt;3&lt;/script&gt;</code></pre>')
  })
})

describe('InlineRichText', () => {
  const render = (text: string) => renderToStaticMarkup(<InlineRichText text={text} />)

  it('renders inline code inside a single span and escapes everything else', () => {
    expect(render('会用 `a[0]` 和 `<b>` 取值 & 比较')).toBe(
      '<span class="dt2-rich-text">会用 <code>a[0]</code> 和 <code>&lt;b&gt;</code> 取值 &amp; 比较</span>',
    )
    expect(render('只有一个 ` 反引号')).toBe('<span class="dt2-rich-text">只有一个 ` 反引号</span>')
  })

  it('never emits a block element, even for fenced code', () => {
    const html = render('看这段\n```python\na = 5\n```')
    expect(html).not.toMatch(/<(pre|div|p)\b/)
    expect(html).toContain('a = 5')
  })
})

describe('课程里的公式', () => {
  it('跟白板同一种写法，题目和选项里都排得出来；代码里的 $ 不动', () => {
    const html = renderToStaticMarkup(<Words text={'求 $x^2$ 的导数，$$\\frac{1}{2}$$，别碰 `$HOME`'} />)
    expect(html.match(/<math/g)).toHaveLength(2)
    expect(html).toContain('<msup>')
    expect(html).toContain('<mfrac>')
    expect(html).toContain('<code>$HOME</code>')
    expect(renderToStaticMarkup(<Line text="$f(3) - f(1)$" />)).toContain('<math')
  })

  it.each(['共 $ 5 $', '只有一个 $x', '变量是 `$x$`'])('%s：没配好的也排成公式', (text) => {
    const html = renderToStaticMarkup(<Line text={text} />)
    expect(html).toContain('<math')
    expect(html.replace(/<annotation[\s\S]*?<\/annotation>/g, '')).not.toContain('$')
  })
  it.each(['一本 $5，两本 $10', 'from $5 to $10', 'It costs $5 vs $3', '利润是 $50 - $30 = $20', 'price: $5/kg, $3/kg'])('%s：不是公式，原样显示', (text) => {
    expect(renderToStaticMarkup(<Line text={text} />)).toBe(`<span class="dt2-rich-text">${text}</span>`)
  })

  it('写错的公式不会让页面出错，也塞不进别的标签', () => {
    const html = renderToStaticMarkup(<Line text={'$\\frac{<img src=x>}$'} />)
    expect(html).not.toContain('<img')
  })

  it('以前的复习考试不受影响', () => {
    expect(renderToStaticMarkup(<RichText text="路径 $HOME/$x$" />)).toContain('$HOME/$x$')
  })
})

describe('句子里的新词能点', () => {
  const html = (text: string, words: string[]): string => renderToStaticMarkup(<LineWithTerms text={text} words={words} open={null} tip="点一下" onTap={() => {}} />)
  const found = (text: string, words: string[]): string[] => [...html(text, words).matchAll(/data-dt2-term="([^"]*)"/g)].map(([, word]) => word!)
  it('长的先认；加粗里的也认；公式和代码里的不碰', () => {
    expect(found('这个叫**线性组合**，不是组合。', ['组合', '线性组合'])).toEqual(['线性组合', '组合'])
    expect(found('$slope$ 和 `slope`，The Slope is 2, slopes differ', ['slope'])).toEqual(['slope'])
    expect(html('没有新词', [])).toBe(renderToStaticMarkup(<Line text="没有新词" />))
  })
  it('一个字的不认', () => expect(termPattern(['点'])).toBeNull())
})
