/** 绑定原课程/白板前检测与已确认深度学习设计之间的矛盾；只报告，不自动改任何一边。 */
import type { AdvancedDesign } from '../../model/advanced.js'
import type { Course, CourseKind } from '../../model/course/types.js'

export interface LinkConflict { readonly id: string; readonly label: string; readonly advanced: string; readonly existing: string }

const KIND_LABEL: Readonly<Record<CourseKind, string>> = { short: '短时间搞懂', long: '长期自学', review: '复习备考', paper: '读懂一篇论文' }
const BEGINNER = /零基础|完全没|没学过|没有基础|没接触|第一次|beginner|never|from scratch/i
const EXPERIENCED = /学过|熟悉|有基础|会一点|工作中|有经验|已经会|experienced|already/i
const EXAM = /考试|考研|期末|期中|分数|高分|及格|拿证|考过|刷题|exam|score|pass/i
const CASUAL = /兴趣|了解|随便|好奇|科普|不考试|只是看看|casual|curious|hobby/i

function norm(text: string): string {
  return text.toLowerCase().replace(/[\s，。,.、:：;；!！?？()（）【】\[\]《》"'“”‘’·-]+/g, '')
}
function oldTexts(course: Course): string {
  const told = (course.basics ?? []).map((one) => `${one.question}：${one.answer ?? '未回答'}`)
  const rounds = course.rounds.flatMap((round) => round.questions.map((question, index) => {
    const answer = round.answers?.[index]
    return answer === undefined || answer === null ? '' : `${question.question}：${answer}`
  }))
  return [...told, ...rounds].filter((text) => text !== '').join('\n')
}
function dailyMinutes(text: string): number | undefined {
  const match = /每[天日夜]\s*(?:约|大概)?\s*(\d+(?:\.\d+)?)\s*(小时|h|分钟|min)/i.exec(text)
  if (!match) return undefined
  const value = Number(match[1])
  return match[2]?.toLowerCase().startsWith('h') || match[2] === '小时' ? Math.round(value * 60) : Math.round(value)
}

export function detectLinkConflicts(design: AdvancedDesign, course: Course | undefined): LinkConflict[] {
  if (!course) return []
  const conflicts: LinkConflict[] = []
  const add = (id: string, label: string, advanced: string, existing: string): void => { conflicts.push({ id, label, advanced, existing }) }
  const aTopic = norm(design.topic)
  const cTopic = norm(course.topic)
  if (aTopic !== '' && cTopic !== '' && !aTopic.includes(cTopic) && !cTopic.includes(aTopic)) add('topic', '学习主题', design.topic, course.topic)
  if (design.kind !== course.kind) add('kind', '学法', KIND_LABEL[design.kind], KIND_LABEL[course.kind])
  const old = oldTexts(course)
  const intake = design.intake
  if (intake && old !== '') {
    const mine = `${intake.goal}\n${intake.foundation}\n${intake.timeAvailable}\n${intake.examRequirement ?? ''}`
    const mineBeginner = BEGINNER.test(mine)
    const oldBeginner = BEGINNER.test(old)
    const mineExperienced = !mineBeginner && EXPERIENCED.test(mine)
    const oldExperienced = !oldBeginner && EXPERIENCED.test(old)
    if ((mineBeginner && oldExperienced) || (mineExperienced && oldBeginner)) add('foundation', '当前基础', intake.foundation, old.replace(/\n/g, '；').slice(0, 220))
    const mineExam = EXAM.test(mine)
    const oldExam = EXAM.test(old)
    const mineCasual = !mineExam && CASUAL.test(mine)
    const oldCasual = !oldExam && CASUAL.test(old)
    if ((mineExam && oldCasual) || (mineCasual && oldExam)) add('goal', '学习目标倾向', intake.goal, old.replace(/\n/g, '；').slice(0, 220))
    const aDay = dailyMinutes(intake.timeAvailable)
    const oDay = dailyMinutes(old)
    if (aDay !== undefined && oDay !== undefined && Math.abs(aDay - oDay) / Math.max(aDay, oDay) > 0.3) add('time', '每天可用时间', intake.timeAvailable, old.match(/每[天日夜][^；\n。]*/)?.[0] ?? old.slice(0, 120))
  }
  if (course.plan && course.plan.lessons.length > 0 && design.route) {
    const mine = design.route.flatMap((module) => module.lessons.map((lesson) => lesson.title))
    const theirs = course.plan.lessons.map((lesson) => lesson.title)
    if (mine.length !== theirs.length || mine.some((title, index) => title !== theirs[index])) {
      add('route', '已有排课', `增强路线 ${mine.length} 节（首节：${mine[0] ?? '无'}）`, `原课程计划 ${theirs.length} 节（首节：${theirs[0] ?? '无'}）`)
    }
  }
  return conflicts
}
