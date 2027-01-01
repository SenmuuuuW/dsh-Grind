/** 「1～3」念「1 到 3」；公式里的单词整个念。都只管念，字幕不变。 */
import { describe, expect, it } from 'vitest'

import { linesOf } from '../../src/model/lecture/said.js'
import { isWord } from '../../src/model/lecture/words.js'

const aloud = (say: string): string => linesOf(say).map((line) => line.aloud).join('')

describe('范围', () => {
  it.each([
    ['取 1～3 个。', '取 1 到 3 个。'], ['先等 1~3 天。', '先等 1 到 3 天。'], ['看第 2 ～ 5 页。', '看第 2 到 5 页。'], ['第 1-3 章都讲这个。', '第 1 到 3 章都讲这个。'],
    ['大概要 $1 \\sim 3$ 天。', '大概要 1 到 3 天。'], ['周一～周五都上课。', '周一到周五都上课。'], ['成功率 10%～20%。', '成功率 10% 到 20%。'], ['从 3 cm～5 cm 都行。', '从 3 厘米到 5 厘米都行。'],
    ['1500-1600 年之间。', '1500 年到 1600 年之间。'], ['选项 A～D 都看一遍。', '选项 A 到 D 都看一遍。'], ['还要 ~5 天。', '还要大约 5 天。'],
  ])('%s', (say, read) => { expect(aloud(say)).toBe(read) })
  it('编号、比分、减法、语气不动', () => {
    for (const say of ['图 1-3 画的是这个。', '例 2–1 我们做过。', '比分是 3-5。', '好～我们继续。', '这是 p-n 结。']) expect(aloud(say)).toBe(say)
  })
  it('服从一个分布，不是约等于', () => {
    expect(aloud('设 $X \\sim N(0, 1)$。')).toBe('设 X 服从 N 0，1。')
    expect(aloud('$X_i \\sim \\mathrm{Poisson}(\\lambda)$ 的样本。')).toContain('服从 Poisson')
    expect(aloud('成功的次数 X~B(n,p)。')).toContain('X 服从 B')
  })
  it('字幕还是原来的写法', () => { expect(linesOf('取 1～3 个。')[0]!.text).toBe('取 1～3 个。') })
})

describe('公式里的单词', () => {
  it.each([
    ['$key$ 对应 $value$。', 'key 对应 value。'], ['$low = mid + 1$，再来一次。', 'low 等于 mid 加 1，再来一次。'], ['$d_{model}$ 是维度。', 'd model 是维度。'],
    ['看 $dist[u]$ 和 $V_{in}$。', '看 dist u 和 V in。'], ['要 $log n$ 次，$sinx$ 也写了。', '要 log n 次，正弦 x 也写了。'],
  ])('%s', (say, read) => { expect(aloud(say)).toBe(read) })
  it('几个量相乘的，还是一个一个念', () => {
    for (const run of ['abc', 'mgh', 'abcd', 'abxy', 'aabb', 'udv', 'dx', 'ma', 'mgsin', 'ABC', 'UMVUE', 'nRT', 'ij']) expect(isWord(run), run).toBe(false)
    for (const run of ['key', 'next', 'Attention', 'loss', 'cost', 'softmax', 'query', 'front', 'total']) expect(isWord(run), run).toBe(true)
  })
})
