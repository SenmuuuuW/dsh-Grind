/**
 * 图上先写着「N = ?」，或者箭头上只写了个「N」，后面哪一步算出来了，就把数补到图上。
 * 导师讲完推导常常忘了回头改图，学习者看到的图和算出来的数就对不上。
 * 同一段里算出过不止一个值的（比如先停着、再加速），不知道图说的是哪一个，不补。
 */
import { plainMath } from './labels.js'
import type { SceneChange, ScenePart } from './scene.js'
import type { Action } from './types.js'

export interface Value { readonly key: string; readonly value: string; readonly unit: boolean }

const LETTER = 'A-Za-zΑ-Ωα-ω'
const SYMBOL = `[${LETTER}](?:[₀-₉ₐᵢₖₙ]+|_\\([^()]{1,8}\\)|_[A-Za-z0-9]{1,4})?′?`
/** 前面紧挨着别的字母、数或运算符的，是一个式子的尾巴，不是一个量。 */
const APART = `[^${LETTER}0-9₀-₉_)′+\\-−·/×=]`
const NUMBER = /^[−-]?\d[\d.,]*(?:×10[⁰¹²³⁴-⁹⁻]+)?\s*((?:[A-Za-zΩμ°%℃][A-Za-zΩμ°%·/²³⁻¹]*)?)$/
const ENDS = new RegExp(`(?:^|${APART})(${SYMBOL})\\s*$`)
const ASKED = new RegExp(`^(|.*${APART})(${SYMBOL})\\s*(?:[=＝≈:：]\\s*)?[?？]$`)
/** 「G = 600 N」末尾的 N 是单位，不是一个量。 */
const BARE = new RegExp(`^(|[^=＝≈0-9]*${APART})(${SYMBOL})$`)
const keyOf = (symbol: string): string => symbol.normalize('NFKC').replace(/[_()\s]/g, '')

/** 这一步算出了哪些量：推导的一行、便签的一句，等号左边是一个字母、最后是一个数。 */
export function valuesIn(action: Action): Value[] {
  const texts = action.type === 'derive' ? action.lines.map(({ tex }) => plainMath(`$${tex}$`)) : action.type === 'write' ? action.text.split('\n').map(plainMath) : []
  return texts.flatMap((text) => text.split(/[，。；！？;]|,\s|⇒|→/)).flatMap((clause) => {
    const sides = clause.split(/[=＝≈]/)
    const [symbol, number] = [ENDS.exec(sides[0]!)?.[1], NUMBER.exec(sides.at(-1)!.trim())]
    // 推导里等号左边只能是它自己：「2N = 10」不算
    if (sides.length < 2 || !symbol || !number || (action.type === 'derive' && sides[0]!.trim() !== symbol)) return []
    return [{ key: keyOf(symbol), value: number[0], unit: number[1] !== '' }]
  })
}

/** `now`：这一步算出来的。`all`：这一段算出来过的。`here`：图就在这一段里，光写了个字母的箭头也补。 */
export function filledIn(parts: readonly ScenePart[], now: readonly Value[], all: readonly Value[], here: boolean): SceneChange[] {
  const labels = parts.flatMap((part) => {
    const text = part.look === 'gone' || part.text === undefined ? '' : plainMath(part.text).trim()
    const asked = ASKED.exec(text)
    const found = asked ?? (here && part.is === 'line' ? BARE.exec(text) : null)
    return found ? [{ id: part.id, before: found[1]!, symbol: found[2]!, key: keyOf(found[2]!), asked: asked !== null }] : []
  })
  return labels.flatMap(({ id, before, symbol, key, asked }) => {
    const value = now.findLast((one) => one.key === key)
    if (!value || (!asked && !value.unit) || labels.filter((one) => one.key === key).length > 1) return []
    return new Set(all.filter((one) => one.key === key).map((one) => one.value)).size > 1 ? [] : [{ id, text: `${before}${symbol} = ${value.value}` }]
  })
}
