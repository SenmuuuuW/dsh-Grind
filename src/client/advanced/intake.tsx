/** 学习目标与基础表单（增强面板内部）和只读摘要。 */
import type { ReactNode } from 'react'

import type { AdvancedController } from './use-advanced.js'

export function IntakeSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, intake, setIntake } = adv
  if (!design) return null
  return (
    <section className="dt2-adv-section" data-adv-section="intake">
      <h3>3 · 学习目标与基础（用于决定权重，不是原主页表单）</h3>
      <label>当前基础（例如：完全零基础 / 学过一点但忘了 / 需要复习）
        <textarea className="dt2-adv-textarea" maxLength={2000} value={intake.foundation} onChange={(event) => setIntake({ ...intake, foundation: event.target.value })} placeholder="如实写就好；AI 会据此决定从哪讲起、讲多深。" />
      </label>
      <label>学习目标（想做到什么、为考试还是自学、主要是哪部分）
        <textarea className="dt2-adv-textarea" maxLength={2000} value={intake.goal} onChange={(event) => setIntake({ ...intake, goal: event.target.value })} placeholder="例如：能说清 CPU 如何执行一条指令，期末考到 80 分以上。" />
      </label>
      <label>考试要求/考纲要点（有就写，没有可留空）
        <textarea className="dt2-adv-textarea" maxLength={2000} value={intake.examRequirement} onChange={(event) => setIntake({ ...intake, examRequirement: event.target.value })} placeholder="例如：考试只考到第 7 章，大题侧重流水线与存储。" />
      </label>
      <label>可用时间（例如：每天 1 小时，共 3 周；或周末 6 小时）
        <input className="dt2-adv-input" style={{ width: '100%', marginTop: 4 }} type="text" maxLength={500} value={intake.timeAvailable} onChange={(event) => setIntake({ ...intake, timeAvailable: event.target.value })} placeholder="例如：每天 1 小时，共 3 周" />
      </label>
      <p className="dt2-adv-muted">填好后点页面顶部“下一步”的「生成知识蓝图」。</p>
    </section>
  )
}

export function IntakeSummary({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design } = adv
  if (!design || design.intake === undefined || design.stage === 'intake') return null
  return <p className="dt2-adv-muted">学习目标：{design.intake.goal} · 基础：{design.intake.foundation} · 可用时间：{design.intake.timeAvailable}</p>
}
