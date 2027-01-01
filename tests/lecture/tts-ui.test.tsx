// @vitest-environment jsdom
/** 语音选择统一渠道、零原生 select/details、未检测到 GPT-SoVITS 时的安装/连接二选一引导、以及社区音色三方提示门禁。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { setBoardPrefs } from '../../src/client/lecture/prefs.js'
import { VoicePick } from '../../src/client/lecture/views/voices.js'
import { bindStudyHost, resetStudyForTests } from '../../src/client/study/state.js'
import { setLocale } from '../../src/client/text.js'
import { VoiceButton, VoiceSettingsDialog } from '../../src/client/tts/dialog.js'
import { resetTtsStateForTests } from '../../src/client/tts/store.js'

let root: Root
let box: HTMLElement
let unbind: (() => void) | undefined

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  setLocale('zh')
  resetTtsStateForTests()
  resetStudyForTests()
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
  }
})

afterEach(async () => {
  await act(async () => root.unmount())
  unbind?.()
  unbind = undefined
  box.remove()
  setBoardPrefs({ voice: '' })
  resetTtsStateForTests()
  vi.unstubAllGlobals()
})

const makeState = (overrides: Record<string, unknown> = {}) => ({
  ok: true,
  ready: true,
  deepseek: { ready: true },
  gptsovits: {
    enabled: false,
    mode: 'local' as const,
    baseUrl: 'http://127.0.0.1:9880',
    installDir: '',
    defaultInstallDir: '/tmp/gpt-sovits',
    command: '',
    version: 'v5turbo' as const,
    device: 'auto' as const,
    mirror: 'modelscope-first' as const,
    pipMirror: 'aliyun' as const,
    repoUrl: 'https://github.com/RVC-Boss/GPT-SoVITS.git',
    repoBranch: '',
    idleMinutes: 20,
    hasKey: false,
    hasManagedFiles: true,
    status: { phase: 'uninstalled' as const, reachable: false, managed: false, logs: [] },
    install: { state: 'idle' as const, step: '', progress: 0, logs: [] },
    voices: [{ id: 'gs-1', name: '小鲸音色', refAudio: 'ref-1234567890abcdef.wav', promptText: '你好', promptLang: 'zh' as const, textLang: 'auto' as const, managedAudio: true }],
    ...overrides,
  },
  openai: [
    { id: 'oa-1', name: '本机 Fish', baseUrl: 'http://127.0.0.1:8880/v1', hasKey: false, model: 'fish', responseFormat: 'wav' as const, voices: [{ id: 'v-1', name: '播音女声', voice: 'fish-zh' }] },
  ],
})

it('顶栏显示当前音色，进弹窗顶部统一选声且全程零原生 select/details', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(makeState())))
  setBoardPrefs({ voice: 'gptsovits:gs-1' })
  await act(async () => { root.render(<><VoiceButton /><VoicePick locale="zh" /><VoiceSettingsDialog /></>) })
  expect(box.querySelector('[data-dt2-action="voice"]')?.textContent).toContain('小鲸音色')

  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-wb-act="manage-voices"]')!.click() })
  expect(box.querySelector('select')).toBeNull()
  expect(box.querySelector('details')).toBeNull()
  const activeCombo = box.querySelector<HTMLButtonElement>('[data-dt2-tts="active-voice"]')
  expect(activeCombo?.dataset.value).toBe('gptsovits:gs-1')
  expect(activeCombo?.textContent).toContain('小鲸音色')

  // 当前讲课声音版本徽标旁的问号点击后展示各版本速度与资源耗费差异，Esc 仅关闭该浮层
  const guideBtn = box.querySelector<HTMLButtonElement>('[data-dt2-tts="version-guide-btn"]')
  expect(guideBtn).not.toBeNull()
  await act(async () => { guideBtn!.click() })
  const popover = box.querySelector('[data-dt2-tts="version-guide-popover"]')
  expect(popover).not.toBeNull()
  expect(popover?.textContent).toContain('v2Pro')
  expect(popover?.textContent).toContain('v5turbo')
  expect(popover?.querySelector('[data-active]')?.textContent).toContain('v5turbo')
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(box.querySelector('[data-dt2-tts="version-guide-popover"]')).toBeNull()
  expect(box.querySelector('[data-dt2-tts="dialog"]')).not.toBeNull()
})

const looked = (more: Record<string, unknown> = {}) => new Response(JSON.stringify({ ok: true, check: { system: 'mac', chip: 'Apple M3', memoryGb: 8, freeGb: 48, device: 'mps', downloadGb: 4, diskGb: 7, missing: [], ...more } }))
/** 等安装前的检查回来。 */
const checked = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)) })

