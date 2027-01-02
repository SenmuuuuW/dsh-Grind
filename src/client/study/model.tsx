/** 主页右上角的「模型」：与「语音」弹窗共用 580px 托盘 + 自定义 SelectMenu 规范（零原生 select）。 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { BackendChoice, BackendChoices, BackendId } from '../../model/backend.js'
import type { Effort, ModelChoice, ModelChoices, ModelPick, OwnModel } from '../../model/own-model.js'
import { ApiError, post, request } from '../request.js'
import { Icon } from '../ui/icons.js'
import { SelectMenu } from '../ui/select-menu.js'
import type { SelectGroup, SelectOption } from '../ui/select-menu.js'
import { forgetSpare } from './state.js'
import { useStudyText } from './text.js'

const PATIENCE_MS = 15_000
const DEFAULT_BACKEND: BackendChoice = { id: 'dsh' }
const EXTERNAL_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
const BACKEND_LABELS: Readonly<Record<BackendId, string>> = {
  dsh: 'DSH', 'claude-code': 'Claude Code CLI', codex: 'Codex CLI', antigravity: 'Antigravity CLI', opencode: 'OpenCode CLI', custom: 'Custom CLI',
}
const backendDisplayName = (choice: BackendChoice): string => {
  const base = choice.id === 'custom' && choice.command ? choice.command.split(/[\\/]/).pop() || BACKEND_LABELS.custom : BACKEND_LABELS[choice.id]
  return choice.model ? `${base} · ${choice.model}` : base
}
const keyOf = ({ provider, model }: ModelPick): string => JSON.stringify([provider, model])

function EffortRow({ name, label, value, efforts, other, gone, disabled, onPick }: {
  readonly name: string; readonly label: string; readonly value: string; readonly efforts: readonly Effort[]; readonly other: string; readonly gone: string
  readonly disabled: boolean; readonly onPick: (effort: string | undefined) => void
}): ReactNode {
  const options = useMemo<SelectOption[]>(() => [
    { value: '', label: other },
    ...(value !== '' && !efforts.some(({ id }) => id === value) ? [{ value, label: gone, disabled: true }] : []),
    ...efforts.map(({ id, name: called }) => ({ value: id, label: called })),
  ], [efforts, gone, other, value])
  return (
    <div className="dt2-set-row">
      <div className="dt2-set-row-label"><span>{label}</span></div>
      <SelectMenu value={value} options={options} ariaLabel={label} dataInput={name} disabled={disabled} onChange={(next) => onPick(next || undefined)} />
    </div>
  )
}

export function ModelButton(): ReactNode {
  const copy = useStudyText()
  const { model } = copy
  const [open, setOpen] = useState(false)
  const [own, setOwn] = useState<OwnModel | null>(null)
  const [choices, setChoices] = useState<ModelChoices | null>(null)
  const [backend, setBackend] = useState<BackendChoice>(DEFAULT_BACKEND)
  const [backendChoices, setBackendChoices] = useState<BackendChoices | null>(null)
  const [draftBackend, setDraftBackend] = useState<BackendChoice>(DEFAULT_BACKEND)
  const [draftArgs, setDraftArgs] = useState('')
  const [now, setNow] = useState<'loading' | 'unread' | 'idle' | 'saving' | 'saved' | 'gone' | 'failed'>('loading')
  const box = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    let here = true
    void request<{ own: OwnModel | null }>('/model', undefined, 'study').then((next) => { if (here) setOwn(next.own) }, () => {})
    void request<{ current?: BackendChoice }>('/backend', undefined, 'study').then((next) => {
      if (!here || !next.current) return
      setBackend(next.current)
      setDraftBackend(next.current)
      setDraftArgs((next.current.args ?? []).join('\n'))
    }, () => {})
    return () => { here = false }
  }, [])

  const look = async (): Promise<void> => {
    setNow('loading')
    try {
      const [next, nextBackends] = await Promise.all([
        request<ModelChoices>('/model/choices', { patience: PATIENCE_MS }, 'study'),
        request<BackendChoices>('/backend/choices', { patience: PATIENCE_MS }, 'study').catch(() => null),
      ])
      setChoices(next)
      setOwn(next.own)
      const validBackends = nextBackends && nextBackends.current && Array.isArray(nextBackends.backends) ? nextBackends : null
      if (validBackends) {
        setBackendChoices(validBackends)
        setBackend(validBackends.current)
        setDraftBackend(validBackends.current)
        setDraftArgs((validBackends.current.args ?? []).join('\n'))
      }
      const activeBackend = validBackends?.backends.find(({ id }) => id === validBackends.current.id)
      const backendBroken = validBackends !== null && validBackends.current.id !== 'dsh' && activeBackend?.available === false
      const usingDsh = !validBackends || validBackends.current.id === 'dsh'
      setNow(backendBroken || (usingDsh && next.gone) ? 'gone' : 'idle')
    } catch { setNow('unread') }
  }
  useEffect(() => { if (open) { box.current?.showModal?.(); void look() } }, [open])

  const save = async (next: ModelChoice | null): Promise<void> => {
    setNow('saving')
    try {
      const saved = await post<{ own: OwnModel | null }>('/model', { own: next }, 'study')
      forgetSpare(); setOwn(saved.own); setNow('saved')
    } catch (error) { setNow(error instanceof ApiError && error.code === 'model-gone' ? 'gone' : 'failed') }
  }

  const saveBackend = async (next: BackendChoice): Promise<void> => {
    setNow('saving')
    try {
      const clean: BackendChoice = {
        id: next.id,
        ...(next.command?.trim() ? { command: next.command.trim() } : {}),
        ...(next.model?.trim() ? { model: next.model.trim() } : {}),
        ...(next.effort?.trim() ? { effort: next.effort.trim() } : {}),
        ...(next.id === 'custom' && next.args && next.args.length > 0 ? { args: next.args } : {}),
      }
      const saved = await post<{ current: BackendChoice }>('/backend', { backend: clean }, 'study')
      forgetSpare()
      setBackend(saved.current)
      setDraftBackend(saved.current)
      setDraftArgs((saved.current.args ?? []).join('\n'))
      setNow('saved')
    } catch (error) {
      setNow(error instanceof ApiError && error.code === 'backend-unavailable' ? 'gone' : 'failed')
    }
  }

  const at = own ? keyOf(own) : ''
  const picked = own && choices?.groups.find(({ id }) => id === own.provider)?.models.find(({ id }) => id === own.model)
  const efforts = picked?.efforts ?? []
  const { reasoningEffort, answerEffort } = own ?? {}
  const think = (next: Pick<ModelChoice, 'reasoningEffort' | 'answerEffort'>): void => {
    if (!own) return
    const kept = Object.entries({ reasoningEffort, answerEffort, ...next }).filter(([, one]) => efforts.some(({ id }) => id === one))
    void save({ provider: own.provider, model: own.model, ...Object.fromEntries(kept) })
  }

  const backendOptions = useMemo<SelectOption[]>(() => {
    if (!backendChoices) return []
    return backendChoices.backends.map((item) => ({
      value: item.id,
      label: item.id === 'dsh' ? model.backendDsh : item.name,
      hint: item.id === 'dsh' ? undefined : item.available ? model.backendReady(item.version) : model.backendMissing,
    }))
  }, [backendChoices, model])

  const externalEffortOptions = useMemo<SelectOption[]>(() => [
    { value: '', label: model.backendEffortDefault },
    ...EXTERNAL_EFFORTS.map((level) => ({ value: level, label: level })),
  ], [model])

  const modelGroups = useMemo<SelectGroup[]>(() => {
    if (!choices) return []
    return [
      {
        label: '',
        options: [
          { value: '', label: model.followNow(choices.dsh?.name) },
          ...(own && !picked ? [{ value: at, label: model.missing(own.name), disabled: true }] : []),
        ],
      },
      ...choices.groups.map((group) => ({
        label: group.name,
        options: group.models.map(({ id, name }) => ({ value: keyOf({ provider: group.id, model: id }), label: name })),
      })),
    ]
  }, [at, choices, model, own, picked])

  const isExternal = draftBackend.id !== 'dsh'
  const selectedBackendInfo = backendChoices?.backends.find(({ id }) => id === draftBackend.id)
  const buttonName = backend.id !== 'dsh' ? backendDisplayName(backend) : own?.name

  return (
    <>
      <button type="button" className="dt2-btn dt2-btn-quiet dt2-model-open" data-dt2-action="model" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="spark" size={16} />
        <span title={buttonName}>{buttonName ? model.using(buttonName) : model.follow}</span>
      </button>
      {open && (
        <dialog ref={box} className="dt2-set-dialog" aria-labelledby="dt2-model-title" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === box.current) box.current.close() }}>
          <div className="dt2-set-scroll">
            <div className="dt2-set-body dt2-model">
              <header className="dt2-set-head">
                <h2 id="dt2-model-title">{model.title}</h2>
                <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action="close-model" aria-label={copy.about.close} title={copy.about.close} onClick={() => box.current?.close()}><Icon name="close" /></button>
              </header>

              {choices && now !== 'loading' && now !== 'unread' && (
                <>
                  {backendOptions.length > 1 && (
                    <div className="dt2-tray">
                      <div className="dt2-tray-in">
                        <span className="dt2-set-note">{model.backend}</span>
                        <SelectMenu
                          value={draftBackend.id}
                          options={backendOptions}
                          ariaLabel={model.backend}
                          dataInput="backend"
                          disabled={now === 'saving'}
                          onChange={(value) => {
                            const id = value as BackendId
                            const next: BackendChoice = id === backend.id ? backend : { id }
                            setDraftBackend(next)
                            setDraftArgs((next.args ?? []).join('\n'))
                            const info = backendChoices?.backends.find((item) => item.id === id)
                            if (id === 'dsh' || info?.available) void saveBackend(next)
                            else setNow('idle')
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {!isExternal ? (
                    <>
                      <div className="dt2-tray">
                        <div className="dt2-tray-in">
                          <span className="dt2-set-note">{model.which}</span>
                          <SelectMenu
                            value={at}
                            groups={modelGroups}
                            ariaLabel={model.which}
                            dataInput="model"
                            disabled={now === 'saving'}
                            onChange={(value) => {
                              const [provider, id] = value === '' ? [] : JSON.parse(value) as [string, string]
                              void save(provider !== undefined && id !== undefined ? { provider, model: id } : null)
                            }}
                          />
                        </div>
                      </div>

                      {own && efforts.length > 0 ? (
                        <div className="dt2-set-group">
                          <EffortRow name="effort" label={model.effort} value={reasoningEffort ?? ''} efforts={efforts} other={model.effortDefault} gone={model.missing(own.effortName ?? reasoningEffort ?? '')} disabled={now === 'saving'} onPick={(effort) => think({ reasoningEffort: effort })} />
                          <EffortRow name="answer-effort" label={model.answers} value={answerEffort ?? ''} efforts={efforts} other={model.answersSame} gone={model.missing(own.answerName ?? answerEffort ?? '')} disabled={now === 'saving'} onPick={(effort) => think({ answerEffort: effort })} />
                          <p className="dt2-set-note">{model.answersNote}</p>
                        </div>
                      ) : !own && <p className="dt2-set-note">{model.apart}</p>}
                    </>
                  ) : (
                    <div className="dt2-set-group">
                      <div className="dt2-set-row">
                        <div className="dt2-set-row-label"><span>{model.backendModel}</span></div>
                        <input
                          type="text"
                          className="dt2-input"
                          data-dt2-input="backend-model"
                          value={draftBackend.model ?? ''}
                          placeholder={model.backendModelPlaceholder}
                          disabled={now === 'saving'}
                          onChange={(event) => setDraftBackend({ ...draftBackend, model: event.target.value || undefined })}
                        />
                      </div>
                      {selectedBackendInfo?.supportsEffort && (
                        <div className="dt2-set-row">
                          <div className="dt2-set-row-label"><span>{model.backendEffort}</span></div>
                          <SelectMenu
                            value={draftBackend.effort ?? ''}
                            options={externalEffortOptions}
                            ariaLabel={model.backendEffort}
                            dataInput="backend-effort"
                            disabled={now === 'saving'}
                            onChange={(value) => setDraftBackend({ ...draftBackend, effort: value || undefined })}
                          />
                        </div>
                      )}
                      <div className="dt2-set-row">
                        <div className="dt2-set-row-label"><span>{draftBackend.id === 'custom' ? model.backendCommandRequired : model.backendCommand}</span></div>
                        <input
                          type="text"
                          className="dt2-input"
                          data-dt2-input="backend-command"
                          value={draftBackend.command ?? ''}
                          placeholder={model.backendCommandPlaceholder(selectedBackendInfo?.command ?? '')}
                          disabled={now === 'saving'}
                          onChange={(event) => setDraftBackend({ ...draftBackend, command: event.target.value || undefined })}
                        />
                      </div>
                      {draftBackend.id === 'custom' && (
                        <div className="dt2-set-row">
                          <div className="dt2-set-row-label"><span>{model.backendArgs}</span></div>
                          <textarea
                            className="dt2-input"
                            rows={3}
                            data-dt2-input="backend-args"
                            value={draftArgs}
                            placeholder={model.backendArgsPlaceholder}
                            disabled={now === 'saving'}
                            onChange={(event) => setDraftArgs(event.target.value)}
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        className="dt2-btn dt2-btn-accent"
                        style={{ alignSelf: 'flex-start' }}
                        data-dt2-action="save-backend"
                        disabled={now === 'saving' || (draftBackend.id === 'custom' && !draftBackend.command?.trim())}
                        onClick={() => {
                          const args = draftBackend.id === 'custom' ? draftArgs.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : undefined
                          void saveBackend({ ...draftBackend, ...(args && args.length > 0 ? { args } : {}) })
                        }}
                      >
                        {model.backendSave}
                      </button>
                    </div>
                  )}
                </>
              )}

              {model.says[now] && (
                <p className={now === 'gone' || now === 'failed' || now === 'unread' ? 'dt2-tts-err' : now === 'saved' ? 'dt2-tts-notice' : 'dt2-set-note'} role="status">{model.says[now]}</p>
              )}
              {now === 'unread' && <button type="button" className="dt2-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { void look() }}>{copy.retry}</button>}

              <section className="dt2-set-sec">
                <p className="dt2-set-note">{isExternal ? model.backendNote : own ? model.note : model.noteFollow}</p>
              </section>
            </div>
          </div>
        </dialog>
      )}
    </>
  )
}
