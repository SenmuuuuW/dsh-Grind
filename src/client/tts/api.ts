/** 多来源 TTS 的浏览器端 HTTP 接口封装（`/diagnostic-tutor/voice/*`）。 */
import type {
  CommunityEntry,
  CommunityJobView,
  GptSovitsDevice,
  GptSovitsLang,
  GptSovitsMirror,
  GptSovitsPipMirror,
  GptSovitsVersion,
  OpenAiAudioFormat,
  SetupCheckView,
  TtsStateView,
} from '../../model/tts-types.js'
import type { VoiceRow } from '../../model/voices/kind.js'
import { API_BASE } from '../api-base.js'

const BASE = `${API_BASE}/voice`

export class TtsApiError extends Error {
  constructor(readonly code: string, message?: string) {
    super(message ?? code)
  }
}

export interface RawVoiceState extends Partial<TtsStateView> {
  readonly ok?: boolean
  readonly ready?: boolean
}

async function callJson<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  const controller = new AbortController()
  const outer = init?.signal
  const onAbort = (): void => controller.abort(outer?.reason)
  if (outer) {
    if (outer.aborted) controller.abort(outer.reason)
    else outer.addEventListener('abort', onAbort, { once: true })
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const reply = await fetch(`${BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { accept: 'application/json', ...(init?.headers ?? {}) },
    })
    const body = (await reply.json().catch(() => ({}))) as { ok?: boolean; error?: { code?: string; message?: string } }
    if (!reply.ok || body.ok === false) {
      throw new TtsApiError(body.error?.code ?? `http-${reply.status}`, body.error?.message)
    }
    return body as T
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', onAbort)
  }
}

export const fetchTtsState = (): Promise<RawVoiceState> => callJson<RawVoiceState>('/state')

export interface GptSovitsConfigPatch {
  readonly enabled?: boolean
  readonly mode?: 'local' | 'remote'
  readonly baseUrl?: string
  readonly installDir?: string
  readonly command?: string
  readonly version?: GptSovitsVersion
  readonly device?: GptSovitsDevice
  readonly mirror?: GptSovitsMirror
  readonly pipMirror?: GptSovitsPipMirror
  readonly repoUrl?: string
  readonly repoBranch?: string
  readonly idleMinutes?: number
  readonly apiKey?: string
}

export const saveGptSovitsConfig = (patch: GptSovitsConfigPatch): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/config/gptsovits', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch),
  })

const post = <T,>(path: string, body: unknown): Promise<T> => callJson<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export const checkGptSovits = (wanted: { readonly version: GptSovitsVersion; readonly device: GptSovitsDevice; readonly installDir: string }): Promise<{ readonly check: SetupCheckView }> => post('/gptsovits/check', wanted)
export const addGptSovitsModels = (version: GptSovitsVersion): Promise<RawVoiceState> => post('/gptsovits/models', { version })

export const startGptSovitsInstall = (patch?: GptSovitsConfigPatch): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/gptsovits/install', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch ?? {}),
  })

export const cancelGptSovitsInstall = (): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/gptsovits/install/cancel', { method: 'POST' })

export const uninstallGptSovits = (
  options: { readonly deleteFiles?: boolean; readonly deleteVoices?: boolean } = {},
): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/gptsovits/uninstall', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(options),
  }, 30_000)

export interface GptSovitsVoiceDraft {
  readonly id?: string | undefined
  readonly name: string
  readonly refAudio: string
  readonly refFileName?: string | undefined
  readonly promptText: string
  readonly promptLang: GptSovitsLang
  readonly textLang: GptSovitsLang
  readonly gptWeights?: string | undefined
  readonly sovitsWeights?: string | undefined
  readonly modelVersion?: GptSovitsVersion | undefined
}

export const saveGptSovitsVoice = (voice: GptSovitsVoiceDraft): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/gptsovits/voice', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(voice),
  })

export const deleteGptSovitsVoice = (id: string): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/gptsovits/voice/delete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id }),
  })

export async function uploadGptSovitsAudio(data: Blob | Uint8Array): Promise<{ readonly refAudio: string; readonly mime: string }> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(await data.arrayBuffer())
  const reply = await fetch(`${BASE}/gptsovits/audio`, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body: new Blob([new Uint8Array(bytes)]),
  })
  const body = (await reply.json().catch(() => ({}))) as { ok?: boolean; refAudio?: string; mime?: string; error?: { code?: string; message?: string } }
  if (!reply.ok || body.ok === false || !body.refAudio) {
    throw new TtsApiError(body.error?.code ?? `http-${reply.status}`, body.error?.message)
  }
  return { refAudio: body.refAudio, mime: body.mime ?? 'audio/wav' }
}

export const managedAudioUrl = (refAudio: string): string => `${BASE}/gptsovits/audio?ref=${encodeURIComponent(refAudio)}`

export const controlGptSovits = (action: 'start' | 'stop' | 'test', signal?: AbortSignal): Promise<RawVoiceState> =>
  callJson<RawVoiceState>(
    '/gptsovits/control',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action }),
      ...(signal ? { signal } : {}),
    },
    action === 'start' ? 105_000 : 15_000,
  )

export const checkGptSovitsReady = async (voiceId = ''): Promise<boolean> => {
  try {
    const res = await callJson<{ readonly ready?: boolean }>(`/gptsovits/ready?voiceId=${encodeURIComponent(voiceId)}`, undefined, 4_000)
    return res.ready === true
  } catch {
    return false
  }
}

export const prepareGptSovits = (voiceId = '', signal?: AbortSignal): Promise<RawVoiceState> =>
  callJson<RawVoiceState>(
    '/gptsovits/prepare',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(voiceId ? { voiceId } : {}),
      ...(signal ? { signal } : {}),
    },
    105_000,
  )

export const triggerGptSovitsSession = (
  sessionId: string,
  mode: 'install' | 'repair',
  locale: 'zh' | 'en',
  context?: { readonly error?: string | undefined; readonly voice?: string | undefined },
): Promise<{ readonly prompted: boolean; readonly reason?: string; readonly prompt: string }> =>
  callJson('/gptsovits/session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      ...(sessionId ? { sessionId } : {}),
      mode,
      locale,
      ...(context?.error ? { error: context.error } : {}),
      ...(context?.voice ? { voice: context.voice } : {}),
    }),
  })

export const browseCommunityRepo = (
  repo: string,
  root = '',
): Promise<{ readonly repo: string; readonly root: string; readonly entries: readonly CommunityEntry[] }> =>
  callJson(`/community/browse?repo=${encodeURIComponent(repo)}&root=${encodeURIComponent(root)}`)

export const importCommunityItem = (repo: string, path: string): Promise<{ readonly job: CommunityJobView }> =>
  callJson('/community/import', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ repo, path }),
  })

export const fetchCommunityJob = (): Promise<{ readonly job: CommunityJobView }> =>
  callJson('/community/job')

export interface OpenAiEndpointDraft {
  readonly id?: string | undefined
  readonly kind?: string | undefined
  readonly extra?: Readonly<Record<string, string>> | undefined
  readonly name: string
  readonly baseUrl: string
  readonly apiKey?: string | undefined
  readonly model: string
  readonly responseFormat: OpenAiAudioFormat
  readonly voices: readonly {
    readonly id?: string | undefined
    readonly name: string
    readonly voice: string
    readonly model?: string | undefined
  }[]
}

export const saveOpenAiEndpoint = (endpoint: OpenAiEndpointDraft): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/openai/endpoint', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(endpoint),
  })

/** 用表单里正填着的 Key，把这家全部的声音取回来。 */
export const fetchServiceVoices = async (draft: Omit<OpenAiEndpointDraft, 'name' | 'voices'>, locale: 'zh' | 'en'): Promise<readonly VoiceRow[]> =>
  (await callJson<{ readonly voices: readonly VoiceRow[] }>('/openai/voices', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...draft, locale }),
  })).voices

export const deleteOpenAiEndpoint = (id: string): Promise<RawVoiceState> =>
  callJson<RawVoiceState>('/openai/endpoint/delete', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id }),
  })
