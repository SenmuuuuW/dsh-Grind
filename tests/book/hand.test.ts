/** 认手写的：照着抄不替他改对、缩进留着、出了岔子说清是哪一种；Mac 自带的那条路。模型和系统都是假的。 */
import type { Context } from '@deepseek-ai/cordis'
import type { AddressInfo } from 'node:net'
import { createServer } from 'node:http'
import { readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { afterEach, expect, it, vi } from 'vitest'

import { noEyes } from '../../src/host/book/eyes.js'
import type { Eyes } from '../../src/host/book/eyes.js'
import { BOOK_PREFIX, createBookHandler } from '../../src/host/book/http.js'
import { openHeic, readHand } from '../../src/host/book/hand.js'
import { hostSeer, writtenIn } from '../../src/host/book/seer.js'
import { Scans } from '../../src/host/book/scans.js'

const BY = { provider: 'deepseek', model: 'deepseek-flash', name: 'DeepSeek-V4.1-Flash' }
const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex')
const never = new AbortController().signal
const cleanup: (() => unknown)[] = []
afterEach(async () => { while (cleanup.length) await cleanup.pop()!() })

function model(reply: string | { readonly code: string }) {
  const asked: { system: string; messages: { content: { text?: string }[] }[]; signal: AbortSignal }[] = []
  const services: Record<string, unknown> = {
    attachments: { saveImages: async () => [{ id: 'img' }] },
    llm: { prepareCall: async (config: object) => ({ config, async* stream(options: (typeof asked)[number]) {
      asked.push(options)
      if (typeof reply === 'string') { yield { type: 'text-delta', text: reply }; yield { type: 'finish', reason: { kind: 'stop' } } } else yield { type: 'finish', reason: { kind: 'error', failure: reply } }
    } }) },
  }
  return { asked, seer: hostSeer({ get: (name: string) => services[name], logger: { debug: () => {} } } as unknown as Context) }
}

it('照着抄：说明里写明错的也照抄、划掉的不抄；第一行不当成要转多少度，代码的缩进和 ** 都留着', async () => {
  const { asked, seer } = model('```\nfor i in range(3):\n    s += i**2\n\n2×3 = 5\n```')
  expect(await readHand(seer, noEyes, BY, PNG, never)).toEqual(['for i in range(3):', '    s += i**2', '2×3 = 5'])
  expect(asked[0]!.system).toContain('mistakes included')
  expect(asked[0]!.system).toContain('crossed out')
  expect(asked[0]!.messages[0]!.content[0]!.text).not.toContain('Page')
  expect(writtenIn('\n \n')).toEqual([])
})

it('不是图的不收；额度用完照实说', async () => {
  await expect(readHand(model('').seer, noEyes, BY, Buffer.from('hello'), never)).rejects.toMatchObject({ code: 'no-picture' })
  await expect(readHand(model({ code: 'QUOTA' }).seer, noEyes, BY, PNG, never)).rejects.toMatchObject({ code: 'no-balance' })
  await expect(readHand(model('').seer, noEyes, 'mac', PNG, never)).rejects.toMatchObject({ code: 'cannot-see' })
})

it('用 Mac 自带的认：从上到下一行一行，临时文件不留下', async () => {
  const eyes: Eyes = { ready: () => true, photos: async () => {}, read: async () => new Map([[1, [{ y: 0.5, h: 0.1, runs: [[0.1, 0.5, 'x = 2']] }, { y: 0.1, h: 0.1, runs: [[0.1, 0.5, '2x = 4']] }]]]) }
  const mine = async (): Promise<string[]> => (await readdir(tmpdir())).filter((name) => name.startsWith('dsh-grind-hand-'))
  const before = await mine()
  expect(await readHand(model('').seer, eyes, 'mac', PNG, never)).toEqual(['2x = 4', 'x = 2'])
  expect(await mine()).toEqual(before)
})

it('接口：请谁认写在地址里；学习者关掉了，就不接着请模型看', async () => {
  const it2 = model('x = 1')
  const handler = createBookHandler({ books: {} as never, scans: new Scans({} as never, it2.seer, noEyes, () => true), used: () => false })
  const server = createServer((req, res) => { void handler(req, res, {}) })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  cleanup.push(() => new Promise((resolve) => { server.close(resolve) }))
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}${BOOK_PREFIX}`
  const send = (path: string, body: Buffer): Promise<Response> => fetch(`${at}${path}`, { method: 'POST', body: new Uint8Array(body), headers: { 'content-type': 'image/png' } })
  const got = await send(`/hand?${new URLSearchParams(BY)}`, PNG)
  expect([got.status, await got.json()]).toEqual([200, { ok: true, lines: ['x = 1'] }])
  expect((await send('/hand?provider=deepseek', PNG)).status).toBe(400)
  const bad = await send(`/hand?${new URLSearchParams(BY)}`, Buffer.from('nope'))
  expect([bad.status, await bad.json()]).toEqual([422, { ok: false, error: { code: 'no-picture' } }])
  // 他关掉了：请模型的那一次跟着断开
  let halted = false
  const slow = createServer((req, res) => { void createBookHandler({ books: {} as never, scans: { hand: (_: unknown, __: unknown, signal: AbortSignal) => new Promise((_resolve, reject) => { signal.addEventListener('abort', () => { halted = true; reject(new Error('gone')) }) }) } as never, used: () => false })(req, res, {}) })
  await new Promise<void>((resolve) => { slow.listen(0, '127.0.0.1', resolve) })
  cleanup.push(() => new Promise((resolve) => { slow.close(resolve) }))
  const halt = new AbortController()
  const going = fetch(`http://127.0.0.1:${(slow.address() as AddressInfo).port}${BOOK_PREFIX}/hand?${new URLSearchParams(BY)}`, { method: 'POST', body: new Uint8Array(PNG), signal: halt.signal })
  setTimeout(() => halt.abort(), 60)
  await expect(going).rejects.toThrow()
  await vi.waitFor(() => { expect(halted).toBe(true) })
  expect((await send('/heic', PNG)).status).toBe(422)
  expect(await openHeic(PNG)).toBeUndefined()
})
