import { describe, expect, it } from 'vitest'

import { parseInk, unitsOf } from '../../src/model/lecture/ink.js'
import { IPA_SPRITE, splitIpa } from '../../src/model/lecture/ipa-tap.js'

describe('白板音标点读', () => {
  it('音频索引不重叠，板书保留原样', () => {
    let end = 0
    for (const [key, [start, length]] of Object.entries(IPA_SPRITE)) {
      expect(start).toBeGreaterThanOrEqual(end)
      expect(length).toBeGreaterThan(0)
      end = start + length
      expect(splitIpa('/' + key + '/', '英语音标')[0]).toMatchObject({ kind: 'ipa', key })
    }
  })
  it('表格共用语境，整词不拆音', () => {
    expect(splitIpa('/p/', '清辅音')[0]?.kind).toBe('ipa')
    expect(splitIpa('/iː//ɪ/').map(p => p.kind)).toEqual(['ipa', 'ipa'])
    for (const text of ['sheep /ʃiːp/', '温度 /θ/', '数组 a[i:]', '角度 [θ]', 'https://a.com/p/', '路径 /p/']) {
      expect(splitIpa(text)).toEqual([{ kind: 'text', text }])
    }
  })
  it('跳过代码和公式，粗体内的整个音标同时显示', () => {
    const units = unitsOf(parseInk('**元音 /ɪ/** 和 `/ə/` 与 $/θ/$'))
    expect(units.filter(u => u.kind === 'char' && u.phoneme)).toMatchObject([{ ch: '/ɪ/', bold: true, phoneme: 'ɪ' }])
  })
})
