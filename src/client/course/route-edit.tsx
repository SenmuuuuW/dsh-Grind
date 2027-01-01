/** 学习者自己改路线：改名、改时长、换日子、挪顺序、加一节、删掉没上过的。整张单子一次交上去。 */
import type { ReactNode } from 'react'
import { Fragment, useState } from 'react'

import type { LessonEdit } from '../../model/course/schema.js'
import type { LessonImportance, LessonKind, LessonView, Plan } from '../../model/course/types.js'
import { canMoveUnit, moveUnit, tidyUnits, unitsOf } from '../../model/course/units.js'
import { Icon } from '../ui/icons.js'
import { savePlan, useCourse } from './state.js'
import { useCourseText } from './text.js'

type Row = LessonEdit & { readonly key: string; readonly started: boolean }
const LENGTHS = [5, 10, 15, 20, 25, 30, 40, 45, 60, 90]

export function RouteEditor({ plan, lessons, dayName, onClose }: { readonly plan: Plan; readonly lessons: readonly LessonView[]; readonly dayName: (day: number) => string; readonly onClose: () => void }): ReactNode {
  const copy = useCourseText()
  const { busy, error } = useCourse()
  const [rows, setRows] = useState<readonly Row[]>(() => {
    const units = unitsOf(lessons)
    // 以前排的课没有单元名，先把看到的名字填上，改完一起存下来
    return units.flatMap((unit) => unit.lessons.map(({ id, kind, title, en, ask, goal, points, minutes, day, started, importance }) => ({ key: id, id, kind, title, goal, points, minutes, day, started, ...(en ? { en } : {}), ...(ask ? { ask } : {}), ...(importance ? { importance } : {}), ...(units.length > 1 ? { unit: unit.name ?? unit.lessons[0]!.title.slice(0, 30) } : {}) })))
  })
  const [added, setAdded] = useState(0)
  const unitBlocks = unitsOf(rows)
  const unitAt = (row: number): number => unitBlocks.findIndex((unit) => unit.from === row)
  const reorderUnit = (unit: number, by: -1 | 1): void => {
    if (canMoveUnit(rows, unit, by)) setRows(moveUnit(rows, unit, by))
  }
  /** 换了日子就马上排到那一天里去。 */
  const change = (key: string, next: Partial<LessonEdit>): void => setRows(tidyUnits(rows.map((row) => (row.key === key ? { ...row, ...next } : row)).sort((a, b) => a.day - b.day)))
  /** 挪到前一节前面，日子也跟着那一节走，不然排回去又是老样子。 */
  const move = (at: number, by: -1 | 1): void => {
    const [row, other] = [rows[at], rows[at + by]]
    if (!row || !other) return
    if (row.day !== other.day || row.unit !== other.unit) return change(row.key, { day: other.day, unit: other.unit })
    const next = [...rows]
    next[at] = other
    next[at + by] = row
    setRows(next)
  }
  /** 改一个单元的名字，这个单元里的每一节一起改。 */
  const rename = (from: string | undefined, to: string): void => setRows(rows.map((row) => (row.unit === from ? { ...row, unit: to } : row)))
  const grouped = rows.some(({ unit }) => unit !== undefined)
  const add = (kind: LessonKind, unit = rows.at(-1)?.unit): void => {
    setAdded(added + 1)
    setRows([...rows, { key: `new-${added}`, kind, title: kind === 'test' ? copy.newTest : '', goal: '', points: [], minutes: kind === 'test' ? 15 : 20, day: rows.at(-1)?.day ?? 1, started: false, ...(unit === undefined ? {} : { unit }) }])
  }
  const lastDay = Math.max(1, ...rows.map(({ day }) => day))
  const named = rows.every(({ title, unit }) => title.trim() !== '' && unit?.trim() !== '')
  const save = async (): Promise<void> => {
    if (await savePlan(plan.rev, rows.map(({ key: _key, started: _started, ...row }) => ({ ...row, title: row.title.trim(), ...(row.unit === undefined ? {} : { unit: row.unit.trim() }) })))) onClose()
  }
  return (
    <div className="dt2-route dt2-edit" data-dt2-course="editing">
      <ol className="dt2-edit-list">
        {rows.map((row, i) => (
          <Fragment key={row.key}>
          {row.unit !== undefined && row.unit !== rows[i - 1]?.unit && <li className="dt2-edit-unit">
            <input className="dt2-input" aria-label={copy.fieldUnit} placeholder={copy.fieldUnit} maxLength={80} value={row.unit} onChange={(event) => rename(row.unit, event.target.value)} />
            <div className="dt2-edit-tools dt2-edit-unit-tools">
              {unitAt(i) > 0 && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.moveUnitUp} title={canMoveUnit(rows, unitAt(i), -1) ? copy.moveUnitUp : copy.unitMoveLocked} disabled={!canMoveUnit(rows, unitAt(i), -1)} onClick={() => reorderUnit(unitAt(i), -1)}><Icon name="up" size={16} /></button>}
              {unitAt(i) >= 0 && unitAt(i) < unitBlocks.length - 1 && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.moveUnitDown} title={canMoveUnit(rows, unitAt(i), 1) ? copy.moveUnitDown : copy.unitMoveLocked} disabled={!canMoveUnit(rows, unitAt(i), 1)} onClick={() => reorderUnit(unitAt(i), 1)}><Icon name="down" size={16} /></button>}
            </div>
          </li>}
          <li className="dt2-edit-row" data-dt2-edit={row.key}>
            <span className="dt2-edit-no">{row.kind === 'test' ? <Icon name="quiz" size={18} /> : i + 1}</span>
            <div className="dt2-edit-fields">
              <input className="dt2-input" aria-label={copy.fieldTitle} placeholder={copy.fieldTitle} maxLength={80} value={row.title} autoFocus={row.title === ''} onChange={(event) => change(row.key, { title: event.target.value, en: undefined, ask: undefined })} />
              {row.kind === 'lesson' && <input className="dt2-input dt2-edit-goal" aria-label={copy.fieldGoal} placeholder={copy.fieldGoal} maxLength={200} value={row.goal} onChange={(event) => change(row.key, { goal: event.target.value })} />}
              <select className="dt2-input dt2-edit-importance" aria-label={copy.fieldImportance} value={row.importance ?? ''} onChange={(event) => change(row.key, { importance: (event.target.value || undefined) as LessonImportance | undefined })}>
                <option value="">{copy.importanceUnset}</option>
                {(['core', 'important', 'normal'] as const).map((importance) => <option key={importance} value={importance}>{copy.importance[importance]}</option>)}
              </select>
            </div>
            <select className="dt2-input" aria-label={copy.fieldDay} value={row.day} onChange={(event) => change(row.key, { day: Number(event.target.value) })}>
              {Array.from({ length: lastDay + 1 }, (_, day) => <option key={day} value={day + 1}>{dayName(day + 1)}</option>)}
            </select>
            <select className="dt2-input" aria-label={copy.fieldMinutes} value={row.minutes} onChange={(event) => change(row.key, { minutes: Number(event.target.value) })}>
              {[...new Set([...LENGTHS, row.minutes])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{copy.minutes(minutes)}</option>)}
            </select>
            <div className="dt2-edit-tools">
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.moveUp} title={copy.moveUp} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={16} /></button>
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.moveDown} title={copy.moveDown} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={16} /></button>
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.remove} title={row.started ? copy.startedLocked : copy.remove} disabled={row.started || rows.length === 1} onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}><Icon name="trash" size={16} /></button>
            </div>
          </li>
          </Fragment>
        ))}
      </ol>
      <div className="dt2-row">
        <button type="button" className="dt2-btn" data-dt2-action="add-lesson" onClick={() => add('lesson')}><Icon name="plus" size={16} />{copy.addLesson}</button>
        <button type="button" className="dt2-btn" data-dt2-action="add-test" onClick={() => add('test')}><Icon name="plus" size={16} />{copy.addTest}</button>
        {grouped && <button type="button" className="dt2-btn" data-dt2-action="add-unit" disabled={rows.some(({ unit }) => unit === '')} onClick={() => add('lesson', '')}><Icon name="plus" size={16} />{copy.addUnit}</button>}
      </div>
      {rows.some((row) => row.started) && <p className="dt2-muted">{copy.unitMoveHint}</p>}
      <footer className="dt2-route-foot dt2-route-foot-draft">
        {!named && <p className="dt2-muted">{copy.needTitle}</p>}
        {error && <p className="dt2-error" role="alert">{error === 'conflict' ? copy.conflict : copy.failed}</p>}
        <div className="dt2-row">
          <button type="button" className="dt2-btn dt2-btn-quiet" disabled={busy} onClick={onClose}>{copy.editCancel}</button>
          <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="save-plan" disabled={busy || !named} onClick={() => { void save() }}>{copy.editDone}</button>
        </div>
      </footer>
    </div>
  )
}
