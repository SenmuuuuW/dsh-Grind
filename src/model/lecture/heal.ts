/**
 * 公式写坏了，先补好再排。导师少写一个反斜杠、学习者手打漏了括号、从别处粘贴过来，都会坏，不能让人看到代码。
 * 只补看得准的，补的是写法，不改式子的意思；本来就写对的一个字不动。
 */

/** 看到这些命令才当成 LaTeX。`C:\temp`、`\d+` 不是。 */
export const COMMANDS: ReadonlySet<string> = new Set(('frac dfrac tfrac cfrac binom sqrt sum prod int iint iiint oint lim limsup liminf sup inf max min sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh ln log lg exp det dim ker gcd Pr ' +
  'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
  'times cdot cdots ldots dots vdots ddots div pm mp ast star circ bullet oplus otimes le leq ge geq ne neq not approx sim simeq cong equiv propto ll gg to rightarrow leftarrow Rightarrow Leftarrow leftrightarrow Leftrightarrow implies iff mapsto longrightarrow Longrightarrow xrightarrow uparrow downarrow rightleftharpoons hookrightarrow ' +
  'in notin ni subset subseteq supset supseteq cup cap setminus emptyset varnothing forall exists neg land lor therefore because infty partial nabla hbar ell Re Im angle triangle perp parallel mid degree prime top bot ' +
  'vec hat bar tilde dot ddot overline underline widehat widetilde overrightarrow overbrace underbrace text textbf textrm mathrm mathbf mathbb mathcal mathit mathsf boldsymbol bm operatorname boxed cancel color ' +
  'left right big Big bigg Bigg bigl bigr Bigl Bigr langle rangle lvert rvert lVert rVert lfloor rfloor lceil rceil quad qquad limits nolimits displaystyle begin end ' +
  'middle textstyle scriptstyle overset underset stackrel substack pmod bmod mod arg mathfrak mathscr mathop tag label notag nonumber ce mbox dagger wedge vee lesssim gtrsim oiint coloneqq models vdash nmid nexists aleph ulcorner lbrace rbrace lbrack rbrack vert Vert colon hspace phantom xleftarrow overleftarrow overleftrightarrow abs norm dv pdv dd SI si unit qty celsius').split(' '))

/** `\text{…}` 里是普通的字，不当公式改。 */
const WORDY = /(\\(?:text|textbf|textrm|textit|textnormal|mbox|mathrm|operatorname|color|begin|end|tag|label|hspace)\*?\s*\{[^{}]*\})/
const outside = (tex: string, change: (piece: string) => string): string => tex.split(WORDY).map((piece, i) => (i % 2 === 1 ? piece : change(piece))).join('')

/** 少写一个反斜杠，JSON 会把 `\times` 读成制表符加 imes，`\frac`、`\beta`、`\neq`、`\rho` 也一样。后面接得上命令的才还原。 */
const EATEN: Readonly<Record<string, string>> = { '\t': 't', '\f': 'f', '\b': 'b', '\v': 'v', '\n': 'n', '\r': 'r' }
const uneaten = (text: string, which: RegExp): string => text.replace(which, (all, ch: string, rest: string) => (COMMANDS.has(EATEN[ch]! + rest) ? `\\${EATEN[ch]}${rest}` : all))
/** 正文里只还原不会是排版用的那几个：换行、行首缩进的制表符留着。 */
export const unswallowed = (text: string): string => (/[\t\f\b\v\r]/.test(text) ? uneaten(text, /(?<![\n\t]|^)([\t\f\b\v\r])([a-zA-Z]+)/g) : text)
/** 公式里面的换行也可能是 `\neq`、`\nabla` 的头一个字母。 */
export const unbroken = (tex: string): string => (tex.includes('\n') ? uneaten(tex, /(\n)([a-zA-Z]+)/g) : tex)

