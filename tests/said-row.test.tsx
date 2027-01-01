/** 学习者点的、写的、问的，对话里看得见；插件自己催导师的不露出来（issue 41）。 */
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { API_PREFIX as LECTURE_PREFIX } from '../src/host/lecture/http.js'
import type { ConversationEventLike, ConversationMatch } from '../src/client/host-types.js'
import { SAID_ROW_KIND, SaidRow, saidDefinition } from '../src/client/views/said-row.js'
import { heard, planned } from './course-flow.js'
import type { Started } from './course-flow.js'

const event = (source: unknown, text = '开始上第 1 节「极限」吧。'): ConversationEventLike => ({ type: 'user/message', seq: 7, data: { id: 'm1', source, content: [{ type: 'text', text }] } })
/** 照宿主的办法把一条消息变成对话里的一行。 */
function row(one: ConversationEventLike): string | null {
  const matched = saidDefinition.match(one)
  if (!matched) return null
  const start: ConversationMatch = { event: one, role: matched.role, location: undefined }
  const base = { key: `${SAID_ROW_KIND}:${matched.id}`, kind: SAID_ROW_KIND, id: matched.id, matches: [start], start, state: undefined, current: new Map() }
  const node = saidDefinition.buildViewNode!({ ...base, state: saidDefinition.start(base, start, undefined) })
  expect(node).toMatchObject({ kind: SAID_ROW_KIND, target: 'chat', groupTree: 'turn', anchorSeq: 7 })
  return renderToStaticMarkup(<SaidRow node={node!} />)
}

describe('对话里的一行', () => {
  it('他自己说的画成气泡；另给了一句的，画那一句，不画给导师看的交代', () => {
    expect(row(event({ kind: 'whiteboard-lecture', said: true }))).toContain('开始上第 1 节「极限」吧。')
    const short = row(event({ kind: 'whiteboard-lecture', said: '为什么要除以 n？' }, '我打断一下（正讲到「均值」），想问：为什么要除以 n？'))
    expect(short).toContain('为什么要除以 n？')
    expect(short).not.toContain('打断')
    expect(row(event({ kind: 'whiteboard-lecture', said: true }, '应该是「$2x$」'))).toContain('dt2-math')
    expect(row(event({ kind: 'diagnostic-tutor', said: true }, '请按我的要求重新调整路线：先讲缓存'))).toContain('先讲缓存')
  })

  it('插件自己催的、以前发的、他在输入框里打的、别的插件的，都不多画一行', () => {
    for (const source of [{ kind: 'whiteboard-lecture' }, { kind: 'whiteboard-lecture', said: '' }, { kind: 'diagnostic-tutor' }, { kind: 'user' }, { kind: 'user', said: true }, { kind: 'cron', said: true }, undefined]) expect(row(event(source))).toBeNull()
    expect(saidDefinition.match({ type: 'tool/call', seq: 1, data: { id: 'm1', source: { kind: 'whiteboard-lecture', said: true } } })).toBeNull()
  })
})

interface Sent { readonly source: { readonly kind: string; readonly said?: true | string }; readonly content: readonly { readonly text: string }[] }
const sent = ({ a }: Started): Sent[] => [...a.followup.mock.calls, ...a.steer.mock.calls].map(([message]) => message as unknown as Sent)
/** 对话里会露出来的每一句。 */
const shown = (it: Started): string[] => sent(it).flatMap(({ source, content }) => (source.said === undefined ? [] : [source.said === true ? content[0]!.text : source.said]))

describe('发给导师的话', () => {
  it('来源还是插件，不冒充他本人；开课、答完摸底、问导师、改路线都标上，提前备课不标', async () => {
    const it = await planned()
    await it.post('/ask', { lessonId: 'l1', request: '请给我讲讲小测里的这道题' })
    await it.post('/plan/ask', { request: '第 2 节放到最后' })
    expect(sent(it).every(({ source }) => source.kind === 'whiteboard-lecture')).toBe(true)
    expect(shown(it)).toEqual(expect.arrayContaining(['我想学「极限和导数」，打算长期自学。', '我都答完了，请按我的回答排课。', '请给我讲讲小测里的这道题', '请按我的要求改一下课程路线：第 2 节放到最后']))
    const quiet = sent(it).filter(({ source }) => source.said === undefined).map(({ content }) => content[0]!.text)
    expect(quiet.some((text) => text.includes('的第一段备好，我一会儿来上'))).toBe(true)
  })

  it('举手问的只露出问题本身，导师收到的还带着讲到哪', async () => {
    const it = await planned()
    await heard(it, 'l1')
    const ask = await it.call(`${LECTURE_PREFIX}/question`, { sessionId: 'a--l1', text: '为什么会越来越近？', cursor: { segmentId: ((await it.call(`${LECTURE_PREFIX}/state?sessionId=a--l1`)).body.view as { segments: { id: string }[] }).segments[0]!.id, step: 0 } })
    expect(ask.status).toBe(200)
    const last = sent(it).at(-1)!
    expect(last.content[0]!.text).toContain('为什么会越来越近？')
    expect(last.content[0]!.text).not.toBe(last.source.said)
    expect(shown(it).at(-1)).toMatch(/为什么会越来越近？$/)
  })
})
