import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry, { type Agent } from '@deepseek-ai/dsh-agent'
import Storage from '@deepseek-ai/dsh-storage'
import * as storageDomain from '@deepseek-ai/dsh-storage-domain'
import * as storageJson from '@deepseek-ai/dsh-storage-json'
import SystemPrompt, { renderContextSnapshot, renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import Tools, { type ToolExecution, type ToolRunContext } from '@deepseek-ai/dsh-tools'
import { NativeToolRegistry, ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { attachAnswerCapture, extractLearnerText } from '../src/host/capture.js'
import { API_PREFIX, createHttpHandler, registerHttp, type WebServerLike } from '../src/host/http.js'
import * as diagnosticTutor from '../src/host/index.js'
import { openDtutorStore } from '../src/host/store.js'
import { guarded } from '../src/host/trust-fence.js'
import { isTutorRunning, registerTutorPrompt } from '../src/host/tutor/prompt.js'
import { TUTOR_PROTOCOL, TUTOR_PROTOCOL_MARKER } from '../src/host/tutor/protocol.js'
import { createTutorRegistry } from '../src/host/tutor/tools.js'
import { MAX_PROBES, MIN_PROBES } from '../src/model/schema.js'
import { enroll } from './enroll.js'

const cleanupDirs: string[] = []
const activeContexts: Context[] = []

afterEach(async () => {
  while (activeContexts.length > 0) await activeContexts.pop()!.fiber.dispose()
  while (cleanupDirs.length > 0) await rm(cleanupDirs.pop()!, { recursive: true, force: true })
})

async function bootHarness() {
  const dir = await mkdtemp(join(tmpdir(), 'dtutor-pc-'))
  cleanupDirs.push(dir)
  process.env.DSH_HOME = dir
  const ctx = new Context()
  activeContexts.push(ctx)
  await ctx.plugin(Storage)
  await ctx.plugin(storageJson, { root: dir })
  await ctx.plugin(storageDomain, { backend: 'json' })
  ctx.provide('sessionProjections', { register: vi.fn() })
  await ctx.plugin(SystemPrompt, {})
  const store = await openDtutorStore(ctx.storageDomain)
  ctx.effect(() => () => store.close())
  return { ctx, store }
}

const peer = {}

async function invokeHttp(
  handler: Parameters<WebServerLike['register']>[0]['handler'],
  options: { method?: string; path: string; body?: unknown; headers?: Record<string, string>; peer?: unknown },
): Promise<{ status: number; json: Record<string, unknown> }> {
  const payload = options.body === undefined ? '' : JSON.stringify(options.body)
  const req = Readable.from(payload ? [Buffer.from(payload)] : []) as unknown as IncomingMessage
  req.method = options.method ?? 'GET'
  req.url = `${API_PREFIX}${options.path}`
  req.headers = options.headers ?? {}

  let status = 200
  let rawBody = ''
  const res = {
    get statusCode() { return status },
    set statusCode(code: number) { status = code },
    setHeader: () => {},
    end: (chunk?: string | Buffer) => { rawBody += chunk ? String(chunk) : '' },
  } as unknown as ServerResponse

  await handler(req, res, options.peer)
  return { status, json: JSON.parse(rawBody) as Record<string, unknown> }
}

describe('systemPrompt gating and dynamic context', () => {
  it('injects protocol and state ONLY for linked learning sessions and handles literal braces safely', async () => {
    const { ctx, store } = await bootHarness()
    ctx.effect(() => registerTutorPrompt(ctx.systemPrompt, store))

    await store.createGoalForSession({
      sessionId: 'sess-learning',
      text: 'Understand {{template}} syntax in Vue',
      locale: 'en',
    })

    // Ordinary unlinked session gets neither protocol nor tutor state
    const ordinary = await ctx.systemPrompt.assemble({ agent: { id: 'sess-ordinary' } as never })
    expect(renderPrompt(ordinary)).not.toContain(TUTOR_PROTOCOL_MARKER)
    expect(renderContextSnapshot(ordinary)).not.toContain('[Diagnostic Tutor State]')

    // Learning session gets both protocol and dynamic state without throwing on {{template}}
    const learning = await ctx.systemPrompt.assemble({ agent: { id: 'sess-learning' } as never })
    expect(renderPrompt(learning)).toContain(TUTOR_PROTOCOL_MARKER)
    const snapshot = renderContextSnapshot(learning)
    expect(snapshot).toContain('[Diagnostic Tutor State]')
    expect(snapshot).toContain('{{template}}')
  })

  it('offers tools before /start wakes the tutor and omits them from ordinary model steps', async () => {
    const { ctx, store } = await bootHarness()
    await store.close()
    const register = vi.fn<WebServerLike['register']>(() => () => {})
    ctx.provide('webServer', { register })
    await ctx.plugin(AgentRegistry)
    await ctx.plugin(Tools, {})
    ctx.tools.setRoot(new NativeToolRegistry())
    await ctx.plugin(diagnosticTutor)

    const followup = vi.fn(() => ToolStep.capture(ctx.tools, learner))
    const learner = { id: 'learner', session: { id: 'learner' }, followup } as unknown as Agent
    const ordinary = { id: 'ordinary', session: { id: 'ordinary' } } as Agent
    await enroll(ctx, learner)
    await enroll(ctx, ordinary)
    const schemas = async (toolStep: ToolStep) => {
      const { agent } = toolStep
      const prompt = await ctx.systemPrompt.assemble({ agent, scope: agent, toolStep })
      return prompt.tools.map(tool => tool.name).sort()
    }
    expect(await schemas(ToolStep.capture(ctx.tools, learner))).toEqual([])
    const route = register.mock.calls.map(([entry]) => entry).find(({ path }) => path === API_PREFIX)!
    const started = await invokeHttp(route.handler, {
      method: 'POST', path: '/start', peer, body: { sessionId: learner.id, goal: 'HTTP' },
    })
    expect(started).toMatchObject({ status: 200, json: { prompted: true } })
    expect(followup).toHaveBeenCalledOnce()
    expect(await schemas(followup.mock.results[0]!.value)).toEqual([
      'tutor_ask', 'tutor_blueprint', 'tutor_intake', 'tutor_judge', 'tutor_map', 'tutor_state',
    ])
    expect(await schemas(ToolStep.capture(ctx.tools, ordinary))).toEqual([])
  })

  it('reads whether the tutor is running from the live agent, and treats a missing agent as not running', () => {
    const agents = new Map([['busy', { status: 'running' }], ['rest', { status: 'idle' }]])
    const host = (services: Record<string, unknown>) => ({ get: (name: string) => services[name] }) as unknown as Context
    expect(['busy', 'rest', 'gone'].map((id) => isTutorRunning(host({ agents }), id))).toEqual([true, false, false])
    expect(isTutorRunning(host({}), 'busy')).toBe(false)
  })

  it('denies the host question tool only for a session with a linked learning goal', async () => {
    const { ctx, store } = await bootHarness()
    await store.createGoalForSession({ sessionId: 'sess-learning', text: 'HTTP caching', locale: 'en' })
    await store.close()
    await ctx.plugin(Tools, {})
    await diagnosticTutor.apply(ctx)
    const call: ToolExecution = {
      callId: 'call-1' as never,
      rootCallId: 'call-1' as never,
      token: Symbol('call') as never,
      name: 'ask_user_question',
      arguments: {},
      signal: new AbortController().signal,
    }
    const linked = { ...call, agent: { id: 'sess-learning' } as never }
    expect(ctx.tools.checkGuards(linked)?.reason).toMatch(/ordinary chat.*tutor_ask/)
    expect(ctx.tools.checkGuards({ ...linked, name: 'tutor_ask' })).toBeUndefined()
    expect(ctx.tools.checkGuards({ ...call, agent: { id: 'sess-ordinary' } as never })).toBeUndefined()
    expect(ctx.tools.checkGuards(call)).toBeUndefined()
  })

  it('includes judging standards, one-question-at-a-time, and end-of-diagnosis summary rules in protocol.ts', () => {
    expect(TUTOR_PROTOCOL).toContain(TUTOR_PROTOCOL_MARKER)
    expect(TUTOR_PROTOCOL).toMatch(/one question at a time/i)
    for (const verdict of ['`solid`', '`partial`', '`gap`', '`misconception`', '`skipped`']) {
      expect(TUTOR_PROTOCOL).toContain(verdict)
    }
    expect(TUTOR_PROTOCOL).toContain('ready-for-blueprint')
    expect(TUTOR_PROTOCOL).toMatch(/after the summary.*tutor_blueprint.*expectedRev: 0.*same turn/)
    expect(TUTOR_PROTOCOL).toMatch(/reuse existing concept and lesson IDs.*Preserve learner edits/)
    const revision = TUTOR_PROTOCOL.split('## 7.')[1]!.split('## 8.')[0]!
    expect(revision).toMatch(/prerequisites.*tutor_map.*replanning.*which links.*added or removed.*why.*both `changeNote` and your reply/)
    expect(TUTOR_PROTOCOL).toMatch(/nextFocus.*follow-up-misconception.*re-test.*Otherwise do not test it again/)
    expect(TUTOR_PROTOCOL).toMatch(/summarize/i)
    expect(TUTOR_PROTOCOL).toMatch(/never.*percentage/i)
    // 不叠加别的教学技能；课时目标写短；讲课归教学模式，不承诺确认后自动开讲
    expect(TUTOR_PROTOCOL).toMatch(/protocol is complete.*not load or follow any other skill/)
    expect(TUTOR_PROTOCOL).toMatch(/lesson `goal` to one or two short sentences.*80 Chinese characters.*50 English words/)
    expect(TUTOR_PROTOCOL).toMatch(/do not teach lessons in this mode.*teaching mode switch.*Never say that lessons will start/)
    expect(TUTOR_PROTOCOL.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(1200)
  })
})

describe('learner messages at inbox, pre-step and turn boundaries', () => {
  it('extracts text blocks only, preserving their order', () => {
    expect(extractLearnerText([{ type: 'text', text: ' one ' }, { type: 'image' }, { type: 'text', text: 'two' }])).toBe('one\ntwo')
    expect(extractLearnerText(null)).toBe('')
  })

  async function bootCapture() {
    const { ctx, store } = await bootHarness()
    ctx.effect(() => attachAnswerCapture(ctx, store))
    ctx.effect(() => registerTutorPrompt(ctx.systemPrompt, store))
    const id = 'sess-cap'
    const message = (id: string, text: string, kind = 'user') => ({ id, source: { kind }, content: [{ type: 'text', text }] })
    const enqueue = (msgs: ReturnType<typeof message>[], sessionId = id) => {
      ctx.emit('session/event', { id: sessionId } as never, {
        type: 'agent/inbox/spliced', data: { target: 'next-turn', start: 0, inserted: msgs },
      } as never)
    }
    const step = (messages: ReturnType<typeof message>[], reject = false) => {
      return ctx.waterfall('agent/pre-step', { agent: { id }, messages } as never, async () =>
        reject ? { kind: 'reject' } : { kind: 'enter', messages: messages as never })
    }
    const view = await store.createGoalForSession({ sessionId: id, text: 'TCP', locale: 'en' })
    await store.applyMapOps(view.goal.id, 0, [{ op: 'add', id: 'syn-ack', label: 'Three-way handshake' }])
    const ask = () => store.createProbe(view.goal.id, id, {
      conceptIds: ['syn-ack'], kind: 'explain', question: 'What are the 3 packets?', intent: 'Check basics',
    })
    return { ctx, store, id, view, message, enqueue, step, ask }
  }

  it('records only entered learner messages matched to the same probe at enqueue and write time', async () => {
    const { ctx, store, id, view, message, enqueue, step, ask } = await bootCapture()
    const early = message('m-early', 'Sent while tutor is still preparing Q1')
    enqueue([early])
    const { probe } = await ask()
    const other = message('m-other', 'Another session')
    const plugin = message('m-plugin', 'plugin followup', 'diagnostic-tutor')
    const snapshot = message('m-context', 'system reminder', 'runtime-context')
    const rejected = message('m-reject', 'This step is rejected')
    enqueue([other], 'sess-other')
    enqueue([plugin, snapshot, rejected])
    expect(await step([rejected], true)).toEqual({ kind: 'reject' })
    await step([early, other, rejected, plugin, snapshot, message('m-restored', 'Old queue')])
    expect(store.goalView(view.goal.id)?.pendingProbe?.id).toBe(probe.id)

    const reply = message('m-user', 'SYN, SYN-ACK, ACK')
    const late = message('m-late', 'Also sent during Q1')
    enqueue([reply, late])
    expect(await step([reply])).toMatchObject({ kind: 'enter', messages: [reply] })
    expect(store.goalView(view.goal.id)?.unjudgedProbe?.answer).toMatchObject({
      text: 'SYN, SYN-ACK, ACK', via: 'chat', messageId: 'm-user',
    })
    const assembled = await ctx.systemPrompt.assemble({ agent: { id } as never })
    expect(renderContextSnapshot(assembled)).toContain(`Answered probe awaiting tutor_judge: ${probe.id}`)
    const judged = await store.judgeProbe(view.goal.id, {
      probeId: probe.id, verdict: 'partial', reason: 'Named packets but did not explain them',
    })
    expect(judged.storedVerdict).toBe('partial')
    // An unasked second concept keeps the diagnosis open for Q2.
    await store.applyMapOps(view.goal.id, 1, [{ op: 'add', id: 'window', label: 'TCP window' }])
    const second = await ask()
    await step([late])
    expect(store.goalView(view.goal.id)?.pendingProbe?.id).toBe(second.probe.id)
  })

  it.each(['before', 'after'])('ignores chat queued %s ending diagnosis when pre-step runs after the end', async (timing) => {
    const { ctx, store, id, message, enqueue, step, ask } = await bootCapture()
    const { probe } = await ask()
    const reply = message('m-summary', '帮我总结一下')
    if (timing === 'before') enqueue([reply])
    const ended = await store.endDiagnosisByLearner(probe.goalId)
    expect(ended).toMatchObject({ diagnosisCompleteReason: 'learner-ended', pendingProbe: null })
    if (timing === 'after') enqueue([reply])
    await step([reply])

    const [unanswered] = store.listProbes(probe.goalId)
    expect(unanswered?.id).toBe(probe.id)
    expect(unanswered?.answer).toBeUndefined()
    const summary = renderContextSnapshot(await ctx.systemPrompt.assemble({ agent: { id } as never }))
    expect(summary).not.toMatch(/Pending unanswered probe|awaiting tutor_judge|Call tutor_judge/)
    expect(summary).toContain('Next: Diagnosis is complete (learner-ended)')
    expect(summary).toMatch(/Summarize.*tutor_blueprint.*expectedRev: 0.*same turn/)
  })

  it('still judges an answer captured before the learner ended diagnosis', async () => {
    const { ctx, store, id, message, enqueue, step, ask } = await bootCapture()
    const { probe } = await ask()
    const reply = message('m-user', 'SYN, SYN-ACK, ACK')
    enqueue([reply])
    await step([reply])
    const ended = await store.endDiagnosisByLearner(probe.goalId)
    expect(ended.unjudgedProbe?.id).toBe(probe.id)
    const summary = renderContextSnapshot(await ctx.systemPrompt.assemble({ agent: { id } as never }))
    expect(summary).toContain(`Answered probe awaiting tutor_judge: ${probe.id}`)
    const { view } = await store.judgeProbe(probe.goalId, {
      probeId: probe.id, verdict: 'solid', reason: 'Names the three handshake packets in order',
    })
    expect(view).toMatchObject({ phase: 'ready-for-blueprint', unjudgedProbe: null })
    expect(view.concepts[0]?.evidence[0]?.answer.text).toBe('SYN, SYN-ACK, ACK')
  })

  it.each([4000, 4001])('marks only truncated chat answers in storage and evidence (%i characters)', async (length) => {
    const { store, message, enqueue, step, ask } = await bootCapture()
    const { probe } = await ask()
    const text = '答'.repeat(length - 1) + '完'
    const reply = message('m-long', text)
    enqueue([reply])
    await step([reply])
    const answer = store.listProbes(probe.goalId)[0]?.answer
    expect(answer?.text).toBe(text.slice(0, 4000))
    expect(answer?.truncated).toBe(length > 4000 ? true : undefined)
    const { view } = await store.judgeProbe(probe.goalId, {
      probeId: probe.id, verdict: 'gap', reason: 'Missing the handshake packets',
    })
    expect(view.concepts[0]?.evidence[0]?.answer).toEqual(answer)
  })

  it('tracks tutorSilent during diagnosing, exposes it in GoalView/HTTP/context, resets on any tutor_* call, and ignores non-learning/non-diagnosing sessions', async () => {
    const { ctx, store } = await bootHarness()
    ctx.effect(() => attachAnswerCapture(ctx, store))
    ctx.effect(() => registerTutorPrompt(ctx.systemPrompt, store))

    const registry = createTutorRegistry(ctx, store)
    const agent = { id: 'sess-silent' } as Agent
    const handler = createHttpHandler({
      store,
      prompt: () => ({ prompted: true }),
      tutorRunning: () => false,
    })

    const sendLearnerMsg = (sessionId: string, id: string, text: string): void => {
      ctx.emit('session/event', { id: sessionId } as never, {
        type: 'user/message',
        data: { id, source: { kind: 'user' }, content: [{ type: 'text', text }] },
      } as never)
    }

    const endTurn = (sessionId: string, kind = 'completed') => {
      ctx.emit('session/event', { id: sessionId } as never, {
        type: 'turn/end', data: { reason: { kind } },
      } as never)
    }
    const learnerTurn = (sessionId: string, id: string, text: string) => {
      sendLearnerMsg(sessionId, id, text)
      endTurn(sessionId)
    }
    const toolCall = (name: string) => {
      ctx.emit('session/event', { id: 'sess-silent' } as never, { type: 'tool/call', data: { name } } as never)
    }
    // 1. Non-learning session is not counted
    for (let i = 1; i <= 4; i += 1) learnerTurn('sess-ordinary', `ord-${i}`, `hi ${i}`)
    expect(store.getTutorSilentCount('sess-ordinary')).toBe(0)

    // 2. Learning session in intake phase is not counted
    const initial = await store.createGoalForSession({ sessionId: 'sess-silent', text: 'HTTP', locale: 'en' })
    await ctx.serial('agent/created', { agent, source: 'startup' })
    const tools = registry.getAll(agent)
    const stateTool = tools.find((t) => t.name === 'tutor_state')!
    for (let i = 1; i <= 3; i += 1) learnerTurn('sess-silent', `in-${i}`, `intake ${i}`)
    expect(store.getTutorSilentCount('sess-silent')).toBe(0)
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()

    // Enter diagnosing phase (no pending probe — messages still count even if not captured as answers)
    await store.applyMapOps(initial.goal.id, 0, [{ op: 'add', id: 'headers', label: 'Headers' }])
    expect(store.goalViewForSession('sess-silent')?.phase).toBe('diagnosing')

    for (const kind of ['aborted', 'error', 'blocked']) {
      sendLearnerMsg('sess-silent', kind, 'incomplete')
      endTurn('sess-silent', kind)
      endTurn('sess-silent') // A later end without a learner message cannot count it.
    }
    expect(store.getTutorSilentCount('sess-silent')).toBe(0)
    sendLearnerMsg('sess-silent', 'd-1', 'hello 1')
    sendLearnerMsg('sess-silent', 'd-1b', 'another message in the same turn')
    toolCall('other_tool')
    endTurn('sess-silent', 'max-tokens')
    expect(store.getTutorSilentCount('sess-silent')).toBe(1)
    sendLearnerMsg('sess-silent', 'd-2', 'hello 2')
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()

    endTurn('sess-silent')
    // The third learner turn must finish before any surface shows the notice.
    sendLearnerMsg('sess-silent', 'd-3', 'hello 3')
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()
    endTurn('sess-silent')
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBe(true)

    const httpBefore = await invokeHttp(handler, { peer, path: '/goal?sessionId=sess-silent' })
    expect(httpBefore.status).toBe(200)
    expect((httpBefore.json.view as { tutorSilent?: boolean }).tutorSilent).toBe(true)

    const assembled = await ctx.systemPrompt.assemble({ agent: { id: 'sess-silent' } as never })
    expect(renderContextSnapshot(assembled)).toContain(
      '3 learner turns ended without any tutor_* tool call; resume the protocol: call tutor_state, then judge or ask.',
    )

    // Any tutor_* tool call resets the counter (even a failing one, or a successful one)
    const exec: ToolRunContext = {
      callId: 'c1' as never,
      rootCallId: 'c1' as never,
      token: Symbol('t') as never,
      name: 'tutor_state',
      arguments: {},
      agent,
      signal: new AbortController().signal,
      deferContext: () => {},
      concludeTurn: () => {},
    }
    sendLearnerMsg('sess-silent', 'd-tool', 'please continue')
    toolCall('tutor_state')
    await stateTool.execute({}, exec)
    endTurn('sess-silent')
    expect(store.getTutorSilentCount('sess-silent')).toBe(0)
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()

    const httpAfter = await invokeHttp(handler, { peer, path: '/goal?sessionId=sess-silent' })
    expect((httpAfter.json.view as { tutorSilent?: boolean }).tutorSilent).toBeUndefined()

    // Failed tutor_* call also resets the silence counter
    for (let i = 4; i <= 6; i += 1) learnerTurn('sess-silent', `d-${i}`, `hello ${i}`)
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBe(true)
    const mapTool = tools.find((t) => t.name === 'tutor_map')!
    toolCall('tutor_map')
    await expect(mapTool.execute({ expectedRev: 99, ops: [] }, exec)).rejects.toThrow()
    expect(store.getTutorSilentCount('sess-silent')).toBe(0)
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()

    // Non-diagnosing phase (ready-for-blueprint) does not count
    await store.endDiagnosisByLearner(initial.goal.id)
    for (let i = 7; i <= 9; i += 1) learnerTurn('sess-silent', `end-${i}`, `after ${i}`)
    expect(store.getTutorSilentCount('sess-silent')).toBe(0)
    expect(store.goalViewForSession('sess-silent')?.tutorSilent).toBeUndefined()
  })
})

describe('http.ts routes and host admission', () => {
  it.each(['GET', 'POST'])('returns 401 without calling the %s handler when the Peer is missing', async (method) => {
    const handler = vi.fn()
    const response = await invokeHttp(guarded(handler), {
      method,
      path: method === 'GET' ? '/goal' : '/start',
      headers: { host: '127.0.0.1:18732', origin: 'http://127.0.0.1:18732', 'sec-fetch-site': 'same-origin' },
    })
    expect(response).toEqual({ status: 401, json: { ok: false, error: { code: 'unauthorized' } } })
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejects a late option click without waking the tutor after the learner ends diagnosis', async () => {
    const { store } = await bootHarness()
    const prompt = vi.fn(() => ({ prompted: true }))
    const handler = createHttpHandler({ store, prompt, tutorRunning: () => false })
    const sessionId = 'sess-late'
    const { goal } = await store.createGoalForSession({ sessionId, text: 'HTTP', locale: 'en' })
    await store.applyMapOps(goal.id, 0, [{ op: 'add', id: 'etag', label: 'ETag' }])
    const { probe } = await store.createProbe(goal.id, sessionId, {
      conceptIds: ['etag'], kind: 'choice', question: 'Which header validates an ETag?',
      options: ['If-None-Match', 'Accept'], intent: 'Check header name',
    })
    await store.endDiagnosisByLearner(goal.id)
    const response = await invokeHttp(handler, {
      method: 'POST', path: '/probes/answer', peer,
      body: { sessionId, probeId: probe.id, option: 0 },
    })
    expect(response).toMatchObject({ status: 400, json: { error: { code: 'phase-error' } } })
    expect(store.listProbes(goal.id)[0]?.answer).toBeUndefined()
    expect(prompt).not.toHaveBeenCalled()
  })

  it('exposes recorded form self-reports in the tutor context and starts diagnosis without asking again', async () => {
    const { ctx, store } = await bootHarness()
    ctx.effect(() => registerTutorPrompt(ctx.systemPrompt, store))
    const prompt = vi.fn(() => ({ prompted: true }))
    const handler = createHttpHandler({ store, prompt, tutorRunning: () => false })
    const goal = '理解浏览器缓存'
    const background = `写过简单的 REST API。${'旧项目背景。'.repeat(40)}`
    const started = await invokeHttp(handler, {
      method: 'POST', path: '/start', peer,
      body: { sessionId: 'sess-form', goal, background, locale: 'en' },
    })
    expect(started.status).toBe(200)
    expect(started.json.view).toMatchObject({ missingIntake: ['purpose', 'targetLevel', 'timeBudget'] })
    expect(prompt).toHaveBeenCalledWith('sess-form', expect.stringContaining(`${goal}". My background is already recorded.`), true)

    const assembly = await ctx.systemPrompt.assemble({ agent: { id: 'sess-form' } as never })
    const context = renderContextSnapshot(assembly)
    expect(context).toContain(`learner self-report): "${goal}"`)
    expect(context).toContain(`Self-reports are not mastery evidence. Recorded intake: background: "${background.slice(0, 200)}…"`)
    expect(context).toContain('Next: Background is already recorded. Build the initial map with tutor_map')
  })

  it('requires host admission and accepts desktop POST and GET requests with a Peer', async () => {
    const { store } = await bootHarness()
    const prompt = vi.fn(() => ({ prompted: true }))
    const register = vi.fn<WebServerLike['register']>(() => () => {})
    registerHttp({ register }, { store, prompt, tutorRunning: () => false })
    const [route] = register.mock.calls[0]!
    expect(route).toMatchObject({ kind: 'prefix', path: API_PREFIX, auth: 'required' })

    const headers = { host: '127.0.0.1:18732', origin: 'dsh://app' }
    const started = await invokeHttp(route.handler, {
      method: 'POST', path: '/start', headers, peer,
      body: { sessionId: 'desktop', goal: 'TCP' },
    })
    expect(started.status).toBe(200)
    expect(prompt).toHaveBeenCalledTimes(1)
    const read = await invokeHttp(route.handler, { path: '/goal?sessionId=desktop', headers, peer })
    expect(read).toMatchObject({ status: 200, json: { ok: true, view: { goal: { text: 'TCP' } } } })
  })

  it('handles /start, /goal, /probes/answer and /diagnosis/end for admitted requests', async () => {
    const { store } = await bootHarness()
    const prompted: Array<{ sessionId: string | undefined; text: string }> = []
    const handler = createHttpHandler({
      store,
      prompt: (sessionId, text) => {
        prompted.push({ sessionId, text })
        return { prompted: true }
      },
      tutorRunning: (sessionId) => sessionId === 'sess-http',
    })

    for (const path of ['/goal', '/start', '/nudge', '/probes/answer', '/diagnosis/end', '/blueprint', '/blueprint/preview', '/blueprint/edit', '/blueprint/draft', '/blueprint/replan', '/blueprint/confirm']) {
      const method = path === '/goal' || path === '/blueprint' ? 'GET' : 'POST'
      expect((await invokeHttp(handler, { method, path })).status).toBe(401)
    }
    expect(prompted).toHaveLength(0)

    const readOk = await invokeHttp(handler, { peer, path: '/goal?sessionId=s1' })
    expect(readOk.status).toBe(200)
    expect(readOk.json).toEqual({ ok: true, view: null, tutorRunning: false })

    const started = await invokeHttp(handler, {
      method: 'POST',
      path: '/start',
      peer,
      body: { sessionId: 'sess-http', goal: 'HTTP ETag', locale: 'en' },
    })
    expect(started.status).toBe(200)
    expect(started.json.prompted).toBe(true)
    expect(prompted.length).toBe(1)
    expect(prompted[0]?.text).toContain('ask briefly about my background in chat')

    // Re-binding an already-linked session is rejected with 409
    const rebind = await invokeHttp(handler, {
      method: 'POST',
      path: '/start',
      peer,
      body: { sessionId: 'sess-http', goal: 'Overwrite goal', locale: 'en' },
    })
    expect(rebind.status).toBe(409)

    const goalId = ((started.json.view as { goal: { id: string } }).goal.id)
    // 按会话读时告诉白板导师在不在跑；按目标读没有对应的会话，一律算没在跑
    expect((await invokeHttp(handler, { peer, path: '/goal?sessionId=sess-http' })).json)
      .toMatchObject({ ok: true, view: { goal: { id: goalId } }, tutorRunning: true })
    expect((await invokeHttp(handler, { peer, path: `/goal?goalId=${goalId}` })).json)
      .toMatchObject({ ok: true, view: { goal: { id: goalId } }, tutorRunning: false })

    await store.applyMapOps(goalId, 0, [{ op: 'add', id: 'etag', label: 'ETag' }])
    const { probe } = await store.createProbe(goalId, 'sess-http', {
      conceptIds: ['etag'],
      kind: 'choice',
      question: 'Which header validates an ETag?',
      options: ['If-None-Match', 'Accept'],
      intent: 'Check header name',
    })

    // Write routes no longer accept goalId without sessionId
    const goalIdOnly = await invokeHttp(handler, {
      method: 'POST',
      path: '/probes/answer',
      peer,
      body: { goalId, probeId: probe.id, option: 0 },
    })
    expect(goalIdOnly.status).toBe(400)

    // Card option answer via HTTP
    const answered = await invokeHttp(handler, {
      method: 'POST',
      path: '/probes/answer',
      peer,
      body: { sessionId: 'sess-http', probeId: probe.id, option: 0 },
    })
    expect(answered.status).toBe(200)
    const viewAfter = answered.json.view as { unjudgedProbe: { answer: { text: string; via: string; option: number } } }
    expect(viewAfter.unjudgedProbe.answer).toMatchObject({ text: 'If-None-Match', via: 'card', option: 0 })

    // Duplicate answer rejected with 409
    const dup = await invokeHttp(handler, {
      method: 'POST',
      path: '/probes/answer',
      peer,
      body: { sessionId: 'sess-http', probeId: probe.id, option: 1 },
    })
    expect(dup.status).toBe(409)

    // Learner ends diagnosis via HTTP
    const ended = await invokeHttp(handler, {
      method: 'POST',
      path: '/diagnosis/end',
      peer,
      body: { sessionId: 'sess-http' },
    })
    expect(ended.status).toBe(200)
    expect(ended.json.prompted).toBe(true)
    expect(prompted.at(-1)).toEqual({ sessionId: 'sess-http', text: expect.stringMatching(/summarize.*draft/i) })
    expect((ended.json.view as { phase: string }).phase).toBe('ready-for-blueprint')
  })
})

describe('learner blueprint routes', () => {
  const sessionId = 'learner-route'
  const a = { id: 'l-a', title: 'A', minutes: 20, conceptIds: ['a'], goal: '解释 A' }
  const b = { id: 'l-b', title: 'B', minutes: 25, conceptIds: ['b'], goal: '解释 B' }
  const modules = [{ id: 'm-1', title: '入门', lessons: [a, b] }]
  const request = '把第二课拆成两节'
  const edit = { basedOnRev: 1, ops: [{ op: 'delete-lesson', lessonId: a.id }], note: '只看第二课' }

  async function prepare(locale: 'zh' | 'en' = 'zh') {
    const { store } = await bootHarness()
    const prompt = vi.fn(() => ({ prompted: true }))
    const tutorRunning = vi.fn((_sessionId: string): boolean => false)
    const handler = createHttpHandler({ store, prompt, tutorRunning })
    const post = (path: string, body = {}) => invokeHttp(handler, { method: 'POST', path, peer, body: { sessionId, ...body } })
    const get = (path: string) => invokeHttp(handler, { path, peer })
    const { goal } = await store.createGoalForSession({ sessionId, text: '学习', locale })
    await store.applyMapOps(goal.id, 0, [
      { op: 'add', id: 'a', label: 'A' }, { op: 'add', id: 'b', label: 'B' }, { op: 'link', from: 'a', to: 'b' },
    ])
    const { probe } = await store.createProbe(goal.id, sessionId, {
      conceptIds: ['a'], kind: 'explain', question: 'A?', intent: 'check',
    })
    await store.recordAnswer(goal.id, probe.id, { via: 'chat', text: '不知道', at: new Date().toISOString() })
    await store.judgeProbe(goal.id, { probeId: probe.id, verdict: 'gap', reason: '不会' })
    const draft = async () => {
      await store.endDiagnosisByLearner(goal.id)
      return store.createBlueprint(goal.id, { author: 'tutor', changeNote: '初稿', modules })
    }
    return { store, goalId: goal.id, prompt, tutorRunning, post, get, draft }
  }

  it.each([
    ['zh', '请总结诊断并起草学习路线。'],
    ['en', 'Please summarize the diagnosis and draft my learning route.'],
  ] as const)('asks for a first draft in %s only after diagnosis and before any blueprint exists', async (locale, text) => {
    const { store, goalId, post, get, prompt } = await prepare(locale)
    const refused = { status: 400, json: { ok: false, error: { code: 'phase-error' } } }
    // 还在诊断
    expect(await post('/blueprint/draft')).toMatchObject(refused)
    await store.endDiagnosisByLearner(goalId)
    expect(prompt).not.toHaveBeenCalled()
    expect(await post('/blueprint/draft')).toEqual({ status: 200, json: { ok: true, prompted: true } })
    expect(prompt.mock.calls).toEqual([[sessionId, text]])
    // 没叫到导师时原样带回原因
    prompt.mockImplementation(() => ({ prompted: false, reason: 'no live agent' }))
    expect(await post('/blueprint/draft')).toEqual({
      status: 200, json: { ok: true, prompted: false, promptReason: 'no live agent' },
    })
    // 已有大纲、已确认之后都不再收
    await store.createBlueprint(goalId, { author: 'tutor', changeNote: '初稿', modules })
    expect(await post('/blueprint/draft')).toMatchObject(refused)
    await store.confirmBlueprint(goalId, 1)
    expect(await post('/blueprint/draft')).toMatchObject(refused)
    expect(prompt).toHaveBeenCalledTimes(2)
    expect((await get('/blueprint/draft')).status).toBe(405)
  })

  it('does not message a tutor that is already running, and refuses unlinked sessions or extra fields', async () => {
    const { store, goalId, post, prompt, tutorRunning } = await prepare()
    await store.endDiagnosisByLearner(goalId)
    tutorRunning.mockReturnValue(true)
    expect(await post('/blueprint/draft')).toEqual({ status: 200, json: { ok: true, prompted: true } })
    expect(tutorRunning).toHaveBeenLastCalledWith(sessionId)
    expect(await post('/blueprint/draft', { sessionId: 'unlinked' })).toMatchObject({
      status: 404, json: { error: { code: 'not-found' } },
    })
    expect(await post('/blueprint/draft', { request })).toMatchObject({
      status: 400, json: { error: { code: 'invalid-input' } },
    })
    expect(prompt).not.toHaveBeenCalled()
  })

  it('calls a stopped tutor again, but not a busy one or while a question is waiting', async () => {
    const { store, goalId, post, get, prompt, tutorRunning } = await prepare()
    expect(await post('/nudge')).toMatchObject({ status: 200, json: { ok: true, prompted: true, view: { phase: 'diagnosing' } } })
    expect(prompt.mock.calls).toEqual([[sessionId, '请继续。']])
    prompt.mockImplementation(() => ({ prompted: false, reason: 'no live agent' }))
    expect(await post('/nudge')).toMatchObject({ json: { prompted: false, promptReason: 'no live agent' } })
    tutorRunning.mockReturnValue(true)
    expect(await post('/nudge')).toMatchObject({ json: { prompted: true } })
    tutorRunning.mockReturnValue(false)
    await store.createProbe(goalId, sessionId, { conceptIds: ['b'], kind: 'explain', question: 'B?', intent: 'check' })
    expect(await post('/nudge')).toMatchObject({ json: { prompted: true } })
    expect(prompt).toHaveBeenCalledTimes(2)
    expect((await get('/nudge')).status).toBe(405)
    expect((await post('/nudge', { sessionId: 'unlinked' })).status).toBe(404)
    expect((await post('/nudge', { sessionId: '../x' })).status).toBe(400)
  })

  it('wakes the tutor for manual diagnosis end and replan only in the draft phase', async () => {
    const { store, goalId, post, prompt } = await prepare()
    expect(await post('/blueprint/replan', { request })).toMatchObject({ status: 400, json: { error: { code: 'phase-error' } } })
    expect(prompt).not.toHaveBeenCalled()
    expect(await post('/diagnosis/end')).toMatchObject({
      status: 200, json: { prompted: true, view: { phase: 'ready-for-blueprint', blueprint: null } },
    })
    expect(prompt).toHaveBeenCalledWith(sessionId, '我结束了诊断，请总结并起草学习路线。', true)
    expect((await post('/blueprint/replan', { request })).status).toBe(400)
    await store.createBlueprint(goalId, { author: 'tutor', changeNote: '初稿', modules })
    for (const invalid of [' ', 'x'.repeat(501)]) {
      expect((await post('/blueprint/replan', { request: invalid })).status).toBe(400)
    }
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(await post('/blueprint/replan', { request })).toEqual({ status: 200, json: { ok: true, prompted: true } })
    expect(prompt).toHaveBeenLastCalledWith(sessionId, '请按我的要求重新调整路线：' + request, true)
    expect(store.listBlueprints(goalId)).toHaveLength(1)
    await post('/blueprint/confirm', { rev: 1 })
    expect((await post('/blueprint/replan', { request })).status).toBe(400)
    expect(prompt).toHaveBeenCalledTimes(2)
  })

  it('ends diagnosis once across concurrent clicks and never wakes the tutor again for a later phase', async () => {
    const { store, goalId, post, prompt } = await prepare()
    const end = () => post('/diagnosis/end')
    const rejected = { status: 400, json: { ok: false, error: { code: 'phase-error' } } }
    const results = await Promise.all([end(), end()])
    expect(results).toContainEqual(expect.objectContaining({ status: 200 }))
    expect(results.find(r => r.status !== 200)).toMatchObject(rejected)
    await expect(end()).resolves.toMatchObject(rejected)
    await store.createBlueprint(goalId, { author: 'tutor', changeNote: '初稿', modules })
    await expect(end()).resolves.toMatchObject(rejected)
    await store.confirmBlueprint(goalId, 1)
    await expect(end()).resolves.toMatchObject(rejected)
    expect(store.goalView(goalId)).toMatchObject({
      phase: 'confirmed', diagnosisCompleteReason: 'learner-ended', goal: { diagnosisEndedByLearner: true },
    })
    expect(prompt).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['all-covered', MIN_PROBES],
    ['max-probes', MAX_PROBES],
  ] as const)('preserves %s if the last judgment was queued first and does not prompt', async (reason, count) => {
    const { store, goalId, post, prompt } = await prepare()
    // The first gap blocks B. For the probe limit, leave an independent concept uncovered.
    if (reason === 'max-probes') await store.applyMapOps(goalId, 1, [{ op: 'add', id: 'c', label: 'C' }])
    for (let seq = 2; seq <= count; seq++) {
      const { probe } = await store.createProbe(goalId, sessionId, {
        conceptIds: ['a'], kind: 'apply', question: `第 ${seq} 题如何应用 A？`, intent: '检查应用',
      })
      await store.recordAnswer(goalId, probe.id, { text: '不会', via: 'chat', at: new Date().toISOString() })
      const judge = store.judgeProbe(goalId, { probeId: probe.id, verdict: 'gap', reason: '不会应用' })
      if (seq === count) {
        await expect(store.endDiagnosisByLearner(goalId)).rejects.toMatchObject({ code: 'phase-error' })
      }
      await judge
    }
    await expect(post('/diagnosis/end')).resolves.toMatchObject({
      status: 400, json: { ok: false, error: { code: 'phase-error' } },
    })
    expect(store.goalView(goalId)).toMatchObject({
      phase: 'ready-for-blueprint', diagnosisCompleteReason: reason, goal: { diagnosisEndedByLearner: false },
    })
    expect(prompt).not.toHaveBeenCalled()
  })

  it('passes through prompt failure and the original English replan request', async () => {
    const { post, prompt, draft } = await prepare('en')
    await draft()
    prompt.mockImplementation(() => ({ prompted: false, reason: 'no live agent' }))
    const request = 'x'.repeat(500)
    expect(await post('/blueprint/replan', { request })).toEqual({
      status: 200, json: { ok: true, prompted: false, promptReason: 'no live agent' },
    })
    expect(prompt).toHaveBeenCalledWith(sessionId, 'Please revise my learning route as follows: ' + request, true)
  })

  it('previews the same modules and warnings as saving without persisting or waking the tutor', async () => {
    const { store, goalId, post, prompt, draft } = await prepare()
    await draft()
    const before = structuredClone(store.listBlueprints(goalId))
    const input = { basedOnRev: 1, ops: [...edit.ops, { op: 'set-minutes', lessonId: b.id, minutes: 40 }] }
    const preview = await post('/blueprint/preview', input)
    expect(preview).toEqual({ status: 200, json: {
      ok: true, modules: [{ ...modules[0], lessons: [{ ...b, minutes: 40 }] }],
      warnings: [{ code: 'uncovered', path: 'modules', conceptId: 'a', message: expect.stringContaining('gap') }],
      lessonCount: 1, totalMinutes: 40,
    } })
    expect(store.listBlueprints(goalId)).toHaveLength(1)
    expect(store.listBlueprints(goalId)).toEqual(before)
    expect(prompt).not.toHaveBeenCalled()
    const saved = await post('/blueprint/edit', input)
    expect(saved).toMatchObject({ status: 200, json: { view: { blueprint: {
      latestRev: 2, latest: { modules: preview.json.modules },
      warnings: preview.json.warnings, totalMinutes: preview.json.totalMinutes,
    } } } })
  })

  it('validates and trims both rename operations in previews and persisted revisions', async () => {
    const { store, goalId, post, draft } = await prepare()
    await draft()
    const renames = [
      { op: 'rename-module', moduleId: 'm-1', title: '  基础　' },
      { op: 'rename-lesson', lessonId: a.id, title: '\t A 入门  ' },
    ]
    for (const path of ['/blueprint/preview', '/blueprint/edit']) {
      for (const op of renames) {
        for (const title of ['　 \t', ' ' + 'x'.repeat(120)]) {
          const result = await post(path, { basedOnRev: 1, ops: [{ ...op, title }] })
          expect(result).toMatchObject({ status: 400, json: { error: { issues: [{ path: 'ops[0].title' }] } } })
        }
      }
    }
    const body = { basedOnRev: 1, ops: renames }
    const expected = [{ ...modules[0], title: '基础', lessons: [{ ...a, title: 'A 入门' }, b] }]
    expect((await post('/blueprint/preview', body)).json.modules).toEqual(expected)
    expect((await post('/blueprint/edit', body)).status).toBe(200)
    expect(store.getBlueprint(goalId, 2)?.modules).toEqual(expected)
  })

  it('rejects invalid previews, stale revisions and non-draft phases without writing', async () => {
    const { store, goalId, post, get, prompt, draft } = await prepare()
    const input = { basedOnRev: 1, ops: edit.ops }
    const preview = (body = input) => post('/blueprint/preview', body)
    expect(await preview()).toMatchObject({ status: 400, json: { error: { code: 'phase-error' } } })
    await draft()
    expect((await get('/blueprint/preview')).status).toBe(405)
    expect(await preview({ ...input, basedOnRev: 0 })).toMatchObject({ status: 409, json: { error: { code: 'revision-conflict' } } })
    for (const [op, path] of [
      [{ op: 'set-minutes', lessonId: a.id, minutes: 121 }, 'ops[0].minutes'],
      [{ op: 'delete-lesson', lessonId: 'missing' }, 'ops[0].lessonId'],
      [{ op: 'delete-module', moduleId: 'm-1' }, 'modules'],
    ]) {
      const invalid = { basedOnRev: 1, ops: [op] }
      const response = await post('/blueprint/preview', invalid)
      expect(response).toMatchObject({ status: 400, json: { error: { code: 'invalid-input', issues: [{ path }] } } })
      expect(response).toEqual(await post('/blueprint/edit', invalid))
    }
    await store.confirmBlueprint(goalId, 1)
    expect(await preview()).toMatchObject({ status: 400, json: { error: { code: 'phase-error' } } })
    expect(store.listBlueprints(goalId)).toHaveLength(1)
    expect(prompt).not.toHaveBeenCalled()
  })

  it('keeps warning-bearing edits, reads immutable revisions by session, and confirms only the latest', async () => {
    const { store, goalId, get, post, prompt, draft } = await prepare()
    const initial = await draft()
    expect(initial.blueprint).toMatchObject({ latestRev: 1, confirmedRev: null, warnings: [], totalMinutes: 45 })
    const edited = await post('/blueprint/edit', edit)
    expect(edited).toMatchObject({ status: 200, json: { ok: true, view: { phase: 'blueprint-draft', blueprint: {
      latest: { rev: 2, parentRev: 1, author: 'learner', changeNote: edit.note, modules: [{ lessons: [b] }] },
      latestRev: 2, confirmedRev: null, totalMinutes: 25, warnings: [{ code: 'uncovered', message: expect.stringContaining('gap') }],
      versions: [{ rev: 1, lessonCount: 2 }, { rev: 2, lessonCount: 1 }],
    } } } })
    expect(await get('/goal?sessionId=' + sessionId)).toEqual({ status: 200, json: { ...edited.json, tutorRunning: false } })
    expect(await get(`/blueprint?sessionId=${sessionId}&rev=1`)).toEqual({
      status: 200, json: { ok: true, blueprint: initial.blueprint!.latest },
    })
    expect((await get(`/blueprint?sessionId=${sessionId}&rev=3`)).status).toBe(404)
    expect((await get(`/blueprint?sessionId=${sessionId}&rev=0`)).status).toBe(400)
    expect((await get('/blueprint?sessionId=other&rev=1')).status).toBe(404)
    expect((await get('/blueprint/edit')).status).toBe(405)
    expect((await post('/blueprint', { rev: 1 })).status).toBe(405)
    expect(await post('/blueprint/edit', edit)).toMatchObject({ status: 409, json: { error: { code: 'revision-conflict' } } })
    expect((await post('/blueprint/edit', { ...edit, basedOnRev: 0 })).status).toBe(409)
    expect(await post('/blueprint/confirm', { rev: 1 })).toMatchObject({ status: 409, json: { error: { code: 'revision-conflict' } } })
    expect(store.getGoal(goalId)?.confirmedBlueprintRev).toBeUndefined()
    expect(await post('/blueprint/confirm', { rev: 2 })).toMatchObject({
      status: 200, json: { ok: true, view: { phase: 'confirmed', goal: { confirmedBlueprintRev: 2 }, blueprint: { confirmedRev: 2 } } },
    })
    expect(await post('/blueprint/edit', { ...edit, basedOnRev: 2 })).toMatchObject({ status: 400, json: { error: { code: 'phase-error' } } })
    expect((await post('/blueprint/confirm', { rev: 2 })).status).toBe(400)
    await expect(store.createBlueprint(goalId, { author: 'tutor', basedOnRev: 2, changeNote: '', modules })).rejects.toMatchObject({ code: 'phase-error' })
    await expect(store.updateIntake(goalId, { goal: '不同目标' }, 'learner')).rejects.toMatchObject({ code: 'phase-error' })
    expect(store.listBlueprints(goalId)).toHaveLength(2)
    expect(prompt).not.toHaveBeenCalled()
  })

  it('returns issues with paths for invalid inputs without partially applying operations', async () => {
    const { store, goalId, draft, post, prompt } = await prepare()
    const initial = await draft()
    for (const [op, path] of [
      [{ op: 'set-minutes', lessonId: a.id, minutes: 4 }, 'ops[0].minutes'],
      [{ op: 'rename-lesson', lessonId: a.id, title: 'New', conceptIds: ['b'] }, 'ops[0]'],
      [{ op: 'delete-lesson', lessonId: 'absent' }, 'ops[0].lessonId'],
      [{ op: 'delete-module', moduleId: 'm-1' }, 'modules'],
    ]) {
      const response = await post('/blueprint/edit', { basedOnRev: 1, ops: [op] })
      expect(response).toMatchObject({
        status: 400, json: { ok: false, error: { code: 'invalid-input', issues: [{ path, message: expect.any(String) }] } },
      })
    }
    expect((await post('/blueprint/edit', { ...edit, ops: [] })).status).toBe(400)
    expect((await post('/blueprint/edit', { ...edit, note: 'x'.repeat(301) })).status).toBe(400)
    expect((await post('/blueprint/edit', { ...edit, confirmedBlueprintRev: 1 })).status).toBe(400)
    expect(store.goalView(goalId)).toEqual(initial)
    expect(prompt).not.toHaveBeenCalled()
  })

  it('serializes concurrent edits so only one revision is created', async () => {
    const { store, goalId, draft, post } = await prepare()
    await draft()
    const edits = await Promise.all([post('/blueprint/edit', edit), post('/blueprint/edit', edit)])
    expect(edits.map(e => e.status).sort()).toEqual([200, 409])
    expect(store.listBlueprints(goalId).map(b => b.rev)).toEqual([1, 2])
  })
})
