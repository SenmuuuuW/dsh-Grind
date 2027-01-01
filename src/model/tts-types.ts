/**
 * 多来源 TTS 的纯类型、常量与解析工具（不含 `zod`，供浏览器端与宿主端共用）。
 */
import { CLOUD_VOICES } from './lecture/timing.js'

export const TTS_PROVIDERS = ['system', 'sapi', 'deepseek', 'gptsovits', 'openai'] as const
export type TtsProvider = (typeof TTS_PROVIDERS)[number]

export const GPTSOVITS_LANGS = ['zh', 'en', 'ja', 'ko', 'yue', 'auto'] as const
export type GptSovitsLang = (typeof GPTSOVITS_LANGS)[number]

export const GPTSOVITS_VERSIONS = ['v5turbo', 'v4', 'v2Pro', 'v2ProPlus', 'v2', 'auto'] as const
export type GptSovitsVersion = (typeof GPTSOVITS_VERSIONS)[number]

/** 插件能帮着装的版本。别的只能连已经装好的。 */
export const GPTSOVITS_INSTALLABLE = ['v2Pro', 'v2ProPlus', 'v4', 'v5turbo'] as const

export const GPTSOVITS_DEVICES = ['auto', 'cuda', 'mps', 'cpu'] as const
export type GptSovitsDevice = (typeof GPTSOVITS_DEVICES)[number]

export const GPTSOVITS_MIRRORS = ['modelscope-first', 'modelscope-only', 'hf-mirror'] as const
export type GptSovitsMirror = (typeof GPTSOVITS_MIRRORS)[number]

export const GPTSOVITS_PIP_MIRRORS = ['aliyun', 'tuna', 'ustc', 'sjtu', 'pypi'] as const
export type GptSovitsPipMirror = (typeof GPTSOVITS_PIP_MIRRORS)[number]

export const PIP_MIRROR_URLS: Readonly<Record<GptSovitsPipMirror, string>> = {
  tuna: 'https://pypi.tuna.tsinghua.edu.cn/simple',
  aliyun: 'https://mirrors.aliyun.com/pypi/simple',
  ustc: 'https://pypi.mirrors.ustc.edu.cn/simple',
  sjtu: 'https://mirror.sjtu.edu.cn/pypi/web/simple',
  pypi: '',
}

export const OPENAI_FORMATS = ['wav', 'mp3', 'opus', 'aac', 'flac'] as const
export type OpenAiAudioFormat = (typeof OPENAI_FORMATS)[number]

export const SAFE_TTS_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

/** 判断是否为本机或局域网主机（允许明文 HTTP 连本机或家里另一台显卡机）。 */
export function isLocalOrLanHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) return true
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return false
  const [a, b, c, d] = m.slice(1).map(Number)
  if ([a, b, c, d].some((n) => n === undefined || n < 0 || n > 255)) return false
  if (a === 10 || a === 127) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b! >= 16 && b! <= 31) return true
  if (a === 169 && b === 254) return true
  return false
}

/** 只放行 HTTPS，以及指向本机或局域网的 HTTP，拦住 file:// 或公网明文 HTTP。 */
export function isAllowedTtsUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    if (url.protocol === 'https:') return url.hostname.length > 0
    if (url.protocol === 'http:') return isLocalOrLanHost(url.hostname)
    return false
  } catch {
    return false
  }
}

export interface GptSovitsVoice {
  readonly id: string
  readonly name: string
  readonly refAudio: string
  readonly refFileName?: string | undefined
  readonly promptText: string
  readonly promptLang: GptSovitsLang
  readonly textLang: GptSovitsLang
  readonly gptWeights?: string | undefined
  readonly sovitsWeights?: string | undefined
  readonly modelVersion?: GptSovitsVersion | undefined
  readonly source?: string | undefined
}

