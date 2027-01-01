/**
 * Windows SAPI 5 声音：枚举和合成都走 System.Speech，支持任何 SAPI 5 语音引擎
 * （如 NaturalVoiceSAPIAdapter、第三方 SAPI 引擎和系统自带 SAPI 声音）。
 * 浏览器 speechSynthesis 看不到只注册在 SAPI 里的声音，所以由宿主补齐。
 */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface SapiVoice {
  readonly name: string
  readonly culture: string
  readonly gender: string
  readonly age: string
}

export type SapiProblem = 'failed' | 'not-configured'

export class SapiVoiceError extends Error {
  constructor(readonly code: SapiProblem, detail?: string) {
    super(detail || code)
    this.name = 'SapiVoiceError'
  }
}

const LIST_SCRIPT = "$ErrorActionPreference = 'Stop'\n[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)\nAdd-Type -AssemblyName System.Speech\n$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer\ntry {\n  $items = @($synth.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object {\n    $v = $_.VoiceInfo\n    [ordered]@{ name = $v.Name; culture = $v.Culture.Name; gender = [string]$v.Gender; age = [string]$v.Age }\n  })\n  if ($items.Count -eq 0) { '[]' } else { ConvertTo-Json -InputObject $items -Compress -Depth 4 }\n} finally { $synth.Dispose() }"

const SPEAK_SCRIPT = "$ErrorActionPreference = 'Stop'\nAdd-Type -AssemblyName System.Speech\n$enc = [System.Text.Encoding]::UTF8\n$text = $enc.GetString([Convert]::FromBase64String($env:DTUTOR_SAPI_TEXT))\n$voice = $enc.GetString([Convert]::FromBase64String($env:DTUTOR_SAPI_VOICE))\n$out = $env:DTUTOR_SAPI_OUT\n$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer\ntry {\n  $synth.SelectVoice($voice)\n  $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)\n  $synth.SetOutputToWaveFile($out, $fmt)\n  $synth.Speak($text)\n} finally { $synth.Dispose() }"

export type SapiRunner = (script: string, env: NodeJS.ProcessEnv, timeout: number, maxBuffer: number) => Promise<{ readonly stdout: string; readonly stderr: string }>

/**
 * 没念成的原因，学习者会看到。PowerShell 输出被接走时，常把错误包成一串 XML（`#< CLIXML`），
 * 中文系统上还可能不是 UTF-8、读出来是乱码：这两种都不给他看，只说出了错。
 */
export function failureOf(error: unknown, stderr: string): string {
  const line = stderr.split(/\r?\n/).map((one) => one.trim()).filter((one) => one && !/^(#<|<)|\uFFFD/.test(one)).at(-1)
  if (line) return line.slice(0, 300)
  const code = (error as NodeJS.ErrnoException | undefined)?.code
  return typeof code === 'string' && /^[A-Z0-9_]{2,40}$/.test(code) ? code.toLowerCase() : 'failed'
}

const runPowerShell: SapiRunner = (script, env, timeout, maxBuffer) => new Promise((resolve, reject) => {
  const root = process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows'
  const file = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  execFile(file, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
    env, timeout, maxBuffer, windowsHide: true, encoding: 'utf8',
  }, (error, stdout, stderr) => {
    if (error) { reject(new SapiVoiceError('failed', failureOf(error, String(stderr ?? '')))); return }
    resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? '') })
  })
})

/** 解析 PowerShell 输出的声音列表。重复名字只留一个，坏行直接跳过。 */
export function parseSapiVoiceList(stdout: string): SapiVoice[] {
  const text = stdout.trim()
  if (!text) return []
  let data: unknown
  try { data = JSON.parse(text) as unknown } catch { return [] }
  const rows: unknown[] = Array.isArray(data) ? data : [data]
  const seen = new Set<string>()
  const out: SapiVoice[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const item = row as Record<string, unknown>
    if (typeof item.name !== 'string' || typeof item.culture !== 'string') continue
    const name = item.name.trim()
    const culture = item.culture.trim()
    if (!name || !culture || seen.has(name)) continue
    seen.add(name)
    out.push({
      name, culture,
      gender: typeof item.gender === 'string' ? item.gender : '',
      age: typeof item.age === 'string' ? item.age : '',
    })
  }
  return out
}

export async function listSapiVoices(runner: SapiRunner = runPowerShell): Promise<SapiVoice[]> {
  if (process.platform !== 'win32') return []
  const { stdout } = await runner(LIST_SCRIPT, process.env, 15_000, 1024 * 1024)
  return parseSapiVoiceList(stdout)
}

/** 用指定的 SAPI 声音念一段，返回 WAV 字节。 */
export async function sapiSpeak(text: string, voice: string, runner: SapiRunner = runPowerShell): Promise<Buffer> {
  if (process.platform !== 'win32') throw new SapiVoiceError('not-configured', 'Windows SAPI is only available on Windows')
  if (!text || !voice) throw new SapiVoiceError('not-configured', 'text and voice are required')
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-sapi-'))
  const out = join(dir, 'speech.wav')
  try {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      DTUTOR_SAPI_TEXT: Buffer.from(text, 'utf8').toString('base64'),
      DTUTOR_SAPI_VOICE: Buffer.from(voice, 'utf8').toString('base64'),
      DTUTOR_SAPI_OUT: out,
    }
    await runner(SPEAK_SCRIPT, env, 30_000, 1024 * 1024)
    const audio = await readFile(out).catch(() => { throw new SapiVoiceError('failed', 'speech audio was not written') })
    if (audio.length <= 44 || audio.toString('latin1', 0, 4) !== 'RIFF' || audio.toString('latin1', 8, 12) !== 'WAVE') {
      throw new SapiVoiceError('failed', 'speech audio is not a WAV file')
    }
    return audio
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
