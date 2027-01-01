/** 学习者自己接的配音服务：有哪几家，每家有哪些声音，试听、选用、改、删。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import type { OpenAiTtsEndpointView } from '../../model/tts-types.js'
import { kindOf } from '../../model/voices/kinds.js'
import { setBoardPrefs, useBoardPrefs } from '../lecture/prefs.js'
import { Icon } from '../ui/icons.js'
import { useLocale } from '../text.js'
import { TtsApiError, deleteOpenAiEndpoint, saveOpenAiEndpoint } from './api.js'
import type { OpenAiEndpointDraft } from './api.js'
import type { SamplePlayerHandle } from './gptsovits-tab.js'
import { ServiceForm } from './service-form.js'
import { applyRawTtsState, useTtsState } from './store.js'
import { ttsErrorText, useTtsText } from './text.js'

export function ServicesTab({ player }: { readonly player: SamplePlayerHandle }): ReactNode {
  const copy = useTtsText()
  const mine = copy.services
  const locale = useLocale()
  const tts = useTtsState()
  const { voice: activeVoice } = useBoardPrefs()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  /** 正在填哪一家：`new` 是新加的，不然是已经接好的那家的编号。 */
  const [editing, setEditing] = useState<string | null>(null)

  const run = async (work: () => Promise<void>): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    try { await work() } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally { setBusy(false) }
  }
  const save = (draft: OpenAiEndpointDraft): Promise<void> => run(async () => {
    applyRawTtsState(await saveOpenAiEndpoint(draft))
    setEditing(null)
    setNotice(mine.saved)
  })
  const remove = (id: string): Promise<void> => run(async () => {
    applyRawTtsState(await deleteOpenAiEndpoint(id))
    if (activeVoice.startsWith(`openai:${id}:`)) setBoardPrefs({ voice: '' })
  })
  const open = (id: string | null): void => { player.stop(); setEditing(id); setErr(null); setNotice(null) }

  const voices = (ep: OpenAiTtsEndpointView): ReactNode => (
    <ul className="dt2-tts-list">
      {ep.voices.map((one) => {
        const choice = `openai:${ep.id}:${one.id}`
        const active = activeVoice === choice
        const trying = player.playingId === choice
        return (
          <li key={one.id} className="dt2-tts-item" data-active={active}>
            <div className="dt2-tts-item-info"><b>{one.name}</b>{one.voice !== one.name && <small>{one.voice}{one.model ? ` · ${one.model}` : ''}</small>}</div>
            <div className="dt2-tts-actions">
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={trying ? copy.stopTrying : copy.tryVoice} onClick={() => player.play(choice)}><Icon name={trying ? 'pause' : 'play'} size={14} /></button>
              <button type="button" className="dt2-btn dt2-btn-quiet" disabled={active} onClick={() => setBoardPrefs({ voice: choice })}>{active ? copy.using : copy.useVoice}</button>
            </div>
          </li>
        )
      })}
    </ul>
  )

  return (
    <>
      <div className="dt2-set-sec-head">
        <h3>{copy.tabs.openai}</h3>
        {editing === null && (
          <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-tts="add-service" disabled={busy} onClick={() => open('new')}>
            <Icon name="plus" size={14} />{mine.add}
          </button>
        )}
      </div>
      {editing === null && tts.openai.length === 0 && <p className="dt2-set-note">{mine.intro}</p>}
      {notice && <p className="dt2-tts-notice" role="status">{notice}</p>}
      {err && <p className="dt2-tts-err" role="alert">{err}</p>}
      {editing === 'new' && <ServiceForm busy={busy} onSave={(draft) => { void save(draft) }} onCancel={() => open(null)} />}
      {tts.openai.map((ep) => {
        const kind = kindOf(ep.kind)
        const title = kind?.name[locale === 'zh' ? 'zh' : 'en']
        return (
          <section key={ep.id} className="dt2-set-sec">
            <div className="dt2-set-sec-head">
              <div><h3>{ep.name}</h3><p className="dt2-set-note">{[title === ep.name ? undefined : title, ep.model].filter(Boolean).join(' · ')}</p></div>
              <div className="dt2-tts-actions">
                <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.edit} title={copy.edit} disabled={busy} onClick={() => open(ep.id)}><Icon name="edit" size={14} /></button>
                <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.delete} title={copy.delete} disabled={busy} onClick={() => { void remove(ep.id) }}><Icon name="trash" size={14} /></button>
              </div>
            </div>
            {editing === ep.id ? <ServiceForm saved={ep} busy={busy} onSave={(draft) => { void save(draft) }} onCancel={() => open(null)} /> : voices(ep)}
          </section>
        )
      })}
    </>
  )
}
