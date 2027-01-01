/** 知识权重蓝图：思维导图/表格切换、节点详情、编辑入口、确认与重生成入口。 */
import type { ReactNode } from 'react'

import { nodesByChapterOrder } from '../../model/advanced-chapters.js'
import {
  CONFIDENCE_LABEL,
  COVERAGE_LABEL,
  DEPTH_LABEL,
  DIMENSION_LABEL,
  JUDGMENT_LABEL,
  ORIGIN_LABEL,
  WEIGHT_LABEL,
} from './labels.js'
import { ChapterOrder } from './chapter-order.js'
import { BlueprintTable, MindMap } from './map.js'
import { NodeEditor } from './node-editor.js'
import type { AdvancedController } from './use-advanced.js'

export function BlueprintSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const {
    design, bp, busy, view, setView, editing, setEditing, selectedId, setSelectedId,
    editSaved, setEditSaved, selectedNode, originalNode, pendingGaps,
    saveEdit, undoBlueprint, replanRoute,
  } = adv
  if (!design || bp === undefined) return null
  const displayNodes = nodesByChapterOrder(bp, design.chapterOrder)
  return (
    <section className="dt2-adv-section" data-adv-section="blueprint">
      <h3>4 · 知识权重蓝图</h3>
      <p className="dt2-adv-muted">
        共 {bp.nodes.length} 个节点，其中知识点 {bp.nodes.filter((node) => node.kind === 'point').length} 个 · 知识点建议时间占比合计 {bp.nodes.filter((node) => node.kind === 'point').reduce((sum, node) => sum + node.timeShare, 0)}%（模块/课由下面知识点自动汇总）· 权重是依据资料与目标的建议，不是绝对权威。
        {design.intake !== undefined ? ` 目标：${design.intake.goal}` : ''}
      </p>
      {bp.status === 'stale' && <p className="dt2-adv-warn">资料在生成蓝图后发生了变化，当前蓝图已标记为需要重新核对；原蓝图仍在，你可以重新生成，或检查后重新确认。</p>}
      {design.route !== undefined && design.routeStale === true && <p className="dt2-adv-warn">蓝图权重有修改，下面的课程路线可能已过时。请用底部“确认权重，生成课程路线”或上方提示里的“按新权重重排”；在重排前旧路线仍保留显示。</p>}
      <ChapterOrder adv={adv} />
      <div className="dt2-adv-row">
        <button type="button" className={view === 'map' ? 'dt2-adv-btn dt2-adv-btn-primary dt2-adv-btn-small' : 'dt2-adv-btn dt2-adv-btn-small'} onClick={() => setView('map')} aria-pressed={view === 'map'}>思维导图</button>
        <button type="button" className={view === 'table' ? 'dt2-adv-btn dt2-adv-btn-primary dt2-adv-btn-small' : 'dt2-adv-btn dt2-adv-btn-small'} onClick={() => setView('table')} aria-pressed={view === 'table'}>表格</button>
        <span style={{ flex: 1 }} />
        <button
          type="button" className={editing ? 'dt2-adv-btn dt2-adv-btn-primary dt2-adv-btn-small' : 'dt2-adv-btn dt2-adv-btn-small'} disabled={busy !== null}
          onClick={() => {
            setEditing((value) => {
              const next = !value
              if (next && (selectedId === null || bp.nodes.find((node) => node.id === selectedId)?.kind !== 'point')) {
                const first = bp.nodes.find((node) => node.kind === 'point')
                if (first !== undefined) setSelectedId(first.id)
              }
              return next
            })
          }}
        >{editing ? '完成编辑' : '编辑权重'}</button>
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" disabled={busy !== null} onClick={undoBlueprint}>撤销上次修改</button>
      </div>
      {view === 'map'
        ? <MindMap nodes={displayNodes} selectedId={selectedId} onSelect={setSelectedId} progress={adv.progress} />
        : <BlueprintTable nodes={displayNodes} selectedId={selectedId} onSelect={setSelectedId} progress={adv.progress} />}

      {editSaved !== null && (
        <div className="dt2-adv-note">
          <b>已保存对「{editSaved}」的修改。</b>
          {design.route !== undefined
            ? '是否按新权重重排课程路线、讲解时长与练习优先级？'
            : '当前还没有课程路线；确认权重时会按新的权重与先修关系排课。'}
          <div className="dt2-adv-row" style={{ marginTop: 6 }}>
            {design.route !== undefined && <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={replanRoute}>按新权重重排</button>}
            <button type="button" className="dt2-adv-btn" disabled={busy !== null} onClick={() => setEditSaved(null)}>{design.route !== undefined ? '只改显示' : '保留修改'}</button>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-quiet" disabled={busy !== null} onClick={undoBlueprint}>撤销这次修改</button>
          </div>
        </div>
      )}

        {selectedNode === null ? <p className="dt2-adv-muted">点击导图或表格里的任意节点，查看它的多维权值依据、来源、置信度、先修关系与资料缺口。</p> : editing && selectedNode.kind === 'point' ? (
        <NodeEditor
          key={`${selectedNode.id}:${selectedNode.weight}:${selectedNode.timeShare}:${selectedNode.prereqIds.join(',')}:${selectedNode.note ?? ''}`}
          node={selectedNode} nodes={displayNodes} original={originalNode} busy={busy !== null}
          onSave={(patch) => saveEdit(selectedNode.id, patch)}
        />
      ) : (
        <div className="dt2-adv-note" style={{ background: 'var(--dt2-raised)', color: 'var(--dt2-text)' }}>
          <h4 style={{ marginTop: 0 }}>{selectedNode.title}</h4>
          <dl className="dt2-adv-grid-detail" style={{ margin: '8px 0 0' }}>
            {editing && selectedNode.kind !== 'point' && <><dt>编辑</dt><dd><span className="dt2-adv-warn">模块/课的权重与时间占比由下面知识点自动汇总，不能单独编辑；请在导图或表格里点选一个「知识点」再编辑。</span></dd></>}
            <dt>{selectedNode.kind === 'point' ? '优先级' : '汇总优先级'}</dt><dd><span className={`dt2-adv-w dt2-adv-w-${selectedNode.weight}`}>{selectedNode.weight}</span> {WEIGHT_LABEL[selectedNode.weight]}{selectedNode.kind === 'point' ? '' : '（由下面知识点自动汇总）'}</dd>
            <dt>{selectedNode.kind === 'point' ? '建议时间占比' : '汇总时间占比'}</dt><dd>{selectedNode.timeShare}% <span className="dt2-adv-muted">（{selectedNode.kind === 'point' ? '建议值，不是精确测量，可编辑' : '由下面知识点自动汇总'}）</span></dd>
            <dt>多维权值依据</dt><dd>
              <ul className="dt2-adv-factors">
                {selectedNode.weightBasis.factors.map((factor, index) => (
                  <li key={`${factor.dimension}-${index}`} className="dt2-adv-factor">
                    <b>{DIMENSION_LABEL[factor.dimension]}</b>：{JUDGMENT_LABEL[factor.judgment] ?? factor.judgment} —— {factor.reason}
                    <small>判断来源：{ORIGIN_LABEL[factor.origin] ?? factor.origin} · 置信度：{CONFIDENCE_LABEL[factor.confidence] ?? factor.confidence}</small>
                  </li>
                ))}
              </ul>
            </dd>
            <dt>来源</dt><dd>
              {selectedNode.sources.map((source, index) => (
                <div key={`${source.kind}-${index}`}>
                  <span className="dt2-adv-chip">{ORIGIN_LABEL[source.kind] ?? source.kind}</span> {source.ref}
                  {source.url !== undefined && <> · <a href={source.url} target="_blank" rel="noopener noreferrer">原始链接</a></>}
                  {source.accessedAt !== undefined && <span className="dt2-adv-muted"> · 访问日期：{source.accessedAt}</span>}
                  {source.confidence !== undefined && <span className="dt2-adv-muted"> · 置信度：{source.confidence}</span>}
                </div>
              ))}
            </dd>
            <dt>先修关系</dt><dd>{selectedNode.prereqIds.length === 0 ? '无' : selectedNode.prereqIds.map((id) => bp.nodes.find((one) => one.id === id)?.title ?? id).join('、')}</dd>
            <dt>掌握深度</dt><dd>{selectedNode.depth === undefined ? '未指定' : DEPTH_LABEL[selectedNode.depth] ?? selectedNode.depth}</dd>
            <dt>资料覆盖</dt><dd>{selectedNode.coverage === undefined ? '未指定' : COVERAGE_LABEL[selectedNode.coverage] ?? selectedNode.coverage}</dd>
            <dt>节点置信度</dt><dd>{selectedNode.confidence} · 主要来源：{ORIGIN_LABEL[selectedNode.origin] ?? selectedNode.origin}</dd>
            {selectedNode.gap !== undefined && <><dt>资料缺口</dt><dd>{selectedNode.gap}</dd></>}
            {selectedNode.note !== undefined && <><dt>我的备注</dt><dd>{selectedNode.note}</dd></>}
            {selectedNode.userEdited === true && <><dt>手动修改</dt><dd>是（AI 原建议保留在下方，重新生成时不会被静默覆盖）</dd></>}
          </dl>
          {selectedNode.userEdited === true && originalNode !== undefined && (
            <p className="dt2-adv-muted" style={{ marginTop: 8 }}>AI 原建议：{originalNode.weight} · {originalNode.timeShare}% · 先修：{originalNode.prereqIds.length === 0 ? '无' : originalNode.prereqIds.join('、')}{originalNode.note ? ` · 备注：${originalNode.note}` : ''}</p>
          )}
        </div>
      )}

      {pendingGaps.length > 0 && <p className="dt2-adv-muted">还有 {pendingGaps.length} 个资料缺口待处理，处理完才能确认排课。</p>}
      <p className="dt2-adv-muted">确认与重新生成在页面顶部“下一步”卡片里；这里只负责查看与编辑蓝图。</p>
    </section>
  )
}
