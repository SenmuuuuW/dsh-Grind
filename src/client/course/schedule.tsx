/** 课时是规划估计。保留原课表，学生可以照常确认，或自己动手改。 */
import { useState } from 'react'
import type { ReactNode } from 'react'

import type { CourseView } from '../../model/course/types.js'
import { useLocale } from '../text.js'
import { askPlan } from './state.js'
import { lengthText, useCourseText } from './text.js'

type Props = { view: CourseView; disabled: boolean; edit: () => void }

export function ScheduleNotice({ view, disabled, edit }: Props): ReactNode {
  const copy = useCourseText()
  const zh = useLocale() === 'zh'
  const [sent, setSent] = useState(false)
  const { schedule, phase } = view
  if (phase !== 'draft' || !schedule) return null
  const { weekly, exam } = schedule
  const duration = (n: number) => lengthText(copy, n)
  const notes: string[] = []
  let request = ''
  let spare = false
  if (weekly) {
    const { low, high, minutes } = weekly
    const range = low === high ? duration(low) : duration(low) + (zh ? '至 ' : ' to ') + duration(high)
    // 课排不满是常事，余下的是留给自己练的，不当成出错来说。最后一周不满七天，不算
    const full = minutes.slice(0, Math.max(1, minutes.length - 1))
    const [least, most] = [Math.min(...full), Math.max(...full)]
    spare = most <= high && least < low
    if (spare) {
      const each = least === most ? duration(least) : duration(least) + (zh ? '到 ' : ' to ') + duration(most)
      notes.push(zh ? `上课每周约 ${each}。你说每周有 ${range}，剩下的时间可以自己练。` : `Lessons take about ${each} a week. You said you have ${range}, so the rest is yours to practise in.`)
      request = zh
        ? `我每周有 ${range}，现在每周上课只排了约 ${each}。请把上课日排密一点，不必凑满。留给练习的时间，请说明练什么、要多久。`
        : `I have ${range} each week and lessons take about ${each}. Put the days closer together, no need to fill it up. For the time left to practise, tell me what to try and for how long.`
    } else notes.push(zh ? `每周可用 ${range}。` : `You have ${range} per week.`)
    for (const below of spare ? [] : [true, false]) {
      const week = minutes.findIndex(n => below ? n < low : n > high)
      if (week < 0) continue
      const n = duration(minutes[week]!)
      notes.push(zh ? `第 ${week + 1} 周安排了 ${n}，${below ? '低于' : '高于'}这个范围。` :
        `Week ${week + 1} has ${n} scheduled, ${below ? 'below' : 'above'} that range.`)
    }
    if (!spare && notes.length > 1) request = zh
      ? `请按每周可用 ${range} 重新安排上课日。按实际内容估时，不必凑满。若有留给练习的时间，请说明练什么、要多久。`
      : `Adjust the days for ${range} each week. Estimate the actual lessons. If time is set aside for practice, tell me what to try and for how long.`
  }
  if (exam?.late) {
    const when = exam.day === 1 ? (zh ? '今天' : 'today') : (zh ? '明天' : 'tomorrow')
    notes.push(zh ? `你说${when}考试。如果今天开始，还有 ${exam.late} 节在考试后，最晚到第 ${exam.lastDay} 天。` :
      `Your exam is ${when}. Starting today leaves ${exam.late} session(s) after the exam, through day ${exam.lastDay}.`)
    const shorter = exam.fresh
      ? (zh ? '先查一个先修点，示范一道例题，再独立做一道新题。' : 'Check one prerequisite, work through one example, then try a new problem independently.')
      : (zh ? '先练一道典型题，再补卡住的那一步。' : 'Try one typical problem, then revisit the step that needs work.')
    notes.push(shorter)
    request = (zh ? `我${when}考试，请从今天开始只排考前来得及的内容。` : `My exam is ${when}. Start today and keep only what fits before the exam. `) + shorter
  }
  if (!notes.length) return null
  return <section className="dt2-schedule" data-dt2-schedule="">
    <p>{notes.join(zh ? '' : ' ')}</p>
    {weekly && <details>
      <summary>{zh ? '查看每周安排' : 'View weekly totals'}</summary>
      <ul>{weekly.minutes.map((n, i) => <li key={i}>
        <span>{zh ? `第 ${i + 1} 周` : `Week ${i + 1}`}</span><span>{duration(n)}</span>
      </li>)}</ul>
    </details>}
    <p className="dt2-muted">{zh ? '按每节课的预计分钟数合计，含课内尝试。课后小测和额外练习另计。' :
      'Lesson estimates include in-class attempts. Time for after-class quizzes and extra practice is separate.'}</p>
    {request && <div className="dt2-row">
      <button type="button" className="dt2-btn-link" disabled={disabled} onClick={edit}>{zh ? '自己改课表' : 'Edit schedule'}</button>
      {sent ? <span role="status">{zh ? '已请导师调整' : 'Adjustment requested'}</span> :
        <button type="button" className="dt2-btn-link" data-dt2-action="adjust-schedule" disabled={disabled} onClick={() => { void askPlan(request).then(setSent) }}>{spare ? (zh ? '请导师排密一点' : 'Ask the tutor for more each week') : zh ? '请导师调整' : 'Ask tutor to adjust'}</button>}
    </div>}
  </section>
}
