/**
 * 先猜再讲：学习者先画一笔、拖几根柱子、动一动活模型，再和真的比。
 * 差在哪由程序算，说法也由程序写，所以马上就能说，不用等导师，也不会说错。不打分，只说事实。
 */
import type { Chalk } from './chalk/types.js'
import { judgeChalk, predictionOf, validPrediction } from './chalk/state.js'
import { checkDCGuess, predictDC } from '../circuit/lesson.js'
import type { Schematic } from '../circuit/plan.js'
import { compileExpr } from './expr.js'
import { plainMath } from './ink.js'
import { checkLiveGuess, isLive, liveFits, sayLive } from './live.js'
import type { LiveAction } from './live.js'
import { checkPrediction, comparePosition, predictionFits } from './physics/prediction.js'
import { sayProblem } from './said.js'
import type { Action, BarsAction, Guess, Locale, PhysicsAction, PlotAction } from './types.js'

/** 一条曲线记成横轴上等距的这么多个高度。 */
export const GUESS_POINTS = 41
type Drawn = PlotAction | BarsAction
export type GuessAction = Drawn | LiveAction | PhysicsAction | Schematic | Chalk

/** 这一步画之前可以先猜，就给出导师的那句邀请。 */
export const inviteOf = (action: Action | undefined): string | undefined => (action?.type === 'chalk' || action?.type === 'plot' || action?.type === 'bars' || action?.type === 'physics' || action?.type === 'schematic' || isLive(action) ? action.guess : undefined)

export const guessXs = ({ xMin, xMax }: Pick<PlotAction, 'xMin' | 'xMax'>): number[] => Array.from({ length: GUESS_POINTS }, (_, i) => xMin + ((xMax - xMin) * i) / (GUESS_POINTS - 1))

/** 先猜的时候柱子能拖到多长：比最长的还多出一截，看不出答案在哪。 */
export function barsTop({ items }: Pick<BarsAction, 'items'>): number {
  const most = Math.max(...items.map(({ value }) => value))
  if (most <= 0) return 1
  const base = 10 ** Math.floor(Math.log10(most)) / 2
  return Math.ceil((most * 1.5) / base) * base
}

/** 拖一格是多少：整齐的数，一共五十格上下。 */
export function barsStep(action: Pick<BarsAction, 'items'>): number {
  const raw = barsTop(action) / 50
  const base = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 5, 10].find((k) => k * base >= raw * 0.999) ?? 10) * base
}

/** 收到的这份猜测对不对得上这张图。 */
export const guessFits = (action: Action | undefined, guess: readonly number[]): boolean =>
  inviteOf(action) !== undefined && guess.every(Number.isFinite) && (action?.type === 'chalk' ? validPrediction(action,guess) : action?.type === 'schematic' ? guess.length === 1 && !!action.circuit.find : action?.type === 'physics' ? predictionFits(action, guess) : isLive(action) ? liveFits(action, guess) : guess.length === (action!.type === 'bars' ? (action as BarsAction).items.length : GUESS_POINTS))

export type Verdict =
  | { readonly kind: 'close' }
  /** 这一段方向反了。`up`：真的是往上。 */
  | { readonly kind: 'turned'; readonly from: number; readonly to: number; readonly up: boolean }
  /** 画成了一条直线。 */
  | { readonly kind: 'straight'; readonly bend: 'fast-first' | 'slow-first' | 'turns'; readonly up: boolean }
  /** `sound`：每一段的走向都对。 */
  | { readonly kind: 'gap'; readonly at: number; readonly drew: number; readonly real: number; readonly sound: boolean }
  /** `flipped`：和给出来的第一根比，大小猜反了。 */
  | { readonly kind: 'bar'; readonly index: number; readonly drew: number; readonly real: number; readonly flipped: boolean }

const maxOf = (values: readonly number[]): number => values.reduce((most, value) => Math.max(most, value), -Infinity)
/** 离「头尾连成的直线」最远有多远。 */
const bow = (ys: readonly number[]): number => maxOf(ys.map((y, i) => Math.abs(y - (ys[0]! + ((ys.at(-1)! - ys[0]!) * i) / (ys.length - 1)))))

