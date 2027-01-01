/** 公式排版。 */
import katex from 'katex'

import { healed, named, retried } from '../../model/lecture/heal.js'
import { piecesOf, plainMath } from '../../model/lecture/labels.js'

let dressed = false
/**
 * 宿主自己的对话也用 KaTeX，页面上本来就带着它的样式和 Computer Modern 字体，正好和白板的字是一家。
 * 借来用，不另外带一份；万一哪个版本没带，就退回浏览器自带的 MathML。
 */
function hostDressed(): boolean {
  if (dressed || typeof document === 'undefined' || !document.body) return dressed
  const probe = document.createElement('span')
  probe.className = 'katex'
  probe.style.display = 'none'
  probe.append(Object.assign(document.createElement('span'), { className: 'katex-mathml' }))
  document.body.append(probe)
  dressed = getComputedStyle(probe.firstElementChild!).position === 'absolute'
  probe.remove()
  return dressed
}

/** 浏览器自己排 (−2, 0) 时，把负号当成减号，两边都空一格。把「−2」圈成一组就贴紧了。 */
const tight = (source: string): string => source.replace(/(?<!\\)([(,]\s*)-(\d+(?:\.\d+)?|[a-zA-Z])/g, '$1{-$2}')

/**
 * DSH 0.3 带的 KaTeX 比我们新，把这些样式名都加了 `katex-` 开头。名字对不上，上标下标就不会缩小。
 * 两个名字都写上，新旧 DSH 都认。
 */
const RENAMED = new Set(['accent', 'base', 'fix', 'hbox', 'hdashline', 'hline', 'inner', 'newline', 'overlay', 'overline', 'root', 'rule', 'sizing', 'smash', 'sout', 'stretchy', 'strut', 'tag', 'thinbox', 'underline', 'vbox'])
export const bothNames = (html: string): string => html.replace(/ class="([^"]*)"/g, (_, names: string) =>
  ` class="${names.split(' ').flatMap((name) => (RENAMED.has(name) ? [name, `katex-${name}`] : [name])).join(' ')}"`)

const drawn = (source: string, display: boolean, styled: boolean): string =>
  katex.renderToString(styled ? source : tight(source), { displayMode: display, output: styled ? 'htmlAndMathml' : 'mathml', throwOnError: true, strict: 'ignore', trust: false })
const safe = (text: string): string => text.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`)
/** 怎么也排不出来的，写成普通的字，上标照样抬高。不能让人看到红字和代码。 */
const written = (source: string): string => `<span class="dt2-math-plain">${piecesOf(plainMath(`$${source}$`)).map(({ text, shift }) => (shift === 0 ? safe(text) : shift > 0 ? `<sup>${safe(text)}</sup>` : `<sub>${safe(text)}</sub>`)).join('')}</span>`

function typeset(source: string, display: boolean, styled: boolean): string {
  let now = named(healed(source))
  for (let round = 0; round < 6; round += 1) {
    try { return drawn(now, display, styled) } catch (error) {
      const next = retried(now, error instanceof Error ? error.message : '')
      if (next === undefined || next === now) break
      now = next
    }
  }
  return written(now)
}

/** 板书每一帧都会重画，排过的留着。 */
const kept = new Map<string, string>()
export function tex(source: string, display = false): string {
  const styled = hostDressed()
  const key = `${styled ? 1 : 0}${display ? 1 : 0}${source}`
  const had = kept.get(key)
  if (had !== undefined) return had
  const html = typeset(source, display, styled)
  const out = styled ? bothNames(html) : html
  if (kept.size > 400) kept.clear()
  kept.set(key, out)
  return out
}
