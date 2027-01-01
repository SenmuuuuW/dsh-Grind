/**
 * 语音合成引擎：统一承接 DeepSeek、Windows SAPI（含 NaturalVoiceSAPIAdapter）、GPT-SoVITS（本地托管/远程）和学习者自己接的服务（见 `../voices/`）。
 *
 * - 只有学习者自己选了对应音色才会调用。默认用电脑自带的语音。
 * - DeepSeek 账号向宿主要（只发给 DeepSeek 自己的地址）；其他来源的密钥仅保存在本机 `0o600` 配置文件里，绝不写进日志和前端响应。
 * - 合成过的音频存在系统的临时文件夹里，马上重听不用再合成。放多了就先丢最早的。
 */
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'

import { CLOUD_VOICES } from '../../model/lecture/timing.js'
import { isAllowedTtsUrl, parseVoiceChoice } from '../../model/tts-types.js'
import type { OpenAiAudioFormat, OpenAiTtsEndpoint, OpenAiTtsVoice } from '../../model/tts-types.js'
import type { WebServerLike } from '../http.js'
import { say, voicesFrom } from '../voices/index.js'
import { VoiceFault } from '../voices/run.js'
import { soundType } from '../voices/sound.js'
import { promptSession } from '../tutor/prompt.js'
import { GptSovitsError, GptSovitsRuntime } from './gptsovits.js'
import type { QueuePriority } from './gptsovits.js'
import { GptSovitsInstaller } from './gptsovits-install.js'
import { SapiVoiceError, sapiSpeak } from './sapi-voice.js'
import { TtsCommunity } from './tts-community.js'
import { TtsStore } from './tts-config.js'
import { createVoiceHandler } from './voice-http.js'

export { createVoiceHandler } from './voice-http.js'
export type { VoiceHandlerExtras } from './voice-http.js'
export { openAiSpeechUrl } from '../voices/openai.js'

export const VOICE_PREFIX = '/diagnostic-tutor/voice'
const ENDPOINT = 'https://api.deepseek.com/v1/tools/tts'
const KEY_NAME = 'DEEPSEEK_API_KEY'
const TIMEOUT_MS = 30_000
/** 自己接的服务慢一些：有的要先换令牌，有的把一句话拆成几段，装在自己电脑上的还要现算。 */
const OWN_TIMEOUT_MS = 60_000
const KEEP_BYTES = 300 * 1024 * 1024
const AGAIN_MS = 500
const LOG = 'trouble.log'
const LOG_LINES = 200

const MIME_BY_FORMAT: Record<OpenAiAudioFormat, string> = {
  wav: 'audio/wav', mp3: 'audio/mpeg', opus: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac',
}
const EXT_BY_MIME: Record<string, string> = {
  'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/aac': 'aac', 'audio/flac': 'flac',
}

/** `offline`：根本没连上。`failed`：连上了，对方出了错，或者回来的不是声音。 */
export type SpeechProblem = 'no-account' | 'no-balance' | 'busy' | 'offline' | 'failed' | 'not-configured'
const PROBLEMS: Record<number, SpeechProblem> = { 401: 'no-account', 402: 'no-balance', 403: 'no-account', 429: 'busy', 503: 'busy', 504: 'busy' }
export class SpeechError extends Error {
  readonly detail?: string | undefined
  constructor(readonly code: SpeechProblem, detail?: string) {
    super(detail || code)
    this.detail = detail
  }
}

export interface AudioClip {
  readonly audio: Buffer
  readonly contentType: string
}

/** 宿主的账号服务里，这里用得到的那一小块。 */
interface Credentials { resolve(ref: string): Promise<{ value: string } | undefined>; describe(ref: string): Promise<{ configured: boolean }> }
interface Account { resolveToken(url: string): Promise<string | undefined> }
export interface Keys { ready(): Promise<boolean>; key(): Promise<string | undefined> }
const serviceOf = <T>(ctx: Context, name: string): T | undefined => (ctx.get as (name: string) => unknown)(name) as T | undefined
/** 只认填好的 API Key。配音用这个：它不收账号登录的令牌，带过去只会回 401。 */
export function apiKey(ctx: Context): Keys {
  return {
    ready: async () => (await serviceOf<Credentials>(ctx, 'credentials')?.describe(KEY_NAME))?.configured === true,
    key: async () => (await serviceOf<Credentials>(ctx, 'credentials')?.resolve(KEY_NAME))?.value,
  }
}
/** 没填 API Key 的，用在 DSH 里登录的账号。语音识别用这个。 */
export function hostKeys(ctx: Context): Keys {
  const own = apiKey(ctx)
  const token = async (): Promise<string | undefined> => serviceOf<Account>(ctx, 'deepseekAccount')?.resolveToken(ENDPOINT)
  return { ready: async () => (await own.ready()) || (await token()) !== undefined, key: async () => (await own.key()) ?? token() }
}

