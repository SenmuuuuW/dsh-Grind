/** 宿主工具和题库使用同一个声明。学生端只读纯数据，不解析任意脚本或图片。 */
import { z } from 'zod'
import { DRAWN_KINDS, ENDS, wideIdRE, wideRE, wideWireRE } from './drawn.js'
import { idRE, pointRE, wireRE } from './plan.js'
import type { Circuit } from './plan.js'

const name = z.string().regex(idRE,'Use a letter and up to two digits, e.g. R1, A or S')
const at = z.string().regex(pointRE,'Terminal A1 through E6')
const Parts = z.array(z.strictObject({
    id:name, kind:z.enum(['source','resistor','lamp','switch','ammeter','voltmeter']),
    a:at, b:at, value:z.number().positive().max(1e9).optional(), closed:z.boolean().optional(),
  })).max(16)
const Computed = z.strictObject({
  parts:Parts.min(2),
  wires:z.array(z.string().regex(wireRE,'Use A1-C1. Turn a corner with a second wire.')).max(32).optional(),
  nodes:z.array(z.strictObject({at,name})).max(10).optional(),
  find:z.strictObject({id:name,quantity:z.enum(['current','voltage','power'])}).optional(),
  hide:name.optional(),
}) satisfies z.ZodType<Circuit>
export const CircuitSchema: z.ZodType<Circuit, Circuit> = Computed
/** 学习者自己接到一半的：可能只剩一个电源。 */
export const OwnCircuitSchema = Computed.extend({parts:Parts.min(1)}) satisfies z.ZodType<Circuit>

/** 白板上的电路图：能算的直流电路，再加上只画接线的（三极管、电容、地……）。小测仍只收能算的。 */
const spot = z.string().regex(wideRE, 'A point is a letter A to H and a row 1 to 6, such as B3')
const named = z.string().regex(wideIdRE, 'A short name such as R1, RC, Q1 or VCC')
export const BoardCircuitSchema = z.strictObject({
  parts: z.array(z.strictObject({
    id: named, kind: z.enum(['source', 'resistor', 'lamp', 'switch', 'ammeter', 'voltmeter', ...DRAWN_KINDS]),
    a: spot, b: spot, c: spot.optional(), value: z.number().positive().max(1e9).optional(), closed: z.boolean().optional(), note: z.string().trim().min(1).max(14).optional(),
  })).min(1).max(20),
  wires: z.array(z.string().regex(wideWireRE, 'Use A1-C1. Turn a corner with a second wire.')).max(40).optional(),
  nodes: z.array(z.strictObject({ at: spot, name: named })).max(10).optional(),
  ends: z.array(z.strictObject({ at: spot, is: z.enum(ENDS), name: named.optional() })).max(12).optional(),
  find: z.strictObject({ id: named, quantity: z.enum(['current', 'voltage', 'power']) }).optional(),
  hide: named.optional(),
}) satisfies z.ZodType<Circuit>
