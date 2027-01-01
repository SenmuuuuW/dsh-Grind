/** 图上给人看的数。写得尽的照写，写不尽的留三四位，免得满板都是 0.583333。 */
export function readable(value: number, exact = 6): number {
  if (!Number.isFinite(value) || value === 0) return value
  const round = (digits: number): number => Number(value.toPrecision(digits))
  const whole = round(exact)
  if (Math.abs(whole - value) <= 1e-9 * Math.abs(value)) return whole
  const least = Math.max(3, Math.min(6, Math.floor(Math.log10(Math.abs(value))) + 2))
  for (let digits = least; digits < exact; digits += 1) {
    const near = round(digits)
    // 8.9996 收成 9 就看不出还差一点了，多留几位
    if (near !== round(digits - 1)) return near
  }
  return whole
}

/** 导师怕和前面的图重名，给每个元件都加了同一个尾巴（R1b、R2b、V12b）。那是写给程序的，给人看的时候去掉。 */
export function tailless(id: string, all: readonly string[]): string {
  const tail = /[a-z]$/.exec(id)?.[0]
  const short = all.map((one) => one.slice(0, -1))
  return tail && all.length > 2 && all.every((one) => one.length > 2 && one.endsWith(tail)) && short.filter((one) => /\d$/.test(one)).length * 2 >= all.length ? id.slice(0, -1) : id
}

/** 元件代号照课本写：r1 当 R1，数字和说明排成下标。返回 [字母, 下标]。 */
export function symbol(id: string): readonly [string, string] {
  const name = id.replace(/^[a-z]{1,2}(?=\d)/, (head) => head.toUpperCase())
  const found = /^([RCLVIUEQDS])(\d{1,2}|[a-z]{1,3}|[a-z]{1,2}\d|CC|DD|SS|EE|BE|CE|[LSE])$/.exec(name)
  return found ? [found[1]!, found[2]!] : [name, '']
}

/** 零件没写名字时，编号像课本上的（R1、AB、q₂）就照用，像代号的（stick、pfpg）不拿出来给人看。 */
export const bookish = (id: string): boolean => /^(?:[A-Z][A-Za-z]?|[a-z]|[A-Z]{1,4}|[A-Z][a-z]{1,3})[\d₀-₉]{0,2}['′]{0,2}$/.test(id) || /[^\x00-\x7f]/.test(id)