function judgeCurve(action: PlotAction, guess: readonly number[]): Verdict {
  const fn = compileExpr(action.fn)
  const xs = guessXs(action)
  const real = xs.map(fn)
  const known = real.filter(Number.isFinite)
  const height = Math.max(1e-9, maxOf(known) - -maxOf(known.map((y) => -y)))
  const gaps = real.map((y, i) => (Number.isFinite(y) ? Math.abs(guess[i]! - y) : 0))
  const worst = gaps.indexOf(maxOf(gaps))
  if (gaps[worst]! <= height * 0.1) return { kind: 'close' }

  const cuts = [0, 13, 27, GUESS_POINTS - 1]
  const thirds = cuts.slice(1).map((to, i) => ({ from: cuts[i]!, to, real: real[to]! - real[cuts[i]!]!, drew: guess[to]! - guess[cuts[i]!]! }))
  const clear = (change: number): boolean => Math.abs(change) > height * 0.15
  const back = thirds.filter((part) => clear(part.real) && clear(part.drew) && part.real * part.drew < 0)
  if (back.length > 0) {
    // 挨着的几段反得一样，就合起来说
    const [first] = back
    let last = first!
    for (const part of back.slice(1)) if (part.from === last.to && part.real * first!.real > 0) last = part
    return { kind: 'turned', from: xs[first!.from]!, to: xs[last.to]!, up: first!.real > 0 }
  }
  if (known.length === real.length && bow(guess) < height * 0.08 && bow(real) > height * 0.12) {
    const [head, tail] = [Math.abs(thirds[0]!.real), Math.abs(thirds[2]!.real)]
    const oneWay = thirds.every((part) => part.real * thirds[0]!.real >= 0)
    return { kind: 'straight', bend: oneWay && head > tail * 1.7 ? 'fast-first' : oneWay && tail > head * 1.7 ? 'slow-first' : 'turns', up: real.at(-1)! > real[0]! }
  }
  return { kind: 'gap', at: xs[worst]!, drew: guess[worst]!, real: real[worst]!, sound: thirds.every((part) => !clear(part.real) || part.real * part.drew > 0) }
}

/** 第一根是给出来的，只比后面几根。 */
function judgeBars({ items }: BarsAction, guess: readonly number[]): Verdict {
  const most = Math.max(1e-9, maxOf(items.map(({ value }) => value)))
  const gaps = items.map(({ value }, i) => (i === 0 ? 0 : Math.abs(guess[i]! - value)))
  const index = gaps.indexOf(maxOf(gaps))
  if (gaps[index]! <= most * 0.08) return { kind: 'close' }
  const [first, real, drew] = [items[0]!.value, items[index]!.value, guess[index]!]
  return { kind: 'bar', index, drew, real, flipped: (drew - first) * (real - first) < 0 && Math.abs(real - first) > most * 0.05 }
}

export const judge = (action: Drawn, guess: readonly number[]): Verdict => (action.type === 'plot' ? judgeCurve(action, guess) : judgeBars(action, guess))

/** 猜中了，或者差得不多。 */
export const nailed = (action: GuessAction, guess: readonly number[]): boolean => (action.type === 'chalk' ? judgeChalk(action,guess,false).close : action.type === 'schematic' ? predictDC(action,guess,'en').close : action.type === 'physics' ? comparePosition(action, guess, 'en').close : isLive(action) ? sayLive(action, guess, 'en').close : judge(action, guess).kind === 'close')

const short = (value: number): string => String(Number(value.toFixed(Math.abs(value) < 10 ? 2 : Math.abs(value) < 100 ? 1 : 0)) + 0)

