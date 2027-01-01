/** 增强面板顶部：设计切换/删除、新建表单、每次花钱或排课之前的确认卡。 */
import type { ReactNode } from 'react'

import { materialChoiceRequired, materialReadingPlan, materialReadingProgress } from '../../model/advanced-reading.js'
import { COURSE_KINDS } from '../../model/course/types.js'
import { KIND_LABEL, STAGE_LABEL } from './labels.js'
import type { AdvancedController } from './use-advanced.js'

export function DesignBar({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { designs, design, busy, confirmDelete, setConfirmDelete, loadDesign, startCreate, deleteDesign } = adv
  return (
    <>
      <div className="dt2-adv-row">
        <span className="dt2-adv-muted">我的设计：</span>
        {designs.map((one) => (
          <button
            key={one.id} type="button" disabled={busy !== null}
            className={design?.id === one.id ? 'dt2-adv-btn dt2-adv-btn-primary dt2-adv-btn-small' : 'dt2-adv-btn dt2-adv-btn-small'}
            onClick={() => { if (design?.id !== one.id) void loadDesign(one.id) }}
            title={`${KIND_LABEL[one.kind]} · ${STAGE_LABEL[one.stage]} · 更新于 ${one.updatedAt}`}
          >{one.topic} · {STAGE_LABEL[one.stage]}</button>
        ))}
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" disabled={busy !== null} onClick={startCreate}>＋ 新建设计</button>
        {design !== null && !confirmDelete && (
          <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" style={{ marginLeft: 'auto' }} disabled={busy !== null} onClick={() => setConfirmDelete(true)}>删除当前设计</button>
        )}
      </div>
      {confirmDelete && design !== null && (
        <div className="dt2-adv-warn" role="alert">
          <b>删除当前设计「{design.topic}」？</b> 只删除这个增强设计（它的资料、体检、蓝图与路线），不会动原有课程、进度、小测、回顾、笔记。
          <div className="dt2-adv-row" style={{ marginTop: 6 }}>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={deleteDesign}>确认删除</button>
            <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmDelete(false)}>取消</button>
          </div>
        </div>
      )}
    </>
  )
}

export function CreateForm({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { creating, topic, setTopic, kind, setKind, busy, createDesign, setCreating, setError } = adv
  if (!creating) return null
  return (
    <section className="dt2-adv-section">
      <h3>新建一个学习设计</h3>
      <p className="dt2-adv-muted">这一步只保存主题与学法：不调用模型、不联网、不花钱；原主页的输入框、四个学法、上传入口与开始按钮完全不受影响。</p>
      <label>想深入设计什么？
        <input className="dt2-adv-input" style={{ width: '100%', marginTop: 4 }} type="text" maxLength={300} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="例如：计算机网络 · 从零到能看懂一次 HTTPS 请求" />
      </label>
      <div className="dt2-adv-row" role="group" aria-label="选择学法">
        {COURSE_KINDS.map((one) => (
          <button key={one} type="button" className={kind === one ? 'dt2-adv-btn dt2-adv-btn-primary dt2-adv-btn-small' : 'dt2-adv-btn dt2-adv-btn-small'} onClick={() => setKind(one)}>{KIND_LABEL[one]}</button>
        ))}
      </div>
      <div className="dt2-adv-row">
        <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null || topic.trim() === ''} onClick={createDesign}>创建</button>
        <button type="button" className="dt2-adv-btn dt2-adv-btn-quiet" disabled={busy !== null} onClick={() => { setCreating(false); setError(null) }}>取消</button>
      </div>
    </section>
  )
}