/** 推断音色实际使用的 GPT-SoVITS 模型架构版本（显式配置优先，其次从权重/来源路径自动识别，否则回退底模版本）。 */
export function inferVoiceVersion(
  voice: Pick<GptSovitsVoice, 'modelVersion' | 'gptWeights' | 'sovitsWeights' | 'source'>,
  fallbackVersion?: GptSovitsVersion,
): GptSovitsVersion | undefined {
  if (voice.modelVersion && voice.modelVersion !== 'auto') return voice.modelVersion
  const probe = [voice.sovitsWeights, voice.gptWeights, voice.source].filter(Boolean).join(' ')
  if (probe) {
    if (/v5turbo/i.test(probe)) return 'v5turbo'
    if (/v2proplus/i.test(probe)) return 'v2ProPlus'
    if (/v2pro/i.test(probe)) return 'v2Pro'
    if (/(?:^|[/\\_\-.])v4(?:$|[/\\_\-.])|s2Gv4/i.test(probe)) return 'v4'
    if (/(?:^|[/\\_\-.])v2(?:$|[/\\_\-.])|s2G2333k/i.test(probe)) return 'v2'
  }
  if (!voice.sovitsWeights && !voice.gptWeights && fallbackVersion && fallbackVersion !== 'auto') return fallbackVersion
  return undefined
}

export interface GptSovitsConfig {
  readonly enabled: boolean
  readonly mode: 'local' | 'remote'
  readonly baseUrl: string
  readonly installDir: string
  readonly command: string
  readonly version: GptSovitsVersion
  readonly device: GptSovitsDevice
  readonly mirror: GptSovitsMirror
  readonly pipMirror: GptSovitsPipMirror
  readonly repoUrl: string
  readonly repoBranch: string
  readonly idleMinutes: number
  readonly apiKey?: string | undefined
  readonly voices: readonly GptSovitsVoice[]
}

export interface OpenAiTtsVoice {
  readonly id: string
  readonly name: string
  readonly voice: string
  readonly model?: string | undefined
}

export interface OpenAiTtsEndpoint {
  readonly id: string
  /** 哪一家（见 `voices/kinds.ts`）。没写就是「OpenAI 兼容」，以前配好的都是这样。 */
  readonly kind?: string | undefined
  /** 这一家另外要填的：地区、应用编号这些。 */
  readonly extra?: Readonly<Record<string, string>> | undefined
  readonly name: string
  readonly baseUrl: string
  readonly apiKey?: string | undefined
  readonly model: string
  readonly responseFormat: OpenAiAudioFormat
  readonly voices: readonly OpenAiTtsVoice[]
}

export interface TtsConfig {
  readonly v: 1
  readonly gptsovits: GptSovitsConfig
  readonly openai: readonly OpenAiTtsEndpoint[]
}

export type GptSovitsPhase = 'uninstalled' | 'stopped' | 'starting' | 'running' | 'error'

export interface GptSovitsStatus {
  readonly phase: GptSovitsPhase
  readonly reachable: boolean
  readonly managed: boolean
  readonly activeDevice?: 'cuda' | 'mps' | 'cpu' | undefined
  readonly lastError?: string | undefined
  readonly logs: readonly string[]
}

export type InstallJobState = 'idle' | 'running' | 'done' | 'failed' | 'cancelled'

export interface GptSovitsInstallJobView {
  readonly state: InstallJobState
  readonly step: string
  readonly progress: number
  readonly error?: string | undefined
  readonly logs: readonly string[]
}

export interface GptSovitsVoiceView extends GptSovitsVoice {
  readonly managedAudio: boolean
  /** 还差哪个版本的基础模型，补下了才能念。 */
  readonly lacks?: GptSovitsVersion | undefined
}

export interface GptSovitsView {
  readonly enabled: boolean
  readonly mode: 'local' | 'remote'
  readonly baseUrl: string
  readonly installDir: string
  readonly defaultInstallDir: string
  readonly command: string
  readonly version: GptSovitsVersion
  readonly device: GptSovitsDevice
  readonly mirror: GptSovitsMirror
  readonly pipMirror: GptSovitsPipMirror
  readonly repoUrl: string
  readonly repoBranch: string
  readonly idleMinutes: number
  readonly hasKey: boolean
  readonly hasManagedFiles?: boolean | undefined
  readonly status: GptSovitsStatus
  readonly install: GptSovitsInstallJobView
  readonly voices: readonly GptSovitsVoiceView[]
  /** 每个版本的基础模型还差多少字节没下。看不出来的（装在别处的）没有这一项。 */
  readonly models?: readonly { readonly version: GptSovitsVersion; readonly missing: number }[] | undefined
}

