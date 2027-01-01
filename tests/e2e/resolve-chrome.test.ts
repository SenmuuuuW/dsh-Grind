import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// @ts-expect-error -- tools/e2e/lib/cdp.mjs is a plain ESM helper without a .d.ts file
import { resolveChrome } from '../../tools/e2e/lib/cdp.mjs'

describe('resolveChrome', () => {
  it('prefers explicit CHROME_PATH over platform defaults', () => {
    expect(resolveChrome({ env: { CHROME_PATH: '/custom/bin/chrome' }, platform: 'linux' })).toBe('/custom/bin/chrome')
  })

  it('keeps the macOS default path on darwin', () => {
    expect(resolveChrome({ env: {}, platform: 'darwin' })).toBe(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    )
  })

  it('picks system Chrome on linux when present', () => {
    const existing = new Set(['/usr/bin/chromium'])
    expect(
      resolveChrome({
        env: {},
        platform: 'linux',
        home: '/home/tester',
        exists: (p: string) => existing.has(p),
        readDir: () => [],
      }),
    ).toBe('/usr/bin/chromium')
  })

  it('falls back to the newest Playwright cached Chromium on linux', () => {
    const cache = join('/home/tester', '.cache', 'ms-playwright')
    const older = join(cache, 'chromium-1100', 'chrome-linux64/chrome')
    const newer = join(cache, 'chromium-1217', 'chrome-linux64/chrome')
    const existing = new Set([cache, older, newer])
    expect(
      resolveChrome({
        env: {},
        platform: 'linux',
        home: '/home/tester',
        exists: (p: string) => existing.has(p),
        readDir: () => ['chromium-1100', 'chromium-1217', 'ffmpeg-1000'],
      }),
    ).toBe(newer)
  })

  it('finds Chrome or Playwright Chromium on win32', () => {
    const systemBin = join('C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe')
    expect(
      resolveChrome({
        env: { PROGRAMFILES: 'C:\\Program Files', LOCALAPPDATA: 'C:\\Users\\t\\AppData\\Local' },
        platform: 'win32',
        home: 'C:\\Users\\t',
        exists: (p: string) => p === systemBin,
        readDir: () => [],
      }),
    ).toBe(systemBin)

    const pwCache = join('C:\\Users\\t\\AppData\\Local', 'ms-playwright')
    const pwBin = join(pwCache, 'chromium-1217', 'chrome-win64/chrome.exe')
    expect(
      resolveChrome({
        env: { PROGRAMFILES: 'C:\\Program Files', LOCALAPPDATA: 'C:\\Users\\t\\AppData\\Local' },
        platform: 'win32',
        home: 'C:\\Users\\t',
        exists: (p: string) => p === pwCache || p === pwBin,
        readDir: () => ['chromium-1217'],
      }),
    ).toBe(pwBin)
  })

  it('throws a clear error when no browser binary exists', () => {
    expect(() =>
      resolveChrome({
        env: {},
        platform: 'linux',
        home: '/home/tester',
        exists: () => false,
        readDir: () => [],
      }),
    ).toThrow(/CHROME_PATH/)
  })
})
