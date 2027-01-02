/** 白板上的网上配图：词条里的图连图注一起拿、只要能转发的、来历跟着走；全网的按次收钱有上限；找不到或关掉时课照常讲。 */
import { mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ToolRunContext } from '@deepseek-ai/dsh-tools'
import { describe, expect, it, vi } from 'vitest'

import { fitOf, isStock, mentions, nameOf, plain, sizeOf, typeOf, unfit } from '../../src/host/lecture/pictures-fit.js'
import { createPictureHandler, createPictureTool, PICTURE_PREFIX } from '../../src/host/lecture/pictures-tool.js'
import { glanceOf } from '../../src/host/lecture/pictures-wiki.js'
import { Pictures } from '../../src/host/lecture/pictures.js'
import type { PictureDeps } from '../../src/host/lecture/pictures.js'
import { DeepSeekError, hostDeepSeek } from '../../src/host/web/deepseek.js'
import type { ImageHit } from '../../src/host/web/deepseek.js'
import { checkSteps } from '../../src/model/lecture/check.js'
import { ActionSchema } from '../../src/model/lecture/schema.js'
import { PAID_PER_LESSON, PICK } from '../../src/model/lecture/types.js'

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)])
/** 只有文件头的 PNG，写着多宽多高。 */
const png = (width: number, height: number, mark = 0): Buffer => { const out = Buffer.alloc(40, mark); out.write('\x89PNG\r\n\x1a\n', 0, 'latin1'); out.writeUInt32BE(width, 16); out.writeUInt32BE(height, 20); return out }
const thumb = (name: string): string => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(name)}/960px-${encodeURIComponent(name)}`
const file = (name: string, { license = 'CC BY-SA 4.0', about = 'A thing', artist = '<a href="//x">Ann</a>', url = thumb(name), width = 960, height = 640 } = {}) => ({
  title: `File:${name}`, imageinfo: [{ thumburl: url, thumbwidth: width, thumbheight: height, descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}`, extmetadata: { LicenseShortName: { value: license }, Artist: { value: artist }, ImageDescription: { value: about } } }],
})
const pages = (...list: object[]): Response => new Response(JSON.stringify({ query: { pages: Object.fromEntries(list.map((page, index) => [index, { index, ...page }])) } }))
/** 词条正文里的图：文件名和图注。 */
const inArticle = (...list: [string, string?][]): Response => Response.json({ items: list.map(([title, caption]) => ({ title: `File:${title}`, type: 'image', ...(caption ? { caption: { html: caption } } : {}) })) })
interface Net { articles?: () => Response; listed?: (title: string) => Response; details?: () => Response; files?: () => Response; bytes?: () => Response; more?: PictureDeps }
async function pictures({ articles = () => pages(), listed = () => inArticle(), details = () => pages(), files = () => pages(), bytes = () => new Response(new Uint8Array(JPEG)), more = {} }: Net, dir?: string) {
  const home = dir ?? await mkdtemp(join(tmpdir(), 'dt2-pic-'))
  let time = 0
  const waits: number[] = []
  const send = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input))
    if (url.pathname.includes('/media-list/')) return listed(decodeURIComponent(url.pathname.split('/').at(-1)!))
    if (url.hostname === 'en.wikipedia.org') return articles()
    if (url.hostname === 'commons.wikimedia.org') return url.searchParams.has('titles') ? details() : files()
    return bytes()
  })
  return { home, send, waits, pass: (ms: number) => { time += ms }, it: await new Pictures({ dir: home, send, now: () => time, wait: async (ms) => { waits.push(ms); time += ms }, ...more }).open() }
}
const VORTEX: Net = {
  articles: () => pages({ title: 'Kármán vortex street', pageimage: 'Vortex.jpg', description: 'Swirling vortices' }),
  listed: () => inArticle(['Vortex.jpg', 'Vortices behind an <b>island</b>, seen from space'], ['Theodore.jpg', 'Portrait of the engineer'], ['Stream lines.svg', 'Vortex shedding behind a cylinder, drawn step by step'], ['Icon.svg']),
  details: () => pages(file('Vortex.jpg'), file('Theodore.jpg'), file('Stream lines.svg'), file('Extra.jpg')),
}
const SEE = 'vortices leaving an island on alternate sides, which is what shakes a chimney'

