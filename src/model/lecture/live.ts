/** 三种活模型合在一起的入口：猜的数对不对得上、差在哪、导师的用法对不对。各自的算法在 `molecule.ts`、`circuit.ts`、`ray.ts`。 */
import { circuitStart, sayCircuit, solve } from './circuit.js'
import { MOLECULES, sayMolecule } from './molecule.js'
import { bend, sayRay } from './ray.js'
import type { Action, AdjustAction, CircuitAction, Locale, MoleculeAction, RayAction } from './types.js'

export type LiveAction = MoleculeAction | CircuitAction | RayAction
export const isLive = (action: Action | undefined): action is LiveAction => action?.type === 'molecule' || action?.type === 'circuit' || action?.type === 'ray'

export const sayLive = (action: LiveAction, guess: readonly number[], locale: Locale): { readonly close: boolean; readonly text: string } =>
  action.type === 'molecule' ? sayMolecule(action, guess, locale) : action.type === 'circuit' ? sayCircuit(action, guess, locale) : sayRay(action, guess, locale)

/** 收到的这份猜测对不对得上：分子是两个方向，电路是每个灯的亮度，光线是一个角度。 */
export function liveFits(action: LiveAction, guess: readonly number[]): boolean {
  if (action.type === 'molecule') return guess.length === 2 && guess.every((one) => Math.abs(one) <= 720)
  if (action.type === 'circuit') return guess.length === action.ohms.length && guess.every((one) => one === 0 || one === 1 || one === 2)
  return guess.length === 1 && Math.abs(guess[0]!) <= 180
}

/** 要猜的话，还缺什么、有没有把答案写在外面。 */
export function checkLiveGuess(action: LiveAction): string | null {
  const label = action.label ?? ''
  if (action.type === 'molecule' && ([Math.floor, Math.round].some((whole) => label.includes(String(whole(MOLECULES[action.formula].angle)))) || /弯|直线|折线|V ?[形型字]|bent|linear|straight|v-shape/i.test(label))) return 'the label is visible while the learner tries and gives the shape away; use only the name of the molecule'
  if (action.type === 'circuit' && action.ohms.length === (action.out?.length ?? 0)) return 'every bulb is out, so there is nothing to guess'
  if (action.type === 'ray' && action.angle < 10) return 'light that comes in straight does not bend; use an angle of at least 10 for a guess'
  return null
}

const FIELDS = { molecule: ['show'], circuit: ['wiring', 'volts', 'out'], ray: ['angle', 'from', 'to'] } as const
type Field = (typeof FIELDS)[LiveAction['type']][number]

export function checkLive(action: LiveAction): string[] {
  if (action.type === 'circuit') return checkOut(action.ohms.length, action.out)
  return action.type === 'ray' && action.from === action.to ? ['from and to must be different, or nothing happens'] : []
}
/** `target` 已经带上了前面几次改动。 */
export function checkAdjust(target: LiveAction, action: AdjustAction): string[] {
  const wanted: readonly Field[] = FIELDS[target.type]
  const given = Object.values(FIELDS).flat().filter((field) => action[field] !== undefined)
  const extra = given.filter((field) => !wanted.includes(field))
  if (extra.length > 0) return [`${extra.join(', ')} does not apply to a ${target.type}; use ${wanted.join(', ')}`]
  if (given.length === 0) return [`say what changes: ${wanted.join(', ')}`]
  return checkLive(adjusted(target, action))
}
const checkOut = (count: number, out: readonly number[] = []): string[] => (out.some((one) => one > count) ? [`out counts bulbs from 1 to ${count}`] : [])

/** 改动以后的样子。没提到的照旧。 */
export function adjusted<T extends LiveAction>(action: T, { show, wiring, volts, out, angle, from, to }: AdjustAction): T {
  const change = { show, wiring, volts, out, angle, from, to }
  return { ...action, ...Object.fromEntries(Object.entries(change).filter(([key, value]) => value !== undefined && (FIELDS[action.type] as readonly string[]).includes(key))) }
}

const one = (value: number): number => Number(value.toFixed(1))
/** 图上算出来的数，写给导师看：说话、答问都照它，不用自己算。`closed`：开关合着没有，讲稿里的都合着。 */
export function factsOf(action: LiveAction, closed = true): string {
  if (action.type === 'molecule') return `${action.formula}, angle ${MOLECULES[action.formula].angle} degrees, each bond ${MOLECULES[action.formula].length} pm`
  if (action.type === 'circuit') {
    const { lamps, total } = solve(action.ohms, { ...circuitStart(action), closed })
    return `${action.wiring}, ${action.volts} V, ${closed ? '' : 'switch open, '}${lamps.map(({ amps }, i) => `bulb ${i + 1} ${Number(amps.toFixed(3))} A${action.out?.includes(i + 1) ? ' (unscrewed)' : ''}`).join(', ')}, battery ${Number(total.toFixed(3))} A`
  }
  const { out, critical } = bend(action)
  return `${action.from} to ${action.to}, in at ${one(action.angle)} degrees, ${out === null ? 'all of it reflects back' : `out at ${one(out)} degrees`}${critical === null ? '' : `, total reflection above ${one(critical)} degrees`}`
}

/** 说出口的度数、电流得和图上的一致。`states`：这一步动之前和动之后的样子。只认写成数字的，拿不准的不管。 */
export function checkSaid(states: readonly LiveAction[], say: string): string | null {
  const now = states.at(-1)!
  // 讲分子时说的「度」不一定是角度，也可能是温度
  if (now.type === 'molecule' && !/角|angle|bent|弯/i.test(say)) return null
  const said = (unit: RegExp): number[] => [...say.matchAll(unit)].map(([, value]) => Number(value))
  const near = (value: number, known: readonly number[], room: number): boolean => known.some((right) => Math.abs(right - value) <= room)
  const wrong = now.type === 'circuit'
    ? said(/(\d+(?:\.\d+)?)\s*(?:安|A\b|amps?\b)/g).find((value) => !near(value, states.flatMap((state) => { const { lamps, total } = solve((state as CircuitAction).ohms, circuitStart(state as CircuitAction)); return [total, ...lamps.map(({ amps }) => amps)] }), 0.02))
    : said(/(\d+(?:\.\d+)?)\s*(?:度|°|degrees?\b(?! (?:Celsius|Fahrenheit)))/g).find((value) => !near(value, [0, 90, 180, ...states.flatMap((state) => {
      if (state.type === 'molecule') return [MOLECULES[state.formula].angle, 109.5, 120]
      const { out, critical } = bend(state as RayAction)
      return [state.type === 'ray' ? state.angle : 0, out ?? 0, critical ?? 0]
    })], 1))
  return wrong === undefined ? null : `say mentions ${wrong}, but the picture shows: ${factsOf(now)}. Use the numbers in the picture`
}
