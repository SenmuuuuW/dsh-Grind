/**
 * 这一段该有图却没有，要不要跟导师说一声，说哪一样。
 *
 * 先看有没有现成的实验，再看素材库，最后才是笼统的一句。同一样东西一节课最多提两次：它看过两回都觉得不用，就不再催。
 */
import type { Element } from '../../model/lecture/check.js'
import { labHint, omittedModel } from '../../model/lecture/physics/choose.js'
import { unpictured } from '../../model/lecture/pictured.js'
import { unseen } from '../../model/lecture/seen.js'
import type { SegmentKind, Step } from '../../model/lecture/types.js'
import { drawingsOn, drawsHere, retold, sideless, undrawnMaterial } from '../../model/lecture/undrawn.js'
import { motionless } from './physics.js'

interface Part { readonly kind: SegmentKind; readonly title: string; readonly steps: readonly Step[]; readonly last?: boolean | undefined; readonly onBoard: ReadonlyMap<string, Element> }
/** `bare`：可以晚一段再补的。`undrawn`：没有图就只能凭空想的，哪怕他正等着也值得补这一次。 */
export interface Nudge { readonly bare?: string | undefined; readonly undrawn?: string | undefined }

export function drawingNudge(): (lesson: string, part: Part, opening: string, context: readonly (string | undefined)[]) => Nudge {
  const times = new Map<string, number>()
  return (lesson, part, opening, context) => {
    const { kind, title, steps, onBoard } = part
    const twice = (name: string | undefined): string | undefined => {
      if (!name) return undefined
      const key = `${lesson} ${name}`, before = times.get(key) ?? 0
      times.set(key, before + 1)
      return before < 2 ? name : undefined
    }
    const wrong = sideless(part)
    if (wrong && twice('a tree drawn as a graph')) return { undrawn: wrong }
    const copied = retold(part)
    if (copied && twice('a table that retells the picture')) return { undrawn: copied }
    const lab = drawsHere(steps, onBoard, false) ? undefined : twice(omittedModel(title, steps, opening, context))
    const found = undrawnMaterial({ kind, title, steps, onBoard, topic: context[0] })
    // 素材能照着他的题填，所以先说素材；实验条件合适也可以用
    const shelved = found && twice(found.material.name) && `${found.message}${lab ? `\nIf its conditions fit this very case, the working model {"type":"physics","id":"demo","model":"${lab}"} does as well` : ''}`
    const moving = lab ? labHint(lab) : undefined, shape = unpictured({ kind, steps, onBoard })
    return {
      bare: shelved ?? moving ?? motionless(steps, onBoard) ?? unseen({ kind, steps, last: part.last, onBoard }),
      // 板上还一张图都没有，或者说的是有形状的东西：有现成的就说那一样，别叫它去画方框
      undrawn: shape || !drawingsOn(onBoard).length ? shelved ?? (shape && moving) ?? shape : undefined,
    }
  }
}
