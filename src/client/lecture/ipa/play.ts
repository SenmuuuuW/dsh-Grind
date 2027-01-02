/**
 * 点击白板上的音标按钮时，从内置单文件音频雪碧图里精确截取对应音素播放。
 * 不经过导师 TTS，离线分享页也能直接播。
 */
import { IPA_SPRITE } from '../../../model/lecture/ipa-tap.js'
import spriteUrl from './en.mp3'

let ctx: AudioContext | null = null
let decoded: Promise<AudioBuffer> | null = null
let active: { stop: () => void } | null = null

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    try { ctx = new Ctor() } catch { return null }
  }
  return ctx
}

function loadBuffer(ac: AudioContext): Promise<AudioBuffer> {
  decoded ??= fetch(spriteUrl)
    .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer() })
    .then((buf) => ac.decodeAudioData(buf))
    .catch((err) => { decoded = null; throw err })
  return decoded
}

/** 播放指定英语音素；同一时间只播一个，连点立即切换。返回停止函数。 */
export function playIpa(key: string, onEnd?: () => void): () => void {
  const span = IPA_SPRITE[key]
  if (!span) { onEnd?.(); return () => undefined }
  active?.stop()
  const ac = audioContext()
  if (!ac) { onEnd?.(); return () => undefined }
  let stopped = false
  let source: AudioBufferSourceNode | null = null
  const stop = (): void => {
    if (stopped) return
    stopped = true
    try { source?.stop() } catch { /* 已自然结束 */ }
    source = null
    if (active?.stop === stop) active = null
    onEnd?.()
  }
  active = { stop }
  // 等待 AudioContext 进入 running（兼容桌面 suspended 与 iOS Safari interrupted），避免 onended 永不触发
  const ready = ac.state === 'running' ? Promise.resolve() : ac.resume()
  void Promise.all([ready, loadBuffer(ac)]).then(([, buffer]) => {
    if (stopped || ac.state !== 'running') { stop(); return }
    const node = ac.createBufferSource()
    node.buffer = buffer
    node.connect(ac.destination)
    source = node
    node.onended = () => stop()
    node.start(0, span[0] / 1000, span[1] / 1000)
  }).catch(() => stop())
  return stop
}
