/**
 * GPT-SoVITS 面板：
 * - 未检测到实例时：清晰引导「本机一键安装」或「连接已有实例」（不再铺满 10 个表单项）。
 * - 已安装/已连接时：顶部紧凑状态条 + 自定义音色列表为主，版本/设备与高级连接折叠收纳且使用自定义 SelectMenu。
 */
import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'

import { GPTSOVITS_DEVICES, GPTSOVITS_MIRRORS, GPTSOVITS_INSTALLABLE, GPTSOVITS_PIP_MIRRORS, GPTSOVITS_VERSIONS } from '../../model/tts-types.js'
import type { GptSovitsDevice, GptSovitsMirror, GptSovitsPipMirror, GptSovitsVersion } from '../../model/tts-types.js'
import { setBoardPrefs, useBoardPrefs } from '../lecture/prefs.js'
import { useText as useLectureText } from '../lecture/text.js'
import { openPlainSession } from '../study/state.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import { Collapsible, SelectMenu } from '../ui/select-menu.js'
import {
  TtsApiError,
  addGptSovitsModels,
  cancelGptSovitsInstall,
  controlGptSovits,
  saveGptSovitsConfig,
  startGptSovitsInstall,
  triggerGptSovitsSession,
  uninstallGptSovits,
} from './api.js'
import { SetupCheck } from './gptsovits-setup.js'
import { GptSovitsVoicesSection } from './gptsovits-voices.js'
import { applyRawTtsState, closeVoiceSettings, refreshTtsState, setVoiceBlocking, useTtsState } from './store.js'
import { ttsErrorText, useTtsText } from './text.js'

export interface SamplePlayerHandle {
  readonly playingId: string | null
  readonly play: (choice: string) => void
  readonly stop: () => void
}