/** 直接敲出命令的名字、忘了反斜杠的：`frac{1}{2}`、`2pi r`、`x -> infty`。单独当下标的名字（`v_{max}`）不动。 */
const TAKES = 'binom|text|mathrm|mathbf|mathbb|vec|hat|bar|overline|operatorname|boldsymbol'
const SIGNS = 'sum|prod|int|lim|infty|partial|nabla|times|cdots?|ldots|leq|geq|neq|approx|equiv|alpha|beta|gamma|delta|epsilon|varepsilon|theta|lambda|sigma|omega|Omega|Delta|Sigma|Gamma|Lambda|varphi|phi|psi|Phi|Psi|rho|tau|pi|rightarrow|Rightarrow|qquad|quad'
const BARE = new RegExp(`(?<![a-zA-Z\\\\_])(?:(?:[dt]?frac|sqrt)(?=\\s*[\\d{])|(?:${TAKES})(?=\\s*\\{)|(?:${SIGNS})(?![a-zA-Z])|(?:left|right)(?=\\s*[()[\\]|.])|(?:sin|cos|tan|cot|ln|log|exp)(?![a-zA-Z}]))`, 'g')

/** `timesfrac32`：几个名字连着，整个拆得开才拆。`xto0` 是「x 趋近于 0」。 */
const GLUED = new RegExp(`(?<![a-zA-Z\\\\_])(?:${SIGNS}|[dt]?frac|sqrt|sin|cos|tan|log|ln|lim){2,}(?![a-zA-Z])`, 'g')
const EACH = new RegExp(`${SIGNS}|[dt]?frac|sqrt|sin|cos|tan|log|ln`, 'g')
const slashed = (piece: string): string => piece.replace(GLUED, (all) => all.replace(EACH, (name) => `\\${name} `)).replace(BARE, (name) => `\\${name}`)
  .replace(/(?<![a-zA-Z\\])([a-zA-Z])to(?=\s*(?:\d|\\infty|[-+]))/g, '$1\\to ')

/** 中文输入法打出来的（），＝，换成半角的。 */
const narrow = (piece: string): string => piece.replace(/[\uff01-\uff5e]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/【/g, '[').replace(/】/g, ']')

/** 只能单独占一行用的环境，换成放哪儿都行的。 */
const SAME_ROWS: Readonly<Record<string, string>> = { align: 'aligned', eqnarray: 'aligned', flalign: 'aligned', split: 'aligned', alignat: 'aligned', gather: 'gathered', multline: 'gathered' }
const placed = (tex: string): string => tex
  .replace(/\\(begin|end)\s*\{(?:equation|displaymath|math)\*?\}/g, '')
  .replace(/\\(begin|end)\s*\{([a-z]+)\*?\}/g, (all, edge: string, name: string) => (SAME_ROWS[name] ? `\\${edge}{${SAME_ROWS[name]}}` : all))
/** `\begin` 和 `\end` 对不上：少的补上，多的去掉。 */
function closed(tex: string): string {
  const open: string[] = []
  const out = tex.replace(/\\(begin|end)\s*\{([a-zA-Z]+\*?)\}/g, (all, edge: string, name: string) => {
    if (edge === 'begin') { open.push(name); return all }
    if (open.at(-1) !== name) return ''
    open.pop()
    return all
  })
  return out + open.reverse().map((name) => `\\end{${name}}`).join('')
}

/** 反斜杠写了两遍：`\\frac{1}{2}`。矩阵里 `\\` 是换行，后面接着命令的名字才算写重了。 */
function single(tex: string): string {
  if (!/(?<!\\)(?:\\\\)+[a-zA-Z]/.test(tex)) return tex
  if ((tex.match(/\\+/g) ?? []).every((run) => run.length % 2 === 0) && [...tex.matchAll(/\\([a-zA-Z]+)/g)].every(([, name]) => COMMANDS.has(name!))) return single(tex.replace(/\\\\/g, '\\'))
  return tex.replace(/(?<!\\)\\\\(?=([a-zA-Z]{2,}))/g, (all, name: string) => (COMMANDS.has(name) && !tex.includes('\\begin') ? '\\' : all))
}

