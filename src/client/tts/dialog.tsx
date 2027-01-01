/**
 * 统一的「上课用哪个声音」弹窗（580px 双层托盘 + 底线 Tab + 自定义 SelectMenu）及主页顶栏「语音：xxx」按钮。
 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { CLOUD_VOICES } from '../../model/lecture/timing.js'
import { inferVoiceVersion, parseVoiceChoice } from '../../model/tts-types.js'
import { setBoardPrefs, useBoardPrefs } from '../lecture/prefs.js'
import { useText as useLectureText } from '../lecture/text.js'
import { listSapiVoices, listVoices } from '../lecture/voice.js'
import { openPlainSession } from '../study/state.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import { SelectMenu } from '../ui/select-menu.js'
import type { SelectGroup } from '../ui/select-menu.js'
import { triggerGptSovitsSession } from './api.js'
import { CommunityTab } from './community-tab.js'
import { GptSovitsTab } from './gptsovits-tab.js'
import { ServicesTab } from './services-tab.js'
import { useSamplePlayer } from './sample.js'
import {
  cancelVoiceBlocking,
  closeVoiceSettings,
  openVoiceSettings,
  refreshTtsState,
  setVoiceSettingsTab,
  useTtsState,
} from './store.js'
import type { TtsTab } from './store.js'
import { useTtsText } from './text.js'
import { VersionSpeedGuide } from './version-guide.js'

const TABS: readonly TtsTab[] = ['gptsovits', 'community', 'openai']

/** 新开一个普通的 DSH 对话，把 GPT-SoVITS 的报错和日志交给它修。别家的服务它修不了，不用这个。 */
export async function launchVoiceFixSession(locale: 'zh' | 'en', errorText: string, voiceChoice: string): Promise<boolean> {
  const sessionId = await openPlainSession()
  if (!sessionId) return false
  let res = await triggerGptSovitsSession(sessionId, 'repair', locale, { error: errorText, voice: voiceChoice }).catch(() => ({ prompted: false }))
  if (!res.prompted) {
    await new Promise((r) => setTimeout(r, 450))
    res = await triggerGptSovitsSession(sessionId, 'repair', locale, { error: errorText, voice: voiceChoice }).catch(() => ({ prompted: false }))
  }
  return res.prompted
}

/** 根据当前偏好值生成简短易懂的音色名（给主页顶栏「语音：xxx」按钮用）。 */
export function activeVoiceLabel(
  voice: string,
  tts: ReturnType<typeof useTtsState>,
  cloudNames: Record<(typeof CLOUD_VOICES)[number], string>,
): string | null {
  const parsed = parseVoiceChoice(voice)
  if (parsed.provider === 'system') return parsed.name ?? null
  if (parsed.provider === 'sapi') return parsed.name
  if (parsed.provider === 'deepseek') return cloudNames[parsed.voice]
  if (parsed.provider === 'gptsovits') {
    return tts.gptsovits?.voices.find((v) => v.id === parsed.voiceId)?.name ?? parsed.voiceId
  }
  const ep = tts.openai.find((e) => e.id === parsed.endpointId)
  return ep?.voices.find((v) => v.id === parsed.voiceId)?.name ?? parsed.voiceId
}

let activeDialogHost: symbol | null = null
let activeBlockingHost: symbol | null = null

