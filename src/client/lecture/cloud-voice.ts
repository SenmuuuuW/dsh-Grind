/**
 * 宿主合成的声音（DeepSeek、GPT-SoVITS、学习者自己接的服务）：宿主负责合成，这里只管提前备好和播放。学习者自己选了才会用。
 *
 * - 哪一句没拿到，就换电脑自带的声音接着讲，不让课停下来；念到一半断了，也从断的地方接着念。只换那一句，后面的接着试。
 * - 没有账号、余额不够、没设置好的，再试也没用，才一直换下去。
 * - GPT-SoVITS 头一次要加载模型，等得久一些，同时用 `onStatus('starting')` 说一声；加载好了才提前备后面的，不跟第一句抢显卡和内存。
 */
import type { CloudVoice } from '../../model/lecture/timing.js'
import type { Locale } from '../../model/lecture/types.js'
import { API_BASE } from '../api-base.js'
import { stoppedAt } from './playing.js'
import type { SpeakOptions, Voice } from './voice.js'

const BASE = `${API_BASE}/voice`
/** 一句话等这么久还没合成好，就先用别的声音。 */
const WAIT_MS = 12_000
/** 学习者自己接的服务，有装在自己电脑上现算的，多等一会儿。 */
const WAIT_OWN_MS = 25_000
/** 上一句刚断过，这一句就不等那么久。 */
const WAIT_AGAIN_MS = 4_000
/** GPT-SoVITS 头一次开口前要加载模型，最多等这么久。 */
const GPTSOVITS_COLD_MS = 95_000
/** 加载好以后，一句最多等这么久：再慢，听课就不像话了。 */
const GPTSOVITS_WARM_MS = 25_000
const GPTSOVITS_AGAIN_MS = 10_000
/** 连着断了两句、三句……，先歇这么久再试，免得每一句前面都停一下。 */
const RESTS_MS = [15_000, 60_000]
/** 超过这么久没回就提示正在启动 GPT-SoVITS。 */
const GPTSOVITS_HINT_MS = 1_500
/** GPT-SoVITS 用的是自己的电脑，不花钱，多备几句；别的按字数收费，学习者中途走了就白花，只备两句。 */
const GPTSOVITS_PREFETCH = 12
const PAID_PREFETCH = 2
/** 开播或切句后的短暂防抖：连点下一句时避免触发无用预取占住单线程推理锁。 */
const PREFETCH_DEBOUNCE_MS = 280
const KEEP = 64
/** 放着放着不动了，过这么久就当它断了。 */
const STALL_MS = 4_000
/** `lost`：哪种声音都连着几句没念出来。 */
export type CloudProblem = 'no-account' | 'no-balance' | 'not-configured' | 'busy' | 'offline' | 'failed' | 'lost'
export type RemoteStatus = 'starting' | 'ready'
/** 这几种过一会儿可能就好了，说一声就够。 */
export const PASSING = ['busy', 'offline', 'failed', 'lost'] as const satisfies readonly CloudProblem[]

export class RemoteVoiceError extends Error {
  constructor(readonly code: string, readonly detail?: string) {
    super(detail || code)
  }
}

export async function cloudReady(): Promise<boolean> {
  try { return ((await (await fetch(`${BASE}/state`)).json()) as { ready?: boolean }).ready === true } catch { return false }
}

interface ClipRequest {
  readonly text: string
  readonly voice: string
  readonly locale?: Locale | undefined
  readonly priority?: 'play' | 'prefetch' | undefined
  readonly legacy?: boolean | undefined
}

async function clip({ text, voice, locale, priority, legacy }: ClipRequest): Promise<string> {
  const payload = legacy
    ? { text, voice }
    : { text, voice, ...(locale ? { locale } : {}), ...(priority ? { priority } : {}) }
  const reply = await fetch(`${BASE}/speak`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!reply.ok) {
    const body = (await reply.json().catch(() => ({}))) as { error?: { code?: string; message?: string } }
    throw new RemoteVoiceError(body.error?.code ?? 'failed', body.error?.message)
  }
  return URL.createObjectURL(await reply.blob())
}

