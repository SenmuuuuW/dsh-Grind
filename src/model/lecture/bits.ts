/** 推导、术语卡、大括号、对比是一小块一小块拼成的。圈字的时候，先找到字在哪一块上。 */
import { bareTex, plainMath } from './ink.js'
import { englishOf } from './sheet.js'
import type { BraceAction, DeriveAction, TermAction, VersusAction } from './types.js'

export type BitsAction = DeriveAction | TermAction | BraceAction | VersusAction
/** `key`：画面上那一块的 `data-m`。 */
export interface Bit { readonly key: string; readonly text: string }

export const hasBits = (action: { readonly type: string }): action is BitsAction => action.type === 'derive' || action.type === 'term' || action.type === 'brace' || action.type === 'versus'

export function bitsOf(action: BitsAction): Bit[] {
  const made = (key: string, text: string | undefined): Bit[] => (text ? [{ key, text }] : [])
  switch (action.type) {
    case 'derive': return action.lines.flatMap(({ tex, why }, i) => [...made(`x${i}`, tex), ...made(`y${i}`, why)])
    case 'term': return [...made('word', action.word), ...made('en', englishOf(action)), ...made('def', defOf(action)), ...made('tex', action.tex)]
    case 'brace': return [...made('title', action.title), ...action.items.flatMap(({ label, note }, i) => [...made(`x${i}`, label), ...made(`y${i}`, note)])]
    case 'versus': return ([['l', action.left], ['r', action.right]] as const).flatMap(([side, { title, points }]) => [...made(side, title), ...points.flatMap((point, i) => made(`${side}${i}`, point))])
  }
}

/** 比字的时候只看字：空白、大小写、记号不算，公式按画出来的样子比（`x^2` 和 x² 是一回事）。 */
export const flat = (text: string): string => plainMath(`$${text.replace(/\*\*|`/g, '')}`).normalize('NFKC').replace(/[\s\u200b\u2061-\u2064]/g, '').replace(/−/g, '-').toLowerCase()

/** 定义末尾又写了一遍底下那条公式（「……累加，即 V=…」）：同一条公式不挨着看两遍，留底下排好的那条。 */
export function defOf({ def, tex }: { readonly def: string; readonly tex?: string | undefined }): string {
  // `Vmax[S]/(Km+[S])` 和排好的分式是同一条：括号、上下标的记号不比
  const shape = (one: string): string => flat(one.replace(/\$/g, '').replace(/\\(?:left|right)(?![a-z])/g, '')).replace(/[()_^{}]/g, '')
  const wanted = tex === undefined ? '' : shape(tex)
  if (wanted.length < 3) return def
  for (const { index } of def.matchAll(/[，,：:；;]/g)) {
    const rest = def.slice(index + 1).replace(/^\s*(?:即|也就是|就是|写成|记作|公式是|that is|i\.e\.|namely)\s*[，,：:]?/i, '').replace(/[。.]\s*$/, '')
    if (index >= 6 && shape(rest) === wanted) return def.slice(0, index) + (/[\u4e00-\u9fff]/.test(def) ? '。' : '.')
  }
  return def
}

const letters = (text: string): string => text.replace(/\\(?:operatorname|mathrm|text|mathbf|vec)|[^\p{L}\p{N}]/gu, '')
/** 「……，记作 Vmax。」「常数 Km，数值等于……」：公式只是这个记号，就写进定义里，不另起一行再摆一遍。 */
function calledAs(def: string, formula: string | undefined): string | undefined {
  const sign = formula === undefined || /[=<>+]|\\(?:frac|sum|int|le|ge|approx|to|sqrt)(?![a-z])/.test(formula) ? '' : letters(formula)
  if (!sign || sign.length > 12) return undefined
  let met = false
  const parts = def.split(/(\$[^$]*\$)/).map((part, i) => {
    if (i % 2) { met ||= letters(part) === sign; return part }
    return part.replace(/[\p{Script=Latin}\p{Script=Greek}\d_()]+/gu, (word) => { if (letters(word) !== sign) return word; met = true; return `$${formula}$` })
  })
  return met ? parts.join('') : undefined
}

/** 术语卡和课后笔记上真正写出来的：同一条公式、同一个记号都只写一遍。 */
export function written(one: { readonly def: string; readonly tex?: string | undefined }): { readonly def: string; readonly tex?: string | undefined } {
  const named = calledAs(one.def, one.tex && bareTex(one.tex))
  return named === undefined ? { def: defOf(one), tex: one.tex } : { def: named }
}

/** 这几个字在哪一块上。有一块正好就是它，就用那一块。 */
export function bitWith(action: BitsAction, snippet: string): string | undefined {
  const wanted = flat(snippet)
  if (wanted === '') return undefined
  const bits = bitsOf(action).map(({ key, text }) => ({ key, text: flat(text) }))
  return (bits.find(({ text }) => text === wanted) ?? bits.find(({ text }) => text.includes(wanted)))?.key
}