it('没装 GPT-SoVITS 时先摆出电脑情况和要下多少；放不下或缺工具就没有安装按钮；可以选不装', async () => {
  let more: Record<string, unknown> = {}
  vi.stubGlobal('fetch', async (url: string) => (url.endsWith('/gptsovits/check') ? looked(more) : new Response(JSON.stringify(makeState()))))
  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!.click() })
  await checked()
  const text = () => box.querySelector('[data-dt2-tts="gptsovits-check"]')!.textContent!
  expect(text()).toContain('Apple M3 · 内存 8 GB · 还能放 48 GB')
  expect(text()).toContain('约 4 GB，装好占约 7 GB')
  expect(text()).toContain('内存只有 8 GB')
  const install = () => box.querySelector('[data-dt2-tts="gptsovits-script-install"]')
  expect(install()?.textContent).toContain('下载并安装（约 4 GB）')

  more = { missing: ['compiler'] }
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="setup-connect-mode"]')!.click() })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="setup-install-mode"]')!.click() })
  await checked()
  expect(text()).toContain('xcode-select --install')
  expect(install()).toBeNull()
  more = { blocked: 'disk', freeGb: 3 }
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-check-again"]')!.click() })
  await checked()
  expect(text()).toContain('这块盘只剩 3 GB')
  expect(install()).toBeNull()
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-later"]')!.click() })
  expect(box.querySelector('[data-dt2-tts="dialog"]')).toBeNull()
})

it('缺基础模型的声音说得出缺哪个，点了才补下；自己传录音要先确认能用', async () => {
  const calls: Array<[string, unknown]> = []
  const voice = { id: 'gs-4', name: '甲', refAudio: '/a.wav', promptText: '你好', promptLang: 'zh', textLang: 'auto', managedAudio: false, modelVersion: 'v4', lacks: 'v4' }
  const state = makeState({ enabled: true, version: 'v2Pro', status: { phase: 'stopped', reachable: false, managed: false, logs: [] }, voices: [voice], models: [{ version: 'v2Pro', missing: 0 }, { version: 'v4', missing: 826_806_654 }] })
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => { calls.push([url, init?.body ? JSON.parse(String(init.body)) : undefined]); return new Response(JSON.stringify(state)) })
  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!.click() })
  const add = box.querySelector<HTMLButtonElement>('[data-dt2-tts="add-models"]')!
  expect(add.parentElement!.textContent).toBe('念「甲」，还要 v4 的基础模型。补下模型（0.8 GB）')
  await act(async () => { add.click() })
  expect(calls.at(-1)).toEqual(['/diagnostic-tutor/voice/gptsovits/models', { version: 'v4' }])

  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="add-gptsovits-voice"]')!.click() })
  const save = () => box.querySelector<HTMLButtonElement>('[data-dt2-tts="save-gptsovits-voice"]')!
  const path = Array.from(box.querySelectorAll<HTMLInputElement>('input')).find(({ placeholder }) => placeholder.includes('完整路径'))!
  const fill = (value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(path, value); path.dispatchEvent(new Event('input', { bubbles: true })) })
  await fill('/b.wav')
  expect(save().disabled).toBe(true)
  await act(async () => { box.querySelector<HTMLInputElement>('[data-dt2-tts="voice-allowed"]')!.click() })
  expect(save().disabled).toBe(false)
  await fill('/c.wav')
  expect(save().disabled).toBe(true)
})

