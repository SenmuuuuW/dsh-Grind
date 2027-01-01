/** Windows SAPI 5 声音（任意 SAPI 引擎）：枚举解析、宿主路由、缓存与真机合成。 */
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import { failureOf, listSapiVoices, parseSapiVoiceList, sapiSpeak, SapiVoiceError } from '../../src/host/lecture/sapi-voice.js'
import { createVoiceHandler, Speech, VOICE_PREFIX } from '../../src/host/lecture/speech.js'

function wav(samples = 160): Buffer {
  const buf = Buffer.alloc(44 + samples)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples, 4); buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(24000, 24); buf.writeUInt32LE(48000, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(samples, 40)
  return buf
}

const sapiVoice = { name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', culture: 'zh-CN', gender: 'Female', age: 'Adult' }
const otherVoice = { name: 'Microsoft Huihui Desktop', culture: 'zh-CN', gender: 'Female', age: 'Adult' }

describe('SAPI 声音列表解析', () => {
  it('接受数组或单个对象，保留任意 SAPI 引擎的声音，去重并跳过坏行', () => {
    expect(parseSapiVoiceList('')).toEqual([])
    expect(parseSapiVoiceList('not json')).toEqual([])
    expect(parseSapiVoiceList(JSON.stringify(sapiVoice))).toEqual([sapiVoice])
    const rows = [sapiVoice, { ...sapiVoice, name: '  ' }, { name: 'Missing culture' }, otherVoice, sapiVoice]
    expect(parseSapiVoiceList(JSON.stringify(rows))).toEqual([sapiVoice, otherVoice])
  })
})

describe('没念成的原因', () => {
  it('看得懂的照说；PowerShell 包成 XML 的、读出来是乱码的，不给学习者看', () => {
    expect(failureOf(new Error('x'), 'first\r\nNo voice installed\r\n')).toBe('No voice installed')
    expect(failureOf(new Error('x'), '#< CLIXML\r\n<Objs Version="1.1.0.1"><S S="Error">SelectVoice_x000D__x000A_</S></Objs>')).toBe('failed')
    expect(failureOf(new Error('x'), Buffer.from([0xce, 0xde, 0xb7, 0xa8]).toString('utf8'))).toBe('failed')
    expect(failureOf(Object.assign(new Error('x'), { code: 'ENOENT' }), '')).toBe('enoent')
  })
})

describe('SAPI HTTP 路由与合成', () => {
  const invoke = async (handler: ReturnType<typeof createVoiceHandler>, method: string, path: string, body?: object) => {
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      body: undefined as unknown,
      setHeader(name: string, value: string) { this.headers[name.toLowerCase()] = value },
      end(value: unknown) { this.body = value },
    }
    const chunk = body === undefined ? undefined : Buffer.from(JSON.stringify(body))
    const req = Object.assign((async function* () { if (chunk) yield chunk })(), { method, url: VOICE_PREFIX + path })
    await handler(req as never, res as never, {})
    return res
  }

  it('列出宿主发现的所有 SAPI 声音；读取失败时不报错，返回空列表', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dt2-sapi-list-'))
    const speech = new Speech({ ready: async () => false, key: async () => undefined }, async () => { throw new Error('unused') }, dir, 0)
    const handler = createVoiceHandler(speech, { sapiVoices: async () => [sapiVoice, otherVoice] })
    const listed = await invoke(handler, 'GET', '/sapi/voices')
    expect(listed.statusCode).toBe(200)
    expect(JSON.parse(String(listed.body))).toEqual({ ok: true, voices: [sapiVoice, otherVoice] })
    const empty = createVoiceHandler(speech, { sapiVoices: async () => { throw new Error('no powershell') } })
    const failed = await invoke(empty, 'GET', '/sapi/voices')
    expect(failed.statusCode).toBe(200)
    expect(JSON.parse(String(failed.body))).toEqual({ ok: true, voices: [] })
  })

  it('按 sapi: 音色名合成并缓存同一句；失败映射成语音错误，非法名字退回去', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dt2-sapi-speak-'))
    const speak = vi.fn(async () => wav())
    const speech = new Speech({ ready: async () => false, key: async () => undefined }, async () => { throw new Error('unused') }, dir, 0, { sapi: { speak } })
    const handler = createVoiceHandler(speech)
    const voice = `sapi:${sapiVoice.name}`

    const invalid = await invoke(handler, 'POST', '/speak', { text: '你好', voice: 'sapi:   ' })
    expect(invalid.statusCode).toBe(400)

    const first = await invoke(handler, 'POST', '/speak', { text: '你好', voice, locale: 'zh', priority: 'play' })
    const second = await invoke(handler, 'POST', '/speak', { text: '你好', voice, locale: 'zh' })
    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(200)
    expect(first.headers['content-type']).toBe('audio/wav')
    expect(speak).toHaveBeenCalledTimes(1)
    expect(speak).toHaveBeenCalledWith('你好', sapiVoice.name)
    expect((first.body as Buffer).readUInt32LE(4)).toBe((first.body as Buffer).length - 8)

    const brokenDir = await mkdtemp(join(tmpdir(), 'dt2-sapi-broken-'))
    const broken = new Speech({ ready: async () => false, key: async () => undefined }, async () => { throw new Error('unused') }, brokenDir, 0, { sapi: { speak: async () => { throw new SapiVoiceError('not-configured', 'Windows SAPI is only available on Windows') } } })
    const failed = await invoke(createVoiceHandler(broken), 'POST', '/speak', { text: '你好', voice })
    expect(failed.statusCode).toBe(502)
    expect(JSON.parse(String(failed.body))).toMatchObject({ ok: false, error: { code: 'not-configured' } })
  })
})

describe('Windows SAPI 真机', () => {
  it('System.Speech 能枚举所有 SAPI 声音，并合成可播放的 WAV', async () => {
    if (process.platform !== 'win32') return
    const voices = await listSapiVoices()
    if (voices.length === 0) return
    const voice = voices.find((v) => /^zh/i.test(v.culture)) ?? voices[0]!
    expect(voice.name.length).toBeGreaterThan(0)
    const audio = await sapiSpeak('你好，这是一次语音测试。', voice.name)
    expect(audio.toString('latin1', 0, 4)).toBe('RIFF')
    expect(audio.toString('latin1', 8, 12)).toBe('WAVE')
    expect(audio.length).toBeGreaterThan(2000)
    expect(audio.readUInt32LE(24)).toBeGreaterThan(0)
    const other = voices.find((v) => v.name !== voice.name && (/Desktop/i.test(v.name) || !/Online/i.test(v.name))) ?? voices.find((v) => v.name !== voice.name)
    if (other) {
      const second = await sapiSpeak('Hello from another SAPI voice.', other.name)
      expect(second.toString('latin1', 0, 4)).toBe('RIFF')
    }
    const dir = await mkdtemp(join(tmpdir(), 'dt2-sapi-live-'))
    const speech = new Speech({ ready: async () => false, key: async () => undefined }, async () => { throw new Error('unused') }, dir, 0)
    const clip = await speech.speakChoice('你好，这是一次语音测试。', `sapi:${voice.name}`)
    expect(clip.contentType).toBe('audio/wav')
    expect(clip.audio.toString('latin1', 0, 4)).toBe('RIFF')
    expect(clip.audio.readUInt32LE(4)).toBe(clip.audio.length - 8)
  }, 30_000)
})
