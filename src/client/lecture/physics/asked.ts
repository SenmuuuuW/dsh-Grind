/** 讲到这里要停下来问的，图上先只摆条件。答案已经写在图上，再问就白问了。 */
import { scaleOf } from '../../../model/lecture/physics/prediction.js'
import { studies } from '../../../model/lecture/physics/registry.js'
import type { Params } from '../../../model/lecture/physics/types.js'
import type { Beat } from '../../../model/lecture/order.js'
import type { Comparison } from '../experiment/position.js'

/** 要他照着图读的，读数就得在。 */
const READ = /(?:直接|照着|从图上|看图|读图|根据(?:左|右|上|下|这张)?图).{0,8}(?:读|看|找|说)|看(?:读数|图说)|已(?:经)?标(?:出|明)的|read (?:it |the .+ )?(?:off|from)|as shown/i
/** 问的是换个条件以后，现在这一组的读数是拿来比的。 */
const CHANGE = /调(?:到|成|大|小)|换成|改成|变成|如果改|若改|加倍|增大|减小|\b(?:instead|replace|double|change[ds]? to|increase|decrease)\b/i
const WORK = /求|算|多少|几倍|多大|多远|多高|哪(?:一?节|个|条|支|边|侧)|\b(?:find|calculate|work out|how (?:much|many|far|large|big))\b/i

/**
 * `start`：图停在开头。讲完整个过程再问的，学生要对着结果想，照旧全部画出来；自己从头算的那种例外。
 * 回答过，或者已经往下讲了，就不再藏。
 */
export function asked(beats: readonly Beat[], beat: number, active: number, start: boolean): boolean {
  const own = beats[beat]
  if (!own || own.segment.reply !== undefined || own.index >= own.segment.steps.length - 1) return false
  const ask = own.segment.steps.at(-1)?.do
  if (ask?.type !== 'ask' || READ.test(ask.question)) return false
  const now = beats[active]
  if (now && active > beat && now.part !== own.part) return false
  return start ? !(ask.options?.length && CHANGE.test(ask.question)) : !ask.options?.length && WORK.test(ask.question)
}

/** 和小测的题图用同一种「先不给结果」：不画答案，也不放让人去拖的手柄。 */
export function sealed(model: string, p: Params, zh: boolean): Comparison['marker'] {
  const forecast = studies[model]?.forecast
  return { choice: true, phase: 'choose', timed: false, describe: String, label: (zh ? forecast?.label : forecast?.en) ?? '',
    axis: (forecast && scaleOf(model, p)) || { unit: '', min: 0, max: 1, start: 0, step: 1 } }
}