it('未检测到 GPT-SoVITS 时显示安装/连接二选一引导，脚本失败后突出 DSH 会话修复', async () => {
  const calls: Array<[string, unknown]> = []
  let current = makeState()
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push([url, body])
    if (url.endsWith('/gptsovits/check')) return looked()
    if (url.endsWith('/gptsovits/install')) {
      current = makeState({ install: { state: 'failed', step: 'deps', progress: 58, error: 'torch wheel missing', logs: ['pip failed'] } })
      return new Response(JSON.stringify(current))
    }
    if (url.endsWith('/gptsovits/session')) {
      return new Response(JSON.stringify({ ok: true, prompted: true, prompt: 'repair prompt' }))
    }
    return new Response(JSON.stringify(current))
  })
  const openPlainSession = vi.fn(async () => 'session-fix-1')
  unbind = bindStudyHost({
    currentSession: () => undefined, isBlank: () => false, canOpen: () => true,
    openSession: () => {}, ready: async () => {}, newSession: async () => 's', openPlainSession, showPanel: () => {},
  })

  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!.click() })

  // 未安装时展示清晰的二选一引导，包含版本/设备/模型源/pip 镜像自定义选择器与「连接已有实例」切换
  expect(box.querySelector('[data-dt2-tts="gptsovits-onboarding"]')).not.toBeNull()
  expect(box.querySelector('[data-dt2-tts="gs-version"]')).not.toBeNull()
  expect(box.querySelector('[data-dt2-tts="gs-device"]')).not.toBeNull()
  expect(box.querySelector('[data-dt2-tts="gs-mirror"]')).not.toBeNull()
  expect(box.querySelector<HTMLButtonElement>('[data-dt2-tts="gs-pip-mirror"]')?.dataset.value).toBe('aliyun')
  expect(box.querySelector('[data-dt2-tts="gptsovits-uninstall"]')).not.toBeNull()
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="setup-connect-mode"]')!.click() })
  expect(box.querySelector('[data-dt2-tts="gptsovits-connect"]')).not.toBeNull()
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="setup-install-mode"]')!.click() })

  // 支持二次确认卸载 / 清理残留安装文件
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-uninstall"]')!.click() })
  expect(box.querySelector('[data-dt2-tts="gptsovits-uninstall-confirm"]')).not.toBeNull()
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-uninstall-ok"]')!.click() })
  expect(calls.some(([url]) => url.endsWith('/gptsovits/uninstall'))).toBe(true)

  // 安装失败后突出「让 DSH 帮我修」
  await checked()
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-script-install"]')!.click() })
  const repairBtn = box.querySelector<HTMLButtonElement>('[data-dt2-tts="gptsovits-dsh-repair"]')
  expect(repairBtn?.className).toContain('dt2-btn-accent')
  await act(async () => { repairBtn!.click() })

  expect(openPlainSession).toHaveBeenCalledTimes(1)
  expect(calls.some(([url, body]) => url.endsWith('/gptsovits/session') && (body as { mode?: string }).mode === 'repair')).toBe(true)
})

it('社区音色先说清从哪来，同意了才联网；只有审过的，能投稿，不能填别的仓库', async () => {
  const fetched: string[] = []
  const imported: unknown[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    fetched.push(url)
    if (url.includes('/community/browse')) return new Response(JSON.stringify({ ok: true, root: '', entries: [{ name: '原神', path: '原神', type: 'tree', size: 0 }, { name: '甲_ZH.zip', path: '甲_ZH.zip', type: 'blob', size: 213e6 }] }))
    if (url.endsWith('/community/import')) { imported.push(JSON.parse(String(init?.body))); return new Response(JSON.stringify({ ok: true, job: { state: 'failed', step: 'extracting', progress: 84, code: 'unsafe-weights' } })) }
    return new Response(JSON.stringify(makeState()))
  })
  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!.click() })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts-tab="community"]')!.click() })
  expect(box.querySelector('[data-dt2-tts="community-gate"]')?.textContent).toContain('不能商用')
  expect(fetched.some((url) => url.includes('/community/'))).toBe(false)

  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="community-consent"]')!.click() })
  const list = box.querySelector('[data-dt2-tts="community-list"]')!
  expect(list.textContent).toContain('原神')
  expect(list.textContent).toContain('213 MB')
  expect(box.textContent).toContain('CC BY-NC')
  expect(box.querySelector<HTMLAnchorElement>('a[href*="template=voice.yml"]')?.textContent).toContain('投稿音色')
  expect(box.querySelectorAll('[data-dt2-tts="dialog"] input')).toHaveLength(0)

  await act(async () => { Array.from(list.querySelectorAll('button')).find(({ textContent }) => textContent === '下载')!.click() })
  expect(imported).toEqual([{ repo: 'aihobbyist/GPT-SoVITS_Model_Collection', path: '甲_ZH.zip' }])
  expect(box.textContent).toContain('可能夹带了程序，没有使用')
})

