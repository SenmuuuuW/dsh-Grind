import { describe, expect, it } from 'vitest'

import type { Item } from '../../src/client/lecture/fold.js'
import { pile } from '../../src/client/lecture/views/piles.js'
import { twins } from '../../src/client/lecture/views/twins.js'
import { bondsOf } from '../../src/model/lecture/bonds.js'
import { endsOf, placesOf, type ScenePart } from '../../src/model/lecture/scene.js'

const scene = (id: string, texts: readonly string[] = []): Item => ({ kind: 'scene', at: id, beat: 0, grows: [], action: { type: 'scene', id, label: id, parts: [{ id: `${id}c`, is: 'shape', x: 50, y: 36, r: 20 }, ...texts.map((text, i) => ({ id: `${id}${i}`, is: 'box', x: 20 + i * 30, y: 30, text }))] } }) as unknown as Item
const note = { kind: 'write', at: 'n', beat: 0, action: { type: 'write', id: 'n', text: '对着看' } } as unknown as Item
const rooms = (list: readonly Item[], room: number): number[] => { const seen: number[] = []; twins(list, room, (_, space) => { seen.push(space); return null }); return seen }

describe('连着的两张示意图', () => {
  it('没几个字的并排，各占一半；中间隔着字的、字多又不够宽的，照旧', () => {
    expect(rooms([scene('甲'), scene('乙')], 480)).toEqual([234, 234])
    expect(rooms([scene('甲'), note, scene('乙')], 480)).toEqual([480, 480, 480])
    expect(rooms([scene('甲', ['客户端', '服务器']), scene('乙')], 480)).toEqual([480, 480])
    expect(rooms([scene('甲', ['客户端', '服务器']), scene('乙')], 640)).toEqual([314, 314])
  })
  it('宽板子上也留在同一排，后面的话挨着它们', () => {
    expect(pile([scene('甲'), scene('乙'), note], true, true, 600).map(({ notes, pictures }) => [notes.length, pictures.length])).toEqual([[1, 2]])
    expect(pile([scene('甲'), note, scene('乙')], true, true, 600)).toHaveLength(2)
  })
})

describe('示意图里的化学键', () => {
  const line = (id: string, text: string, x2: number, y2: number, more: Partial<ScenePart> = {}): ScenePart => ({ id, is: 'line', x: 25, y: 37, x2, y2, text, ...more })
  const read = (parts: readonly ScenePart[]) => bondsOf(parts, (part) => endsOf(part, parts, placesOf(parts)))
  it('四个基团连在一点：中心是碳，粗的朝前，淡的朝后', () => {
    const { bonds, carbons } = read([line('a', 'C₂H₅', 8, 46), line('b', 'CH₃', 42, 29), line('c', 'Br', 19, 13, { thick: true }), line('d', 'H', 36, 60, { look: 'faint' })])
    expect([...bonds].map(([id, { reach }]) => [id, reach])).toEqual([['a', 'flat'], ['b', 'flat'], ['c', 'near'], ['d', 'far']])
    expect(carbons).toHaveLength(1)
  })
  it('受力图、棱锥的棱不当成化学键', () => {
    expect(read([line('a', 'F', 8, 46, { arrow: true }), line('b', 'N', 42, 29, { arrow: true }), line('c', 'G', 19, 13, { arrow: true })]).bonds.size).toBe(0)
    expect(read([line('a', 'PA', 8, 46), line('b', 'PB', 42, 29), line('c', 'PC', 19, 13)]).bonds.size).toBe(0)
  })
})
