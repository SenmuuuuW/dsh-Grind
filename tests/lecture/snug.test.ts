import { expect, it } from 'vitest'
import { chinesePoints, snug } from '../../src/client/lecture/experiment/snug.js'

it('题图下面空一大块就收掉，本来就满的不动', () => {
  expect(snug(4, 214, 320)).toEqual([0, 224])
  expect(snug(6, 300, 320)).toEqual([0, 320])
  expect(snug(0, 0, 0)).toEqual([0, 0])
})

it('中文题面用中文标点，小数点和英文题面不受影响', () => {
  expect(chinesePoints('每管压降 0.7 V。R = 1 kΩ, C = 4.7 µF.')).toBe('每管压降 0.7 V。R = 1 kΩ，C = 4.7 µF。')
  expect(chinesePoints('ni = 10¹⁰ cm⁻³. Ei = 0 eV.')).toBe('ni = 10¹⁰ cm⁻³。Ei = 0 eV。')
})
