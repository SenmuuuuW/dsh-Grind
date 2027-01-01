/** 接一家配音服务：选哪家，填 Key，勾声音。地址、型号、格式都替学习者填好，想改再展开。 */
import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'

import type { OpenAiAudioFormat, OpenAiTtsEndpointView } from '../../model/tts-types.js'
import type { VoiceField, VoiceKind, VoiceRow, Words } from '../../model/voices/kind.js'
import { VOICE_KINDS, kindOf } from '../../model/voices/kinds.js'
import { Icon } from '../ui/icons.js'
import { Collapsible, SelectMenu } from '../ui/select-menu.js'
import { useLocale } from '../text.js'
import { TtsApiError, fetchServiceVoices } from './api.js'
import type { OpenAiEndpointDraft } from './api.js'
import { ttsErrorText, useTtsText } from './text.js'

interface Row { readonly id?: string | undefined; readonly name: string; readonly voice: string; readonly model: string }
const OTHER = '\u0000other'
const EMPTY: Row = { name: '', voice: '', model: '' }
const GROUPS = ['cn', 'abroad', 'home', 'any'] as const

/** 现成的声音里，这家存过哪些；剩下的是学习者自己加的。 */
function sorted(kind: VoiceKind, saved: OpenAiTtsEndpointView | undefined): { readonly on: ReadonlySet<string>; readonly rows: Row[]; readonly ids: ReadonlyMap<string, string> } {
  const known = new Set(kind.voices.map(({ voice }) => voice))
  if (!saved) return { on: known, rows: kind.voices.length > 0 ? [] : [EMPTY], ids: new Map() }
  const rows = saved.voices.filter(({ voice }) => !known.has(voice)).map((one) => ({ id: one.id, name: one.name, voice: one.voice, model: one.model ?? '' }))
  const mine = saved.voices.filter(({ voice }) => known.has(voice))
  return { on: new Set(mine.map(({ voice }) => voice)), rows: rows.length > 0 || mine.length > 0 ? rows : [EMPTY], ids: new Map(mine.map(({ voice, id }) => [voice, id])) }
}

