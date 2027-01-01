/** 小测里选了哪几项、对的是哪几项：单选题是一个序号，多选题是一组从小到大的序号，都从 0 数起。 */
export type Picked = number | number[]

export const isMulti = (right: Picked | undefined): right is number[] => Array.isArray(right)
export const picks = (picked: Picked | null | undefined, index: number): boolean => (Array.isArray(picked) ? picked.includes(index) : picked === index)

/** 多选题要一项不多、一项不少才算对。 */
export function isRight(chosen: Picked | null | undefined, right: Picked | undefined): boolean {
  if (chosen === null || chosen === undefined || right === undefined) return false
  if (!Array.isArray(chosen) || !Array.isArray(right)) return chosen === right
  return chosen.length === right.length && right.every((index) => chosen.includes(index))
}
/** 选的都对，只是没选全。 */
export const isPartly = (chosen: Picked | null | undefined, right: Picked | undefined): boolean =>
  Array.isArray(chosen) && Array.isArray(right) && chosen.length > 0 && chosen.length < right.length && chosen.every((index) => right.includes(index))

/** 交上来的和这道题对得上：单选题交一个，多选题交一组不重样的。 */
export function fits(chosen: Picked | null, { options, right }: { readonly options: readonly string[]; readonly right: Picked }): boolean {
  if (chosen === null) return true
  const list = [chosen].flat()
  return Array.isArray(chosen) === isMulti(right) && list.length > 0 && new Set(list).size === list.length && list.every((index) => index < options.length)
}

/** 换一套序号，比如选项打乱过。一组的重新从小到大排。 */
export const moved = (picked: Picked, to: (index: number) => number): Picked => (Array.isArray(picked) ? picked.map(to).sort((a, b) => a - b) : to(picked))

/** 选项的原文。选了几项的连成一句。 */
export function textOf(options: readonly string[], picked: Picked | null | undefined): string {
  const texts = picked === null || picked === undefined ? [] : [picked].flat().flatMap((index) => options[index] ?? [])
  return texts.join(texts.some((text) => /[\u3400-\u9fff]/.test(text)) ? '；' : '; ')
}
