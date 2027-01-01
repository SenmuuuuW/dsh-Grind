/** 备好的开头，学习者还没听就过时了：讲课的规则改过，或者他后来才交了课后题。趁没听，请导师重写。 */
import { z } from 'zod'

import { asksBridge } from '../../model/course/work.js'
import { lessonKey } from '../../model/course/types.js'
import type { CourseView, LessonView } from '../../model/course/types.js'
import { isDated } from '../../model/rules.js'
import { SAFE_KEY } from '../../model/schema.js'
import type { WakeResult } from '../lecture/prompt.js'
import type { AheadSide } from './ahead.js'

const Session = z.object({ sessionId: z.string().regex(SAFE_KEY) })
const say = ({ course }: CourseView, zh: string, en: string): string => (course.locale === 'zh' ? zh : en)

/** 还没人听过（点开了没听的也算），内容又过时了。 */
export function isStale({ lectures }: Pick<AheadSide, 'lectures'>, { course: { sessionId } }: CourseView, lesson: LessonView | undefined): lesson is LessonView {
  const board = lesson && lectures?.view(lessonKey(sessionId, lesson.id))
  return board !== undefined && board.lecture.cursor === undefined && board.segments.length > 0 && (isDated(board.lecture) || lesson!.outdated === true)
}
/** 接下来要上的那一节该不该先重写。正问着要不要先补一节的，等他说了再写，免得写两遍。 */
export function staleAhead(side: Pick<AheadSide, 'lectures'>, view: CourseView): LessonView | undefined {
  const lesson = view.phase === 'learning' ? view.lessons.find(({ id }) => id === view.next) : undefined
  if (!isStale(side, view, lesson)) return undefined
  const from = lesson.begins && view.lessons.find(({ id }) => id === lesson.begins!.lesson)
  return from && asksBridge(from.work) ? undefined : lesson
}
/** 开课时才换的，跟在「开始上第几节」后面说。 */
export const forget = (view: CourseView, lesson: LessonView): string => (lesson.begins
  ? say(view, '以前备的开头不用了，先从我课后题停住的那一步讲起。', ' Forget the beginning you prepared before and start from the step where my homework stopped.')
  : say(view, '以前备的开头不用了，请照现在的讲法重新讲。', ' Forget the beginning you prepared before and teach it the way you teach now.'))

export function freshRoutes(side: AheadSide & { readonly reply: (sessionId: string, extra?: Partial<WakeResult>) => Record<string, unknown> }) {
  const { store, lectures, running, wake, reply } = side
  return {
    /** 没叫到就还用原来的。 */
    '/freshen': async (body: unknown) => {
      const { sessionId } = Session.parse(body)
      const view = store.need(sessionId)
      const lesson = staleAhead(side, view)
      if (!lesson || !lectures || running(sessionId)) return reply(sessionId)
      const before = await lectures.renew(lessonKey(sessionId, lesson.id))
      // 点开过的，导师要照「正在上的一节」来写
      if (!before.early) await store.open(sessionId, lesson.id)
      const at = view.lessons.indexOf(lesson) + 1
      const how = lesson.begins ? say(view, '先从我课后题停住的那一步讲起', 'starting from the step where my homework stopped') : lesson.outdated ? say(view, '课后题我后来自己改对了，不用再从那里讲起', 'I corrected my homework myself, so do not begin with it') : say(view, '照现在的讲法来', 'the way you teach now')
      const sent = wake(sessionId, say(view, `第 ${at} 节「${lesson.title}」的第一段请重新备一份，${how}。以前备的那段不用了，我还没听过。`, `Please prepare the first part of lesson ${at}, "${lesson.title}", again, ${how}. I have not heard the one you prepared before, so forget it.`))
      if (!sent.prompted) await lectures.restore(before)
      return reply(sessionId, sent)
    },
  }
}