export interface RemoteVoiceOptions {
  readonly locale?: Locale | undefined
  /** 没念成的那一句换谁来念。不给的话直接报没念成。 */
  readonly backup?: Voice | undefined
  readonly onTrouble: (problem: CloudProblem, detail?: string) => void
  readonly onStatus?: ((status: RemoteStatus) => void) | undefined
  readonly legacy?: boolean | undefined
  readonly warmed?: boolean | undefined
  /** 仅在发给远端合成接口前转换朗读文本，不影响字幕进度和本地兜底声音。 */
  readonly read?: ((text: string) => string) | undefined
}

export function remoteVoice(choice: string, { locale, backup, onTrouble, onStatus, legacy, warmed: initiallyWarm, read }: RemoteVoiceOptions): Voice {
  const isGptSovits = choice.startsWith('gptsovits:')
  const clips = new Map<string, Promise<string>>()
  let warmed = initiallyWarm ?? !isGptSovits
  const prefetchQueue: string[] = []
  let prefetching = false
  let pendingPlays = 0
  let prefetchTimer: ReturnType<typeof setTimeout> | undefined
  let broken = false
  let missed = 0
  let restUntil = 0
  const off = (): boolean => broken || Date.now() < restUntil
  const ahead = isGptSovits ? GPTSOVITS_PREFETCH : PAID_PREFETCH

  const cancelPrefetchTimer = (): void => {
    if (prefetchTimer !== undefined) { clearTimeout(prefetchTimer); prefetchTimer = undefined }
  }

  const load = (text: string, priority: 'play' | 'prefetch'): Promise<string> => {
    const known = clips.get(text)
    if (known) return known
    const spoken = read ? read(text) : text
    const next = clip({ text: spoken, voice: choice, locale, priority, legacy })
    clips.set(text, next)
    // 没拿到的不留着，下次再要
    next.catch(() => clips.delete(text))
    for (const [old, url] of clips) {
      if (clips.size <= KEEP) break
      clips.delete(old)
      void url.then((href) => URL.revokeObjectURL(href), () => undefined)
    }
    return next
  }

  /** 串行预取队列：仅在无当前播放合成任务时后台逐句缓存，避免跟用户当前句抢单线程推理锁。 */
  const drainPrefetch = (): void => {
    if (prefetching || pendingPlays > 0 || (isGptSovits && !warmed)) return
    while (prefetchQueue.length > 0) {
      const next = prefetchQueue.shift()!
      if (clips.has(next)) continue
      prefetching = true
      void load(next, 'prefetch').then(
        () => { prefetching = false; drainPrefetch() },
        () => { prefetching = false },
      )
      return
    }
  }

  const schedulePrefetch = (): void => {
    if (!isGptSovits || prefetching || pendingPlays > 0 || !warmed || prefetchQueue.length === 0) return
    cancelPrefetchTimer()
    prefetchTimer = setTimeout(() => { prefetchTimer = undefined; drainPrefetch() }, PREFETCH_DEBOUNCE_MS)
  }

  return {
    silent: false,
    prefetchCount: ahead,
    markWarmed: () => { warmed = true; schedulePrefetch() },
    prepare: (texts) => {
      if (off()) return
      const batch = texts.slice(0, ahead)
      if (!isGptSovits) {
        for (const text of batch) load(text, 'prefetch').catch(() => undefined)
        return
      }
      // 每次按最新位置替换待预取列表，避免跳段后旧段落继续占着本地算力
      prefetchQueue.length = 0
      for (const text of batch) {
        if (!clips.has(text) && !prefetchQueue.includes(text)) prefetchQueue.push(text)
      }
      if (warmed) schedulePrefetch()
    },
    speak(text, asked) {
      cancelPrefetchTimer()
      /** 念到第几个字了。换别的声音时从这里接着念。 */
      let at = asked.from ?? 0
      let begun = false
      const options: SpeakOptions = {
        ...asked,
        onStart: () => { if (!begun) { begun = true; asked.onStart() } },
        onProgress: (index) => { at = Math.max(at, index); asked.onProgress(index) },
      }
      const instead = (): (() => void) => {
        if (backup) return backup.speak(text, { ...options, from: at > 0 ? stoppedAt(text, at, 0, options.rate) : 0 })
        options.onFail()
        return () => {}
      }
      if (off()) return instead()
      let stop = (): void => {}
      let live = true
      /** 这一句已经换了别的声音，迟到的就不放了，免得两个声音叠在一起。 */
      let given = false
      let notifiedStarting = false
      const cold = isGptSovits && !warmed
      const clearStatus = (): void => { clearTimeout(hintTimer); if (notifiedStarting) { notifiedStarting = false; onStatus?.('ready') } }
      const hintTimer = cold ? setTimeout(() => { if (live && !given) { notifiedStarting = true; onStatus?.('starting') } }, GPTSOVITS_HINT_MS) : undefined
      const giveUp = (problem: string, detail?: string): void => {
        if (!live || given) return
        given = true
        clearTimeout(late)
        clearStatus()
        stop()
        const known = (['no-account', 'no-balance', 'not-configured', 'busy', 'offline'] as const).find((one) => one === problem) ?? 'failed'
        broken = known === 'no-account' || known === 'no-balance' || known === 'not-configured'
        missed += 1
        // 模型都没加载起来的，下一句别再等一分半
        if (missed > 1 || cold) restUntil = Date.now() + RESTS_MS[cold ? RESTS_MS.length - 1 : Math.min(missed - 2, RESTS_MS.length - 1)]!
        // 连着断的只说一次
        if (broken || missed === 1) onTrouble(known, detail)
        stop = instead()
      }
      const patience = isGptSovits ? (missed > 0 ? GPTSOVITS_AGAIN_MS : cold ? GPTSOVITS_COLD_MS : GPTSOVITS_WARM_MS) : missed > 0 ? WAIT_AGAIN_MS : choice.startsWith('openai:') ? WAIT_OWN_MS : WAIT_MS
      const late = setTimeout(() => giveUp('busy'), patience)
      const needsFetch = isGptSovits && !clips.has(text)
      if (needsFetch) pendingPlays += 1
      const fetched = (): void => {
        if (!needsFetch) return
        pendingPlays = Math.max(0, pendingPlays - 1)
        if (pendingPlays === 0 && warmed) schedulePrefetch()
      }
      load(text, 'play').then(
        (url) => {
          fetched()
          if (!live || given) return
          clearStatus()
          stop = play(url, text, options, () => {
            clearTimeout(late)
            warmed = true
            if (missed > 0) onStatus?.('ready')
            missed = 0
            schedulePrefetch()
          }, () => giveUp('failed', 'audio playback failed'))
        },
        (error: unknown) => {
          fetched()
          if (error instanceof RemoteVoiceError) giveUp(error.code, error.detail)
          else giveUp('failed', error instanceof Error ? error.message : undefined)
        },
      )
      return () => { live = false; cancelPrefetchTimer(); clearTimeout(late); clearStatus(); stop() }
    },
  }
}

