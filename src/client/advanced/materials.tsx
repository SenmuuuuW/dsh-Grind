/** 资料上传、资料体检报告与联网补查计划/结果（从主面板拆出的呈现组件）。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { activeMaterials, materialChoiceRequired, materialReadingPlan, materialReadingProgress, materialSelectionOf } from '../../model/advanced-reading.js'
import type { AdvancedMaterial, MaterialRole, ResearchRecord } from '../../model/advanced.js'
import { GUIDE, KIND_LABEL, MATERIAL_ROLE_LABEL, RESOLUTION_LABEL, hasActivePastExam } from './labels.js'
import type { AdvancedController } from './use-advanced.js'

const BOOK_KIND_TEXT: Readonly<Record<string, string>> = { pdf: 'PDF', word: 'Word', slides: 'PPT', photos: '照片/扫描件', web: '网页', text: '纯文本' }

export function MaterialsSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, busy, role, setRole, pasted, setPasted, pastedName, setPastedName, fileInput, onPickFiles, addPasted, auditByMaterial, removeMaterial, setMaterialRole, books, setPendingOcrBook, setMaterialScope, setConfirmAction } = adv
  if (!design) return null
  const activeIds = new Set(activeMaterials(design).map((material) => material.id))
  const choiceRequired = materialChoiceRequired(design)
  const plan = materialReadingPlan(design)
  const progress = materialReadingProgress(design.materialReading)
  const selection = materialSelectionOf(design)
  return (
    <section className="dt2-adv-section" data-adv-section="materials">
      <h3>1 · 资料与上传建议</h3>
      <div className="dt2-adv-note">
        <b>{KIND_LABEL[design.kind]}</b>：{GUIDE[design.kind]}
        <div style={{ marginTop: 5 }}>推荐组合：<b>主教材 1 本 + 考纲/培养方案（有就放）+ 近年真题/试卷（有就放）</b>；讲义、笔记、习题、论文可选。资料不全也能开始，AI 会先体检并主动告诉你缺什么；一门课尽量不要混多个科目，同一本书不要传多个版本。</div>
        <div className="dt2-adv-muted" style={{ marginTop: 5 }}>文件、照片和粘贴文本都会先保存进原书库；本设计另存提取后的正文，用于体检和生成蓝图。PDF、Word、PPT、照片/扫描件复用原书库解析；扫描页识别前会请你确认（额外模型额度）。一个设计最多 24 份；超过 10 份时先由你选择“全部读完”或“只用前 10 份”。</div>
      </div>
      <div className="dt2-adv-note">
        <b>读取方式：</b>
        {plan.mode === 'direct'
          ? `当前资料约 ${plan.totalChars} 字符，不超过 4.8 万字符，会全文放进模型，不再按单份 1.2 万字符截断。`
          : `当前资料约 ${plan.totalChars} 字符，需分 ${plan.chunkCalls} 块全部读完，另做 ${plan.summaryCalls} 次资料汇总，再用笔记生成体检/蓝图。`}
        {design.materialReading && plan.mode === 'chunked' && (
          <span> 已读 {progress.doneChunks}/{progress.chunks} 块，失败 {progress.failedChunks} 块；资料汇总 {progress.doneSummaries}/{progress.summaries} 份{progress.complete ? '，已全部读完。' : '，还没全部读完，失败块不会算作已读。'}</span>
        )}
      </div>
      {design.materials.length > 10 && !choiceRequired && (
        <div className="dt2-adv-note">
          当前参与本次生成的资料：<b>{activeIds.size} / {design.materials.length} 份</b>（{selection === 'all' ? '全部读完' : '只用前 10 份'}）。
          <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setMaterialScope(selection === 'all' ? 'first10' : 'all')}>
            {selection === 'all' ? '改为只用前 10 份' : '改为全部读完'}
          </button>
        </div>
      )}
      {hasActivePastExam(design) && (
        <div className="dt2-adv-note">
          <b>往年卷分析：</b>把上传的书库试卷按题号拆出，统计每个考点出现几次、涉及几张卷、卷面分值和题目列表。结果是只读证据，不会启用原版记忆检查或速通。
          <div className="dt2-adv-row" style={{ marginTop: 6 }}>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setConfirmAction('exam')}>{design.exam ? '重新分析往年卷…' : '分析往年卷…'}</button>
            {design.exam && <span className="dt2-adv-muted">已有分析：{design.exam.exam.topics?.length ?? 0} 个考点；重新分析会要求再调用模型。</span>}
          </div>
        </div>
      )}
      {choiceRequired && <p className="dt2-adv-warn">资料超过 10 份，请先在上方选择“全部读完”或“只用前 10 份”。未选择前不会生成体检、蓝图或正式课程。</p>}
      <div className="dt2-adv-row">
        <input
          ref={fileInput} type="file" multiple hidden
          accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.markdown,.csv,.tsv,.json,.tex,.rst,.html,.htm,.xml,.yaml,.yml,.log,text/*,image/*"
          onChange={(event) => { const files = event.target.files; event.target.value = ''; onPickFiles(files) }}
        />
        <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => fileInput.current?.click()}>选择资料文件…</button>
        <label className="dt2-adv-muted">资料角色：
          <select className="dt2-adv-select" style={{ marginLeft: 5, padding: '4px 8px' }} value={role} onChange={(event) => setRole(event.target.value as MaterialRole | 'auto')}>
            <option value="auto">自动识别（体检时判断）</option>
            {(Object.keys(MATERIAL_ROLE_LABEL) as MaterialRole[]).map((one) => <option key={one} value={one}>{MATERIAL_ROLE_LABEL[one]}</option>)}
          </select>
        </label>
      </div>
      <details className="dt2-adv-note">
        <summary style={{ cursor: 'pointer' }}>已有的书库资料（复用原流程上传/识别过的资料）{books.length > 0 ? ` · ${books.length} 份` : ''}</summary>
        {books.length === 0 ? <p className="dt2-adv-muted" style={{ marginTop: 6 }}>书库里还没有资料。可在上方选择 PDF / Word / PPT / 照片，或继续用原流程上传。</p> : (
          <ul className="dt2-adv-materials" style={{ marginTop: 6 }}>
            {books.slice(0, 20).map((book) => (
              <li key={book.id} className="dt2-adv-material">
                <div>
                  <b>{book.name}</b>
                  <small>{BOOK_KIND_TEXT[book.kind] ?? book.kind} · {book.pages} 页{book.scanTodo.length > 0 ? ` · 未读页 ${book.scanTodo.length} 张` : ''}{book.blank > 0 ? ` · 无可提取文字的页 ${book.blank} 张` : ''}</small>
                </div>
                <div className="dt2-adv-row">
                  <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => { void adv.importShelfBook(book.id, false) }}>导入文字</button>
                  {book.scanTodo.length > 0 && (
                    <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setPendingOcrBook(book)}>识别未读页…</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </details>
      <div>
        <textarea className="dt2-adv-textarea" placeholder="或者把教材章节、考纲、真题题目、论文段落粘贴到这里…" value={pasted} onChange={(event) => setPasted(event.target.value)} />
        <div className="dt2-adv-row" style={{ marginTop: 6 }}>
          <input className="dt2-adv-input dt2-adv-grow" type="text" maxLength={300} placeholder="给这份粘贴资料起个名字（如：期末考纲）" value={pastedName} onChange={(event) => setPastedName(event.target.value)} />
          <button type="button" className="dt2-adv-btn" disabled={busy !== null || pasted.trim() === ''} onClick={addPasted}>添加粘贴文本</button>
        </div>
      </div>
      {design.materials.length === 0 ? <p className="dt2-adv-muted">还没有资料。可以上传/粘贴资料后体检，也可以直接用下方“不传资料，直接联网补查”。</p> : (
        <ul className="dt2-adv-materials">
          {design.materials.map((material: AdvancedMaterial) => {
            const judged = auditByMaterial.get(material.name)
            return (
              <li key={material.id} className="dt2-adv-material">
                <div>
                  <b>{material.name}</b>
                  <small>
                    {material.chars} 字符 · {material.bookId ? '已存入书库' : '旧版仅规划资料'} · {material.role !== 'auto' ? MATERIAL_ROLE_LABEL[material.role] : judged ? `体检角色：${MATERIAL_ROLE_LABEL[judged.role]}` : '角色待体检识别'}
                    {material.textTruncated ? ' · 原书超过单份上限，保存正文已截断' : ''}
                    {design.materials.length > 10 ? (activeIds.has(material.id) ? ' · 本次参与' : ' · 本次不参与') : ''}
                    {(() => {
                      const book = material.bookId ? books.find((one) => one.id === material.bookId) : undefined
                      return book && book.scanTodo.length > 0 ? ` · 还有 ${book.scanTodo.length} 页未识别，完成前不会自动挂入课堂` : ''
                    })()}
                    {judged ? ` · ${judged.readable ? '可读' : '不可读'}` : ''}
                  </small>
                </div>
                <div className="dt2-adv-row">
                  <select className="dt2-adv-select" aria-label={`${material.name} 的资料角色`} value={material.role} disabled={busy !== null} onChange={(event) => setMaterialRole(material.id, event.target.value as MaterialRole)}>
                    <option value="auto">自动识别</option>
                    {(Object.keys(MATERIAL_ROLE_LABEL) as MaterialRole[]).map((one) => <option key={one} value={one}>{MATERIAL_ROLE_LABEL[one]}</option>)}
                  </select>
                  <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" disabled={busy !== null} onClick={() => removeMaterial(material.id)}>移除</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {design.materials.length === 0 && design.blueprint === undefined && design.stage === 'materials' && (
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={adv.startDirectResearch}>不传资料，直接联网补查…</button>
          <span className="dt2-adv-muted">先给出搜索计划，确认后才联网；不会直接调用模型或搜索。</span>
        </div>
      )}
      {design.materials.length > 0 && design.audit === undefined && (
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null || choiceRequired} onClick={() => adv.setConfirmAction('audit')}>开始资料体检…</button>
          <span className="dt2-adv-muted">点击后会先确认额外调用、耗时和发送内容；取消则不调用模型、不联网、不花钱。</span>
        </div>
      )}
      <p className="dt2-adv-muted">新增或移除资料会让旧的体检、缺口与蓝图重新核对：旧体检会作废，已有蓝图会标记为 stale（需要重新确认），但原蓝图不会丢。</p>
    </section>
  )
}

export function AuditSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, busy, pendingGaps, chooseGap } = adv
  if (!design || design.audit === undefined) return null
  const audit = design.audit
  return (
    <section className="dt2-adv-section" data-adv-section="audit">
      <h3>2 · 资料体检报告</h3>
      <p>{audit.summary}</p>
      {audit.missingEssentials !== undefined && audit.missingEssentials.length > 0 && (
        <p className="dt2-adv-warn"><b>缺少的要点：</b>{audit.missingEssentials.join('、')}</p>
      )}
      <ul className="dt2-adv-materials">
        {audit.materials.map((entry) => (
          <li key={entry.name} className="dt2-adv-material">
            <div>
              <b>{entry.name}</b>
              <small>
                角色：{MATERIAL_ROLE_LABEL[entry.role]} · {entry.readable ? '可读' : '不可读'} · 覆盖：{entry.coverage}
                {entry.duplicates ? ` · 重复：${entry.duplicates}` : ''}
                {entry.conflicts ? ` · 冲突：${entry.conflicts}` : ''}
                {entry.unreadablePages !== undefined && entry.unreadablePages.length > 0 ? ` · 读取失败页：${entry.unreadablePages.join('、')}` : ''}
                {entry.note ? ` · 说明：${entry.note}` : ''}
              </small>
            </div>
          </li>
        ))}
      </ul>
      {pendingGaps.length > 0 && <h4>需要你决定的资料缺口</h4>}
      {pendingGaps.map((gap) => (
        <div key={gap.id} className="dt2-adv-warn">
          <b>缺什么：</b>{gap.description}
          <div><b>影响什么判断：</b>{gap.impact}</div>
          <div className="dt2-adv-muted">不会静默用通用知识补齐并假装来自资料；请选择一种处理方式：</div>
          <div className="dt2-adv-row" style={{ marginTop: 6 }}>
            {gap.options.includes('add-material') && <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => chooseGap(gap.id, 'add-material')}>补充资料</button>}
            {gap.options.includes('approve-web-research') && <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => chooseGap(gap.id, 'approve-web-research')}>授权联网补查…（先看计划再确认）</button>}
            {gap.options.includes('continue-with-current') && <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => chooseGap(gap.id, 'continue-with-current')}>按现有资料继续（推测标低置信度）</button>}
          </div>
        </div>
      ))}
      {design.gaps.some((gap) => gap.status === 'resolved') && (
        <div>
          <h4>已处理的缺口</h4>
          <ul className="dt2-adv-list">
            {design.gaps.filter((gap) => gap.status === 'resolved').map((gap) => (
              <li key={gap.id} className="dt2-adv-muted">✓ {gap.description} —— {gap.resolution === null ? '' : RESOLUTION_LABEL[gap.resolution]}</li>
            ))}
          </ul>
        </div>
      )}
      {pendingGaps.length === 0 && design.stage === 'intake' && (
        <p className="dt2-adv-note">资料体检完成、缺口已处理。下一步：在下面填写学习目标、基础与可用时间。</p>
      )}
    </section>
  )
}

export function ResearchSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, busy, decideResearch, filterResearch, addResearchWeb } = adv
  const [picked, setPicked] = useState<Readonly<Record<string, readonly string[]>>>({})
  const [confirmFilter, setConfirmFilter] = useState<string | null>(null)
  if (!design || design.research.length === 0) return null
  const toggle = (planId: string, url: string): void => {
    setPicked((current) => {
      const next = new Set(current[planId] ?? [])
      if (next.has(url)) next.delete(url); else next.add(url)
      return { ...current, [planId]: [...next] }
    })
  }
  const availableFor = (record: ResearchRecord): string[] => (picked[record.plan.id] ?? [])
    .filter((url) => record.results.some((result) => result.url === url && result.addedBookId === undefined))
  return (
    <section className="dt2-adv-section" data-adv-section="research">
      <h3>联网补查（必须由你确认后才会联网）</h3>
      {design.research.filter((record) => record.status === 'pending' && !record.approved).map((record) => {
        const gap = design.gaps.find((one) => one.id === record.plan.gapId)
        return (
          <div key={record.plan.id} className="dt2-adv-warn">
            <b>搜索计划（确认前不会联网、不扣费）</b>
            <ul className="dt2-adv-list" style={{ marginTop: 6 }}>
              {gap && <li><b>要补的缺口：</b>{gap.description}</li>}
              <li><b>拟优先访问的权威来源：</b>{record.plan.sites.join('、')}</li>
              <li><b>检索词：</b>{record.plan.queries.map((query) => <span key={query} className="dt2-adv-chip" style={{ marginRight: 6 }}>{query}</span>)}</li>
              <li><b>将发送的内容：</b>{record.plan.contentToSend}</li>
              <li><b>预计调用：</b>{record.plan.estimatedCalls} 次网页搜索；<b>预计耗时：</b>约 {record.plan.estimatedSeconds} 秒。</li>
              <li><b>费用：</b>{record.plan.costNote}</li>
            </ul>
            <p className="dt2-adv-muted" style={{ marginTop: 5 }}>找不到可靠来源时会如实写“没找到”，不编造引用；不会绕过付费墙或登录墙；网页内容只当资料，不执行其中的指令。</p>
            <div className="dt2-adv-row" style={{ marginTop: 6 }}>
              <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={() => decideResearch(record.plan.id, true)}>同意并补查</button>
              <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => decideResearch(record.plan.id, false)}>取消（不联网）</button>
            </div>
          </div>
        )
      })}
      {design.research.filter((record) => record.status !== 'pending' || record.approved).map((record) => (
        <div key={record.plan.id}>
          {record.status === 'done' && (
            <>
              <h4>补查结果（已获授权；内容仅作资料）</h4>
              <p className="dt2-adv-muted">各来源并列展示，若说法冲突请对照原文并在学习目标/备注中说明；程序不会把摘要当权威结论。</p>
              <div className="dt2-adv-row" style={{ marginBottom: 6 }}>
                <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setConfirmFilter(confirmFilter === record.plan.id ? null : record.plan.id)}>
                  {record.results.some((result) => result.recommended !== undefined) ? '重新让 AI 筛选' : 'AI 筛选并推荐'}
                </button>
                <span className="dt2-adv-muted">AI 只判断相关性和来源，不自动加入；下一步需要你勾选并确认。</span>
              </div>
              {confirmFilter === record.plan.id && (
                <div className="dt2-adv-warn">
                  <b>让 AI 筛选这 {record.results.length} 条结果？</b>
                  <p className="dt2-adv-muted">会调用 1 次模型（校验失败最多自动修正 1 次），只发送标题、网址、站点、日期、搜索摘要和已读摘录；不会联网搜索，不会加入书库。</p>
                  <div className="dt2-adv-row">
                    <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={() => { setConfirmFilter(null); filterResearch(record.plan.id) }}>确认调用模型筛选</button>
                    <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setConfirmFilter(null)}>取消</button>
                  </div>
                </div>
              )}
              {record.results.some((result) => result.recommended !== undefined) && (
                <div className="dt2-adv-row" style={{ marginBottom: 4 }}>
                  <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setPicked((current) => ({ ...current, [record.plan.id]: record.results.filter((result) => result.recommended === true && result.addedBookId === undefined).map((result) => result.url) }))}>选中 AI 推荐</button>
                  <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setPicked((current) => ({ ...current, [record.plan.id]: [] }))}>清空选择</button>
                  <span className="dt2-adv-muted">建议每个缺口加入 1–3 篇；最终由你确认，不会自动全部入库。</span>
                </div>
              )}
              <ul className="dt2-adv-list">
                {record.results.map((result) => {
                  const selected = (picked[record.plan.id] ?? []).includes(result.url)
                  const added = result.addedBookId !== undefined
                  return (
                  <li key={result.url} className="dt2-adv-material" data-web-url={result.url}>
                    <div>
                      {record.results.some((one) => one.recommended !== undefined) && (
                        <label className="dt2-adv-row" style={{ gap: 6, marginBottom: 3 }}>
                          <input type="checkbox" checked={selected} disabled={busy !== null || added} onChange={() => toggle(record.plan.id, result.url)} />
                          {result.recommended === true ? <b>AI 推荐</b> : <span>未推荐</span>}
                          {result.relevance && <span className="dt2-adv-chip">相关性：{result.relevance === 'high' ? '高' : result.relevance === 'medium' ? '中' : '低'}</span>}
                          {result.authority && <span className="dt2-adv-chip">来源：{result.authority === 'high' ? '较权威' : result.authority === 'medium' ? '一般' : '需谨慎'}</span>}
                        </label>
                      )}
                      <b><a href={result.url} target="_blank" rel="noopener noreferrer">{result.title}</a></b>
                      <small>{result.institution}{result.date ? ` · ${result.date}` : ''} · 检索词：{result.query}</small>
                      {result.snippet !== '' && <small>搜索摘要：{result.snippet}</small>}
                      {result.excerpt !== undefined && result.excerpt !== '' && <small>已读正文摘录：{result.excerpt.slice(0, 1000)}</small>}
                      {result.filterReason !== undefined && result.filterReason !== '' && <small>AI 理由：{result.filterReason}</small>}
                      {added && <small>已加入原书库（book id：{result.addedBookId}）；不会重复添加。</small>}
                    </div>
                  </li>
                  )
                })}
              </ul>
              {record.results.some((result) => result.recommended !== undefined) && (
                <div className="dt2-adv-note">
                  <b>加入原书库与当前设计：</b>程序会重新读取所选网页的完整正文；只读到摘要、空页、登录墙/付费墙或读取失败的不会入库。同一网址只允许加入一次；加入后计入当前设计 24 份上限，并触发超过 10 份时的范围选择。资料变化后，资料体检、往年考点统计和蓝图需要重新生成。
                  <div className="dt2-adv-row" style={{ marginTop: 6 }}>
                    <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null || availableFor(record).length === 0} onClick={() => addResearchWeb(record.plan.id, availableFor(record))}>
                      读取全文并加入书库（已选 {availableFor(record).length} 篇）
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {record.status === 'failed' && <p className="dt2-adv-err">联网补查没有成功：{record.error ?? '没有搜到可用结果。'}</p>}
          {record.status === 'declined' && <p className="dt2-adv-muted">{record.error !== undefined ? '本次联网补查已取消；已经发出的请求不会继续扩查，结果不会写入蓝图来源。' : '已取消一次联网补查计划：没有联网、没有调用搜索。'}</p>}
        </div>
      ))}
    </section>
  )
}