/** 落了单的 `\(`、`\)`、`\[`、`\]`。换行的 `\\[2pt]` 不是。 */
export const HALF = /(?<!\\)\\([()[\]])/
/** 从落单的那一头找另一头：多出来的那个括号，就是少了反斜杠的。返回两头的位置，`-1` 或末尾是没找到。 */
export function halves(text: string): { readonly at: number; readonly end: number; readonly forward: boolean } | undefined {
  const found = HALF.exec(text)
  if (!found || HALF.test(text.slice(found.index + 2))) return undefined
  const sign = found[1]!
  const forward = '(['.includes(sign)
  const [open, close] = '()'.includes(sign) ? ['(', ')'] : ['[', ']']
  const [deeper, other] = forward ? [open, close] : [close, open]
  let end = forward ? found.index + 2 : found.index - 1
  for (let depth = 0; end >= 0 && end < text.length; end += forward ? 1 : -1) {
    if (text[end] === deeper) depth += 1
    else if (text[end] === other && (depth -= 1) < 0) break
  }
  return { at: found.index, end, forward }
}
/** 公式里面不该再有 `\(` 和 `\)`。少了一头的，另一头的括号也去掉。 */
function undelimited(tex: string): string {
  if (!HALF.test(tex)) return tex
  const half = halves(tex)
  if (!half) return tex.replace(/(?<!\\)\\[()[\]]/g, '')
  const { at, end, forward } = half
  return forward ? tex.slice(0, at) + tex.slice(at + 2, end) + tex.slice(end + 1) : tex.slice(0, Math.max(end, 0)) + tex.slice(end + 1, at) + tex.slice(at + 2)
}

/** 多出来一个右括号，多半是前面少了左括号：`\fracm}{V}`、`\sum_n=1}`。返回该补在哪，说不准就不补。 */
function missing(out: string): number | undefined {
  const last = [...out.matchAll(/(\\[dt]?frac|\\sqrt|\\(?:sum|prod|int|lim)\s*_|[_^])(?!\s*\{)/g)].at(-1)
  if (!last) return undefined
  const at = last.index + last[0].length
  return /^[_^]$/.test(last[0]) && /[\s+\-=<>,]/.test(out.slice(at)) ? undefined : at
}
/** 花括号对不上：多的去掉，少的补在最后。 */
function braced(tex: string): string {
  let [out, depth] = ['', 0]
  for (let i = 0; i < tex.length; i += 1) {
    const ch = tex[i]!
    if (ch === '\\') { out += ch + (tex[i += 1] ?? ''); continue }
    if (ch === '}' && depth === 0) {
      const at = missing(out)
      if (at !== undefined) out = `${out.slice(0, at)}{${out.slice(at)}}`
      continue
    }
    depth += ch === '{' ? 1 : ch === '}' ? -1 : 0
    out += ch
  }
  return out + '}'.repeat(depth)
}
/** `\left` 和 `\right` 没配上、或者不在同一层：都去掉，括号照原来的大小。 */
function levelled(tex: string): string {
  if (!/\\(?:left|right)(?![a-zA-Z])/.test(tex)) return tex
  const open: string[] = []
  let sound = true
  for (const [token] of tex.matchAll(/\\left(?![a-zA-Z])|\\right(?![a-zA-Z])|\\[{}]|\\\\|[{}]/g)) {
    if (token === '\\left' || token === '{') open.push(token)
    else if (token === '\\right') sound &&= open.pop() === '\\left'
    else if (token === '}') sound &&= open.pop() === '{'
  }
  return sound && open.length === 0 ? tex : tex.replace(/\\(?:left|right|middle)\s*\.|\\(?:left|right|middle)(?![a-zA-Z])\s*/g, '')
}

/** 化学式 `\ce{2H2 + O2 -> 2H2O}`：数字放低，电荷抬高。 */
const chemical = (inside: string): string => inside
  .replace(/<=>|<->/g, '\\rightleftharpoons ').replace(/->/g, '\\rightarrow ')
  .replace(/(?<=[a-zA-Z)\]])(\d+)/g, '_{$1}').replace(/\^\{?(\d*[+-])\}?/g, '^{$1}').replace(/(?<=[a-zA-Z}\])])([+-])(?=\s|$)/g, '^{$1}')
