/** 只给 WebSocket、没有普通接口的那几家：连上，发一段，把推回来的声音一片一片收齐。 */
import { VoiceFault } from './run.js'
import type { Net } from './run.js'
import { reasonIn } from './sound.js'

/** 收到一条消息以后：这片声音、是不是说完了、是不是出错了、还要接着发什么。 */
export interface Heard {
  readonly sound?: Buffer | undefined
  readonly done?: boolean | undefined
  readonly fault?: unknown
  readonly send?: readonly string[] | undefined
}

export interface Talk {
  readonly url: string
  /** 一连上就发的。 */
  readonly first: readonly string[]
  readonly hear: (message: unknown) => Heard
  /** 有的把声音单独用二进制发。 */
  readonly binary?: boolean | undefined
}

export function talk({ url, first, hear, binary = false }: Talk, { signal, dial = (to) => new WebSocket(to) }: Net): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []
    let over = false
    const line = dial(url)
    line.binaryType = 'arraybuffer'
    const end = (error?: unknown): void => {
      if (over) return
      over = true
      signal.removeEventListener('abort', cut)
      try { line.close() } catch { /* 已经断了 */ }
      if (error === undefined && parts.length > 0) resolve(Buffer.concat(parts))
      else reject(error ?? new VoiceFault(undefined, 'no audio in the reply'))
    }
    const cut = (): void => end(signal.reason)
    if (signal.aborted) return cut()
    signal.addEventListener('abort', cut)
    line.onopen = () => { for (const one of first) line.send(one) }
    // 钥匙不对的，握手那一步就被挡下来了，这里拿不到对方说了什么
    line.onerror = () => end(new VoiceFault(undefined, 'the connection was refused. Check the keys'))
    // 还没说「说完了」就断的，收到的只有半句
    line.onclose = () => end(new VoiceFault(undefined, 'the connection closed early'))
    line.onmessage = ({ data }: MessageEvent) => {
      if (over) return
      if (typeof data !== 'string') { if (binary) parts.push(Buffer.from(data as ArrayBuffer)); return }
      let message: unknown
      try { message = JSON.parse(data) as unknown } catch { return }
      const { sound, done, fault, send = [] } = hear(message)
      if (fault !== undefined) return end(new VoiceFault(undefined, (reasonIn(fault) ?? 'failed').slice(0, 200)))
      if (sound && sound.length > 0) parts.push(sound)
      for (const one of send) line.send(one)
      if (done) end()
    }
  })
}
