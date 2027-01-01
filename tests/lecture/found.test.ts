/** 图上先写「N」「N = ?」，后面算出来了，数自己补到图上；算出过两个不同的就不猜。 */
import { describe, expect, it } from 'vitest'

import { foldBoard } from '../../src/client/lecture/fold.js'
import type { Beat } from '../../src/client/lecture/order.js'
import { valuesIn } from '../../src/model/lecture/found.js'
import { cross, grown, lineNames, placesOf } from '../../src/model/lecture/scene.js'
import type { ScenePart } from '../../src/model/lecture/scene.js'
import type { Action, Segment } from '../../src/model/lecture/types.js'
import { wareBodies } from '../../src/model/lecture/ware.js'

const seg = (id: string, actions: Action[]): Segment => ({ v: 1, id, sessionId: 'a', seq: Number(id.slice(1)), kind: 'lesson', title: id, createdAt: '', steps: actions.map((action) => ({ say: '。', do: action })) })
const fold = (...segments: Segment[]) => foldBoard(segments.flatMap((segment) => segment.steps.map((step, index): Beat => ({ segment, step, index, key: `${segment.id}:${index}` }) as unknown as Beat)))
const arrow = (id: string, text: string, y2: number): ScenePart => ({ id, is: 'line', text, from: 'O', x2: 50, y2, arrow: true })
const man: ScenePart[] = [{ id: 'p', is: 'ware', ware: 'person', x: 50, y: 38 }, { id: 'O', is: 'dot', x: 50, y: 38, text: 'O' }]
const lift = (label: string): Action => ({ type: 'scene', id: 'lift', parts: [...man, arrow('G', '重力 G = 600 N', 53), arrow('N', label, 23)] })
const derive = (id: string, ...lines: string[]): Action => ({ type: 'derive', id, lines: lines.map((tex) => ({ tex })) })
const labelOf = (groups: ReturnType<typeof fold>, id = 'N'): string | undefined => {
  const scene = groups.flatMap(({ items }) => items).findLast(({ kind }) => kind === 'scene')
  return scene?.kind === 'scene' ? scene.grows.reduce<readonly ScenePart[]>((all, { action }) => grown(all, action), scene.action.parts).find((part) => part.id === id)?.text : undefined
}

describe('算出来的数补到图上', () => {
  it('认得出推导和便签里算出的量，式子和文字不算', () => {
    expect(valuesIn(derive('d', 'N-G=0', 'N=G=600\\ \\mathrm{N}', 'F_N=mg\\cos 30^\\circ=8.66\\,\\text{N}', '2T=10', 'a=\\frac{F}{m}'))).toEqual([{ key: 'N', value: '600 N', unit: true }, { key: 'FN', value: '8.66 N', unit: true }])
    expect(valuesIn({ type: 'write', id: 'n', text: '重力 $G=mg=600$ N，方向向下\n取 $g=10$ m/s²' })).toMatchObject([{ key: 'G' }, { key: 'g' }])
    expect(valuesIn({ type: 'write', id: 'n', text: '匀速时 $a=0$' })).toEqual([{ key: 'a', value: '0', unit: false }])
  })

  it('箭头上的「N」「N = ?」都换成数，中文说明留着', () => {
    expect(labelOf(fold(seg('s1', [lift('秤的托力 N'), derive('d', 'N=G=600\\ \\mathrm{N}')])))).toBe('秤的托力 N = 600 N')
    expect(labelOf(fold(seg('s1', [lift('N = ?')]), seg('s2', [derive('d', 'N=600\\ \\mathrm{N}')])))).toBe('N = 600 N')
  })

  it('还没讲到不提前露；一段里算出两个不同的不补；别的字、别的段里光写的字母不动', () => {
    expect(labelOf(fold(seg('s1', [lift('N = ?')])))).toBe('N = ?')
    expect(labelOf(fold(seg('s1', [lift('N'), derive('d', 'N=600\\ \\mathrm{N}'), derive('e', 'N=720\\ \\mathrm{N}')])))).toBe('N')
    expect(labelOf(fold(seg('s1', [lift('N')]), seg('s2', [derive('d', 'N=600\\ \\mathrm{N}')])))).toBe('N')
    expect(labelOf(fold(seg('s1', [lift('2N'), derive('d', 'N=600\\ \\mathrm{N}')])))).toBe('2N')
  })
})

it('力的名字不写在人身上', () => {
  const parts = [...man, arrow('G', '重力 G = 600 N', 53), arrow('N', '秤的托力 N = 600 N', 23)]
  const names = lineNames(parts, placesOf(parts), 7.5)
  for (const id of ['G', 'N']) expect(wareBodies(man[0]!, { x: 50, y: 38 }).reduce((sum, body) => sum + cross(body, names.get(id)!), 0), id).toBeLessThan(1)
})