it('试听语音出错时直接显示详细报错，并提供「让 DSH 解决」按钮一键带入错因；冷启动时展示全屏阻塞遮罩', async () => {
  const sessionBodies: unknown[] = []
  let releasePrepare!: () => void
  let readyFlag = false
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.includes('/gptsovits/ready')) {
      return new Response(JSON.stringify({ ok: true, ready: readyFlag }))
    }
    if (url.endsWith('/gptsovits/prepare')) {
      await new Promise<void>((resolve) => { releasePrepare = resolve })
      readyFlag = true
      return new Response(JSON.stringify(makeState()))
    }
    if (url.endsWith('/speak')) {
      return new Response(JSON.stringify({ ok: false, error: { code: 'failed', message: 'GPT-SoVITS HTTP 400: No module named resampy' } }), { status: 502 })
    }
    if (url.endsWith('/gptsovits/session')) {
      sessionBodies.push(JSON.parse(String(init?.body)))
      return new Response(JSON.stringify({ ok: true, prompted: true, prompt: 'fix prompt' }))
    }
    return new Response(JSON.stringify(makeState()))
  })
  const openPlainSession = vi.fn(async () => 'session-voice-fix')
  unbind = bindStudyHost({
    currentSession: () => undefined, isBlank: () => false, canOpen: () => true,
    openSession: () => {}, ready: async () => {}, newSession: async () => 's', openPlainSession, showPanel: () => {},
  })
  setBoardPrefs({ voice: 'gptsovits:gs-1' })

  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-action="voice"]')!.click() })
  await act(async () => { box.querySelector<HTMLButtonElement>('[data-dt2-tts="try-active-voice"]')!.click() })
  await act(async () => { await Promise.resolve(); await Promise.resolve() })

  // 未就绪时应立即弹出全屏阻塞遮罩，且带关闭按钮防止异常卡死
  const overlay = box.querySelector<HTMLDialogElement>('[data-dt2-tts="blocking-overlay"]')
  expect(overlay).not.toBeNull()
  expect(overlay?.textContent).toContain('正在启动 GPT-SoVITS')
  expect(overlay?.querySelector('[data-dt2-tts="blocking-close"]')).not.toBeNull()

  // 准备完成后遮罩自动消失，随后 /speak 报错并显示「让 DSH 解决」按钮
  await act(async () => { releasePrepare(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve() })
  expect(box.querySelector('[data-dt2-tts="blocking-overlay"]')).toBeNull()
  expect(box.textContent).toContain('No module named resampy')
  const fixBtn = box.querySelector<HTMLButtonElement>('[data-dt2-tts="fix-voice-dsh"]')
  expect(fixBtn).not.toBeNull()
  await act(async () => { fixBtn!.click() })
  expect(openPlainSession).toHaveBeenCalledTimes(1)
  expect(sessionBodies).toEqual([
    expect.objectContaining({
      sessionId: 'session-voice-fix',
      mode: 'repair',
      voice: 'gptsovits:gs-1',
      error: expect.stringContaining('No module named resampy'),
    }),
  ])
})

it('接一家配音服务：选哪家、填 Key、把全部声音取回来挑一个，存的东西对', async () => {
  const calls: Array<[string, Record<string, unknown> | undefined]> = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push([url, init?.body ? JSON.parse(String(init.body)) : undefined])
    if (url.endsWith('/openai/voices')) return new Response(JSON.stringify({ ok: true, voices: [{ voice: 'es-MX-Nuevo', name: 'Nuevo', about: 'es-MX' }] }))
    return new Response(JSON.stringify(makeState()))
  })
  await act(async () => { root.render(<><VoiceButton /><VoiceSettingsDialog /></>) })
  const click = (selector: string, words?: string) => act(async () => { [...box.querySelectorAll<HTMLElement>(selector)].find((one) => !words || one.textContent!.includes(words))!.click() })
  const fill = (selector: string, value: string) => act(async () => {
    const input = box.querySelector<HTMLInputElement>(selector)!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click('[data-dt2-action="voice"]')
  await click('[role="tab"], .dt2-tts-tabs button', '其他服务')
  await click('[data-dt2-tts="add-service"]')
  await click('[data-dt2-tts="service-kind"]')
  await click('[role="option"]', 'Azure')
  await click('[data-dt2-tts="save-service"]')
  expect(box.querySelector('[role="alert"]')!.textContent).toContain('还没填')

  await fill('[data-dt2-field="key"]', 'my-key')
  await click('[data-dt2-tts="fetch-voices"]')
  expect(calls.at(-1)).toMatchObject(['/diagnostic-tutor/voice/openai/voices', { kind: 'azure', apiKey: 'my-key', extra: { region: 'eastasia' }, locale: 'zh' }])
  await click('[data-dt2-tts="service-found"]')
  await click('[role="option"]', 'Nuevo')
  await click('[data-dt2-tts="save-service"]')
  const saved = calls.at(-1)![1] as { kind: string; name: string; voices: { voice: string; name: string }[] }
  expect(saved).toMatchObject({ kind: 'azure', name: '微软 Azure 语音', baseUrl: 'https://region.tts.speech.microsoft.com', apiKey: 'my-key' })
  expect(saved.voices.at(-1)).toMatchObject({ voice: 'es-MX-Nuevo', name: 'Nuevo' })
  expect(box.querySelector('[data-dt2-tts="service-form"]')).toBeNull()
  expect(box.querySelector('select')).toBeNull()
})
