/** 白板内选声控件：使用统一的自定义 SelectMenu（零原生 select），按来源分组快速切换、试听，或打开完整语音设置。 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'

import type { Locale } from '../../../model/lecture/types.js'
import { CLOUD_VOICES } from '../../../model/lecture/timing.js'
import { inferVoiceVersion } from '../../../model/tts-types.js'
import { launchVoiceFixSession } from '../../tts/dialog.js'
import { useSamplePlayer } from '../../tts/sample.js'
import { openVoiceSettings, refreshTtsState, useTtsState } from '../../tts/store.js'
import { Icon } from '../../ui/icons.js'
import { SelectMenu } from '../../ui/select-menu.js'
import type { SelectGroup } from '../../ui/select-menu.js'
import { setBoardPrefs, useBoardPrefs } from '../prefs.js'
import { useText } from '../text.js'
import { listSapiVoices, listVoices } from '../voice.js'

/** `ownOnly`：只列电脑自带的，存成文件的课用。 */
export function VoicePick({ locale, ownOnly = false }: { readonly locale: Locale; readonly ownOnly?: boolean }): ReactNode {
  const copy = useText()
  const { voice } = useBoardPrefs()
  const tts = useTtsState()
  const [own, setOwn] = useState<readonly { readonly name: string; readonly good: boolean }[]>([])
  const [sapi, setSapi] = useState<readonly { readonly name: string; readonly culture: string }[]>([])
  const sample = useSamplePlayer(locale)
  const trying = sample.playingId !== null

  useEffect(() => {
    let live = true
    void listVoices(locale).then((list) => { if (live) setOwn(list) })
    if (!ownOnly) {
      void listSapiVoices(locale).then((list) => { if (live) setSapi(list) })
    } else {
      setSapi([])
    }
    if (!ownOnly) void refreshTtsState()
    return () => { live = false }
  }, [locale, ownOnly])

  const ready = tts.loaded ? tts.deepseekReady : null
  const gsVoices = tts.gptsovits?.voices ?? []
  const openAiGroups = tts.openai.filter((ep) => ep.voices.length > 0)
  const cloud = voice.startsWith('deepseek:')
  const isSapi = voice.startsWith('sapi:')
  const isGs = voice.startsWith('gptsovits:')
  const isOpenAi = voice.startsWith('openai:')

  const groups = useMemo<SelectGroup[]>(() => {
    const out: SelectGroup[] = [
      {
        label: copy.ownVoices,
        options: [
          { value: '', label: copy.autoVoice },
          ...own.map(({ name, good }) => ({ value: `system:${name}`, label: good ? `${name} · ${copy.goodVoice}` : name })),
        ],
      },
    ]
    if (!ownOnly && sapi.length > 0) {
      out.push({
        label: copy.sapiVoices,
        options: sapi.map(({ name }) => ({ value: `sapi:${name}`, label: name })),
      })
    }
    if (!ownOnly && gsVoices.length > 0) {
      out.push({
        label: copy.gptsovitsVoices,
        options: gsVoices.map((v) => ({ value: `gptsovits:${v.id}`, label: v.name, hint: inferVoiceVersion(v, tts.gptsovits?.version) })),
      })
    }
    if (!ownOnly) {
      for (const ep of openAiGroups) {
        out.push({
          label: ep.name,
          options: ep.voices.map((v) => ({ value: `openai:${ep.id}:${v.id}`, label: v.name })),
        })
      }
      out.push({
        label: ready === false ? copy.cloudLocked : copy.cloudVoices,
        options: CLOUD_VOICES.map((id) => ({ value: `deepseek:${id}`, label: copy.cloudNames[id], disabled: ready === false })),
      })
    }
    return out
  }, [copy, gsVoices, openAiGroups, own, ownOnly, ready, sapi])

  const hint = ready === false && cloud
    ? copy.voiceTrouble('no-account', copy.deepseekVoice, true)
    : isSapi
      ? copy.sapiHint
    : isGs
      ? copy.gptsovitsHint
      : isOpenAi
        ? copy.openaiHint
        : cloud
          ? copy.cloudHint
          : copy.ownHint

  return (
    <div className="dt2-wb-pop-row" data-dt2-voices="">
      <span>{copy.speaker}</span>
      <div className="dt2-wb-voice">
        <SelectMenu
          compact
          value={voice}
          groups={groups}
          ariaLabel={copy.speaker}
          onChange={(value) => { sample.clear(); setBoardPrefs({ voice: value }) }}
        />
        <button type="button" className="dt2-btn dt2-btn-icon" data-dt2-wb-act="try-voice" aria-pressed={trying} aria-label={trying ? copy.stopTrying : copy.tryVoice} title={trying ? copy.stopTrying : copy.tryVoice} onClick={() => { if (trying) sample.stop(); else sample.play(voice) }}><Icon name={trying ? 'pause' : 'play'} size={16} /></button>
        {!ownOnly && (
          <button type="button" className="dt2-btn dt2-btn-icon" data-dt2-wb-act="manage-voices" aria-label={copy.manageVoices} title={copy.manageVoices} onClick={() => { sample.stop(); openVoiceSettings(isOpenAi ? 'openai' : isGs ? 'gptsovits' : undefined) }}>
            <Icon name="tune" size={16} />
          </button>
        )}
      </div>
      {sample.error ? (
        <div className="dt2-tts-err dt2-tts-err-row" role="alert">
          <span>{sample.error}</span>
          {!ownOnly && isGs && (
            <button
              type="button"
              className="dt2-btn dt2-btn-accent"
              data-dt2-wb-act="fix-voice"
              onClick={() => {
                void launchVoiceFixSession(locale, sample.error!, voice).then((ok) => { if (!ok) openVoiceSettings('gptsovits') })
              }}
            >
              <Icon name="spark" size={14} />{copy.fixVoiceByDsh}
            </button>
          )}
        </div>
      ) : sample.status ? <small role="status">{sample.status}</small> : <small>{hint}</small>}
    </div>
  )
}