export function ServiceForm({ saved, busy, onSave, onCancel }: {
  readonly saved?: OpenAiTtsEndpointView | undefined
  readonly busy: boolean
  readonly onSave: (draft: OpenAiEndpointDraft) => void
  readonly onCancel: () => void
}): ReactNode {
  const copy = useTtsText()
  const mine = copy.services
  const locale = useLocale()
  const say = (words: Words): string => words[locale === 'zh' ? 'zh' : 'en']

  const [kind, setKind] = useState<VoiceKind | undefined>(saved ? kindOf(saved.kind) : undefined)
  const [name, setName] = useState(saved?.name ?? '')
  const [base, setBase] = useState(saved?.baseUrl ?? '')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(saved?.model ?? '')
  const [format, setFormat] = useState<OpenAiAudioFormat>(saved?.responseFormat ?? 'wav')
  const [extra, setExtra] = useState<Readonly<Record<string, string>>>(saved?.extra ?? {})
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => (kind ? sorted(kind, saved).on : new Set()))
  const [rows, setRows] = useState<readonly Row[]>(() => (kind ? sorted(kind, saved).rows : []))
  const [err, setErr] = useState<string | null>(null)
  /** 从这家取回来的全部声音。`null` 是还没取。 */
  const [found, setFound] = useState<readonly VoiceRow[] | null>(null)
  const [asking, setAsking] = useState(false)

  const groups = useMemo(() => GROUPS.map((where) => ({
    label: mine.where[where], options: VOICE_KINDS.filter((one) => one.where === where).map((one) => ({ value: one.id, label: say(one.name) })),
  })).filter(({ options }) => options.length > 0), [mine, locale])

  const choose = (id: string): void => {
    const next = kindOf(id)
    if (!next || next.id === kind?.id) return
    const { on, rows: first } = sorted(next, undefined)
    setKind(next); setName(say(next.name)); setBase(next.base); setKey(''); setModel(next.models[0] ?? ''); setFormat(next.formats[0] ?? 'wav')
    setExtra(Object.fromEntries((next.fields ?? []).flatMap(({ id: field, start }) => (start === undefined ? [] : [[field, start]]))))
    setPicked(on); setRows(first); setErr(null); setFound(null)
  }

  /** 还差什么没填。都填了就回 `null`。 */
  const lacking = (now: VoiceKind): string | null => {
    const field = (now.fields ?? []).find((one) => !one.maybe && !extra[one.id]?.trim())
    if (now.key === 'need' && !key.trim() && !saved?.hasKey) return mine.needKey(now.keyName ?? 'API Key')
    return field ? mine.needField(say(field.name)) : base.trim() ? null : mine.needField(mine.base)
  }
  const service = (now: VoiceKind) => ({
    id: saved?.id, kind: now.id, baseUrl: base.trim(), ...(key.trim() ? { apiKey: key.trim() } : {}),
    extra: Object.fromEntries(Object.entries(extra).map(([id, value]) => [id, value.trim()])), model: model.trim(), responseFormat: format,
  })

  const fetchAll = async (now: VoiceKind): Promise<void> => {
    const lack = lacking(now)
    if (lack) { setErr(lack); return }
    setAsking(true); setErr(null)
    try { setFound(await fetchServiceVoices(service(now), locale === 'zh' ? 'zh' : 'en')) } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed') + (error instanceof Error && error.message && !(error.message in copy.errors) ? ` ${error.message}` : ''))
    } finally { setAsking(false) }
  }
  const add = (voice: string): void => {
    const one = found?.find((row) => row.voice === voice)
    if (!one || !kind) return
    if (kind.voices.some((ready) => ready.voice === voice)) setPicked((now) => new Set(now).add(voice))
    else setRows((now) => (now.some((row) => row.voice === voice) ? now : [...now.filter((row) => row.voice.trim()), { name: one.name, voice, model: '' }]))
  }

  const save = (): void => {
    if (!kind) return
    const own = rows.filter((row) => row.voice.trim())
    const ids = sorted(kind, saved).ids
    const voices = [
      ...kind.voices.filter(({ voice }) => picked.has(voice)).map((one) => ({ id: ids.get(one.voice), name: one.name, voice: one.voice, model: one.model })),
      ...own.map((row) => ({ id: row.id, name: row.name.trim() || row.voice.trim(), voice: row.voice.trim(), model: row.model.trim() || undefined })),
    ].slice(0, 64)
    const lack = lacking(kind) ?? (voices.length === 0 ? mine.needVoice : null)
    setErr(lack)
    if (!lack) onSave({ ...service(kind), name: name.trim() || say(kind.name), voices })
  }

  const field = (one: VoiceField): ReactNode => {
    const value = extra[one.id] ?? ''
    const set = (next: string): void => setExtra((now) => ({ ...now, [one.id]: next }))
    const title = <span>{say(one.name)}{one.maybe ? mine.maybe : ''}</span>
    if (one.pick) return <div key={one.id} className="dt2-tts-field">{title}<SelectMenu compact value={value} options={one.pick} ariaLabel={say(one.name)} onChange={set} /></div>
    return (
      <label key={one.id} className="dt2-tts-field">{title}
        {one.long
          ? <textarea className="dt2-input dt2-tts-code" rows={4} spellCheck={false} value={value} placeholder={one.hint} data-dt2-field={one.id} onChange={(e) => set(e.target.value)} />
          : <input className="dt2-input" value={value} placeholder={one.hint} data-dt2-field={one.id} onChange={(e) => set(e.target.value)} />}
      </label>
    )
  }

  const listed = Boolean(kind?.models.includes(model))
  const shown = kind?.where === 'home' || kind?.where === 'any' || kind?.ownBase === true
  const address = <label className="dt2-tts-field"><span>{mine.base}</span><input className="dt2-input" value={base} data-dt2-field="base" placeholder={mine.baseHint} onChange={(e) => setBase(e.target.value)} /></label>
  const change = (at: number, next: Partial<Row>): void => setRows((now) => now.map((row, i) => (i === at ? { ...row, ...next } : row)))

  return (
    <div className="dt2-tts-form" data-dt2-tts="service-form">
      <div className="dt2-tts-field">
        <span>{mine.which}</span>
        <SelectMenu value={kind?.id ?? ''} groups={groups} placeholder={mine.whichHint} ariaLabel={mine.which} searchPlaceholder={mine.search} dataAttr="service-kind" disabled={Boolean(saved)} onChange={choose} />
      </div>
      {kind && <>
        {kind.note && <p className="dt2-set-note">{say(kind.note)}</p>}
        {(kind.keyUrl || kind.voicesUrl || kind.docs) && (
          <p className="dt2-set-note dt2-tts-links">
            {kind.keyUrl && <a href={kind.keyUrl} target="_blank" rel="noopener noreferrer">{mine.getKey} ↗</a>}
            {kind.voicesUrl && <a href={kind.voicesUrl} target="_blank" rel="noopener noreferrer">{mine.allVoices} ↗</a>}
            {kind.docs && <a href={kind.docs} target="_blank" rel="noopener noreferrer">{mine.docs} ↗</a>}
          </p>
        )}
        {shown && address}
        {kind.key !== 'none' && (
          <label className="dt2-tts-field"><span>{kind.keyName ?? 'API Key'}{kind.key === 'maybe' ? mine.maybe : ''}</span>
            <input className="dt2-input" type="password" autoComplete="off" value={key} data-dt2-field="key" placeholder={saved?.hasKey ? mine.keyKept : ''} onChange={(e) => setKey(e.target.value)} />
          </label>
        )}
        {(kind.fields ?? []).some(({ long }) => !long) && <div className="dt2-tts-grid">{(kind.fields ?? []).filter(({ long }) => !long).map(field)}</div>}
        {(kind.fields ?? []).filter(({ long }) => long).map(field)}
        {kind.models.length > 0 && (
          <div className="dt2-tts-grid">
            <div className="dt2-tts-field"><span>{mine.model}</span>
              <SelectMenu compact value={listed ? model : OTHER} options={[...kind.models.map((id) => ({ value: id, label: id })), { value: OTHER, label: mine.otherModel }]} ariaLabel={mine.model} dataAttr="service-model" onChange={(next) => setModel(next === OTHER ? '' : next)} />
            </div>
            {!listed && <label className="dt2-tts-field"><span>{mine.modelId}</span><input className="dt2-input" value={model} maxLength={160} data-dt2-field="model" onChange={(e) => setModel(e.target.value)} /></label>}
          </div>
        )}
        <div className="dt2-tts-field">
          <span>{mine.voices}</span>
          {kind.voices.length > 0 && (
            <div className="dt2-tts-chips">
              {kind.voices.map((one) => (
                <button key={one.voice} type="button" className="dt2-chip" aria-pressed={picked.has(one.voice)} title={one.voice} onClick={() => setPicked((now) => { const next = new Set(now); if (!next.delete(one.voice)) next.add(one.voice); return next })}>{one.name}</button>
              ))}
            </div>
          )}
          {rows.map((row, at) => (
            <div key={at} className="dt2-tts-vrow">
              <input className="dt2-input" placeholder={mine.voiceName} aria-label={mine.voiceName} value={row.name} onChange={(e) => change(at, { name: e.target.value })} />
              <input className="dt2-input" placeholder={mine.voiceId} aria-label={mine.voiceId} value={row.voice} onChange={(e) => change(at, { voice: e.target.value })} />
              <input className="dt2-input" placeholder={mine.voiceModel} aria-label={mine.voiceModel} value={row.model} onChange={(e) => change(at, { model: e.target.value })} />
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.delete} onClick={() => setRows((now) => now.filter((_, i) => i !== at))}><Icon name="close" size={14} /></button>
            </div>
          ))}
          {found && <SelectMenu compact value="" options={found.map((one) => ({ value: one.voice, label: one.name, hint: [one.about, one.voice === one.name ? '' : one.voice].filter(Boolean).join(' · ') || undefined }))} placeholder={mine.pickOne(found.length)} ariaLabel={mine.allVoices} searchPlaceholder={mine.search} dataAttr="service-found" onChange={add} />}
          <div className="dt2-tts-actions">
            {(kind.lists || kind.id === 'openai-like') && <button type="button" className="dt2-btn" data-dt2-tts="fetch-voices" disabled={asking} onClick={() => { void fetchAll(kind) }}><Icon name="refresh" size={14} />{asking ? mine.fetching : mine.fetchAll}</button>}
            <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-tts="add-voice-row" onClick={() => setRows((now) => [...now, EMPTY])}><Icon name="plus" size={14} />{mine.addVoice}</button>
          </div>
        </div>
        <Collapsible title={mine.more}>
          <div className="dt2-tts-grid">
            <label className="dt2-tts-field"><span>{mine.label}</span><input className="dt2-input" value={name} maxLength={80} data-dt2-field="name" onChange={(e) => setName(e.target.value)} /></label>
            {kind.formats.length > 1 && <div className="dt2-tts-field"><span>{mine.format}</span><SelectMenu compact value={format} options={kind.formats.map((one) => ({ value: one, label: one.toUpperCase() }))} ariaLabel={mine.format} onChange={(next) => setFormat(next as OpenAiAudioFormat)} /></div>}
          </div>
          {!shown && address}
        </Collapsible>
      </>}
      {err && <p className="dt2-tts-err" role="alert">{err}</p>}
      <div className="dt2-tts-actions">
        {kind && <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-tts="save-service" disabled={busy} onClick={save}>{copy.save}</button>}
        <button type="button" className="dt2-btn dt2-btn-quiet" onClick={onCancel}>{copy.cancel}</button>
      </div>
    </div>
  )
}
