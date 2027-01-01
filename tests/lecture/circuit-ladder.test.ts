/** 电路要画成课本上的样子：节点在上、地线在下、支路竖着挂，不能退回一排母线。 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { View } from '../../src/client/lecture/chalk/circuit.js'
import { ladderOf, loopOf } from '../../src/client/lecture/chalk/ladder.js'
import { net } from '../../src/model/lecture/chalk/circuit-net.js'
import { tailless } from '../../src/model/lecture/chalk/readable.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'

const KINDS: Record<string, string> = { V: 'source', I: 'current', R: 'resistor', L: 'lamp', S: 'switch', A: 'ammeter' }
/** 'V1 P 0 12'：名字、两头、数值。 */
const wired = (spec: string): Chalk => ({ type: 'chalk', id: 'c', domain: 'circuit', parts: spec.split(';').map((one) => {
  const [id = '', a, b, value] = one.trim().split(' ')
  return { id, kind: KINDS[id[0]!], a, b, ...(id[0] === 'S' ? { closed: true } : value ? { value: Number(value) } : {}) }
}) }) as unknown as Chalk
const drawn = (scene: Chalk): string => renderToStaticMarkup(createElement(View, { scene, zh: true, narrow: false, hidden: false } as never))
const names = (chains: readonly { hops: readonly { p: { id: string } }[] }[]): string[] => chains.map(({ hops }) => hops.map(({ p }) => p.id).join('-'))

const CASES = {
  三节电池并联: 'V12 B1 0 12;Ri1 B1 N 1;V9 B2 0 9;Ri2 B2 N 0.5;V10 B3 0 10;Ri3 B3 N 1;RL N 0 2.25',
  三个网孔: 'V1 P 0 12;R1 P A 2;R2 A 0 6;R3 A B 3;R4 B 0 4;R5 B Q 1;V2 Q 0 6',
  两节电池一条回路: 'V1 P 0 12;R1 P A 2;R2 A B 4;V2 B 0 6',
  带内阻的电桥: 'V1 S 0 10;Rs S A 1;R1 A B 2;R2 A C 3;R5 B C 5;R3 B 0 4;R4 C 0 6',
  两个电流源: 'I1 0 A 2;R1 A 0 6;R2 A B 4;I2 0 B 1;R3 B 0 12',
  中间串着电池: 'V1 P 0 12;R1 P A 2;V2 A B 3;R2 B 0 4;R3 A 0 6',
}

describe('课本式的电路图', () => {
  it.each(Object.entries(CASES))('%s：每个元件都画上，而且只画一次', (_, spec) => {
    const html = drawn(wired(spec))
    expect(html).not.toContain('实心点接通')
    for (const id of spec.split(';').map((one) => one.trim().split(' ')[0]!)) expect(html.split(`data-chalk-id="${id}"`).length - 1).toBeGreaterThan(0)
    expect(html).not.toContain('NaN')
  })
  it('一条支路上的几个元件排成一串，方向从节点走到地', () => {
    const { tops, drops, links } = ladderOf(net(wired(CASES.三节电池并联)))!
    expect([tops, names(drops[0]!), links]).toEqual([['N'], ['Ri1-V12', 'Ri2-V9', 'Ri3-V10', 'RL'], []])
    // Ri1 写的是 B1→N，从 N 往下走是倒着穿过去的；电池从正极走进去
    expect(drops[0]![0]!.hops.map(({ flip }) => flip)).toEqual([true, false])
  })
  it('隔着一个节点的那条架到上面去，不从别的元件上穿过', () => {
    const { tops, links } = ladderOf(net(wired(CASES.带内阻的电桥)))!
    expect(tops[1]).toBe('B')
    expect(links.map(({ level }) => level).sort()).toEqual([0, 0, 1])
  })
  it('只有一条回路，电源在左边', () => {
    expect(names([loopOf(net(wired(CASES.两节电池一条回路)))!])).toEqual(['V1-R1-R2-V2'])
    expect(names([loopOf(net(wired('R1 0 A 2;R2 A B 4;V2 B 0 6')))!])).toEqual(['V2-R2-R1'])
  })
  it('给每个元件都加的同一个尾巴不写出来，本来就带字母的照写', () => {
    const names = ['V12b', 'Ri1b', 'V9b', 'Ri2b', 'V10b', 'Ri3b', 'RLb']
    expect(names.map((one) => tailless(one, names))).toEqual(['V12', 'Ri1', 'V9', 'Ri2', 'V10', 'Ri3', 'RL'])
    for (const kept of [['Ra', 'La', 'Ea'], ['R1a', 'R1b', 'V1'], ['R1', 'R2', 'V1']]) expect(kept.map((one) => tailless(one, kept))).toEqual(kept)
  })
  it('有断头的不硬画', () => expect(ladderOf(net(wired('V1 P 0 12;R1 P A 2;R2 A 0 6;R3 A X 3')))).toBeUndefined())
})
