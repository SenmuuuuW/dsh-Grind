/** 曲线绕轴转出来的立体：半径、截面、体积和画出来的面，都要跟现成的圆柱、圆锥、球对得上。 */
import { describe, expect, it } from 'vitest'

import { emptyHit, ray } from '../../src/client/lecture/chalk/solid-ray.js'
import { dimensions, insight, sectionName, study } from '../../src/model/lecture/chalk/solid-explain.js'
import { section, volume } from '../../src/model/lecture/chalk/solid-section.js'
import { unit, world, type Point, type World } from '../../src/model/lecture/chalk/solid-space.js'
import { engine } from '../../src/model/lecture/chalk/solid.js'
import type { Chalk, Part } from '../../src/model/lecture/chalk/types.js'

const scene = (...parts: Part[]): Chalk => ({ type: 'chalk', domain: 'solid', id: 'k', parts })
const turn = (fn: string, from: number, to: number, more: Partial<Part> = {}): Part => ({ id: 'T', kind: 'revolve', fn, from, to, ...more })
const cut = (pos: number, axis = 'x'): Part => ({ id: 'S', kind: 'slice', axis, pos })
const faceOf = (...parts: Part[]) => { const w = world(scene(...parts)); return section(w.bodies[0]!, w.plane!) }

describe('曲线绕轴转一圈', () => {
  it('体积：直线转出锥，半圆转出球，两条曲线之间转出空心的', () => {
    const v = (...parts: Part[]) => volume(world(scene(...parts)).bodies[0]!) / Math.PI
    expect(v(turn('2*x', 0, 1))).toBeCloseTo(4 / 3, 6)
    expect(v(turn('sqrt(x)', 0, 4))).toBeCloseTo(8, 6)
    expect(v(turn('sqrt(9-x^2)', -3, 3))).toBeCloseTo(36, 6)
    expect(v(turn('sqrt(x)', 0, 1, { inner: 'x^2' }))).toBeCloseTo(0.3, 6)
    // 先写哪条都一样；两条分在轴两边，中间是实的
    expect(v(turn('x^2', 0, 1, { inner: 'sqrt(x)' }))).toBeCloseTo(0.3, 6)
    expect(v(turn('2', 0, 3, { inner: '-1' }))).toBeCloseTo(12, 6)
  })
  it('切一刀：圆盘的半径就是曲线的高，圆环有里外两个半径，过轴切是曲线和倒影', () => {
    expect(faceOf(turn('2*x', 0, 1), cut(0.5))).toMatchObject({ outline: 'disk', radius: 1, area: Math.PI })
    const ring = faceOf(turn('sqrt(x)', 0, 1, { inner: 'x^2' }), cut(0.25))
    expect([ring.radius, ring.inner, sectionName(ring, true)]).toEqual([0.5, 0.0625, '圆环'])
    expect(faceOf(turn('sin(x)', 0, Math.PI), cut(0, 'z')).area).toBeCloseTo(4, 6)
    expect(faceOf(turn('2*x', 0, 1), cut(3)).outline).toBe('empty')
    // 挪动过的、绕 y 轴的，切面说的还是图上的坐标
    expect(faceOf(turn('sqrt(x)', 0, 4, { axis: 'y' }), cut(1, 'y')).radius).toBeCloseTo(1, 9)
  })
  it('画出来的面和同样大小的圆柱、圆锥、球重合', () => {
    const pairs: [Part[], Part[]][] = [
      [[turn('2', 0, 3)], [{ id: 'C', kind: 'cylinder', axis: 'x', r: 2, h: 3, x: 1.5 }]],
      [[turn('2-x', 0, 2)], [{ id: 'C', kind: 'cone', axis: 'x', r: 2, h: 2, x: 1 }]],
      [[turn('sqrt(4-x^2)', -2, 2)], [{ id: 'C', kind: 'sphere', r: 2 }]],
    ]
    for (const eye of [[0.55, 0.32, 0.77], [-0.4, 0.6, 0.5], [1, 0, 0]] as Point[]) {
      for (const [a, b] of pairs) for (const extra of [[], [cut(0.7)]]) {
        const [m, n] = [a, b].map((parts) => ray(world(scene(...parts, ...extra)) as World, unit(eye), 'body')) as [ReturnType<typeof ray>, ReturnType<typeof ray>]
        let seen = 0
        for (let i = -9; i <= 9; i += 1) for (let j = -9; j <= 9; j += 1) {
          // 垂直于视线的一张网
          const u = unit([eye[2], 0, -eye[0]]), v = unit([eye[1] * u[2] - eye[2] * u[1], eye[2] * u[0] - eye[0] * u[2], eye[0] * u[1] - eye[1] * u[0]])
          const at = [0, 1, 2].map((k) => u[k]! * i * 0.21 + v[k]! * j * 0.21) as [number, number, number]
          const [p, q] = [emptyHit(), emptyHit()]
          m(...at, p); n(...at, q)
          if (p.id < 0 || q.id < 0) continue
          seen += 1
          expect(Math.abs(p.depth - q.depth), `${JSON.stringify(a)} ${eye} ${i},${j}`).toBeLessThan(0.02)
        }
        expect(seen).toBeGreaterThan(20)
      }
    }
  })
  it('空心的能从开口看见里面那层', () => {
    const w = world(scene(turn('2', 0, 3, { inner: '1' })))
    const cast = ray(w, unit([1, 0.3, 0]), 'body')
    const h = emptyHit()
    cast(3, -0.5, 0, h)
    expect(h.surface).toBe('wall')
  })
  it('名字、说明和体积写给学生和导师看；端点是 π 就写 π', () => {
    const w = world(scene(turn('sqrt(x)', 0, 4), cut(1)))
    expect(dimensions(w.bodies[0]!, '', true)).toBe('旋转体 · y = √x · x 从 0 到 4')
    expect(insight(w, true)).toBe('切出来是圆盘，半径就是曲线在这里到轴的距离 1。')
    expect(study(scene(turn('sqrt(x)', 0, 4), cut(1)), true).facts[0]).toContain('体积 ≈ 8π')
    expect(dimensions(world(scene(turn('sin(x)', 0, 3.14159))).bodies[0]!, '', true)).toContain('x 从 0 到 π')
    expect(dimensions(world(scene(turn('x^2', 0, 2, { axis: 'y' }))).bodies[0]!, '', true)).toContain('x = y² · y 从 0 到 2')
  })
  it('写错了说清楚哪里不对；题目里提到圆锥也不会被当成画错', () => {
    expect(engine.check(scene(turn('1/x', 0, 1)))[0]).toContain('有限')
    expect(engine.check(scene(turn('2*x', 1, 0)))[0]).toContain('from')
    expect(engine.check(scene({ id: 'T', kind: 'revolve', from: 0, to: 1 }))[0]).toContain('fn')
    expect(engine.check(scene(turn('0', 0, 1)))[0]).toContain('贴着轴')
    expect(engine.check(scene(turn('y = 2*x', 0, 1)))).toEqual([])
    const q = { text: '直线 y=2x 绕 x 轴转一圈得到圆锥，底面半径 2，高 1，求体积', context: '', zh: true, id: 'k' }
    expect(engine.conflict!(q as never, scene(turn('2*x', 0, 1)))).toBeUndefined()
    expect(engine.score({ text: '用圆盘法求旋转体的体积', context: '', zh: true, id: 'k' } as never)).toBeGreaterThan(2)
  })
})
