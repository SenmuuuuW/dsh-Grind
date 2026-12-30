/** 编辑单个蓝图节点：档位、建议时间占比、先修关系、备注；客户端先校验，服务端再校验一次。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import type { BlueprintNode, Weight } from '../../model/advanced.js'
import { WEIGHTS, WEIGHT_LABEL } from './labels.js'

export interface EditPatch { readonly weight: Weight; readonly timeShare: number; readonly prereqIds: readonly string[]; readonly note: string }

export function NodeEditor({ node, nodes, original, busy, onSave }: {
  readonly node: BlueprintNode
  readonly nodes: readonly BlueprintNode[]
  readonly original: BlueprintNode | undefined
  readonly busy: boolean
  readonly onSave: (patch: EditPatch) => void
}): ReactNode {
  const [weight, setWeight] = useState<Weight>(node.weight)
  const [timeShare, setTimeShare] = useState(String(node.timeShare))
  const [prereqs, setPrereqs] = useState<Set<string>>(() => new Set(node.prereqIds))
  const [note, setNote] = useState(node.note ?? '')
  const [localError, setLocalError] = useState<string | null>(null)
  const share = Number(timeShare)
  const validShare = Number.isInteger(share) && share >= 0 && share <= 100
  const total = nodes.reduce((sum, one) => sum + (one.id === node.id ? (validShare ? share : one.timeShare) : one.timeShare), 0)
  const submit = (): void => {
    if (!validShare) { setLocalError('建议时间占比必须是 0–100 的整数。'); return }
    if (total !== 100) { setLocalError(`修改后全部节点建议时间占比合计为 ${total}%，必须恰好等于 100% 才能保存。可以同时调小/调大其他节点，或先撤销这次修改。`); return }
    setLocalError(null)
    onSave({ weight, timeShare: share, prereqIds: [...prereqs], note })
  }
  return (
    <div className="dt2-adv-note" style={{ display: 'grid', gap: 8 }}>
      <b>编辑「{node.title}」</b>
      <label>优先级
        <select className="dt2-adv-select" style={{ width: '100%', marginTop: 3 }} value={weight} onChange={(event) => setWeight(event.target.value as Weight)}>
          {WEIGHTS.map((one) => <option key={one} value={one}>{WEIGHT_LABEL[one]}</option>)}
        </select>
      </label>
      <label>建议时间占比（整数 %）
        <input className="dt2-adv-input" style={{ width: 110, marginLeft: 8 }} type="number" min={0} max={100} step={1} value={timeShare} onChange={(event) => setTimeShare(event.target.value)} />
      </label>
      <div className="dt2-adv-muted" data-total={total}>修改后全部 {nodes.length} 个节点合计：<b>{total}%</b>（必须为 100%）</div>
      <fieldset style={{ border: '1px solid var(--dt2-line)', borderRadius: 10, padding: '6px 10px', margin: 0 }}>
        <legend className="dt2-adv-muted">先修节点（不能形成环；不能选自己）</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
          {nodes.filter((one) => one.id !== node.id).map((one) => (
            <label key={one.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
              <input
                type="checkbox" checked={prereqs.has(one.id)}
                onChange={(event) => {
                  setPrereqs((before) => {
                    const next = new Set(before)
                    if (event.target.checked) next.add(one.id)
                    else next.delete(one.id)
                    return next
                  })
                }}
              />
              <span>{one.title}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>备注（你自己的理解/要求，可选）
        <textarea className="dt2-adv-textarea" value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} placeholder="例如：老师说这一块必考，要多练；或这里先不学。" />
      </label>
      {localError !== null && <p className="dt2-adv-err" role="alert">{localError}</p>}
      {original && (original.weight !== node.weight || original.timeShare !== node.timeShare || original.prereqIds.join(',') !== node.prereqIds.join(',')) && (
        <p className="dt2-adv-muted">AI 原建议：{original.weight} · {original.timeShare}% · 先修：{original.prereqIds.length === 0 ? '无' : original.prereqIds.join('、')}。你的修改会保留，重新生成时不会被静默覆盖。</p>
      )}
      <div className="dt2-adv-row">
        <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy} onClick={submit}>保存修改</button>
        <span className="dt2-adv-muted">保存时会要求选择“只改显示”或“按新权重重排”，并可撤销。</span>
      </div>
    </div>
  )
}