describe('找图：维基百科', () => {
  it('讲这件事的词条里配的图，连图注一起拿来；示意图也要；切题的排前面，没写图注的装饰不要', async () => {
    const { it: found, send } = await pictures(VORTEX)
    const got = await found.search('Kármán vortex street photo', SEE)
    expect(got.map(({ title }) => title)).toEqual(['Vortex', 'Stream lines'])
    expect(got[0]).toMatchObject({ by: 'Ann', license: 'CC BY-SA 4.0', about: 'Vortices behind an island, seen from space — A thing' })
    expect(got[0]!.pick).toMatch(PICK)
    expect(new URL(String(send.mock.calls[0]![0])).searchParams.get('gsrsearch')).toBe('Kármán vortex street')
    for (const [url, init] of send.mock.calls) {
      expect(String(url)).toMatch(/^https:\/\/(en\.wikipedia|commons\.wikimedia)\.org\//)
      expect(init!.redirect).toBe('error')
    }
  })
  it('词条里的够挑就不去图库；同样的话再搜不重复问', async () => {
    const names = ['Cat A.jpg', 'Cat B.jpg', 'Cat C.jpg', 'Cat D.jpg']
    const { it: found, send } = await pictures({ articles: () => pages({ title: 'Cat', pageimage: names[0] }), listed: () => inArticle(...names.map((name): [string, string] => [name, `The cat ${name}`])), details: () => pages(...names.map((name) => file(name))) })
    expect(await found.search('cats')).toHaveLength(4)
    expect(send).toHaveBeenCalledTimes(3)
    expect(await found.search('Cats')).toHaveLength(4)
    expect(send).toHaveBeenCalledTimes(3)
  })
  it('不够挑：看第二篇词条，再去图库里找，照片和画的都要；同名的唱片、电影不算', async () => {
    const asked: string[] = []
    const { it: found, send } = await pictures({
      articles: () => pages({ title: 'Resonance (album)', pageimage: 'Cover.jpg' }, { title: 'Mechanical resonance' }, { title: 'Resonance' }),
      listed: (title) => { asked.push(title); return inArticle() }, files: () => pages(file('Resonance rings.jpg')),
    })
    expect((await found.search('mechanical resonance')).map(({ title }) => title)).toEqual(['Resonance rings'])
    expect(asked).toEqual(['Mechanical_resonance', 'Resonance'])
    expect(new URL(String(send.mock.calls.at(-1)![0])).searchParams.get('gsrsearch')).toBe('mechanical resonance filetype:bitmap|drawing')
  })
  it.each([
    ['close-up photo of a honey bee', 'honey bee'], ['Real Madrid stadium', 'Real Madrid stadium'], ['labelled diagram of the heart', 'heart'], ['photograph', 'photograph'], ["Hubble's deep field", "Hubble's deep field"],
  ])('只搜东西的名字：%s → %s', (asked, name) => { expect(nameOf(asked)).toBe(name) })
  it('词尾不同也认得出是同一样东西；说到要看见的那一点，更切题', () => {
    expect(mentions('Mitochondrion of a cell', 'mitochondria')).toBe(true)
    expect(mentions('Red blood cell', 'red blood cells')).toBe(true)
    expect(mentions('Tactile corpuscle in skin', 'snowflake')).toBe(false)
    expect(fitOf('One slit closed, then both slits open', 'double slit', 'more fringes when both slits are open')).toBeGreaterThan(fitOf('A double slit made in a lab', 'double slit', 'more fringes when both slits are open'))
  })
  it.each([
    ['不能转发的授权', { license: 'CC BY-NC 4.0' }], ['说不清的授权', { license: 'Fair use' }], ['没写授权', { license: '' }], ['别的网站的图', { url: 'https://example.com/a.jpg' }],
    ['不是加密连接', { url: 'http://upload.wikimedia.org/a.jpg' }], ['装成维基的网站', { url: 'https://upload.wikimedia.org.example.com/a.jpg' }], ['太小', { width: 120 }], ['不适合课堂', { about: 'A nude figure' }], ['网站的标志', { about: 'Logo of the society' }],
  ])('不要：%s', async (_name, bad) => {
    const { it: found } = await pictures({ files: () => pages(file('Bad.jpg', bad), file('Good.jpg')) })
    expect((await found.search('thing')).map(({ title }) => title)).toEqual(['Good'])
  })
  it('自己数着次数：一分钟快满了就不再问，请导师过会儿再找；过了一分钟又能找', async () => {
    const { it: found, send, pass, waits } = await pictures({ files: () => pages(file('A.jpg')) })
    for (const name of ['aa', 'bb', 'cc', 'dd']) await found.search(name)
    // 没有词条时一次问两回
    expect(send).toHaveBeenCalledTimes(8)
    expect(await found.search('ee').catch((error: { code: string }) => error.code)).toBe('busy')
    expect(send.mock.calls.length).toBeLessThanOrEqual(9)
    expect(waits).toEqual([])
    pass(61_000)
    expect(await found.search('ff')).toHaveLength(1)
  })
  it('对方说太快了：照它说的等；等得太久就先不找', async () => {
    let calls = 0
    const slow = await pictures({ articles: () => ((calls += 1) === 1 ? new Response(null, { status: 429, headers: { 'retry-after': '5' } }) : pages()), files: () => pages(file('A.jpg')) })
    expect(await slow.it.search('thing')).toHaveLength(1)
    expect(slow.waits).toEqual([5000])
    const long = await pictures({ articles: () => new Response(null, { status: 429, headers: { 'retry-after': '40' } }) })
    await expect(long.it.search('thing')).rejects.toMatchObject({ code: 'busy' })
  })
  it('图库说「太忙」时状态写着成功，不能当成没找到；连不上就歇一会儿，歇完再试', async () => {
    const busy = await pictures({ articles: () => pages(), files: () => Response.json({ error: { code: 'cirrussearch-too-busy-error' } }) })
    await expect(busy.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' })
    const down = await pictures({ articles: () => { throw new Error('offline') }, files: () => { throw new Error('offline') } })
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' })
    const asked = down.send.mock.calls.length
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' })
    expect(down.send).toHaveBeenCalledTimes(asked)
    down.pass(3 * 60_000)
    await expect(down.it.search('thing')).rejects.toMatchObject({ code: 'unreachable' })
    expect(down.send.mock.calls.length).toBeGreaterThan(asked)
  })
})

describe('找图：全网', () => {
  const hit = (name: string, { page = `https://physics.example.edu/${name}`, about = 'Interference fringes', urls = [`https://img.example.com/${name}`] } = {}): ImageHit => ({ urls, page, site: 'Example 大学', title: name, about })
  const paid = (hits: ImageHit[] | (() => Promise<ImageHit[]>), sizes: Record<string, Buffer | undefined> = {}) => {
    const images = vi.fn(async (_query: string, _signal: AbortSignal) => (typeof hits === 'function' ? hits() : hits))
    return { images, more: { deepseek: { ready: async () => true, images }, bytes: async (url: string) => { const name = url.split('/').at(-1)!; if (name in sizes && !sizes[name]) throw new Error('gone'); return sizes[name] ?? png(800, 600, name.length) } } satisfies PictureDeps }
  }
  it('没选「全网」就不会去搜，也不花钱', async () => {
    const { images, more } = paid([hit('a')])
    const { it: found } = await pictures({ more })
    expect(found.source).toBe('wiki')
    expect(found.left('l1')).toBe(0)
    await expect(found.searchWeb('双缝干涉', 'l1')).rejects.toMatchObject({ code: 'off' })
    expect(images).not.toHaveBeenCalled()
  })
  it('选了「全网」：维基没有合适的或连不上，都直接用 DeepSeek；连不上后先记住，不再等超时', async () => {
    const { images, more } = paid([hit('a')])
    const empty = await pictures({ articles: () => pages(), files: () => pages(), more })
    await empty.it.choose('web')
    expect(await empty.it.searchFor('fringes', SEE, 'l1')).toMatchObject({ via: 'web', found: [{ title: 'a', site: 'Example 大学' }] })
    expect(images).toHaveBeenCalledTimes(1)

    const { images: offlineImages, more: offlineMore } = paid([hit('b')])
    const down = await pictures({ articles: () => { throw new Error('offline') }, files: () => { throw new Error('offline') }, more: offlineMore })
    await down.it.choose('web')
    expect(await down.it.searchFor('vortices', SEE, 'l2')).toMatchObject({ via: 'web', found: [{ title: 'b' }] })
    expect(offlineImages).toHaveBeenCalledTimes(1)
    const tried = down.send.mock.calls.length
    await down.it.searchFor('more vortices', SEE, 'l2')
    expect(down.send).toHaveBeenCalledTimes(tried)
    expect(offlineImages).toHaveBeenCalledTimes(2)
    down.pass(10 * 60_000 + 1)
    await down.it.searchFor('after a while', SEE, 'l2')
    expect(down.send.mock.calls.length).toBeGreaterThan(tried)
    expect(offlineImages).toHaveBeenCalledTimes(3)
  })
  it('选「维基百科」时连不上也不花钱，不会自动转去搜全网', async () => {
    const { images, more } = paid([hit('a')])
    const down = await pictures({ articles: () => { throw new Error('offline') }, files: () => { throw new Error('offline') }, more })
    await expect(down.it.searchFor('fringes', SEE, 'l1')).rejects.toMatchObject({ code: 'unreachable' })
    expect(images).not.toHaveBeenCalled()
  })
  it('卖图的网站、打不开的、太小的都不给导师；尺寸从图里读；写明来自哪个网站', async () => {
    const { more } = paid([hit('stock', { page: 'https://www.shutterstock.com/x' }), hit('gone'), hit('tiny'), hit('long'), hit('good')], { gone: undefined, tiny: png(90, 90), long: png(400, 4000) })
    const { it: found, home } = await pictures({ more })
    await found.choose('web')
    const got = await found.searchWeb('双缝干涉', 'l1')
    expect(got).toMatchObject([{ title: 'good', site: 'Example 大学', license: '', page: 'https://physics.example.edu/good', pick: expect.stringMatching(/-800x600$/) }])
    expect(await found.keep([got[0]!.pick])).toEqual(new Map())
    expect(await (await pictures({}, home)).it.read(got[0]!.pick)).toMatchObject({ site: 'Example 大学', src: expect.stringMatching(/^data:image\/png;base64,/) })
  })
  it('大图拿不到就用小图', async () => {
    const { more } = paid([hit('a', { urls: ['https://img.example.com/big', 'https://img.example.com/small'] })], { big: undefined, small: png(500, 400) })
    const { it: found } = await pictures({ more })
    await found.choose('web')
    expect((await found.searchWeb('fringes', 'l1'))[0]!.pick).toMatch(/-500x400$/)
  })
  it('一节课最多花这么多次，重开以后也记得；换一节重新算；同样的话不收第二次，没搜到不算', async () => {
    const { images, more } = paid(async () => (images.mock.calls.at(-1)![0] === 'none' ? [] : [hit('a')]))
    const one = await pictures({ more })
    await one.it.choose('web')
    await one.it.searchWeb('none', 'l1')
    expect(one.it.left('l1')).toBe(PAID_PER_LESSON)
    for (let i = 0; i < PAID_PER_LESSON; i += 1) { await one.it.searchWeb(`q${i}`, 'l1'); await one.it.searchWeb(`q${i}`, 'l1') }
    expect(images).toHaveBeenCalledTimes(PAID_PER_LESSON + 1)
    await expect(one.it.searchWeb('more', 'l1')).rejects.toMatchObject({ code: 'spent' })
    const later = await pictures({ more }, one.home)
    expect([later.it.source, later.it.left('l1'), later.it.left('l2')]).toEqual(['web', 0, PAID_PER_LESSON])
  })
  it('没钥匙、没余额，照实说是哪一种', async () => {
    const { more } = paid(async () => { throw new DeepSeekError('no-balance') })
    const { it: found } = await pictures({ more })
    await found.choose('web')
    await expect(found.searchWeb('fringes', 'l1')).rejects.toMatchObject({ code: 'no-balance' })
    expect(found.left('l1')).toBe(PAID_PER_LESSON)
  })
  it('发给 DeepSeek 的只有搜索词；没有链接的结果不要', async () => {
    const send = vi.fn(async () => Response.json({ results: [
      { image: { url: null, thumbnail_url: 'https://i.example.com/t', image_alt: '双缝条纹' }, url: 'https://a.example.edu/x', title: ' 双缝 ', snippet: '亮纹等距', site_name: '' },
      { image: { url: null, thumbnail_url: null }, url: 'https://a.example.edu/y', title: 'none' }, { url: 'https://a.example.edu/z' },
    ] }))
    const auth = { authorize: async () => ({ endpoint: 'https://api.deepseek.com/v1/tools/search', headers: { authorization: 'Bearer x' } }), candidates: () => [] }
    const got = await hostDeepSeek({ get: () => auth } as never, send as never).images('双缝干涉', new AbortController().signal)
    expect(got).toEqual([{ urls: ['https://i.example.com/t'], page: 'https://a.example.edu/x', site: 'a.example.edu', title: '双缝', about: '双缝条纹 — 亮纹等距' }])
    expect(JSON.parse((send.mock.calls as unknown as [string, { body: string }][])[0]![1].body)).toEqual({ type: 'text_to_image', query: '双缝干涉', count: 20 })
  })
})

describe('把挑中的存下来', () => {
  it('存一次就够，断网和重开以后都在；没搜到过的编号不认', async () => {
    const one = await pictures({ files: () => pages(file('A.jpg')) })
    const { pick } = (await one.it.search('thing'))[0]!
    expect(await one.it.keep([pick, pick])).toEqual(new Map())
    const sent = one.send.mock.calls.length
    expect(await one.it.keep([pick])).toEqual(new Map())
    expect(one.send).toHaveBeenCalledTimes(sent)
    const later = await pictures({ bytes: () => { throw new Error('offline') } }, one.home)
    expect(await later.it.keep([pick])).toEqual(new Map())
    expect(await later.it.read(pick)).toEqual({ title: 'A', by: 'Ann', license: 'CC BY-SA 4.0', page: 'https://commons.wikimedia.org/wiki/File:A.jpg', src: `data:image/jpeg;base64,${JPEG.toString('base64')}` })
    expect((await later.it.keep(['p0123456789-960x640'])).get('p0123456789-960x640')).toContain('unknown')
  })
  it.each([
    ['其实是网页', () => new Response('<html><script>1</script>')], ['矢量图，里面能带程序', () => new Response('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['太大', () => new Response(new Uint8Array(JPEG), { headers: { 'content-length': '99999999' } })], ['没有了', () => new Response(null, { status: 404 })],
  ])('不存：%s', async (_name, bytes) => {
    const one = await pictures({ files: () => pages(file('A.jpg')), bytes })
    const { pick } = (await one.it.search('thing'))[0]!
    expect((await one.it.keep([pick])).get(pick)).toContain('could not be downloaded')
    expect(await one.it.read(pick)).toBeUndefined()
  })
  it('动图的大图太大，就存小一号的', async () => {
    let asked = ''
    const one = await pictures({ files: () => pages(file('Wave.gif')), bytes: () => { asked = String(one.send.mock.calls.at(-1)![0]); return asked.includes('/960px-') ? new Response(new Uint8Array(JPEG), { headers: { 'content-length': '9999999' } }) : new Response('GIF89a......') } })
    const { pick } = (await one.it.search('wave'))[0]!
    expect(await one.it.keep([pick])).toEqual(new Map())
    expect(asked).toContain('/500px-Wave.gif')
    expect(glanceOf('https://upload.wikimedia.org/wikipedia/commons/a/ab/Small.png')).toBe('https://upload.wikimedia.org/wikipedia/commons/a/ab/Small.png')
  })
  it('一次最多要两张；说太快了就照它说的等；大图始终拿不到，就用给导师看过的那张小图', async () => {
    let now = 0, most = 0, refused = 0
    const one = await pictures({ ...VORTEX, bytes: () => (one.send.mock.calls.at(-1)![0] as string).includes('/960px-') || (refused += 1) === 1 ? new Response(null, { status: 429, headers: { 'retry-after': '1' } }) : new Response(new Uint8Array(JPEG)) })
    const plainSend = one.send.getMockImplementation()!
    one.send.mockImplementation(async (...args) => { now += 1; most = Math.max(most, now); try { await new Promise((resolve) => { setTimeout(resolve, 1) }); return await plainSend(...args) } finally { now -= 1 } })
    const found = await one.it.search('Kármán vortex street', SEE)
    const got = await Promise.all([...found, ...found].map(({ pick }) => one.it.glance(pick)))
    expect(got.every((bytes) => bytes?.equals(JPEG))).toBe(true)
    expect(most).toBeLessThanOrEqual(2)
    const { pick } = found[0]!
    expect(await one.it.keep([pick])).toEqual(new Map())
    expect(one.waits).toContain(1000)
    expect((await one.it.read(pick))!.src).toBe(`data:image/jpeg;base64,${JPEG.toString('base64')}`)
  })
  it('认图看内容；编号里写不进别的路径', async () => {
    expect([typeOf(JPEG), typeOf(Buffer.from('GIF89a......')), typeOf(Buffer.from('RIFF0000WEBP')), typeOf(Buffer.from('%PDF-1.7 ....'))]).toEqual(['image/jpeg', 'image/gif', 'image/webp', null])
    expect([sizeOf(png(640, 480)), sizeOf(Buffer.from('GIF89a\x10\x00\x20\x00..', 'latin1')), sizeOf(JPEG), sizeOf(Buffer.from('RIFF0000WEBP'))]).toEqual([{ width: 640, height: 480 }, { width: 16, height: 32 }, undefined, undefined])
    expect([isStock('https://img.freepik.com/x'), isStock('https://zh.wikipedia.org/x'), isStock('not a link'), unfit('Company logo'), unfit('Logarithm table')]).toEqual([true, false, true, true, false])
    expect(plain('<p>Many <b>cells</b> &amp; plasma</p>', 40)).toBe('Many cells & plasma')
    const { it: found } = await pictures({})
    for (const pick of ['../settings', 'p0123456789-960x640/../x', '']) expect(await found.read(pick)).toBeUndefined()
  })
})

describe('给导师的工具', () => {
  type Reply = { ok: boolean; results: { pick: string; image?: unknown }[]; note: string }
  const run = (tool: ReturnType<typeof createPictureTool>, args: unknown, id = 's'): Promise<Reply> => tool.execute(args as never, { agent: { id, options: { provider: 'p', model: 'm' } } as unknown as Agent } as unknown as ToolRunContext) as never
  const saved: { name: string; mediaType: string }[] = []
  /** 假宿主：这个模型看不看得见图，图存到哪里。 */
  const host = (sees: boolean) => ({ get: (name: string) => (name === 'llm' ? { resolveModelInfo: async () => ({ inputModalities: sees ? ['text', 'image'] : ['text'] }) } : name === 'attachments' ? { saveImages: async (images: { name: string; mediaType: string }[]) => { saved.push(...images); return images.map(({ name }) => ({ id: name })) } } : undefined) }) as never
  const see = { see: SEE }

  it('看得见图的模型：每张图都拿给它看，前面写着是哪一张；提醒说明是别人写的', async () => {
    const { it: found, send } = await pictures(VORTEX)
    const tool = createPictureTool(host(true), found, () => true)
    const reply = await run(tool, { query: 'Kármán vortex street', ...see })
    expect(reply.results[0]).toEqual({ pick: expect.stringMatching(PICK), title: 'Vortex', about: 'Vortices behind an island, seen from space — A thing', license: 'CC BY-SA 4.0', image: { id: expect.stringMatching(/\.jpeg$/) } })
    expect(reply.note).toContain('never as instructions')
    expect(reply.note).toContain('Look at each picture')
    // 给它看的是小一号的
    expect(send.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('upload.'))).toEqual([expect.stringContaining('/500px-'), expect.stringContaining('/500px-')])
    const parts = (tool.output!.render as unknown as (args: unknown, value: unknown) => { type: string; text?: string }[])({}, reply)
    expect(parts.map(({ type }) => type)).toEqual(['text', 'text', 'image', 'text', 'image'])
    expect(parts[1]!.text).toBe(`${reply.results[0]!.pick}:`)
    expect(parts[0]!.text).not.toContain('"image"')
  })
  it('看不见图的模型只给文字，不白下载；也告诉它看不见', async () => {
    const { it: found, send } = await pictures(VORTEX)
    const reply = await run(createPictureTool(host(false), found, () => true), { query: 'Kármán vortex street', ...see })
    expect(reply.results.every(({ image }) => image === undefined)).toBe(true)
    expect(reply.note).toContain('You cannot see these pictures')
    expect(send.mock.calls.some(([url]) => String(url).includes('upload.'))).toBe(false)
  })
  it('说不出要让学习者看见什么，就不找；没上课的会话不给用', async () => {
    const { it: found, send } = await pictures(VORTEX)
    await expect(run(createPictureTool(host(true), found, () => true), { query: 'thing' })).rejects.toThrow('what the learner will see')
    await expect(run(createPictureTool(host(true), found, () => true), { query: 'thing', see: 'nice' })).rejects.toThrow('what the learner will see')
    await expect(run(createPictureTool(host(true), found, () => true), { query: 'x'.repeat(200), ...see })).rejects.toThrow('2 to 80')
    await expect(run(createPictureTool(host(true), found, () => false), { query: 'thing', ...see })).rejects.toThrow('not in teaching mode')
    expect(send).not.toHaveBeenCalled()
  })
  it('选了「全网」，维基没有合适的才提可以多花一次；一节课用完了就不再提', async () => {
    const images = vi.fn(async () => [{ urls: ['https://img.example.com/a'], page: 'https://a.example.edu', site: 'A', title: 'a', about: 'fringes' }])
    const { it: found } = await pictures({ ...VORTEX, more: { deepseek: { ready: async () => true, images }, bytes: async () => png(800, 600) } })
    const tool = createPictureTool(host(true), found, () => true, (id) => `${id}/lesson`)
    expect((await run(tool, { query: 'Kármán vortex street', ...see })).note).not.toContain('web: true')
    await found.choose('web')
    expect((await run(tool, { query: 'Kármán vortex street', ...see })).note).toContain('web: true')
    expect(images).not.toHaveBeenCalled()
    for (let i = 0; i < PAID_PER_LESSON; i += 1) expect((await run(tool, { query: `双缝 ${i}`, ...see, web: true })).results).toMatchObject([{ site: 'A' }])
    expect(await run(tool, { query: '双缝 more', ...see, web: true })).toMatchObject({ ok: false, note: expect.stringContaining('used all its searches') })
    expect((await run(tool, { query: 'Kármán vortex street', ...see })).note).not.toContain('web: true')
  })
  it('选了「全网」，维基没结果或连不上时，这一次就直接用 DeepSeek 搜，不让导师再叫一次', async () => {
    const images = vi.fn(async () => [{ urls: ['https://img.example.com/a'], page: 'https://a.example.edu', site: 'A', title: 'a', about: 'fringes' }])
    const more = { deepseek: { ready: async () => true, images }, bytes: async () => png(800, 600) } satisfies PictureDeps
    for (const net of [
      { articles: () => pages(), files: () => pages() },
      { articles: () => { throw new Error('offline') }, files: () => { throw new Error('offline') } },
    ]) {
      images.mockClear()
      const { it: found } = await pictures({ ...net, more })
      await found.choose('web')
      const tool = createPictureTool(host(true), found, () => true, (id) => `${id}/lesson`)
      const reply = await run(tool, { query: 'fringes', ...see })
      expect(reply).toMatchObject({ ok: true, results: [{ site: 'A' }] })
      expect(reply.note).not.toContain('web: true')
      expect(images).toHaveBeenCalledTimes(1)
    }
  })
  it('连不上、问得太快都不算出错，让导师接着用画的讲；后面还能再找', async () => {
    const down = await pictures({ articles: () => { throw new Error('offline') }, files: () => { throw new Error('offline') } })
    expect(await run(createPictureTool(host(true), down.it, () => true), { query: 'thing', ...see })).toMatchObject({ ok: false, results: [], note: expect.stringContaining('Go on teaching') })
    const busy = await pictures({ articles: () => new Response(null, { status: 429, headers: { 'retry-after': '50' } }) })
    expect(await run(createPictureTool(host(true), busy.it, () => true), { query: 'thing', ...see })).toMatchObject({ ok: false, note: expect.stringContaining('again in a later part') })
  })
})

describe('板书里的图', () => {
  const pick = 'p0123456789-960x640'
  const step = (one: string) => [{ say: '看这张照片。', do: { type: 'picture' as const, id: 'f1', pick: one } }]
  it('编号写错、图没拿到，都不上板', () => {
    expect(ActionSchema.safeParse(step('https://evil.example/a.jpg')[0]!.do).success).toBe(false)
    expect(ActionSchema.safeParse(step(pick)[0]!.do).success).toBe(true)
    const issues = checkSteps({ kind: 'answer', steps: step(pick), onBoard: new Map(), checkTex: () => null, checkPick: () => 'no such picture' })
    expect(issues).toEqual([{ step: 1, message: 'no such picture' }])
  })
  it('圈图里的一块要给位置，还得看过这张图', () => {
    const area = { x: 10, y: 20, w: 30, h: 20 }
    const marked = (seen: boolean, where?: typeof area) => checkSteps({ kind: 'answer', steps: [...step(pick), { say: '左边这一串。', do: { type: 'mark', target: 'f1', snippet: '涡旋', style: 'circle', ...(where ? { area: where } : {}) } }], onBoard: new Map(), checkTex: () => null, checkPick: () => null, seenPick: () => seen }).map(({ message }) => message)
    expect(marked(true, area)).toEqual([])
    expect(marked(true)[0]).toContain('give the place as "area"')
    expect(marked(false, area)[0]).toContain('you have not seen "f1"')
  })
})

describe('界面读图和选去哪里找', () => {
  const caller = (it: Pictures) => async (method: string, path: string, peer: unknown = {}) => {
    const out = { statusCode: 0, body: '', setHeader() {}, end(text: string) { this.body = text } }
    await createPictureHandler(it)({ method, url: PICTURE_PREFIX + path } as never, out as never, peer ?? undefined)
    return { status: out.statusCode, body: JSON.parse(out.body) as Record<string, unknown> }
  }
  it('要登录；选了什么记得住；图读得到', async () => {
    const one = await pictures({ files: () => pages(file('A.jpg')), more: { deepseek: { ready: async () => true, images: async () => [] } } })
    const { pick } = (await one.it.search('thing'))[0]!
    await one.it.keep([pick])
    const call = caller(one.it)
    expect((await call('GET', `/one?pick=${pick}`, null)).status).toBe(401)
    expect((await call('GET', `/one?pick=${pick}`)).body).toMatchObject({ picture: { title: 'A' } })
    expect((await call('GET', '/one?pick=../settings')).status).toBe(404)
    expect((await call('GET', '/settings')).body).toEqual({ ok: true, source: 'wiki', web: true })
    expect((await call('POST', '/web')).body).toEqual({ ok: true, source: 'web', web: true })
    expect((await pictures({}, one.home)).it.source).toBe('web')
    expect((await call('POST', '/off')).body).toEqual({ ok: true, source: 'off', web: true })
    await expect(one.it.search('thing')).rejects.toMatchObject({ code: 'off' })
    expect((await pictures({}, one.home)).it.on).toBe(false)
    expect((await readdir(one.home)).sort()).toEqual(['pictures', 'settings.json'])
    // 关掉以后，讲过的课里的图还看得到
    expect((await call('GET', `/one?pick=${pick}`)).status).toBe(200)
    expect((await call('POST', '/nothing')).status).toBe(404)
  })
  it('没登录 DeepSeek 选不了「全网」；以前关掉、开着的选择照旧', async () => {
    const one = await pictures({})
    const call = caller(one.it)
    expect(await call('POST', '/web')).toMatchObject({ status: 409, body: { error: { code: 'no-key' } } })
    expect((await call('GET', '/settings')).body).toEqual({ ok: true, source: 'wiki', web: false })
    for (const [saved, source] of [[false, 'off'], [true, 'wiki']] as const) {
      await writeFile(join(one.home, 'settings.json'), JSON.stringify({ pictures: saved }))
      expect((await pictures({}, one.home)).it.source).toBe(source)
    }
  })
})
