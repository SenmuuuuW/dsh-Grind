/** 小测里「充分统计量（sufficient statistic）」这样的英文名，一道题里只留头一回。题目、选项、解析各带一遍，读起来全是括号。 */
interface Question { readonly question: string; readonly options: string[]; readonly answer: string | string[]; readonly why: string }

/** 只认中文词后面的英文括注。公式和代码里的括号不碰。 */
const PIECES = /(\$\$[^$]*\$\$|\$[^$]*\$|`[^`]*`)/
const NAME = /(?<=[㐀-鿿”」》])\s*[（(]\s*([A-Za-z][A-Za-z0-9 .,'’&\-–éö]{2,60}?)\s*[)）]/g

function dropSeen(text: string, seen: Set<string>): string {
  return text.split(PIECES).map((piece, i) => (i % 2 === 1 ? piece : piece.replace(NAME, (all, name: string) => {
    const key = name.toLowerCase()
    if (seen.has(key)) return ''
    seen.add(key)
    return all
  }))).join('')
}

export function namedOnce<T extends Question>(one: T): T {
  const seen = new Set<string>()
  const question = dropSeen(one.question, seen)
  const options = one.options.map((option) => dropSeen(option, seen))
  const why = dropSeen(one.why, seen)
  // 去掉以后两个选项变得一样，说明考的就是这个英文名：选项不动
  if (new Set(options).size !== new Set(one.options).size) return { ...one, question, why }
  // 选项的字改了，答案跟着改
  const renamed = (answer: string): string => options[one.options.indexOf(answer)] ?? answer
  return { ...one, question, options, answer: typeof one.answer === 'string' ? renamed(one.answer) : one.answer.map(renamed), why }
}