export function ConfirmCards({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { confirmAction, setConfirmAction, busy, bp, design, runAudit, runExam, generateBlueprint, confirmRoute, pendingOcrBook, setPendingOcrBook, confirmOcr, pendingLink, confirmLink, setMaterialScope } = adv
  const plan = design ? materialReadingPlan(design) : null
  const progress = materialReadingProgress(design?.materialReading)
  const remainingReads = plan && plan.mode === 'chunked' ? Math.max(0, plan.prepCalls - progress.doneChunks - progress.doneSummaries) : 0
  if (design && materialChoiceRequired(design)) {
    const first = materialReadingPlan({ materials: design.materials.slice(0, 10), materialSelection: 'first10' })
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="资料超过十份，选择参与范围">
        <h3>资料超过 10 份，要全部读完吗？</h3>
        <p>当前 <b>{design.materials.length} 份</b>，约 {design.materials.reduce((sum, material) => sum + material.chars, 0)} 字符。10 份以内会直接全部读取；现在需要你决定这次让哪些资料参与。</p>
        <ul className="dt2-adv-list">
          <li><b>全部读完</b>：{plan?.mode === 'direct' ? '总量不大，会把全部保存的正文放进本次生成，不截断单份正文。' : `先分块阅读全部资料：预计 ${plan?.chunkCalls ?? 0} 块，另做 ${plan?.summaryCalls ?? 0} 次资料汇总，然后才做体检/蓝图；耗时会比只读前 10 份更久、额度也更多。`}</li>
          <li><b>只用前 10 份</b>：其余 {design.materials.length - 10} 份继续保存，但本次不参与体检、蓝图，也不会自动挂到正式课程。</li>
          <li>如果只是想减少资料，先在下方资料区移除；移除不会删除书库里的原书。</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={() => setMaterialScope('all')}>全部读完</button>
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setMaterialScope('first10')}>只用前 10 份</button>
          <span className="dt2-adv-muted">前 10 份方案预计分 {(first.mode === 'chunked' ? first.prepCalls : 0)} 次阅读调用；生成前仍会确认。</span>
        </div>
      </section>
    )
  }
  if (pendingLink) {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认绑定冲突">
        <h3>检测到原课程与深度学习设计存在矛盾，请确认以哪边为准</h3>
        <p className="dt2-adv-muted">确认前不会绑定，也不会改动原课程路线或记录。</p>
        <ul className="dt2-adv-list">
          {pendingLink.conflicts.map((conflict) => (
            <li key={conflict.id} className="dt2-adv-warn">
              <b>{conflict.label}</b><br />深度学习设计：{conflict.advanced}<br />原课程：{conflict.existing}
            </li>
          ))}
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={() => confirmLink('advanced')}>以深度学习设计为准</button>
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => confirmLink('existing')}>以原课程为准</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-quiet" disabled={busy !== null} onClick={() => confirmLink('cancel')}>取消绑定</button>
        </div>
      </section>
    )
  }
  if (pendingOcrBook) {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认识别未读页">
        <h3>用模型识别未读页并导入？</h3>
        <ul className="dt2-adv-list">
          <li>资料：<b>{pendingOcrBook.name}</b>（共 {pendingOcrBook.pages} 页；未读页：{pendingOcrBook.scanTodo.join('、') || '无'}）。</li>
          <li>预计额外模型调用：未读页会按每批最多 3 页请模型看图认字，可能多次调用；页数多时耗时与额度都会增加。</li>
          <li>会发送：这些未读页的图片给 DSH 当前可用的视觉模型（或这台 Mac 的系统识字）；不会上传到别处。</li>
          <li>费用：以你当前 DSH 模型额度为准；识别失败会保留已识别页并报告，不会悄悄编造文字。</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setPendingOcrBook(null)}>取消（不识别）</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={confirmOcr}>识别未读页并导入</button>
        </div>
      </section>
    )
  }
  if (confirmAction === 'audit') {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认资料体检的额外调用">
        <h3>这一步会额外调用模型（请确认）</h3>
        <ul className="dt2-adv-list">
          <li>预计额外模型调用：资料体检最多 2 次（首次 + 不合格时最多修复 1 次）{plan?.mode === 'chunked' ? (remainingReads > 0 ? `；另外还需把资料逐块读完，当前预计剩余 ${remainingReads} 次阅读/汇总调用` : '；资料已全部读完，会直接使用已保存的阅读笔记') : '；资料总量不超过 4.8 万字符，会全文一次交给模型，不截断正文'}。</li>
          <li>预计等待：资料需要分块时会更久；每块和最终生成都需要模型响应，资料多时可能几十分钟。中途可以取消，已成功的块会保留，重试不重复读。</li>
          <li>会读取并发送：参与本次生成的全部资料；分块时每块正文和笔记都只用于本次设计，不会联网搜索。</li>
          <li>费用：以你当前 DSH 模型额度为准；不会联网搜索。</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmAction(null)}>取消（不调用）</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={runAudit}>继续体检</button>
        </div>
      </section>
    )
  }
  if (confirmAction === 'exam') {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认分析往年卷">
        <h3>分析往年卷需要调用模型（请确认）</h3>
        <ul className="dt2-adv-list">
          <li>程序先从书库里的往年卷拆出题号、位置和分值，并统计每题和每个考点的次数、试卷数和分值；这些数字不由模型编造。</li>
          <li>模型只负责把题目归到考点；输出不合格时最多自动修复 1 次。若已有知识蓝图，还会再调用一次模型把考点关联到知识点（最多修复 1 次）。</li>
          <li>不会启用原版的课前记忆检查、速通或考试复习流程；不会自动修改你确认过的蓝图权重。</li>
          <li>会读取往年卷的题目原文。分析结果只读；分错了可以重新分析。</li>
          <li>费用：以你当前 DSH 模型额度为准；不会联网搜索。</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmAction(null)}>取消（不调用）</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={runExam}>开始分析</button>
        </div>
      </section>
    )
  }
  if (confirmAction === 'blueprint') {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认生成知识蓝图的额外调用">
        <h3>{bp ? '重新生成知识蓝图会额外调用模型（请确认）' : '生成知识蓝图会额外调用模型（请确认）'}</h3>
        <ul className="dt2-adv-list">
          <li>预计额外模型调用：蓝图最多 2 次（首次 + 校验不合格时最多修复 1 次）{plan?.mode === 'chunked' ? (remainingReads > 0 ? `；资料还没读完/汇总完，另需约 ${remainingReads} 次阅读/汇总调用（已成功的块不会重读）` : '；资料已全部读完，会复用已保存的阅读笔记，不重复读取') : '；会使用全部保存的正文，不按单份截断'}。</li>
          <li>预计等待：分块阅读尚未完成时会更久，资料多时可能几十分钟；每块失败会保存进度并可重试。</li>
          <li>会发送：参与本次生成的全部资料（或逐块读完后的资料笔记）+ 体检摘要 + 学习目标 + 你已批准并找到的联网结果摘要。</li>
          <li>费用：以你当前 DSH 模型额度为准；不会联网搜索。</li>
          <li>{bp ? '你手动改过的权重、时间占比、先修关系与备注会被保留；如果与重新生成发生冲突，会停止保存并提示你，不会静默覆盖。' : '蓝图生成后会停下来等你查看、修改并确认；未确认前不会生成课程路线。'}</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmAction(null)}>取消（不调用）</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={generateBlueprint}>开始生成</button>
        </div>
      </section>
    )
  }
  if (confirmAction === 'route' && bp !== undefined) {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认权重并生成路线">
        <h3>确认权重并生成课程路线？</h3>
        <p>确认后会按当前蓝图（A/B/C/D、建议时间占比与先修关系）和填写的可用时间生成路线并标为已确认；这一步不再调用模型、不联网、不额外扣费。已有正式课程时，已开始的课节保持不变，未学课节按新路线重新安排。</p>
        <p className="dt2-adv-muted">未确认前不会排课。确认后若再修改权重，可以选“只改显示”或“按新权重重排”。</p>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmAction(null)}>取消</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={confirmRoute}>确认并生成路线</button>
        </div>
      </section>
    )
  }
  return null
}