/** 别的地方有、这里排不了的命令，换成排得了的。 */
const known = (tex: string): string => tex
  .replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, inside: string) => `\\mathrm{${chemical(inside)}}`)
  .replace(/\\(?:label|eqref|ref|tag\*?)\s*\{[^{}]*\}|\\(?:notag|nonumber)(?![a-zA-Z])/g, '')
  .replace(/\\(?:SI|qty)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1\\,\\mathrm{$2}').replace(/\\(?:si|unit)\s*\{([^{}]*)\}/g, '\\mathrm{$1}')
  .replace(/\\dv\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '\\frac{\\mathrm{d}$1}{\\mathrm{d}$2}').replace(/\\pdv\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '\\frac{\\partial $1}{\\partial $2}').replace(/\\dd(?![a-zA-Z])/g, '\\mathrm{d}')
  .replace(/\\abs\s*\{([^{}]*)\}/g, '|$1|').replace(/\\norm\s*\{([^{}]*)\}/g, '\\|$1\\|').replace(/\\celsius(?![a-zA-Z])/g, '^\\circ\\mathrm{C}').replace(/\\(?:mathbbm|mathds)(?![a-zA-Z])/g, '\\mathbb')

/** 补好一条公式。给进来的是 `$` 里面的那一段。 */
const PART_NO = /(?<![a-zA-Z\\_{^\d])([RCIVLQU])([1-9])(?![\d.a-zA-Z({_])/g
const WORD_BELOW = /_\{(in|out|max|min|eq|eff|tot|ext|net|avg|rms|ref|on|off|CC|DD|EE|SS|BE|CE|CEQ|BEQ|CQ|BQ|EQ|GS|DS|be|ce|gs|ds)\}/g
/** 忘了写花括号的：`V_threshold`、`v_max` 照原样排，只有第一个字母是低的。`x_iy_i`、`k_BT` 本来就只低一个，不动。 */
export const WORD_BARE = /_(out|max|min|eff|tot|ext|net|avg|rms|ref|new|old|low|sat|high|tail|load|peak|true|pred|test|total|train|input|output|start|final|(?![a-zA-Z](?:sin|cos|tan|ln|log|exp))[a-zA-Z]{7,})(?![a-zA-Z\d_^{])/g
/** 排出来之前：「R1 ∥ R2」是 R₁ ∥ R₂；`R_{in}`、`V_{CC}` 的下标是词，不是几个量相乘，立着写。只管看，不管念。 */
export const named = (tex: string): string => outside(tex, (piece) => piece.replace(PART_NO, '$1_$2').replace(WORD_BELOW, '_{\\mathrm{$1}}').replace(WORD_BARE, '_{\\mathrm{$1}}'))
export function healed(tex: string): string {
  let out = uneaten(tex, /([\t\f\b\v\n\r])([a-zA-Z]+)/g).replace(/[\t\f\b\v\n\r]+/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  out = undelimited(single(out))
  out = outside(out, (piece) => narrow(piece).replace(/(?<!\\)\\([_*^=+-])/g, '$1'))
  out = outside(out, slashed)
  // `%` 在 LaTeX 里是注释，后面的都会没掉；`#`、矩阵外面的 `&` 会让整条排不出来
  out = outside(placed(known(out)).replace(/(?<!\\)%/g, '\\%'), (piece) => piece.replace(/(?<!\\)#/g, '\\#'))
  if (!out.includes('\\begin')) out = out.replace(/(?<!\\)&/g, '\\&')
  out = braced(levelled(braced(closed(out)))).replace(/(?<!\\)\\\s*$/, '')
  return out === tex ? tex : out.trim()
}

/** 差一个字母、或者两个字母调了个儿的命令：`\tims`、`\frac`、`\thaeta`。只有一个对得上才换。 */
export function nearest(name: string): string | undefined {
  const close = [...COMMANDS].filter((one) => {
    if (one.length < 3 || Math.abs(one.length - name.length) > 1) return false
    let at = 0
    while (at < one.length && one[at] === name[at]) at += 1
    const [rest, mine] = [one.slice(at), name.slice(at)]
    return rest.slice(1) === mine || rest === mine.slice(1) || rest.slice(1) === mine.slice(1) || (rest[0] === mine[1] && rest[1] === mine[0] && rest.slice(2) === mine.slice(2))
  })
  return close.length === 1 ? close[0] : undefined
}
/** 补过还排不出来的，照 KaTeX 说的原因再改一处。没有办法就返回 undefined。 */
export function retried(tex: string, problem: string): string | undefined {
  const name = /Undefined control sequence: \\([a-zA-Z]+)/.exec(problem)?.[1]
  if (name) {
    const right = nearest(name)
    return tex.replace(new RegExp(`\\\\${name}(?![a-zA-Z])\\s*`, 'g'), right ? `\\${right} ` : `\\text{${name}}`)
  }
  const twice = /Double (super|sub)script at position (\d+)/.exec(problem)
  return twice ? `${tex.slice(0, Number(twice[2]) - 1)}{}${tex.slice(Number(twice[2]) - 1)}` : undefined
}