/** 装之前看这台电脑带不带得动。 */
export interface SetupCheckView {
  readonly system: 'mac' | 'windows' | 'linux'
  readonly chip: string
  readonly memoryGb: number
  readonly freeGb?: number | undefined
  readonly gpu?: string | undefined
  readonly gpuMemoryGb?: number | undefined
  readonly device: 'cuda' | 'mps' | 'cpu'
  readonly downloadGb: number
  readonly diskGb: number
  readonly missing: readonly ('git' | 'python' | 'compiler')[]
  readonly blocked?: 'disk' | 'intel-mac' | undefined
}

export interface OpenAiTtsEndpointView {
  readonly id: string
  readonly kind?: string | undefined
  readonly extra?: Readonly<Record<string, string>> | undefined
  readonly name: string
  readonly baseUrl: string
  readonly hasKey: boolean
  readonly model: string
  readonly responseFormat: OpenAiAudioFormat
  readonly voices: readonly OpenAiTtsVoice[]
}

export interface TtsStateView {
  /** 兼容旧客户端字段：表示 DeepSeek 语音是否已配置 API Key。 */
  readonly ready: boolean
  readonly deepseek: { readonly ready: boolean }
  readonly gptsovits: GptSovitsView
  readonly openai: readonly OpenAiTtsEndpointView[]
}

export interface CommunityEntry {
  readonly name: string
  readonly path: string
  readonly type: 'tree' | 'blob'
  readonly size: number
}

export interface CommunityJobView {
  readonly state: InstallJobState
  readonly repo?: string | undefined
  readonly item?: string | undefined
  readonly step: string
  readonly progress: number
  readonly code?: string | undefined
  readonly error?: string | undefined
  readonly voiceId?: string | undefined
}

export type ParsedVoiceChoice =
  | { readonly provider: 'system'; readonly name?: string | undefined }
  | { readonly provider: 'sapi'; readonly name: string }
  | { readonly provider: 'deepseek'; readonly voice: (typeof CLOUD_VOICES)[number] }
  | { readonly provider: 'gptsovits'; readonly voiceId: string }
  | { readonly provider: 'openai'; readonly endpointId: string; readonly voiceId: string }

/** 解析白板偏好里的 `voice` 字符串。无法识别时退回自动系统语音。 */
export function parseVoiceChoice(choice: string): ParsedVoiceChoice {
  if (!choice) return { provider: 'system' }
  if (choice.startsWith('system:')) {
    const name = choice.slice(7)
    return name ? { provider: 'system', name } : { provider: 'system' }
  }
  if (choice.startsWith('sapi:')) {
    const name = choice.slice(5).trim()
    if (name && name.length <= 160 && !/[\r\n]/.test(name)) return { provider: 'sapi', name }
    return { provider: 'system' }
  }
  if (choice.startsWith('deepseek:')) {
    const id = choice.slice(9)
    const found = CLOUD_VOICES.find((one) => one === id)
    return found ? { provider: 'deepseek', voice: found } : { provider: 'system' }
  }
  if (choice.startsWith('gptsovits:')) {
    const voiceId = choice.slice(10)
    return SAFE_TTS_ID.test(voiceId) ? { provider: 'gptsovits', voiceId } : { provider: 'system' }
  }
  if (choice.startsWith('openai:')) {
    const rest = choice.slice(7)
    const split = rest.indexOf(':')
    if (split > 0) {
      const endpointId = rest.slice(0, split)
      const voiceId = rest.slice(split + 1)
      if (SAFE_TTS_ID.test(endpointId) && SAFE_TTS_ID.test(voiceId)) {
        return { provider: 'openai', endpointId, voiceId }
      }
    }
  }
  return { provider: 'system' }
}

/** 校验 `BoardPrefs.voice` 的合法格式。 */
export const VOICE_PREF_RE = /^(system:.+|sapi:[^\r\n]{1,160}|deepseek:(stella|tide)|gptsovits:[A-Za-z0-9][A-Za-z0-9_-]{0,63}|openai:[A-Za-z0-9][A-Za-z0-9_-]{0,63}:[A-Za-z0-9][A-Za-z0-9_-]{0,63})$/