/** 一边合成一边返回的 WAV，文件头里的长度是占位的。按实际收到的写回去，播放器才知道有多长。 */
export function fixLength(wav: Buffer): Buffer {
  const data = wav.indexOf('data', 12, 'latin1')
  if (wav.toString('latin1', 0, 4) !== 'RIFF' || data < 0 || data + 8 >= wav.length) throw new SpeechError('failed')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.writeUInt32LE(wav.length - data - 8, data + 4)
  return wav
}

/** 为什么没连上。只取系统给的错误代号：原来的话里可能带着请求头。 */
function reasonOf(error: unknown): string {
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  const code = (error as { cause?: { code?: unknown } } | undefined)?.cause?.code
  return typeof code === 'string' && /^[A-Z0-9_]{2,40}$/.test(code) ? code : 'network'
}

export interface SpeechProviders {
  readonly store?: TtsStore | undefined
  readonly runtime?: GptSovitsRuntime | undefined
  readonly sapi?: { speak(text: string, voice: string): Promise<Buffer> } | undefined
}

export class Speech {
  /** 同一句话正在合成时，后来的等同一份，不多花一份钱或重复推理。 */
  readonly #pending = new Map<string, Promise<AudioClip>>()

  constructor(
    readonly keys: Keys,
    private readonly send: typeof fetch = fetch,
    private readonly dir = join(tmpdir(), 'dsh-diagnostic-tutor-voice'),
    private readonly againMs = AGAIN_MS,
    readonly providers: SpeechProviders = {},
  ) {}

  /** 兼容旧调用：直接用 DeepSeek 音色名合成 WAV。 */
  speak(text: string, voice: string): Promise<Buffer> {
    return this.#cached(
      `${voice}\n${text}`,
      'audio/wav',
      async () => ({ audio: await this.#synthesizeDeepSeek(text, voice), contentType: 'audio/wav' }),
    ).then(({ audio }) => audio)
  }

  /** 按多来源音色标识合成音频（支持 `stella`/`tide`、`deepseek:*`、`sapi:*`、`gptsovits:*`、`openai:*:*`）。 */
  async speakChoice(
    text: string,
    rawVoice: string,
    options: { readonly locale?: 'zh' | 'en'; readonly priority?: QueuePriority } = {},
  ): Promise<AudioClip> {
    if ((CLOUD_VOICES as readonly string[]).includes(rawVoice)) {
      return { audio: await this.speak(text, rawVoice), contentType: 'audio/wav' }
    }
    const parsed = parseVoiceChoice(rawVoice)
    if (parsed.provider === 'deepseek') {
      return { audio: await this.speak(text, parsed.voice), contentType: 'audio/wav' }
    }
    if (parsed.provider === 'sapi') {
      const sapi = this.providers.sapi ?? { speak: sapiSpeak }
      const fingerprint = JSON.stringify(['sapi', parsed.name, text])
      return this.#cached(fingerprint, 'audio/wav', async () => {
        try {
          const audio = await sapi.speak(text, parsed.name)
          return { audio: fixLength(audio), contentType: 'audio/wav' }
        } catch (error) {
          if (error instanceof SpeechError) throw error
          if (error instanceof SapiVoiceError) throw new SpeechError(error.code, error.message)
          throw new SpeechError('failed', error instanceof Error ? error.message : undefined)
        }
      })
    }
    const store = this.providers.store
    if (!store) throw new SpeechError('not-configured')
    await store.reload()

