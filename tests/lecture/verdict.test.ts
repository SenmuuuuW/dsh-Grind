import { expect, it } from 'vitest'
import { splitVerdict } from '../../src/model/lecture/instant.js'

it('答完题：判词给字幕念，理由留在板上，两处不写同一句', () => {
  expect(splitVerdict('不对。合力要按平行四边形来加。')).toEqual({ verdict: '不对。', why: '合力要按平行四边形来加。' })
  expect(splitVerdict('对。两边都除以 2。')).toEqual({ verdict: '对。', why: '两边都除以 2。' })
  // 没有判词，或者只有判词：整句留在板上
  expect(splitVerdict('对称轴是 x = 1。')).toEqual({ why: '对称轴是 x = 1。' })
  expect(splitVerdict('对。').why).toBe('对。')
})
