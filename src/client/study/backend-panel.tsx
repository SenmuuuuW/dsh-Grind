/** 外部 Agent 后端的模型与推理等级面板：自动查询可用模型并联动展示该模型支持的推理档位。 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'

import type { BackendChoice, BackendEffort, BackendInfo, BackendModelCatalog } from '../../model/backend.js'
import { request } from '../request.js'
import { Collapsible, SelectMenu } from '../ui/select-menu.js'
import type { SelectGroup, SelectOption } from '../ui/select-menu.js'
import { useStudyText } from './text.js'

const MANUAL_SENTINEL = '__manual__'
const FALLBACK_EFFORTS: readonly BackendEffort[] = [
  { id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }, { id: 'xhigh', name: 'XHigh' }, { id: 'max', name: 'Max' },
]

export interface BackendPanelProps {
  readonly draft: BackendChoice
  readonly savedCommand?: string | undefined
  readonly info: BackendInfo | undefined
  readonly saving: boolean
  readonly onDraft: (next: BackendChoice) => void
  readonly onSave: (next: BackendChoice) => void
}

export function BackendPanel({ draft, savedCommand, info, saving, onDraft, onSave }: BackendPanelProps): ReactNode {
  const { model } = useStudyText()
  const [catalog, setCatalog] = useState<BackendModelCatalog | null>(null)
  const [loadingModels, setLoadingModels] = useState(false)
  const [manualModel, setManualModel] = useState(false)
  const [draftArgs, setDraftArgs] = useState((draft.args ?? []).join('\n'))

  useEffect(() => { setDraftArgs((draft.args ?? []).join('\n')) }, [draft.id, draft.args])

  useEffect(() => {
    if (draft.id === 'dsh' || draft.id === 'custom') {
      setCatalog({ models: [], defaultEfforts: FALLBACK_EFFORTS })
      setLoadingModels(false)
      setManualModel(false)
      return
    }
    let alive = true
    setLoadingModels(true)
    setCatalog(null)
    setManualModel(false)
    const qs = new URLSearchParams({ id: draft.id, ...(draft.command?.trim() ? { command: draft.command.trim() } : {}) })
    void request<BackendModelCatalog>(`/backend/models?${qs.toString()}`, { patience: 10_000 }, 'study')
      .then((res) => {
        if (!alive) return
        const models = Array.isArray(res.models) ? res.models : []
        const defaultEfforts = Array.isArray(res.defaultEfforts) ? res.defaultEfforts : FALLBACK_EFFORTS
        setCatalog({ models, defaultEfforts })
        if (draft.model && models.length > 0 && !models.some((m) => m.id === draft.model)) setManualModel(true)
      }, () => {
        if (alive) setCatalog({ models: [], defaultEfforts: FALLBACK_EFFORTS })
      })
      .finally(() => { if (alive) setLoadingModels(false) })
    return () => { alive = false }
  }, [draft.id, draft.command])

  const discovered = catalog?.models ?? []
  const selectedModelInfo = draft.model ? discovered.find((item) => item.id === draft.model) : undefined
  const activeEfforts: readonly BackendEffort[] = useMemo(() => {
    if (!info?.supportsEffort) return []
    if (selectedModelInfo) return selectedModelInfo.efforts
    return catalog?.defaultEfforts ?? FALLBACK_EFFORTS
  }, [catalog, info?.supportsEffort, selectedModelInfo])

  const modelGroups = useMemo<SelectGroup[]>(() => {
    if (discovered.length === 0) return []
    const top: SelectOption[] = [{ value: '', label: model.backendModelDefault }]
    const grouped = new Map<string, SelectOption[]>()
    for (const item of discovered) {
      const key = item.group ?? ''
      const list = grouped.get(key) ?? []
      list.push({ value: item.id, label: item.name, ...(item.name !== item.id ? { hint: item.id } : {}) })
      grouped.set(key, list)
    }
    const groups: SelectGroup[] = [{ label: '', options: top }]
    for (const [label, options] of grouped) groups.push({ label, options })
    groups.push({ label: '', options: [{ value: MANUAL_SENTINEL, label: model.backendModelManual }] })
    return groups
  }, [discovered, model])

  const effortOptions = useMemo<SelectOption[]>(() => [
    { value: '', label: model.backendEffortDefault },
    ...activeEfforts.map(({ id, name }) => ({ value: id, label: name })),
  ], [activeEfforts, model])

  const canAutoSave = draft.id !== 'custom' && info?.available === true
  const selectValue = manualModel ? MANUAL_SENTINEL : (draft.model ?? '')
  const showManualInput = manualModel || discovered.length === 0

  const commit = (next: BackendChoice): void => {
    const args = next.id === 'custom' ? draftArgs.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : undefined
    onSave({ ...next, ...(args && args.length > 0 ? { args } : {}) })
  }

  const commandField = (
    <div className="dt2-set-row">
      <div className="dt2-set-row-label"><span>{draft.id === 'custom' ? model.backendCommandRequired : model.backendCommand}</span></div>
      <input
        type="text"
        className="dt2-input"
        data-dt2-input="backend-command"
        value={draft.command ?? ''}
        placeholder={model.backendCommandPlaceholder(info?.command ?? '')}
        disabled={saving}
        onChange={(event) => onDraft({ ...draft, command: event.target.value || undefined })}
      />
    </div>
  )

  return (
    <div className="dt2-set-group">
      {loadingModels && <p className="dt2-set-note">{model.backendModelLoading}</p>}

      {discovered.length > 0 && (
        <div className="dt2-set-row">
          <div className="dt2-set-row-label"><span>{model.backendModel}</span></div>
          <SelectMenu
            value={selectValue}
            groups={modelGroups}
            ariaLabel={model.backendModel}
            dataInput="backend-model-select"
            disabled={saving}
            onChange={(value) => {
              if (value === MANUAL_SENTINEL) {
                setManualModel(true)
                return
              }
              setManualModel(false)
              const picked = discovered.find((item) => item.id === value)
              const nextEfforts = picked ? picked.efforts : (catalog?.defaultEfforts ?? [])
              const keepEffort = draft.effort && nextEfforts.some((e) => e.id === draft.effort) ? draft.effort : undefined
              const next: BackendChoice = { ...draft, model: value || undefined, effort: keepEffort }
              onDraft(next)
              if (canAutoSave) commit(next)
            }}
          />
        </div>
      )}

      {showManualInput && !loadingModels && (
        <div className="dt2-set-row">
          <div className="dt2-set-row-label"><span>{model.backendModel}</span></div>
          <input
            type="text"
            className="dt2-input"
            data-dt2-input="backend-model"
            value={draft.model ?? ''}
            placeholder={model.backendModelPlaceholder}
            disabled={saving}
            onChange={(event) => onDraft({ ...draft, model: event.target.value || undefined })}
          />
        </div>
      )}

      {activeEfforts.length > 0 ? (
        <div className="dt2-set-row">
          <div className="dt2-set-row-label"><span>{model.backendEffort}</span></div>
          <SelectMenu
            value={draft.effort ?? ''}
            options={effortOptions}
            ariaLabel={model.backendEffort}
            dataInput="backend-effort"
            disabled={saving}
            onChange={(value) => {
              const next: BackendChoice = { ...draft, effort: value || undefined }
              onDraft(next)
              if (canAutoSave && !manualModel) commit(next)
            }}
          />
        </div>
      ) : selectedModelInfo && info?.supportsEffort ? (
        <p className="dt2-set-note">{model.backendEffortBaked}</p>
      ) : null}

      {draft.id === 'custom' ? (
        <>
          {commandField}
          <div className="dt2-set-row">
            <div className="dt2-set-row-label"><span>{model.backendArgs}</span></div>
            <textarea
              className="dt2-input"
              rows={3}
              data-dt2-input="backend-args"
              value={draftArgs}
              placeholder={model.backendArgsPlaceholder}
              disabled={saving}
              onChange={(event) => setDraftArgs(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="dt2-btn dt2-btn-accent"
            style={{ alignSelf: 'flex-start' }}
            data-dt2-action="save-backend"
            disabled={saving || !draft.command?.trim()}
            onClick={() => commit(draft)}
          >
            {model.backendSave}
          </button>
        </>
      ) : (
        <>
          {(showManualInput || !info?.available) && (
            <button
              type="button"
              className="dt2-btn dt2-btn-accent"
              style={{ alignSelf: 'flex-start' }}
              data-dt2-action="save-backend"
              disabled={saving}
              onClick={() => commit(draft)}
            >
              {model.backendSave}
            </button>
          )}
          <Collapsible title={model.backendAdvanced} defaultOpen={!info?.available || Boolean(draft.command)}>
            {commandField}
            {((draft.command?.trim() ?? '') !== (savedCommand?.trim() ?? '') || !info?.available) && (
              <button
                type="button"
                className="dt2-btn"
                style={{ alignSelf: 'flex-start', marginTop: 8 }}
                data-dt2-action="save-backend-path"
                disabled={saving}
                onClick={() => commit(draft)}
              >
                {model.backendSavePath}
              </button>
            )}
          </Collapsible>
        </>
      )}
    </div>
  )
}
