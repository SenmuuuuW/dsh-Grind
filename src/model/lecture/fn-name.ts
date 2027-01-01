/** 导师写给程序看的算式，换成人看的写法。 */
import { throughPoints } from './expr.js'
import { plainMath } from './labels.js'

const WRITTEN: Readonly<Record<string, (of: string) => string>> = { sqrt: (of) => `\\sqrt{${of}}`, abs: (of) => `|${of}|`, exp: (of) => `e^{${of}}` }
/** `sqrt(x+1)` 这样的写法换成记号，括号里面还有的也换。 */
function calls(fn: string): string {
  const found = /(?<![a-zA-Z])(sqrt|abs|exp)\s*\(/.exec(fn)
  if (!found) return fn
  const from = found.index + found[0].length
  let [end, depth] = [from, 1]
  for (; end < fn.length && depth > 0; end += 1) depth += fn[end] === '(' ? 1 : fn[end] === ')' ? -1 : 0
  return depth > 0 ? fn : fn.slice(0, found.index) + WRITTEN[found[1]!]!(calls(fn.slice(from, end - 1))) + calls(fn.slice(end))
}
/** 导师写给程序看的 `2*x - x^2`，图上写成 2x − x²。 */
export function fnName(fn: string, y = 'y'): string {
  // 连起来的点没有式子可写
  if (/^\s*through\s*\(/i.test(fn) && throughPoints(fn)) return y
  const tex = calls(fn).replace(/(?<![a-zA-Z])pi(?![a-zA-Z])/g, 'π').replace(/(\d)\s*\*\s*(?=[a-zA-Z(|\\])/g, '$1').replace(/\s*\*\s*/g, '·').replace(/\^\(([^()]*)\)/g, '^{$1}').replace(/\^(-?\d+)/g, '^{$1}')
  return `${y} = ${spaced(plainMath(`$${tex}$`))}`
}
const spaced = (text: string): string => text.replace(/\s*[-−]\s*/g, (_, at: number) => (at === 0 ? '−' : ' − ')).replace(/\s*\+\s*/g, ' + ').replace(/([(^·/]) − /g, '$1−')