/** 说给学习者听的一两句话：念出来，也写在图下面。英文那份还会给导师看。 */
export function verdictText(action: GuessAction, guess: Guess, locale: Locale): string {
  if (guess === null) return ''
  if (action.type === 'chalk') return judgeChalk(action,guess,locale==='zh').text
  if (action.type === 'schematic') return predictDC(action,guess,locale).text
  if (action.type === 'physics') return comparePosition(action, guess, locale).text
  if (isLive(action)) return sayLive(action, guess, locale).text
  const zh = locale === 'zh'
  const verdict = judge(action, guess)
  switch (verdict.kind) {
    case 'close': return action.type === 'plot' ? (zh ? '你几乎画中了。' : 'You drew it almost exactly.') : (zh ? '你几乎都猜中了。' : 'You got them almost exactly.')
    case 'turned': {
      const [from, to] = [short(verdict.from), short(verdict.to)]
      return zh ? `横轴从 ${from} 到 ${to} 这一段，你画的是往${verdict.up ? '下' : '上'}走，其实是往${verdict.up ? '上' : '下'}走。`
        : `Between ${from} and ${to} you drew it going ${verdict.up ? 'down' : 'up'}, but it goes ${verdict.up ? 'up' : 'down'}.`
    }
    case 'straight': {
      const { bend, up } = verdict
      if (zh) return `你画得差不多是一条直线。其实它${bend === 'turns' ? '中间会拐弯' : `${up ? '升' : '降'}得${bend === 'fast-first' ? '先快后慢' : '先慢后快'}`}。`
      return `You drew it almost as a straight line. It really ${bend === 'turns' ? 'bends along the way' : `${up ? 'rises' : 'falls'} ${bend === 'fast-first' ? 'fast at first and then slows down' : 'slowly at first and then speeds up'}`}.`
    }
    case 'gap': {
      const [at, drew, real] = [short(verdict.at), short(verdict.drew), short(verdict.real)]
      return zh ? `${verdict.sound ? '大方向对了。' : ''}差得最多的是横轴 ${at} 那里：你画到 ${drew}，其实是 ${real}。`
        : `${verdict.sound ? 'You have the right direction. ' : ''}The biggest gap is at ${at}: you drew ${drew}, and it is really ${real}.`
    }
    case 'bar': {
      const { items, unit = '' } = action as BarsAction
      const [name, first] = [items[verdict.index]!, items[0]!].map(({ label }) => plainMath(label))
      const [drew, real] = [verdict.drew, verdict.real].map((value) => `${short(value)}${/^[%°]|^$/.test(unit) ? '' : ' '}${unit}`)
      if (verdict.flipped) {
        const bigger = verdict.real > items[0]!.value
        return zh ? `你猜「${name}」比「${first}」${bigger ? '小' : '大'}，其实它更${bigger ? '大' : '小'}，是 ${real}。` : `You guessed that "${name}" is ${bigger ? 'smaller' : 'bigger'} than "${first}", but it is ${bigger ? 'bigger' : 'smaller'}: ${real}.`
      }
      return zh ? `差得最多的是「${name}」：你猜 ${drew}，其实是 ${real}。` : `The biggest gap is "${name}": you guessed ${drew}, and it is really ${real}.`
    }
  }
}

const bare = (text: string): string => text.replace(/[\s*$]/g, '')
/** 先猜这件事放得对不对。返回原因，没问题返回 null。 */
export function checkGuess(action: GuessAction, at: { readonly lesson: boolean; readonly index: number; readonly used: boolean; readonly checkTex: (tex: string) => string | null }): string | null {
  const { guess = '' } = action
  if (!at.lesson) return 'guess only works in a lesson part, not in an answer; leave it out'
  if (at.index === 0 && action.type!=='chalk') return 'a guess needs a step before it that sets the scene without giving the answer away'
  if (at.used) return 'only one guess per part; keep the one where a wrong first idea is most likely'
  const unclear = sayProblem(guess, at.checkTex, 'guess')
  if (unclear !== null) return unclear
  if (action.type === 'chalk') return predictionOf(action) ? null : 'Choose a computed prediction or omit guess'
  if (action.type === 'schematic') return checkDCGuess(action)
  if (action.type === 'physics') return checkPrediction(action)
  if (isLive(action)) return checkLiveGuess(action)
  if (action.type === 'plot') {
    const { label = '' } = action
    if (/=/.test(label) || bare(label).includes(bare(action.fn))) return 'the label is visible while the learner draws and gives the curve away; name what it shows instead of the formula'
    try { if (!guessXs(action).map(compileExpr(action.fn)).every(Number.isFinite)) return 'a guess needs a curve that has a value everywhere between xMin and xMax' } catch { return null }
  }
  return null
}
