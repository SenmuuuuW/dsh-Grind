/** 主题里的顶栏：左边写着现在在哪一层、能回哪一层，中间换着看，右边收起或打开对话；窗口窄时右边改成在白板和对话之间来回。 */
import type { ReactNode } from 'react'
import { Fragment } from 'react'

import type { StudyMode, StudyTopic } from '../../model/study.js'
import { GiveCourse } from '../course/shared.js'
import { showRoute, showTab, useCourse } from '../course/state.js'
import { useCourseText } from '../course/text.js'
import { useGaugeText } from '../course/gauge-text.js'
import { useWorkText } from '../course/work-text.js'
import { Cover } from '../ui/cover.js'
import { Icon } from '../ui/icons.js'
import type { IconName } from '../ui/icons.js'
import { chatOpenIn, goHome, setChatOpen, showSide, switchMode, useStudy } from './state.js'
import { useStudyText } from './text.js'
import { Line } from '../ui/words.js'
import { plainMath } from '../../model/lecture/ink.js'

interface Option { readonly key: string; readonly icon: IconName; readonly label: string; readonly on: boolean; readonly go: () => void }

export interface Level { readonly at: 'home' | 'route' | 'leave-sample'; readonly label: string; readonly go: () => void }
/** 主页 › 课程 › 某一节。箭头回上一层，点名字能一下回到那一层；地方窄就只留箭头和现在这一层。 */
export function Trail({ levels, title, cover }: { readonly levels: readonly Level[]; readonly title: string; readonly cover?: string }): ReactNode {
  const copy = useStudyText()
  const back = levels.at(-1)
  return (
    <nav className="dt2-bar-left" aria-label={copy.trail} data-depth={levels.length}>
      {back && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action={back.at} aria-label={copy.backTo(back.label)} title={copy.backTo(back.label)} onClick={back.go}><Icon name="back" /></button>}
      {cover !== undefined && <Cover title={cover} />}
      {levels.map(({ at, label, go }) => <Fragment key={at}><button type="button" className="dt2-crumb" data-dt2-crumb={at} title={plainMath(label)} onClick={go}><Line text={label} /></button><i className="dt2-crumb-gap" aria-hidden="true" /></Fragment>)}
      <h1 className="dt2-bar-title" title={plainMath(title)}><Line text={title} /></h1>
    </nav>
  )
}

/** `narrow`：窗口窄，一次只看一边。 */
export function StudyBar({ topic, mode, narrow }: { readonly topic: StudyTopic; readonly mode: StudyMode; readonly narrow: boolean }): ReactNode {
  const copy = useStudyText()
  const course = useCourseText()
  const gauge = useGaugeText()
  const work = useWorkText()
  const study = useStudy()
  const { reply, lesson: open, tab, sessionId, notes, piles } = useCourse()
  const { side } = study
  const chatOpen = chatOpenIn(study, mode)
  const other = side === 'board' ? 'chat' : 'board'
  const lessons = topic.course && sessionId === topic.sessionId ? reply?.view?.lessons ?? [] : []
  const planned = topic.course && sessionId === topic.sessionId && reply?.view?.course.plan ? reply.view.course : undefined
  const at = lessons.findIndex(({ id }) => id === open)
  const lesson = lessons[at]
  const inside = lesson ? course.lessonName(at + 1, lesson.title) : notes && lessons.length > 0 ? course.notes : piles && lessons.length > 0 ? course.piles : undefined
  const levels: readonly Level[] = [{ at: 'home', label: copy.home, go: goHome }, ...(inside === undefined ? [] : [{ at: 'route' as const, label: topic.title, go: showRoute }])]
  // 一节课里是「听课」和「小测」；更早的主题是「教学」和「复习考试」；课程路线上没有可换的
  const options: readonly Option[] = topic.course
    ? lesson?.kind === 'lesson' ? (['board', 'quiz', ...(lesson.work ? ['work' as const] : [])] as const).map((key) => ({ key, icon: key === 'work' ? 'write' as const : key, label: key === 'work' ? work.name : key === 'quiz' && lesson.depth ? gauge.oneTab : course.tabs[key], on: key === 'quiz' ? tab !== 'board' && !(tab === 'work' && lesson.work) : tab === key, go: () => showTab(key) })) : []
    : (['teach', 'review'] as const).map((key) => ({ key, icon: key === 'teach' ? 'board' : 'quiz', label: copy.modes[key], on: mode === key, go: () => switchMode(topic.sessionId, key) }))
  return (
    <header className="dt2-bar" data-window-drag="">
      <Trail levels={levels} title={inside ?? topic.title} cover={topic.original ?? topic.title} />
      {options.length > 0 ? (
        <div className="dt2-seg" role="group" data-of={options.length} data-at={options.findIndex(({ on }) => on)} aria-label={lesson ? course.tabsLabel : copy.switchLabel}>
          {options.map(({ key, icon, label, on, go }) => <button key={key} type="button" className="dt2-seg-item" aria-pressed={on} data-dt2-mode={key} onClick={go}><Icon name={icon} size={16} />{label}</button>)}
        </div>
      ) : <span />}
      <div className="dt2-bar-right">
        {planned && inside === undefined && <GiveCourse key={planned.sessionId} course={planned} />}
        {narrow
          ? <button type="button" className="dt2-btn" data-dt2-action={`show-${other}`} onClick={() => showSide(other)}><Icon name={other} size={16} />{copy.show[other]}</button>
          : <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="toggle-chat" aria-expanded={chatOpen} onClick={() => setChatOpen(!chatOpen)}><Icon name="chat" size={16} />{chatOpen ? copy.closeChat : copy.openChat}</button>}
      </div>
    </header>
  )
}
