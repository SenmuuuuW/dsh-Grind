/**
 * 正式的耳朵：麦克风录，宿主端转成字。一段一段按先后转，后说的不会跑到前面。
 * 哪一段没转成，后面的先等着，声音还留着，学习者能点「再试一次」；说过的话不会白说。
 */
import type { Locale } from '../../../model/lecture/types.js'
import { API_BASE } from '../../api-base.js'
import { EarError } from './ear.js'
import type { Ear, EarHooks, EarOffer, EarTrouble, Hearing } from './ear.js'
import { canRecord, openMic, wavOf } from './mic.js'
import type { Clip, Mic } from './mic.js'

const BASE = `${API_BASE}/hear`
const WAIT_MS = 70_000
type Way = 'local' | 'cloud'
const TROUBLES: readonly EarTrouble[] = ['no-account', 'no-balance', 'busy']

async function toText(clip: Clip, way: Way, locale: Locale, signal: AbortSignal): Promise<string> {
  const reply = await fetch(`${BASE}/text?way=${way}&lang=${locale}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: await wavOf(clip), signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT_MS)]) })
  const body = (await reply.json().catch(() => ({}))) as { ok?: boolean; text?: unknown; error?: { code?: string } }
  if (!reply.ok || typeof body.text !== 'string') throw new EarError(TROUBLES.find((one) => one === body.error?.code) ?? 'failed')
  return body.text
}

/** `turn` 把一段声音变成字。单独传进来，测试时不用真的麦克风。 */
export function micEar(kind: Way, turn: (clip: Clip, signal: AbortSignal) => Promise<string>, listen: typeof openMic = openMic): Ear {
  return {
    kind,
    async open(tag: number, hooks: EarHooks): Promise<Hearing> {
      const waiting: Clip[] = []
      const gone = new AbortController()
      let busy = false
      let stuck = false
      let ended: (() => void)[] = []
      const settle = (): void => { if (waiting.length === 0 || stuck || gone.signal.aborted) { for (const done of ended) done(); ended = [] } }
      const work = async (): Promise<void> => {
        if (busy) return
        busy = true
        stuck = false
        while (waiting.length > 0 && !gone.signal.aborted) {
          const clip = waiting[0]!
          try {
            const text = await turn(clip, gone.signal)
            if (gone.signal.aborted) break
            waiting.shift()
            hooks.onText(text, clip.tag)
            hooks.onPending(waiting.length)
          } catch (error) {
            if (gone.signal.aborted) break
            stuck = true
            hooks.onTrouble(error instanceof EarError ? error.trouble : 'failed')
            break
          }
        }
        busy = false
        settle()
      }
      const mic: Mic = await listen(tag, {
        onLevel: hooks.onLevel,
        onClip: (clip) => { waiting.push(clip); hooks.onPending(waiting.length); if (!stuck) void work() },
        onLost: () => hooks.onTrouble('no-mic'),
      })
      return {
        mark: (next) => mic.mark(next),
        stop: () => { mic.stop(); hooks.onLevel(0, false); return new Promise((done) => { ended.push(done); if (!busy) settle() }) },
        retry: () => { void work() },
        drop: () => { gone.abort(); mic.drop(); settle() },
      }
    },
  }
}

export async function hostEars(locale: Locale): Promise<EarOffer> {
  if (!canRecord()) return { ears: [], lack: 'no-mic' }
  try {
    const { ways = [], lack } = (await (await fetch(`${BASE}/state`)).json()) as { ways?: readonly Way[]; lack?: 'no-account' | 'unprepared' }
    return { ears: ways.map((way) => micEar(way, (clip, signal) => toText(clip, way, locale, signal))), ...(ways.length === 0 ? { lack: lack ?? 'unknown' } : {}) }
  } catch { return { ears: [], lack: 'unknown' } }
}
