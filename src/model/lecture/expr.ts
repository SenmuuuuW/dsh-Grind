/**
 * 函数图像用的小算式解析器：只认数字、x、四则运算、乘方、括号和一张固定的函数表。
 * 自己逐字符解析，不用 eval / Function，所以模型写什么都不会被当成代码执行。
 */
export type Fn = (x: number) => number

const FUNCTIONS: Readonly<Record<string, (v: number) => number>> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, sqrt: Math.sqrt, abs: Math.abs,
  ln: Math.log, log: Math.log10, tanh: Math.tanh, sigmoid: (v) => 1 / (1 + Math.exp(-v)), relu: (v) => Math.max(0, v),
}
const CONSTANTS: Readonly<Record<string, number>> = { pi: Math.PI, e: Math.E }

/**
 * `through(0,1, 1,2, 2,4, 3,8)`：一轮一轮数出来、量出来的数没有公式，横纵坐标轮着写，按顺序连成折线。
 * 不是这种写法就是 undefined。
 */
export function throughPoints(source: string): readonly { readonly x: number; readonly y: number }[] | undefined {
  const inside = /^\s*through\s*\((.*)\)\s*$/is.exec(source)?.[1]
  if (inside === undefined) return undefined
  const fail = (message: string): never => { throw new Error(`cannot read "${source}": ${message}`) }
  const numbers = inside.replace(/[()[\]{};]/g, ' , ').split(',').map((one) => one.trim()).filter(Boolean).map((one) => (/^[-+−]?(?:\d+\.?\d*|\.\d+)$/.test(one) ? Number(one.replace('−', '-')) : fail(`"${one}" is not a number`)))
  if (numbers.length < 4 || numbers.length % 2 === 1) return fail('write x and y in turn for at least two points: through(0,1, 1,2, 2,4)')
  const points = Array.from({ length: numbers.length / 2 }, (_, i) => ({ x: numbers[2 * i]!, y: numbers[2 * i + 1]! }))
  if (points.some(({ x }, i) => i > 0 && x <= points[i - 1]!.x)) return fail('x has to rise from point to point')
  return points
}

export function compileExpr(source: string): Fn {
  const joined = throughPoints(source)
  // 两头之外没有量过，不替它往外画
  if (joined) return (x) => {
    const i = joined.findIndex((point) => point.x >= x - 1e-9 * Math.max(1, Math.abs(x)))
    const [a, b] = [joined[i - 1], joined[i]]
    if (!b || (!a && Math.abs(b.x - x) > 1e-9 * Math.max(1, Math.abs(x)))) return NaN
    return a && Math.abs(b.x - x) > 1e-12 * Math.max(1, Math.abs(x)) ? a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) : b.y
  }
  const text = source.replace(/\s+/g, '').replace(/\*\*/g, '^').toLowerCase()
  let at = 0
  let depth = 0
  const fail = (message: string): never => { throw new Error(`cannot read "${source}": ${message}`) }
  const eat = (ch: string): boolean => (text[at] === ch ? ((at += 1), true) : false)

  function sum(): Fn {
    if ((depth += 1) > 40) fail('too deeply nested')
    let left = product()
    for (;;) {
      const plus = eat('+')
      if (!plus && !eat('-')) break
      const [a, b] = [left, product()]
      left = plus ? (x) => a(x) + b(x) : (x) => a(x) - b(x)
    }
    depth -= 1
    return left
  }
  function product(): Fn {
    let left = unary()
    for (;;) {
      const times = eat('*')
      if (!times && !eat('/')) return left
      const [a, b] = [left, unary()]
      left = times ? (x) => a(x) * b(x) : (x) => a(x) / b(x)
    }
  }
  // 负号比乘方松：-x^2 是 -(x^2)
  function unary(): Fn {
    let negative = false
    while (text[at] === '-' || text[at] === '+') { if (text[at] === '-') negative = !negative; at += 1 }
    const value = power()
    return negative ? (x) => -value(x) : value
  }
  function power(): Fn {
    const base = atom()
    if (!eat('^')) return base
    const exponent = unary()
    return (x) => base(x) ** exponent(x)
  }
  function atom(): Fn {
    if (eat('(')) {
      const inner = sum()
      if (!eat(')')) fail('missing ")"')
      return inner
    }
    const number = /^(\d+\.?\d*|\.\d+)/.exec(text.slice(at))
    if (number) {
      at += number[0].length
      if (/[a-z(]/.test(text[at] ?? '')) fail(`write "*" between ${number[0]} and "${text[at]}"`)
      const value = Number(number[0])
      return () => value
    }
    const word = /^[a-z]+/.exec(text.slice(at))?.[0]
    if (word === undefined) return fail(at >= text.length ? 'it ends too early' : `unexpected "${text[at]}"`)
    at += word.length
    if (word === 'x') return (x) => x
    if (Object.hasOwn(CONSTANTS, word)) { const value = CONSTANTS[word] ?? 0; return () => value }
    const fn = Object.hasOwn(FUNCTIONS, word) ? FUNCTIONS[word] : undefined
    if (fn === undefined) return fail(`unknown name "${word}"; use x, pi, e or ${Object.keys(FUNCTIONS).join(', ')}`)
    if (!eat('(')) return fail(`write ${word}(…)`)
    const inner = sum()
    if (!eat(')')) fail('missing ")"')
    return (x) => fn(inner(x))
  }

  const result = sum()
  if (at < text.length) fail(`unexpected "${text[at]}"`)
  return result
}

/** abs、relu 内的仿射式在零处换边。折线、纵轴和手写的节点值用同一组位置。 */
export function plotKnots({ xMin, xMax, fn }: { readonly xMin: number; readonly xMax: number; readonly fn: string }): number[] {
  const joined = throughPoints(fn)
  if (joined) return joined.map(({ x }) => x).filter((x) => x >= xMin && x <= xMax)
  const source = fn.replace(/\s+/g, ''), xs = new Set<number>()
  for (const match of source.matchAll(/(?:abs|relu)\(/gi)) {
    const start = match.index + match[0].length
    let end = start
    for (let depth = 1; depth > 0 && end < source.length; end++) depth += source[end] === '(' ? 1 : source[end] === ')' ? -1 : 0
    const inner = compileExpr(source.slice(start, end - 1))
    const a = inner(xMin), b = inner(xMax)
    const x = xMin + (xMax - xMin) * (a / (a - b))
    if (xMin < x && x < xMax && Math.abs(inner(x)) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b))) xs.add(x)
  }
  return [...xs]
}
