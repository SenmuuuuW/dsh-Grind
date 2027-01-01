/** 有源器件和时序题沿用白板上的实验，不交给直流电阻网络求解。 */
import { checkModel, decimal, modelOf, settings, stopTime, studies } from '../lecture/physics/registry.js'
import type { PhysicsAction } from '../lecture/types.js'
import { quizModels } from './plan.js'
import type { Circuit, LabFigure } from './plan.js'

const actionFor = (lab: LabFigure): PhysicsAction => ({
  type: 'physics', id: 'question', model: lab.model, params: lab.params, guess: 'read',
})

/** 连省略的默认条件一起固定。日后调整课上示范的初值，不改变这道题。 */
export function saveFigure(lab: LabFigure): LabFigure {
  const spec = modelOf(lab.model)!
  const p = settings(spec, actionFor(lab))
  return { model: lab.model, params: spec.controls.map(({key}) => ({key, value: p[key]!})) }
}

const factors: Record<string, number> = { p: 1e-12, n: 1e-9, 'μ': 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6 }
const quantity = /^([pnμmkM]?)(A|V|s|Ω|W|Hz)$/

/** 单位随实验而定。各选项可以用不同前缀，电流不能当电压，次数不带物理单位。 */
function numberIn(raw: string, expected: string): number | undefined {
  const clean = raw.replace(/\\(?:mathrm|text)|[{}$]|\\[,;!]/g, '').trim()
    .replace(/[−–]/g, '-').replace(/\\mu\s*|µ|u(?=[AVsΩW])/g, 'μ').replace(/\\Omega|Ω|欧姆?|ohms?/gi, 'Ω')
    .replace(/毫安(?:培)?/g,'mA').replace(/微安(?:培)?/g,'μA').replace(/安培?/g,'A')
    .replace(/毫伏(?:特)?/g,'mV').replace(/伏特?/g,'V').replace(/纳秒/g,'ns').replace(/千Ω/g,'kΩ')
  const m = clean.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(\S*)$/i)
  if (!m || !Number.isFinite(+m[1]!)) return
  const x = Number(m[1])
  if (m[2] === expected || (!expected && /^(?:次|个|格|位)$/.test(m[2]!))) return x
  const from = quantity.exec(m[2]!), to = quantity.exec(expected)
  if (!from || !to || from[2] !== to[2]) return
  return x * (factors[from[1]!]! / factors[to[1]!]!)
}

const same = (a: number, b: number) => a === b || Math.abs(a-b) <= 16 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b))

export function readoutProblems(q: { lab?: LabFigure | undefined; circuit?: Circuit | undefined; options: string[]; answer: string | string[] }): string[] {
  const {lab, answer} = q
  if (!lab || !quizModels.includes(lab.model)) return ['Only use an electronics lab explicitly marked for quiz']
  if (typeof answer !== 'string') return ['A lab question asks for one reading, so exactly one option is right']
  if (q.circuit) return ['Choose one figure for this question: circuit or lab']
  const a = actionFor(lab), spec = modelOf(a.model), forecast = studies[a.model]?.forecast
  if (!spec || !forecast) return ['No numeric prediction here. Use a different question.']
  const errors = checkModel(a)
  if (errors.length) return errors
  const p = settings(spec, a), time = stopTime(a, p, spec)
  const expected = forecast.read(p, time)
  if (!Number.isFinite(expected)) return ['No unique reading at these settings. Change the question, keep the stated conditions.']
  const {unit, en, digits} = forecast
  const options = q.options.map(o => numberIn(o, unit))
  if (options.some(n => n === undefined || !Number.isFinite(n)))
    return [`Ask only for ${en}. Use numeric options ${unit ? 'with unit '+unit : 'without units'}`]
  const values = options as number[]
  if (values.some((n,i) => values.slice(0,i).some(x => same(x,n)))) return ['Two options give the same reading after unit conversion']
  // 接受图上精度、原数和至少 3 位有效数字的常见舍入。不能靠挑最近的项替不成立的题改答案。
  const displayed = decimal(expected, digits)
  const matches = (x: number) => same(x, expected) || same(x, +displayed)
    || (unit !== '' && [3,4,5,6].some(n => same(x, Number(expected.toPrecision(n)))))
  const hit = values.map(matches)
  if (!hit[q.options.indexOf(answer)] || hit.filter(Boolean).length !== 1)
    return [`The figure predicts ${en} = ${displayed} ${unit}. Give exactly one matching option and mark it as the answer`]
  return []
}