export function GptSovitsTab({ player }: { readonly player: SamplePlayerHandle }): ReactNode {
  const copy = useTtsText()
  const lectureCopy = useLectureText()
  const gsCopy = copy.gptsovits
  const locale = useLocale()
  const tts = useTtsState()
  const gs = tts.gptsovits
  const { voice: activeVoice } = useBoardPrefs()

  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [setupMode, setSetupMode] = useState<'install' | 'connect'>('install')
  const [confirmUninstall, setConfirmUninstall] = useState(false)
  const [deleteVoices, setDeleteVoices] = useState(false)
  const [fallbackPrompt, setFallbackPrompt] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const [mode, setMode] = useState<'local' | 'remote'>(gs?.mode ?? 'local')
  const [baseUrl, setBaseUrl] = useState(gs?.baseUrl ?? 'http://127.0.0.1:9880')
  const [installDir, setInstallDir] = useState(gs?.installDir ?? '')
  const [command, setCommand] = useState(gs?.command ?? '')
  const [version, setVersion] = useState<GptSovitsVersion>(gs?.version ?? 'v2Pro')
  const [device, setDevice] = useState<GptSovitsDevice>(gs?.device ?? 'auto')
  const [mirror, setMirror] = useState<GptSovitsMirror>(gs?.mirror ?? 'modelscope-first')
  const [pipMirror, setPipMirror] = useState<GptSovitsPipMirror>(gs?.pipMirror ?? 'aliyun')
  const [repoUrl, setRepoUrl] = useState(gs?.repoUrl ?? 'https://github.com/RVC-Boss/GPT-SoVITS.git')
  const [repoBranch, setRepoBranch] = useState(gs?.repoBranch ?? '')
  const [idleMinutes, setIdleMinutes] = useState(String(gs?.idleMinutes ?? 20))
  const [apiKey, setApiKey] = useState('')

  useEffect(() => {
    if (!gs) return
    setMode(gs.mode); setBaseUrl(gs.baseUrl); setInstallDir(gs.installDir); setCommand(gs.command)
    setVersion(gs.version); setDevice(gs.device); setMirror(gs.mirror); setPipMirror(gs.pipMirror ?? 'aliyun')
    setRepoUrl(gs.repoUrl); setRepoBranch(gs.repoBranch); setIdleMinutes(String(gs.idleMinutes))
  }, [gs?.mode, gs?.baseUrl, gs?.installDir, gs?.command, gs?.version, gs?.device, gs?.mirror, gs?.pipMirror, gs?.repoUrl, gs?.repoBranch, gs?.idleMinutes])

  const installing = gs?.install?.state === 'running'
  useEffect(() => {
    if (!installing) return undefined
    const timer = setInterval(() => { void refreshTtsState() }, 1200)
    return () => clearInterval(timer)
  }, [installing])

  const versionOpts = useMemo(() => GPTSOVITS_VERSIONS.map((v) => ({ value: v, label: gsCopy.versions[v] })), [gsCopy.versions])
  const installOpts = useMemo(() => GPTSOVITS_INSTALLABLE.map((v) => ({ value: v, label: gsCopy.versions[v] })), [gsCopy.versions])
  const deviceOpts = useMemo(() => GPTSOVITS_DEVICES.map((d) => ({ value: d, label: gsCopy.devices[d] })), [gsCopy.devices])
  const mirrorOpts = useMemo(() => GPTSOVITS_MIRRORS.map((m) => ({ value: m, label: gsCopy.mirrors[m] })), [gsCopy.mirrors])
  const pipMirrorOpts = useMemo(() => GPTSOVITS_PIP_MIRRORS.map((m) => ({ value: m, label: gsCopy.pipMirrors[m] })), [gsCopy.pipMirrors])
  const modeOpts = useMemo(() => [{ value: 'local', label: gsCopy.modeLocal }, { value: 'remote', label: gsCopy.modeRemote }], [gsCopy.modeLocal, gsCopy.modeRemote])

  const currentConfigPatch = (extra: Record<string, unknown> = {}) => ({
    mode, baseUrl: baseUrl.trim(), installDir: installDir.trim(), command: command.trim(),
    version, device, mirror, pipMirror, repoUrl: repoUrl.trim(), repoBranch: repoBranch.trim(),
    idleMinutes: Math.max(0, Math.min(240, Number.parseInt(idleMinutes, 10) || 0)),
    ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
    ...extra,
  })

  const quickPatch = async (patch: Record<string, unknown>): Promise<void> => {
    setErr(null)
    try { applyRawTtsState(await saveGptSovitsConfig(patch)) } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    }
  }

  const handleSaveConfig = async (): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    try {
      applyRawTtsState(await saveGptSovitsConfig(currentConfigPatch({ enabled: true })))
      setApiKey(''); setNotice(copy.saved)
    } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally { setBusy(false) }
  }

  const handleConnectExisting = async (): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    try {
      const targetMode = installDir.trim() ? 'local' : 'remote'
      applyRawTtsState(await saveGptSovitsConfig(currentConfigPatch({ enabled: true, mode: targetMode })))
      setApiKey('')
      const tested = await controlGptSovits('test').catch(() => null)
      if (tested) { applyRawTtsState(tested); setNotice(gsCopy.testOk) }
      else { await refreshTtsState(); setNotice(installDir.trim() ? copy.saved : null); if (!installDir.trim()) setErr(gsCopy.testFail) }
    } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally { setBusy(false) }
  }

  const handleScriptInstall = async (): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null); setShowLogs(true)
    try { applyRawTtsState(await startGptSovitsInstall(currentConfigPatch({ mode: 'local' }))) } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally { setBusy(false) }
  }

  const handleAddModels = async (wanted: GptSovitsVersion): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    try { applyRawTtsState(await addGptSovitsModels(wanted)) } catch (error) { setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed')) } finally { setBusy(false) }
  }

  const handleControl = async (action: 'start' | 'stop' | 'test'): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    const controller = action === 'start' ? new AbortController() : undefined
    if (controller) setVoiceBlocking(lectureCopy.gptsovitsStarting, () => controller.abort())
    try {
      applyRawTtsState(await controlGptSovits(action, controller?.signal))
      if (action === 'test') setNotice(gsCopy.testOk)
    } catch (error) {
      if (controller?.signal.aborted) return
      await refreshTtsState()
      setErr(action === 'test' ? gsCopy.testFail : ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally {
      if (controller) setVoiceBlocking(null)
      setBusy(false)
    }
  }

  const handleUninstall = async (): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null)
    try {
      const next = await uninstallGptSovits({ deleteFiles: true, deleteVoices })
      applyRawTtsState(next)
      if (deleteVoices && activeVoice.startsWith('gptsovits:')) setBoardPrefs({ voice: '' })
      setConfirmUninstall(false); setDeleteVoices(false); setShowLogs(false)
      setNotice(gsCopy.uninstalledNotice)
    } catch (error) {
      setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed', error instanceof Error ? error.message : undefined))
    } finally { setBusy(false) }
  }

  const handleOpenDshSession = async (sessionMode: 'install' | 'repair'): Promise<void> => {
    setBusy(true); setErr(null); setNotice(null); setFallbackPrompt(null)
    try {
      if (baseUrl.trim()) {
        const saved = await saveGptSovitsConfig(currentConfigPatch()).catch(() => undefined)
        if (saved) applyRawTtsState(saved)
      }
      const sessionId = await openPlainSession()
      if (sessionId) {
        let result = await triggerGptSovitsSession(sessionId, sessionMode, locale)
        if (!result.prompted) {
          await new Promise((r) => setTimeout(r, 450))
          result = await triggerGptSovitsSession(sessionId, sessionMode, locale)
        }
        if (result.prompted) { setNotice(gsCopy.sessionOpened); closeVoiceSettings(); return }
        setFallbackPrompt(result.prompt); setErr(gsCopy.sessionFailed); return
      }
      const fallback = await triggerGptSovitsSession('', sessionMode, locale).catch(() => null)
      if (fallback?.prompt) setFallbackPrompt(fallback.prompt)
      setErr(gsCopy.sessionFailed)
    } catch (error) { setErr(ttsErrorText(copy, error instanceof TtsApiError ? error.code : 'failed')) } finally { setBusy(false) }
  }

  const phase = gs?.status.phase ?? 'uninstalled'
  const install = gs?.install
  const hasTrouble = install?.state === 'failed' || phase === 'error'
  const voices = gs?.voices ?? []
  const logs = install?.logs.length ? install.logs : (gs?.status.logs ?? [])
  const usesManagedDir = !gs?.installDir.trim() || gs.installDir.trim() === gs.defaultInstallDir
  const willDeleteFiles = Boolean(gs?.hasManagedFiles && usesManagedDir)

  // 选了哪个版本、列表里的声音是哪个版本的，就要有哪个版本的基础模型
  const lacking = installing ? [] : (gs?.models ?? []).filter(({ version: one, missing }) => missing > 0 && (one === gs?.version || voices.some(({ lacks }) => lacks === one)))

  const uninstallBox = confirmUninstall ? (
    <div className="dt2-tts-form" data-dt2-tts="gptsovits-uninstall-confirm">
      <p className="dt2-set-note">{willDeleteFiles ? gsCopy.uninstallConfirmLocal(gs?.defaultInstallDir ?? '~/.dsh/diagnostic-tutor/tts/gpt-sovits') : gsCopy.uninstallConfirmRemote}</p>
      {voices.length > 0 && (
        <label className="dt2-tts-check">
          <input type="checkbox" checked={deleteVoices} onChange={(e) => setDeleteVoices(e.target.checked)} />
          <span>{gsCopy.uninstallAlsoVoices}</span>
        </label>
      )}
      <div className="dt2-tts-actions">
        <button type="button" className="dt2-btn dt2-tts-danger" data-dt2-tts="gptsovits-uninstall-ok" disabled={busy} onClick={() => { void handleUninstall() }}>{gsCopy.uninstallConfirmBtn}</button>
        <button type="button" className="dt2-btn dt2-btn-quiet" disabled={busy} onClick={() => { setConfirmUninstall(false); setDeleteVoices(false) }}>{copy.cancel}</button>
      </div>
    </div>
  ) : null

  if (phase === 'uninstalled' && !installing && !hasTrouble) {
    return (
      <>
        <div className="dt2-tray" data-dt2-tts="gptsovits-onboarding">
          <div className="dt2-tray-in">
            <div className="dt2-tray-row">
              <div className="dt2-tray-meta">
                <b>{gsCopy.setupTitle}</b>
                <small>{gsCopy.setupHint}</small>
              </div>
              <span className="dt2-tts-status" data-phase="uninstalled">{gsCopy.phases.uninstalled}</span>
            </div>

            <div className="dt2-seg" data-of="2" data-at={setupMode === 'connect' ? 1 : 0}>
              <button type="button" className="dt2-seg-item" aria-pressed={setupMode === 'install'} data-dt2-tts="setup-install-mode" onClick={() => setSetupMode('install')}>{gsCopy.setupInstallTab}</button>
              <button type="button" className="dt2-seg-item" aria-pressed={setupMode === 'connect'} data-dt2-tts="setup-connect-mode" onClick={() => setSetupMode('connect')}>{gsCopy.setupConnectTab}</button>
            </div>

            {setupMode === 'install' ? (
              <>
                <div className="dt2-set-group">
                  <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.version}</span></div><SelectMenu compact value={version} options={installOpts} ariaLabel={gsCopy.version} dataAttr="gs-version" onChange={(v) => setVersion(v as GptSovitsVersion)} /></div>
                  <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.device}</span></div><SelectMenu compact value={device} options={deviceOpts} ariaLabel={gsCopy.device} dataAttr="gs-device" onChange={(v) => setDevice(v as GptSovitsDevice)} /></div>
                  <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.mirror}</span></div><SelectMenu compact value={mirror} options={mirrorOpts} ariaLabel={gsCopy.mirror} dataAttr="gs-mirror" onChange={(v) => setMirror(v as GptSovitsMirror)} /></div>
                  <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.pipMirror}</span></div><SelectMenu compact value={pipMirror} options={pipMirrorOpts} ariaLabel={gsCopy.pipMirror} dataAttr="gs-pip-mirror" onChange={(v) => setPipMirror(v as GptSovitsPipMirror)} /></div>
                </div>
                <Collapsible title={gsCopy.advancedPath}>
                  <div className="dt2-tts-form">
                    <label className="dt2-tts-field"><span>{gsCopy.installDir}</span><input className="dt2-input" value={installDir} placeholder={gs?.defaultInstallDir ?? '~/.dsh/diagnostic-tutor/tts/gpt-sovits'} onChange={(e) => setInstallDir(e.target.value)} /></label>
                    <div className="dt2-tts-grid">
                      <label className="dt2-tts-field"><span>{gsCopy.repoUrl}</span><input className="dt2-input" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} /></label>
                      <label className="dt2-tts-field"><span>{gsCopy.repoBranch}</span><input className="dt2-input" value={repoBranch} placeholder="main" onChange={(e) => setRepoBranch(e.target.value)} /></label>
                    </div>
                  </div>
                </Collapsible>
                <SetupCheck version={version} device={device} installDir={installDir.trim()} busy={busy} onInstall={() => { void handleScriptInstall() }} onAskDsh={() => { void handleOpenDshSession('install') }} />
                {gs?.hasManagedFiles && <div className="dt2-tts-actions"><button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-tts="gptsovits-uninstall" disabled={busy} onClick={() => setConfirmUninstall((v) => !v)}>{gsCopy.cleanResidualBtn}</button></div>}
              </>
            ) : (
              <>
                <p className="dt2-set-note">{gsCopy.connectHint}</p>
                <label className="dt2-tts-field"><span>{gsCopy.baseUrl}</span><input className="dt2-input" value={baseUrl} placeholder="http://127.0.0.1:9880" onChange={(e) => setBaseUrl(e.target.value)} /></label>
                <label className="dt2-tts-field"><span>{gsCopy.installDir}</span><input className="dt2-input" value={installDir} placeholder={gsCopy.installDirHint(gs?.defaultInstallDir ?? '~/.dsh/diagnostic-tutor/tts/gpt-sovits')} onChange={(e) => setInstallDir(e.target.value)} /></label>
                <label className="dt2-tts-field"><span>{gsCopy.apiKey}</span><input className="dt2-input" type="password" value={apiKey} placeholder={gs?.hasKey ? gsCopy.apiKeyKeep : ''} onChange={(e) => setApiKey(e.target.value)} /></label>
                <div className="dt2-tts-actions"><button type="button" className="dt2-btn dt2-btn-accent" data-dt2-tts="gptsovits-connect" disabled={busy} onClick={() => { void handleConnectExisting() }}>{gsCopy.connectBtn}</button></div>
              </>
            )}
          </div>
        </div>
        {uninstallBox}
        {notice && <p className="dt2-tts-notice" role="status">{notice}</p>}
        {err && <p className="dt2-tts-err" role="alert">{err}</p>}
        {fallbackPrompt && (
          <div className="dt2-tts-form">
            <pre className="dt2-tts-logs">{fallbackPrompt}</pre>
            <div className="dt2-tts-actions">
              <button type="button" className="dt2-btn" onClick={() => { void navigator.clipboard?.writeText(fallbackPrompt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }}>
                <Icon name="copy" size={14} />{copied ? copy.copied : copy.copyPrompt}
              </button>
            </div>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <div className="dt2-tray">
        <div className="dt2-tray-in">
          <div className="dt2-tray-row">
            <div className="dt2-tray-meta">
              <b>
                GPT-SoVITS
                <span className="dt2-tts-status" data-phase={installing ? 'starting' : hasTrouble ? 'error' : phase}>
                  {installing ? (gsCopy.installSteps[install?.step ?? ''] ?? gsCopy.phases.starting) : gsCopy.phases[phase]}
                </span>
              </b>
              <small>{version} · {gs?.status.activeDevice ? gsCopy.devices[gs.status.activeDevice] : gsCopy.devices[device]} · {mode === 'local' ? gsCopy.modeLocal : baseUrl}</small>
            </div>
            <div className="dt2-tts-actions">
              {installing ? (
                <button type="button" className="dt2-btn" disabled={busy} onClick={() => { void cancelGptSovitsInstall().then(applyRawTtsState) }}>{gsCopy.cancelInstallBtn}</button>
              ) : hasTrouble ? (
                <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-tts="gptsovits-dsh-repair" disabled={busy} onClick={() => { void handleOpenDshSession('repair') }}><Icon name="spark" size={14} />{gsCopy.dshRepairBtn}</button>
              ) : phase === 'running' ? (
                gs?.status.managed && <button type="button" className="dt2-btn" data-dt2-tts="gptsovits-stop" disabled={busy} onClick={() => { void handleControl('stop') }}>{gsCopy.stopBtn}</button>
              ) : (
                mode === 'local' && <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-tts="gptsovits-start" disabled={busy} onClick={() => { void handleControl('start') }}>{gsCopy.startBtn}</button>
              )}
              <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.refresh} title={copy.refresh} disabled={busy} onClick={() => { void refreshTtsState() }}><Icon name="refresh" size={14} /></button>
              <button type="button" className="dt2-btn dt2-btn-quiet" onClick={() => setShowLogs((v) => !v)}>{showLogs ? gsCopy.hideLogs : gsCopy.logsBtn}</button>
              {!installing && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={gsCopy.uninstallBtn} title={gsCopy.uninstallBtn} data-dt2-tts="gptsovits-uninstall" disabled={busy} onClick={() => setConfirmUninstall((v) => !v)}><Icon name="trash" size={14} /></button>}
            </div>
          </div>

          {installing && install && <div className="dt2-tts-bar" role="progressbar" aria-valuenow={install.progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${install.progress}%` }} /></div>}
          {(install?.error || gs?.status.lastError) && <p className="dt2-tts-err" role="alert">{install?.error ?? gs?.status.lastError}</p>}
          {showLogs && <pre className="dt2-tts-logs">{logs.length ? logs.join('\n') : gsCopy.noLogs}</pre>}
        </div>
      </div>

      {uninstallBox}
      {notice && <p className="dt2-tts-notice" role="status">{notice}</p>}
      {err && <p className="dt2-tts-err" role="alert">{err}</p>}
      {fallbackPrompt && (
        <div className="dt2-tts-form">
          <pre className="dt2-tts-logs">{fallbackPrompt}</pre>
          <div className="dt2-tts-actions">
            <button type="button" className="dt2-btn" onClick={() => { void navigator.clipboard?.writeText(fallbackPrompt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }}>
              <Icon name="copy" size={14} />{copied ? copy.copied : copy.copyPrompt}
            </button>
          </div>
        </div>
      )}

      {lacking.map(({ version: one, missing }) => (
        <div key={one} className="dt2-tts-warn dt2-tts-lack" role="note">
          <span>{gsCopy.lackModel(one, voices.filter(({ lacks }) => lacks === one).map(({ name }) => name))}</span>
          <button type="button" className="dt2-btn" data-dt2-tts="add-models" disabled={busy} onClick={() => { void handleAddModels(one) }}>{gsCopy.addModel((missing / 1e9).toFixed(1))}</button>
        </div>
      ))}

      <GptSovitsVoicesSection voices={voices} baseVersion={version} player={player} onNotice={setNotice} onError={setErr} />

      <section className="dt2-set-sec">
        <Collapsible title={gsCopy.settingsTitle}>
          <div className="dt2-set-group">
            <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.version}</span></div><SelectMenu compact value={version} options={gs?.models ? installOpts : versionOpts} ariaLabel={gsCopy.version} dataAttr="gs-version" onChange={(v) => { setVersion(v as GptSovitsVersion); void quickPatch({ version: v }) }} /></div>
            <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.device}</span></div><SelectMenu compact value={device} options={deviceOpts} ariaLabel={gsCopy.device} dataAttr="gs-device" onChange={(v) => { setDevice(v as GptSovitsDevice); void quickPatch({ device: v }) }} /></div>
            <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.mirror}</span></div><SelectMenu compact value={mirror} options={mirrorOpts} ariaLabel={gsCopy.mirror} dataAttr="gs-mirror" onChange={(v) => { setMirror(v as GptSovitsMirror); void quickPatch({ mirror: v }) }} /></div>
            <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.pipMirror}</span></div><SelectMenu compact value={pipMirror} options={pipMirrorOpts} ariaLabel={gsCopy.pipMirror} dataAttr="gs-pip-mirror" onChange={(v) => { setPipMirror(v as GptSovitsPipMirror); void quickPatch({ pipMirror: v }) }} /></div>
            <div className="dt2-set-row"><div className="dt2-set-row-label"><span>{gsCopy.mode}</span></div><SelectMenu compact value={mode} options={modeOpts} ariaLabel={gsCopy.mode} onChange={(v) => { setMode(v as 'local' | 'remote'); void quickPatch({ mode: v }) }} /></div>
          </div>
          <div className="dt2-tts-form" style={{ marginTop: 10 }}>
            <label className="dt2-tts-field"><span>{gsCopy.baseUrl}</span><input className="dt2-input" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} /></label>
            {mode === 'local' && (
              <>
                <label className="dt2-tts-field"><span>{gsCopy.installDir}</span><input className="dt2-input" value={installDir} placeholder={gs?.defaultInstallDir ?? ''} onChange={(e) => setInstallDir(e.target.value)} /></label>
                <label className="dt2-tts-field"><span>{gsCopy.command}</span><input className="dt2-input" value={command} placeholder={gsCopy.commandPlaceholder} onChange={(e) => setCommand(e.target.value)} /></label>
                <label className="dt2-tts-field"><span>{gsCopy.idleMinutes}</span><input className="dt2-input dt2-tts-num" type="number" min={0} max={240} value={idleMinutes} onChange={(e) => setIdleMinutes(e.target.value)} /></label>
              </>
            )}
            <label className="dt2-tts-field"><span>{gsCopy.apiKey}</span><input className="dt2-input" type="password" value={apiKey} placeholder={gs?.hasKey ? gsCopy.apiKeyKeep : ''} onChange={(e) => setApiKey(e.target.value)} /></label>
            <div className="dt2-tts-actions">
              <button type="button" className="dt2-btn" disabled={busy} onClick={() => { void handleSaveConfig() }}>{copy.save}</button>
              <button type="button" className="dt2-btn dt2-btn-quiet" disabled={busy} onClick={() => { void handleControl('test') }}>{gsCopy.testBtn}</button>
              <button type="button" className="dt2-btn dt2-btn-quiet" disabled={busy} onClick={() => { void handleOpenDshSession('repair') }}>{gsCopy.dshRepairBtn}</button>
            </div>
          </div>
        </Collapsible>
      </section>
    </>
  )
}
