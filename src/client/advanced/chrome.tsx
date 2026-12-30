/** 增强面板顶部：设计切换/删除、新建表单、每次花钱或排课之前的确认卡。 */
import type { ReactNode } from 'react'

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
  const { confirmAction, setConfirmAction, busy, bp, runAudit, generateBlueprint, confirmRoute, pendingOcrBook, setPendingOcrBook, confirmOcr, pendingLink, confirmLink } = adv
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
          <li>预计额外模型调用：1 次（资料体检；输出不合格时最多自动修复 1 次，合计不超过 2 次）。</li>
          <li>预计等待：约 20–90 秒，取决于资料多少与模型速度。</li>
          <li>会读取并发送：你上传的资料文本；单份最多读取前约 12000 字符，总量约 48000 字符，超出部分会被截断并在体检说明里标注。</li>
          <li>费用：以你当前 DSH 模型额度为准；不会联网搜索。</li>
        </ul>
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmAction(null)}>取消（不调用）</button>
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={runAudit}>继续体检</button>
        </div>
      </section>
    )
  }
  if (confirmAction === 'blueprint') {
    return (
      <section className="dt2-adv-section dt2-adv-confirm" role="dialog" aria-label="确认生成知识蓝图的额外调用">
        <h3>{bp ? '重新生成知识蓝图会额外调用模型（请确认）' : '生成知识蓝图会额外调用模型（请确认）'}</h3>
        <ul className="dt2-adv-list">
          <li>预计额外模型调用：1 次（生成知识蓝图；校验不合格时最多自动修复 1 次，合计不超过 2 次）。</li>
          <li>预计等待：约 30–150 秒；首次资料很多时可能更久。</li>
          <li>会发送：资料文本（同样有总量预算，超出会截断）+ 体检摘要 + 学习目标 + 你已批准并找到的联网结果摘要。</li>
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