/** GPT-SoVITS 冷启动/加载模型时的全屏阻塞弹窗：置顶拦截一切点击与快捷键，就绪或出错后自动关闭。 */
export function VoiceBlockingOverlay(): ReactNode {
  const tts = useTtsState()
  const copy = useTtsText()
  const lectureCopy = useLectureText()
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const hostId = useRef<symbol>(Symbol('voice-blocking')).current
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => () => { if (activeBlockingHost === hostId) activeBlockingHost = null }, [hostId])

  if (tts.blockingMessage && activeBlockingHost === null) activeBlockingHost = hostId
  if (!tts.blockingMessage && activeBlockingHost === hostId) activeBlockingHost = null
  const show = Boolean(tts.blockingMessage) && activeBlockingHost === hostId

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (show && !el.open) el.showModal?.()
    if (!show && el.open) el.close?.()
  }, [show])

  useEffect(() => {
    if (!show) { setElapsed(0); return undefined }
    const start = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [show])

  if (!show) return null
  const mins = Math.floor(elapsed / 60)
  const secs = String(elapsed % 60).padStart(2, '0')
  return (
    <dialog
      ref={dialogRef}
      className="dt2-tts-blocking"
      data-dt2-tts="blocking-overlay"
      aria-busy="true"
      aria-live="assertive"
      onCancel={(e) => { e.preventDefault(); cancelVoiceBlocking() }}
    >
      <div className="dt2-tts-blocking-in">
        <span className="dt2-tts-wave" aria-hidden="true"><i /><i /><i /><i /></span>
        <div className="dt2-tts-blocking-copy">
          <b>
            <span>{tts.blockingMessage}</span>
            <time className="dt2-tts-elapsed">{mins}:{secs}</time>
          </b>
          <small>{lectureCopy.gptsovitsStartingHint}</small>
        </div>
        {tts.blockingSkip
          ? <button type="button" className="dt2-btn" data-dt2-tts="blocking-skip" onClick={cancelVoiceBlocking}>{tts.blockingSkip}</button>
          : <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon dt2-tts-blocking-close" data-dt2-tts="blocking-close" aria-label={copy.close} title={copy.close} onClick={cancelVoiceBlocking}><Icon name="close" size={14} /></button>}
      </div>
    </dialog>
  )
}

export function VoiceSettingsDialog(): ReactNode {
  const copy = useTtsText()
  const lectureCopy = useLectureText()
  const locale = useLocale()
  const tts = useTtsState()
  const { voice } = useBoardPrefs()
  const [ownVoices, setOwnVoices] = useState<readonly { readonly name: string; readonly good: boolean }[]>([])
  const [sapiVoices, setSapiVoices] = useState<readonly { readonly name: string; readonly culture: string }[]>([])
  const box = useRef<HTMLDialogElement | null>(null)
  const hostId = useRef<symbol>(Symbol('voice-dialog')).current
  const player = useSamplePlayer(locale)

  useEffect(() => () => { if (activeDialogHost === hostId) activeDialogHost = null }, [hostId])

  if (tts.dialogOpen && activeDialogHost === null) activeDialogHost = hostId
  if (!tts.dialogOpen && activeDialogHost === hostId) activeDialogHost = null
  const isOwner = tts.dialogOpen && activeDialogHost === hostId

  useEffect(() => {
    const dialog = box.current
    if (!dialog) return
    if (isOwner && !dialog.open) dialog.showModal?.()
    if (!isOwner && dialog.open) dialog.close?.()
  }, [isOwner])

  useEffect(() => {
    if (!isOwner) return
    let live = true
    void listVoices(locale).then((list) => { if (live) setOwnVoices(list) })
    void listSapiVoices(locale).then((list) => { if (live) setSapiVoices(list) })
    return () => { live = false }
  }, [isOwner, locale])

  const gsVoices = tts.gptsovits?.voices ?? []
  const openAiGroups = tts.openai.filter((ep) => ep.voices.length > 0)

  const voiceGroups = useMemo<SelectGroup[]>(() => {
    const out: SelectGroup[] = [
      {
        label: lectureCopy.ownVoices,
        options: [
          { value: '', label: lectureCopy.autoVoice },
          ...ownVoices.map(({ name, good }) => ({ value: `system:${name}`, label: good ? `${name} · ${lectureCopy.goodVoice}` : name })),
        ],
      },
    ]
    if (sapiVoices.length > 0) {
      out.push({
        label: lectureCopy.sapiVoices,
        options: sapiVoices.map(({ name }) => ({ value: `sapi:${name}`, label: name })),
      })
    }
    if (gsVoices.length > 0) {
      out.push({
        label: lectureCopy.gptsovitsVoices,
        options: gsVoices.map((v) => {
          const ver = inferVoiceVersion(v, tts.gptsovits?.version)
          const hint = [ver, v.promptText].filter(Boolean).join(' · ')
          return { value: `gptsovits:${v.id}`, label: v.name, hint: hint || undefined }
        }),
      })
    }
    for (const ep of openAiGroups) {
      out.push({
        label: ep.name,
        options: ep.voices.map((v) => ({ value: `openai:${ep.id}:${v.id}`, label: v.name, hint: v.voice })),
      })
    }
    out.push({
      label: tts.loaded && !tts.deepseekReady ? lectureCopy.cloudLocked : lectureCopy.cloudVoices,
      options: CLOUD_VOICES.map((id) => ({ value: `deepseek:${id}`, label: lectureCopy.cloudNames[id], disabled: tts.loaded && !tts.deepseekReady })),
    })
    return out
  }, [gsVoices, lectureCopy, openAiGroups, ownVoices, sapiVoices, tts.deepseekReady, tts.loaded])

  if (!isOwner) return <VoiceBlockingOverlay />

  const tryingCurrent = player.playingId === voice
  const parsed = parseVoiceChoice(voice)
  const activeGsVoice = parsed.provider === 'gptsovits' ? gsVoices.find((v) => v.id === parsed.voiceId) : undefined
  const activeGsVer = activeGsVoice ? inferVoiceVersion(activeGsVoice, tts.gptsovits?.version) : undefined
  const sourceTag = parsed.provider === 'deepseek' ? 'DeepSeek' : parsed.provider === 'gptsovits' ? (activeGsVer ? `GPT-SoVITS · ${activeGsVer}` : 'GPT-SoVITS') : parsed.provider === 'openai' ? (tts.openai.find((one) => one.id === parsed.endpointId)?.name ?? copy.tabs.openai) : parsed.provider === 'sapi' ? lectureCopy.sapiVoices : lectureCopy.ownVoices
  const hint = parsed.provider === 'deepseek'
    ? (tts.loaded && !tts.deepseekReady ? `${lectureCopy.voiceTrouble('no-account', lectureCopy.deepseekVoice, true)}${locale === 'zh' ? '。' : '.'}` : lectureCopy.cloudHint)
    : parsed.provider === 'gptsovits'
      ? lectureCopy.gptsovitsHint
      : parsed.provider === 'openai'
        ? lectureCopy.openaiHint
        : parsed.provider === 'sapi'
          ? lectureCopy.sapiHint
        : lectureCopy.ownHint

  return (
    <>
    <VoiceBlockingOverlay />
    <dialog
      ref={box}
      className="dt2-set-dialog"
      aria-labelledby="dt2-tts-title"
      data-dt2-tts="dialog"
      onClose={() => { player.stop(); closeVoiceSettings() }}
      onClick={(event) => { if (event.target === box.current) box.current.close?.() }}
    >
      <div className="dt2-set-scroll">
        <div className="dt2-set-body">
          <header className="dt2-set-head">
            <h2 id="dt2-tts-title">{copy.title}</h2>
            <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action="close-voice" aria-label={copy.close} title={copy.close} onClick={() => { player.stop(); closeVoiceSettings() }}>
              <Icon name="close" />
            </button>
          </header>

          <div className="dt2-tray">
            <div className="dt2-tray-in">
              <div className="dt2-tray-row">
                <span className="dt2-set-note">{copy.currentLabel}</span>
                <span className="dt2-tts-badge-wrap">
                  <span className="dt2-tts-badge">{sourceTag}</span>
                  {parsed.provider === 'gptsovits' && <VersionSpeedGuide activeVersion={activeGsVer} />}
                </span>
              </div>
              <div className="dt2-set-pick">
                <SelectMenu
                  value={voice}
                  groups={voiceGroups}
                  ariaLabel={copy.currentLabel}
                  dataAttr="active-voice"
                  onChange={(next) => { player.stop(); setBoardPrefs({ voice: next }) }}
                />
                <button
                  type="button"
                  className="dt2-btn dt2-btn-icon"
                  data-dt2-tts="try-active-voice"
                  aria-pressed={tryingCurrent}
                  aria-label={tryingCurrent ? copy.stopTrying : copy.tryVoice}
                  title={tryingCurrent ? copy.stopTrying : copy.tryVoice}
                  onClick={() => player.play(voice)}
                >
                  <Icon name={tryingCurrent ? 'pause' : 'play'} size={15} />
                </button>
              </div>
              <p className="dt2-set-note">{hint}</p>
            </div>
          </div>

          {player.status && <p className="dt2-tts-notice" role="status">{player.status}</p>}
          {player.error && (
            <div className="dt2-tts-err dt2-tts-err-row" role="alert">
              <span>{player.error}</span>
              {player.failed?.choice.startsWith('gptsovits:') && <button
                type="button"
                className="dt2-btn dt2-btn-accent"
                data-dt2-tts="fix-voice-dsh"
                onClick={() => {
                  void launchVoiceFixSession(locale, player.error!, player.failed!.choice).then((ok) => {
                    if (ok) { player.stop(); closeVoiceSettings() }
                  })
                }}
              >
                <Icon name="spark" size={14} />{lectureCopy.fixVoiceByDsh}
              </button>}
            </div>
          )}

          <div className="dt2-tabs" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                className="dt2-tab"
                aria-selected={tts.tab === tab}
                data-dt2-tts-tab={tab}
                onClick={() => setVoiceSettingsTab(tab)}
              >
                {copy.tabs[tab]}
              </button>
            ))}
          </div>

          {tts.tab === 'gptsovits' && <GptSovitsTab player={player} />}
          {tts.tab === 'community' && <CommunityTab />}
          {tts.tab === 'openai' && <ServicesTab player={player} />}
        </div>
      </div>
    </dialog>
    </>
  )
}

/** 主页右上角「语音：xxx」入口按钮（放在「模型：xxx」旁边，风格完全一致）。 */
export function VoiceButton(): ReactNode {
  const copy = useTtsText()
  const lectureCopy = useLectureText()
  const tts = useTtsState()
  const { voice } = useBoardPrefs()

  useEffect(() => { if (!tts.loaded) void refreshTtsState() }, [tts.loaded])

  const label = activeVoiceLabel(voice, tts, lectureCopy.cloudNames)
  return (
    <button type="button" className="dt2-btn dt2-btn-quiet dt2-model-open" data-dt2-action="voice" aria-haspopup="dialog" onClick={() => openVoiceSettings()}>
      <Icon name="sound" size={16} />
      <span title={label ?? undefined}>{label ? copy.buttonUsing(label) : copy.buttonAuto}</span>
    </button>
  )
}
