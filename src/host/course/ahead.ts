/** 趁学习者还没打开，先请导师备好一节的第一段，点开就能听。 */
import { isWalk } from '../../model/course/gauge.js'
import { lessonKey, splitKey } from '../../model/course/types.js'
import type { CourseView } from '../../model/course/types.js'
import { lastWordOpen } from '../../model/lecture/guide.js'
import type { Wake, WakeResult } from '../lecture/prompt.js'
import type { LectureStore } from '../lecture/store.js'
import { readyFor } from './prompt.js'
import type { CourseStore } from './store.js'

export interface AheadSide {
  readonly store: CourseStore
  readonly lectures: LectureStore | undefined
  readonly running: (sessionId: string) => boolean
  readonly wake: Wake
}

/** 考试没有白板，不用备；备过的、导师正忙的也不叫。 */
export async function prepareLesson({ lectures, running, wake }: AheadSide, view: CourseView, id: string | null): Promise<Partial<WakeResult>> {
  const { sessionId, locale } = view.course
  const at = view.lessons.findIndex((lesson) => lesson.id === id)
  const lesson = view.lessons[at]
  if (!lectures || !lesson || lesson.kind !== 'lesson' || running(sessionId) || lectures.has(lessonKey(sessionId, lesson.id))) return {}
  await lectures.start({ sessionId: lessonKey(sessionId, lesson.id), topic: lesson.title, locale, early: true })
  return wake(sessionId, locale === 'zh' ? `请先把第 ${at + 1} 节「${lesson.title}」的第一段备好，我一会儿来上。` : `Please prepare the first part of lesson ${at + 1}, "${lesson.title}". I will open it soon.`)
}

/** 带着过一遍的课一节接一节：这一节都写好了，趁他在听，把下一节的开头也备上。有小测的课等考完再备，见 `http.ts`。 */
export async function prepareAfter(side: AheadSide, key: string): Promise<void> {
  const { sessionId, lessonId } = splitKey(key)
  const [view, lecture] = [side.store.view(sessionId), side.lectures?.view(key)]
  const at = view?.lessons.findIndex(({ id }) => id === lessonId) ?? -1
  if (!view || !lecture || at < 0 || !isWalk(view.lessons[at]!) || !readyFor(lecture) || lastWordOpen(lecture)) return
  const next = view.lessons[at + 1]
  // 两次翻页挨得太近，另一次已经建好了白板：不用再建
  if (next && !next.started) await prepareLesson(side, view, next.id).catch(() => undefined)
}
