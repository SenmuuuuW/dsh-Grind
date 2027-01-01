/** 主页右上角的「模型」：与「语音」弹窗共用 580px 托盘 + 自定义 SelectMenu 规范（零原生 select）。 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { Effort, ModelChoice, ModelChoices, ModelPick, OwnModel } from '../../model/own-model.js'
import { ApiError, post, request } from '../request.js'
import { Icon } from '../ui/icons.js'
import { SelectMenu } from '../ui/select-menu.js'
import type { SelectGroup, SelectOption } from '../ui/select-menu.js'
import { forgetSpare } from './state.js'
import { useStudyText } from './text.js'

const PATIENCE_MS = 15_000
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
  const [now, setNow] = useState<'loading' | 'unread' | 'idle' | 'saving' | 'saved' | 'gone' | 'failed'>('loading')
  const box = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    let here = true
    void request<{ own: OwnModel | null }>('/model', undefined, 'study').then((next) => { if (here) setOwn(next.own) }, () => {})
    return () => { here = false }
  }, [])

  const look = async (): Promise<void> => {
    setNow('loading')
    try {
      const next = await request<ModelChoices>('/model/choices', { patience: PATIENCE_MS }, 'study')
      setChoices(next); setOwn(next.own); setNow(next.gone ? 'gone' : 'idle')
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

  const at = own ? keyOf(own) : ''
  const picked = own && choices?.groups.find(({ id }) => id === own.provider)?.models.find(({ id }) => id === own.model)
  const efforts = picked?.efforts ?? []
  const { reasoningEffort, answerEffort } = own ?? {}
  const think = (next: Pick<ModelChoice, 'reasoningEffort' | 'answerEffort'>): void => {
    if (!own) return
    const kept = Object.entries({ reasoningEffort, answerEffort, ...next }).filter(([, one]) => efforts.some(({ id }) => id === one))
    void save({ provider: own.provider, model: own.model, ...Object.fromEntries(kept) })
  }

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

  return (
    <>
      <button type="button" className="dt2-btn dt2-btn-quiet dt2-model-open" data-dt2-action="model" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="spark" size={16} />
        <span title={own?.name}>{own ? model.using(own.name) : model.follow}</span>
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
              )}

              {model.says[now] && (
                <p className={now === 'gone' || now === 'failed' || now === 'unread' ? 'dt2-tts-err' : now === 'saved' ? 'dt2-tts-notice' : 'dt2-set-note'} role="status">{model.says[now]}</p>
              )}
              {now === 'unread' && <button type="button" className="dt2-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { void look() }}>{copy.retry}</button>}

              <section className="dt2-set-sec">
                <p className="dt2-set-note">{own ? model.note : model.noteFollow}</p>
              </section>
            </div>
          </div>
        </dialog>
      )}
    </>
  )
}