/** DeepSeek 的声音。 */
export function cloudVoice(id: CloudVoice, backup: Voice | undefined, onTrouble: (problem: CloudProblem, detail?: string) => void, read?: (text: string) => string): Voice {
  return remoteVoice(id, { backup, onTrouble, legacy: true, read })
}

function play(url: string, text: string, { rate, from = 0, onStart, onProgress, onEnd }: SpeakOptions, heard: () => void, fail: () => void): () => void {
  const audio = new Audio(url)
  let live = true
  let frame = 0
  audio.playbackRate = rate
  if (from > 0) audio.onloadedmetadata = () => { if (Number.isFinite(audio.duration)) audio.currentTime = (from / text.length) * audio.duration }
  // 没有逐字的位置，就按放到几成来估
  const follow = (): void => {
    if (!live) return
    if (audio.duration > 0 && Number.isFinite(audio.duration)) onProgress(Math.floor((audio.currentTime / audio.duration) * text.length))
    frame = requestAnimationFrame(follow)
  }
  // 耳机断开、别的软件抢走声音，会把它停在半路，也不报错：先请它接着放，放不动就换别的声音
  let [seen, still] = [-1, 0]
  const watch = setInterval(() => {
    if (audio.ended) return
    still = audio.currentTime === seen ? still + 1_000 : 0
    seen = audio.currentTime
    if (still >= STALL_MS) over(fail)()
    else if (still > 0 && audio.paused) audio.play().catch(() => undefined)
  }, 1_000)
  const over = (then: () => void) => () => { if (live) { live = false; cancelAnimationFrame(frame); clearInterval(watch); audio.pause(); then() } }
  audio.onplaying = () => { if (live) { heard(); onStart(); follow() } }
  audio.onended = over(onEnd)
  audio.onerror = over(fail)
  audio.play().catch(over(fail))
  return () => { live = false; cancelAnimationFrame(frame); clearInterval(watch); audio.pause() }
}
