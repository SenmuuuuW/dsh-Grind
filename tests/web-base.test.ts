// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://example.org/dsh/","html":"<head><base href='./'></head>"}
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiBase } from '../src/client/api-base.js'
import { cloudReady } from '../src/client/lecture/cloud-voice.js'
import { post, request } from '../src/client/request.js'
import { managedAudioUrl } from '../src/client/tts/api.js'

describe('插件接口的路径', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it.each([
    ['https://example.org/', '/diagnostic-tutor'],
    ['http://localhost:3080/dsh/', '/dsh/diagnostic-tutor'],
    ['https://example.org/apps/dsh/', '/apps/dsh/diagnostic-tutor'],
    ['https://example.org//dsh/', '/dsh/diagnostic-tutor'],
    ['dsh://app/index.html', '/diagnostic-tutor'],
    ['file:///index.html', '/diagnostic-tutor'],
    [undefined, '/diagnostic-tutor'],
  ] as const)('%s', (base, expected) => {
    expect(apiBase(base)).toBe(expected)
  })

  it('从子目录打开学习页，读主题、开课、配音和试听都走这个目录', async () => {
    const paths: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      paths.push(new URL(url, document.baseURI).pathname)
      return Response.json({ ok: true, ready: true })
    })
    await request('/topics', undefined, 'study')
    await post('/start', {}, 'course')
    await cloudReady()
    expect(paths).toEqual([
      '/dsh/diagnostic-tutor/study/topics',
      '/dsh/diagnostic-tutor/course/start',
      '/dsh/diagnostic-tutor/voice/state',
    ])
    expect(managedAudioUrl('a b')).toBe('/dsh/diagnostic-tutor/voice/gptsovits/audio?ref=a%20b')
  })
})
