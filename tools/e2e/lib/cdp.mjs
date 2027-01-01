// Chrome 的 CDP pipe 使用 NUL 分隔 JSON。管道和浏览器配置目录由单次运行独占。
import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

export function resolveChrome(opts = {}) {
  const env = opts.env ?? process.env
  const platform = opts.platform ?? process.platform
  const home = opts.home ?? homedir()
  const exists = opts.exists ?? existsSync
  const readDir = opts.readDir ?? readdirSync

  if (env.CHROME_PATH) return env.CHROME_PATH
  if (platform === 'darwin') {
    return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  }
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA || join(home, 'AppData', 'Local')
    const programFiles = env.PROGRAMFILES || 'C:\\Program Files'
    const programFilesX86 = env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)'
    const winCandidates = [
      join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(programFiles, 'Chromium', 'Application', 'chrome.exe'),
      join(localAppData, 'Chromium', 'Application', 'chrome.exe'),
    ]
    for (const bin of winCandidates) {
      if (exists(bin)) return bin
    }
    const pwCache = join(localAppData, 'ms-playwright')
    if (exists(pwCache)) {
      const dirs = readDir(pwCache).filter(d => d.startsWith('chromium-')).sort().reverse()
      for (const dir of dirs) {
        for (const rel of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
          const bin = join(pwCache, dir, rel)
          if (exists(bin)) return bin
        }
      }
    }
    throw new Error('找不到可用的 Chrome/Chromium，请安装或通过 CHROME_PATH 指定路径')
  }
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/local/bin/google-chrome',
    '/usr/local/bin/chromium',
    '/snap/bin/chromium',
  ]
  for (const bin of candidates) {
    if (exists(bin)) return bin
  }
  const pwCache = join(home, '.cache', 'ms-playwright')
  if (exists(pwCache)) {
    const dirs = readDir(pwCache).filter(d => d.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) {
      for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const bin = join(pwCache, dir, rel)
        if (exists(bin)) return bin
      }
    }
  }
  throw new Error('找不到可用的 Chrome/Chromium，请安装或通过 CHROME_PATH 指定路径')
}

export async function until(test, label, signal, limit = Infinity) {
  const end = Date.now() + limit
  do {
    signal.throwIfAborted()
    const value = await test()
    if (value) return value
    await sleep(200, undefined, { signal })
  } while (Date.now() < end)
  throw new Error(`等待超时：${label}`)
}

export async function openBrowser(root, url, signal) {
  const english = process.env.DTUTOR_E2E_LANG === 'en'
  const locale = english ? 'en-US' : 'zh-CN'
  const acceptLanguage = english ? 'en-US,en' : 'zh-CN,zh'
  const systemLocale = english ? 'en_US.UTF-8' : 'zh_CN.UTF-8'
  const profile = await mkdtemp(join(root, 'tmp', 'chrome-'))
  const chrome = spawn(resolveChrome(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    ...(process.platform === 'linux' && process.env.DTUTOR_E2E_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    '--use-mock-keychain', '--password-store=basic',
    '--disable-background-networking', '--disable-sync', '--remote-debugging-pipe',
    // 假麦克风：放一段录好的声音，不碰真的麦克风。Chrome 的声音进程平时读不到这个文件，关掉它的沙箱才行
    ...(process.env.DTUTOR_E2E_MIC ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${process.env.DTUTOR_E2E_MIC}%noloop`, '--disable-features=AudioServiceSandbox'] : []),
    '--window-size=1600,1000', '--lang=' + locale, '--accept-lang=' + acceptLanguage, `--user-data-dir=${profile}`, 'about:blank',
  ], {
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
    env: { PATH: '/usr/bin:/bin', HOME: join(root, 'home'), TMPDIR: join(root, 'tmp'), LANG: systemLocale, LC_ALL: systemLocale },
  })
  const pending = new Map()
  let id = 0
  let sessionId
  let closed = false
  let buffer = ''
  function disconnected() {
    closed = true
    for (const waiter of pending.values()) waiter.reject(new Error('Chrome CDP 连接已关闭'))
  }
  const exited = new Promise(resolve => chrome.once('close', () => { disconnected(); resolve() }))
  chrome.once('error', disconnected)
  chrome.stdio[3].on('error', disconnected)
  chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk
    let cut
    while ((cut = buffer.indexOf('\0')) !== -1) {
      const response = JSON.parse(buffer.slice(0, cut))
      buffer = buffer.slice(cut + 1)
      const waiter = pending.get(response.id)
      if (!waiter) continue
      if (response.error) waiter.reject(new Error(`CDP ${waiter.method} (${response.error.code})`))
      else waiter.resolve(response.result)
    }
  })
  const stop = () => { chrome.kill('SIGTERM'); disconnected() }
  signal.addEventListener('abort', stop, { once: true })

  async function send(method, params = {}) {
    signal.throwIfAborted()
    if (closed) throw new Error('Chrome 未运行')
    const call = ++id
    let timer
    try {
      return await new Promise((resolve, reject) => {
        pending.set(call, { method, resolve, reject })
        timer = setTimeout(() => reject(new Error(`CDP 超时：${method}`)), 25000)
        chrome.stdio[3].write(JSON.stringify({ id: call, method, params, sessionId }) + '\0')
      })
    } finally {
      clearTimeout(timer)
      pending.delete(call)
    }
  }
  async function close() {
    signal.removeEventListener('abort', stop)
    stop()
    const timer = setTimeout(() => chrome.kill('SIGKILL'), 3000)
    try { await exited } finally { clearTimeout(timer) }
    try {
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    } catch (error) {
      console.warn(`Chrome 临时配置清理失败（${error.code}），收尾时随隔离目录删除：${profile}`)
    }
  }
  try {
    const { userAgent } = await send('Browser.getVersion')
    const { targetInfos } = await send('Target.getTargets')
    const target = targetInfos.find(page => page.type === 'page') ?? await send('Target.createTarget', { url: 'about:blank' })
    ;({ sessionId } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }))
    await send('Emulation.setLocaleOverride', { locale })
    await send('Emulation.setUserAgentOverride', { userAgent, acceptLanguage })
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false })
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await send('Page.navigate', { url })
    return {
      send, close,
      async eval(fn, ...args) {
        const { result, exceptionDetails } = await send('Runtime.evaluate', {
          expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true,
        })
        if (exceptionDetails) {
          throw new Error('页面脚本执行失败：' + (exceptionDetails.exception?.description ?? exceptionDetails.text ?? '未知错误'))
        }
        return result.value
      },
      async shot(path) {
        const { data } = await send('Page.captureScreenshot', { format: 'png' })
        await writeFile(path, Buffer.from(data, 'base64'))
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}
