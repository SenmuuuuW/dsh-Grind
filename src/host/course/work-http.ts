/** 课后题：交上来、跳过、要不要先补一节、整门课留不留题。学习者做的每件事都从这里进来。 */
import { z } from 'zod'

import { LessonId, WorkLinesSchema } from '../../model/course/schema.js'
import type { CourseView, LessonView } from '../../model/course/types.js'
import { asksBridge, isHandedIn, lastTurn, troubleIn } from '../../model/course/work.js'
import { SAFE_KEY } from '../../model/schema.js'
import type { WakeResult } from '../lecture/prompt.js'
import type { AheadSide } from './ahead.js'
import { CourseError } from './guards.js'
import { handIn } from './work.js'

const Session = z.object({ sessionId: z.string().regex(SAFE_KEY) })
const Lesson = Session.extend({ lessonId: LessonId })
const HandIn = Lesson.extend({ lines: WorkLinesSchema, stuck: z.boolean().optional() })
const Bridge = Lesson.extend({ yes: z.boolean() })
const Switch = Session.extend({ on: z.boolean() })

const say = ({ course }: CourseView, zh: string, en: string): string => (course.locale === 'zh' ? zh : en)

export function workRoutes({ store, running, wake, reply }: AheadSide & { readonly reply: (sessionId: string, extra?: Partial<WakeResult>) => Record<string, unknown> }) {
  const placed = (view: CourseView, id: string): { readonly lesson: LessonView; readonly which: string } => {
    const at = view.lessons.findIndex((one) => one.id === id)
    const lesson = view.lessons[at]
    if (!lesson) throw new CourseError('not-found', `no lesson "${id}" on the route`)
    return { lesson, which: say(view, `第 ${at + 1} 节「${lesson.title}」`, `lesson ${at + 1}, "${lesson.title}"`) }
  }
  /** 对话里只说交了、停在哪；写的每一步在导师看得到的课程状态里。 */
  const read = (view: CourseView, id: string): WakeResult => {
    const { lesson: { work }, which } = placed(view, id)
    const turn = work && lastTurn(work)
    const n = turn?.lines.length ?? 0
    return wake(view.course.sessionId, turn?.stuck
      ? say(view, `${which}的课后题，${n > 0 ? `我写了 ${n} 步，下面不会了` : '我不知道第一步怎么写'}。请看看。`, `The homework of ${which}: ${n > 0 ? `I wrote ${n} ${n === 1 ? 'step' : 'steps'} and do not know how to go on` : 'I do not know how to begin'}. Please have a look.`)
      : say(view, `${which}的课后题我写完了，请看看。`, `I finished the homework of ${which}. Please have a look.`), 'waits')
  }
  return {
    '/work': async (body: unknown) => {
      const { sessionId, lessonId, lines, stuck } = HandIn.parse(body)
      return reply(sessionId, read(await store.changeWork(sessionId, lessonId, (work) => handIn(work, lines, stuck === true)), lessonId))
    },
    /** 交了，导师却停下了没看：再叫一次。 */
    '/work/again': async (body: unknown) => {
      const { sessionId, lessonId } = Lesson.parse(body)
      const view = store.need(sessionId)
      return reply(sessionId, running(sessionId) || !isHandedIn(placed(view, lessonId).lesson.work) ? {} : read(view, lessonId))
    },
    '/work/skip': async (body: unknown) => {
      const { sessionId, lessonId } = Lesson.parse(body)
      await store.changeWork(sessionId, lessonId, (work) => ({ ...work, skippedAt: new Date().toISOString() }))
      return reply(sessionId)
    },
    /** 导师说前面缺一块。学习者点了头，才请它加这一节。 */
    '/work/bridge': async (body: unknown) => {
      const { sessionId, lessonId, yes } = Bridge.parse(body)
      const { lesson: { work }, which } = placed(store.need(sessionId), lessonId)
      const before = troubleIn(work)?.before
      if (!before || !asksBridge(work)) throw new CourseError('conflict', 'nothing to decide here')
      const view = await store.changeWork(sessionId, lessonId, (now) => ({ ...now, bridge: yes ? 'yes' : 'no' }))
      if (!yes) return reply(sessionId)
      const sent = wake(sessionId, say(view, `请在${which}后面加一节短的「${before.title}」，先把这块补上，从我课后题停住的那一步讲起。别的课不动。`, `Please add one short lesson, "${before.title}", right after ${which}, to fill that gap first, starting from the step where my homework stopped. Leave the other lessons as they are.`), 'waits')
      if (!sent.prompted) await store.changeWork(sessionId, lessonId, (now) => ({ ...now, bridge: undefined }))
      return reply(sessionId, sent)
    },
    '/work/switch': async (body: unknown) => {
      const { sessionId, on } = Switch.parse(body)
      await store.change(sessionId, () => ({ homework: on }))
      return reply(sessionId)
    },
  }
}