    if (parsed.provider === 'gptsovits') {
      const runtime = this.providers.runtime
      const cfg = store.config.gptsovits
      const voice = cfg.voices.find((one) => one.id === parsed.voiceId)
      if (!runtime || !voice) throw new SpeechError('not-configured')
      const refPath = store.resolveRefAudio(voice.refAudio)
      if (!refPath) throw new SpeechError('not-configured')
      // 即使命中磁盘缓存，也刷新空闲计时器，避免听课过程中被误关
      runtime.touch(cfg.idleMinutes)
      const locale = options.locale ?? 'zh'
      const fingerprint = JSON.stringify([
        'gptsovits', cfg.baseUrl, cfg.version, voice.id, refPath, voice.promptText, voice.promptLang, voice.textLang,
        voice.gptWeights ?? '', voice.sovitsWeights ?? '', locale, text,
      ])
      return this.#cached(fingerprint, 'audio/wav', async () => {
        try {
          const raw = await runtime.synthesize(cfg, store.effectiveInstallDir(cfg), voice, refPath, text, locale, options.priority ?? 'play')
          return { audio: raw.toString('latin1', 0, 4) === 'RIFF' ? fixLength(raw) : raw, contentType: 'audio/wav' }
        } catch (error) {
          if (error instanceof GptSovitsError) throw new SpeechError(error.code, error.message)
          if (error instanceof SpeechError) throw error
          throw new SpeechError('failed', error instanceof Error ? error.message : undefined)
        }
      })
    }

    if (parsed.provider === 'openai') {
      const endpoint = store.config.openai.find((one) => one.id === parsed.endpointId)
      const voice = endpoint?.voices.find((one) => one.id === parsed.voiceId)
      if (!endpoint || !voice) throw new SpeechError('not-configured')
      const model = voice.model || endpoint.model
      const contentType = MIME_BY_FORMAT[endpoint.responseFormat]
      const fingerprint = JSON.stringify(['openai', endpoint.baseUrl, model, voice.voice, endpoint.responseFormat, text, ...(endpoint.kind ? [endpoint.kind, endpoint.extra ?? {}] : [])])
      return this.#cached(fingerprint, contentType, async () => this.#synthesizeOpenAi(endpoint, voice, text))
    }

    throw new SpeechError('not-configured')
  }

  #cached(fingerprint: string, defaultMime: string, make: () => Promise<AudioClip>): Promise<AudioClip> {
    const name = createHash('sha256').update(fingerprint).digest('hex').slice(0, 40)
    const key = `${name}.${EXT_BY_MIME[defaultMime] ?? 'wav'}`
    const running = this.#pending.get(key)
    if (running) return running
    const work = this.#load(join(this.dir, key), defaultMime, make).finally(() => this.#pending.delete(key))
    this.#pending.set(key, work)
    return work
  }

  async #load(file: string, defaultMime: string, make: () => Promise<AudioClip>): Promise<AudioClip> {
    const kept = await readFile(file).catch(() => undefined)
    if (kept) return { audio: kept, contentType: soundType(kept) ?? defaultMime }
    const clip = await make()
    await this.#keep(file, clip.audio).catch(() => undefined)
    return clip
  }

  async #synthesizeDeepSeek(text: string, voice: string): Promise<Buffer> {
    const key = await this.keys.key()
    if (!key) throw new SpeechError('no-account')
    for (let tries = 1; ; tries += 1) {
      const from = Date.now()
      let status: number | undefined
      let why = 'not-audio'
      try {
        const reply = await this.send(ENDPOINT, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify({ text, voice_id: voice, format: 'wav' }),
        })
        status = reply.status
        if (reply.ok) return fixLength(Buffer.from(await reply.arrayBuffer()))
        why = `http-${status}`
      } catch (error) {
        if (!(error instanceof SpeechError)) why = reasonOf(error)
      }
      await this.#note({ at: new Date().toISOString(), why, ms: Date.now() - from, chars: text.length, tries }).catch(() => undefined)
      const again = tries === 1 && (status === undefined ? why !== 'timeout' : [500, 502, 503].includes(status))
      if (!again) throw new SpeechError(status === undefined ? (why === 'timeout' ? 'busy' : 'offline') : PROBLEMS[status] ?? 'failed')
      await new Promise((resolve) => setTimeout(resolve, this.againMs))
    }
  }

  /** 学习者正在填的那一家有哪些声音。还没存，所以按表单里的来。 */
  async voicesOf(service: Parameters<typeof voicesFrom>[0], locale: 'zh' | 'en'): Promise<Awaited<ReturnType<typeof voicesFrom>>> {
    if (!isAllowedTtsUrl(service.baseUrl)) throw new SpeechError('not-configured')
    try { return await voicesFrom(service, locale === 'zh' ? '你好' : 'the voice', { send: this.send, signal: AbortSignal.timeout(TIMEOUT_MS) }) } catch (error) { throw this.#problem(service, error).as }
  }

  /** 把对方说的话翻成几种毛病，密钥先涂掉。 */
  #problem(service: Pick<OpenAiTtsEndpoint, 'apiKey' | 'extra'>, error: unknown): { readonly as: SpeechError; readonly why: string; readonly again: boolean } {
    if (error instanceof SpeechError) return { as: new SpeechError('failed', error.detail ?? 'not-audio'), why: 'not-audio', again: false }
    if (!(error instanceof VoiceFault)) {
      const why = reasonOf(error)
      return { as: new SpeechError(why === 'timeout' ? 'busy' : 'offline', why), why, again: why !== 'timeout' }
    }
    const { status = 0 } = error
    const said = [service.apiKey ?? '', ...Object.entries(service.extra ?? {}).flatMap(([name, value]) => (/id|key/i.test(name) ? [value] : []))].filter((one) => one.length >= 8).reduce((now, one) => now.replaceAll(one, '***'), error.said)
    if (status < 400) return { as: new SpeechError('failed', said || 'not-audio'), why: 'not-audio', again: false }
    return { as: new SpeechError(PROBLEMS[status] ?? 'failed', `HTTP ${status}${said ? `: ${said}` : ''}`), why: `http-${status}`, again: [500, 502, 503].includes(status) }
  }

  async #synthesizeOpenAi(endpoint: OpenAiTtsEndpoint, voice: OpenAiTtsVoice, text: string): Promise<AudioClip> {
    if (!isAllowedTtsUrl(endpoint.baseUrl)) throw new SpeechError('not-configured')
    for (let tries = 1; ; tries += 1) {
      const from = Date.now()
      try {
        const clip = await say(endpoint, voice, text, { send: this.send, signal: AbortSignal.timeout(OWN_TIMEOUT_MS) })
        return clip.contentType === 'audio/wav' ? { ...clip, audio: fixLength(clip.audio) } : clip
      } catch (error) {
        const { as, why, again } = this.#problem(endpoint, error)
        await this.#note({ at: new Date().toISOString(), provider: endpoint.kind ?? 'openai', why, ms: Date.now() - from, chars: text.length, tries }).catch(() => undefined)
        if (tries > 1 || !again) throw as
        await new Promise((resolve) => setTimeout(resolve, this.againMs))
      }
    }
  }

  async #note(line: Record<string, string | number>): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    const file = join(this.dir, LOG)
    const before = (await readFile(file, 'utf8').catch(() => '')).split('\n').filter(Boolean)
    await writeFile(file, `${[...before, JSON.stringify(line)].slice(-LOG_LINES).join('\n')}\n`, { mode: 0o600 })
  }

  async #keep(file: string, bytes: Buffer): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    await writeFile(`${file}.part`, bytes, { mode: 0o600 })
    await rename(`${file}.part`, file)
    const files = await Promise.all(
      (await readdir(this.dir))
        .filter((name) => /^[0-9a-f]{40}\.(wav|mp3|ogg|aac|flac)$/.test(name))
        .map(async (name) => { const path = join(this.dir, name); const { size, mtimeMs } = await stat(path); return { path, size, mtimeMs } }),
    )
    let total = files.reduce((sum, { size }) => sum + size, 0)
    for (const { path, size } of files.sort((a, b) => a.mtimeMs - b.mtimeMs)) {
      if (total <= KEEP_BYTES) break
      await rm(path, { force: true })
      total -= size
    }
  }
}

export function registerVoiceHttp(ctx: Context, server: WebServerLike): () => void {
  const store = new TtsStore()
  const runtime = new GptSovitsRuntime()
  const installer = new GptSovitsInstaller()
  const community = new TtsCommunity()
  void store.open()
  const speech = new Speech(apiKey(ctx), fetch, undefined, undefined, { store, runtime })
  const disposeRoute = server.register({
    kind: 'prefix',
    path: VOICE_PREFIX,
    auth: 'required',
    handler: createVoiceHandler(speech, {
      store,
      runtime,
      installer,
      community,
      prompt: (sessionId, text) => promptSession(ctx, sessionId, text),
    }),
  })
  return () => {
    disposeRoute()
    installer.cancel()
    runtime.dispose()
  }
}
