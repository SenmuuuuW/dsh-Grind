/** 布置了任务就停下等他做，不接着念答案；课堂提问的选项打乱，回应跟着走。 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LecturePlayer } from '../../src/client/lecture/player.js'
import type { Voice } from '../../src/client/lecture/voice.js'
import { mixedAsk } from '../../src/host/lecture/mix.js'
import { leavesToYou } from '../../src/model/lecture/task.js'
import type { Segment, Step } from '../../src/model/lecture/types.js'

const hands = (say: string, next?: Step): boolean => leavesToYou({ steps: [{ say }, ...(next ? [next] : [])] }, 0)

describe('认得出哪句是在布置任务', () => {
  it.each([
    '现在轮到你自己算。从家到学校的位移向量是什么？先自己算，再往下看。',
    '现在轮到你，先停一下。把这一句照原样念一遍，一字不改；念完再继续。',
    '从写增广矩阵开始，先消去第 2、3 行里的 $x$。先在纸上或心里算一遍，再听后面的答案。',
    '轮到你独立走一遍。请先求导，再算两步，求出 $w_2$。',
    '这个空留给你，写好了再往下听。',
    '请在纸上写出它的联合密度。',
    'Now it is your turn. Find the displacement from home to school.',
    'Work out the last two lines before you go on.',
  ])('停：%s', (say) => { expect(hands(say)).toBe(true) })

  it.each([
    '讲完这一道，就轮到你了。', '下一段轮到你，先看我做一遍。', '先算当前位置的梯度，再沿它的反方向走一步。',
    '先写成增广矩阵，再往下消元。', '算完再往下推一行，就得到 $x=1$。', '讲之前，你先猜。', '你在纸上画的那条线，就是数轴。',
    '先别急着看模型内部，只看结果。', '停一下，先看这个数。', '每次写完统计量，问自己：这个量还能算出来吗？',
    'Then it will be your turn.', 'One more thing before we go on.', 'Let me say it again before we move on.',
  ])('不停：%s', (say) => { expect(hands(say)).toBe(false) })

  it('后面紧跟着提问的不用另外停', () => {
    expect(hands('轮到你了。', { say: '选哪个？', do: { type: 'ask', question: '选哪个？', options: ['1', '2'] } })).toBe(false)
  })
})

describe('题卡就在这一段后面', () => {
  const card: Step = { say: '写下来。', do: { type: 'ask', question: '像在哪一侧？' } }
  const at = (...between: Step[]): boolean => leavesToYou({ steps: [{ say: '蜡烛挪到 5 cm。轮到你：从第一行算到最后。' }, ...between, card] }, 0)
  it('中间还在交代条件，先不停，到题卡那里一起答', () => {
    expect(at({ say: '已知和要求的列清楚，把每一步的结果填进表里。', do: { type: 'write', id: 'w', text: '……' } }, { say: '每一步都写上单位。' })).toBe(false)
  })
  it('中间就说答案了，照旧停', () => {
    expect(at({ say: '答案是 10 cm。' })).toBe(true)
    expect(at({ say: '一行一行来。', do: { type: 'derive', id: 'd', lines: [{ tex: 'v=-10' }] } })).toBe(true)
  })
})

describe('播放器', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  const quiet: Voice = { silent: true, speak: (_text, { onStart, onEnd }) => { const timer = setTimeout(() => { onStart(); onEnd() }, 0); return () => clearTimeout(timer) } }
  const part = (seq: number, says: string[]): Segment => ({ v: 1, id: `s${seq}`, sessionId: 'a', seq, kind: 'lesson', title: '段', steps: says.map((say) => ({ say })), createdAt: '2026-12-29T00:00:00.000Z' })
  const run = (player: LecturePlayer, ms: number): void => { for (let t = 0; t < ms; t += 50) { vi.advanceTimersByTime(50); player.tick(50) } }
  const start = (segments: Segment[]): LecturePlayer => { const player = new LecturePlayer(); player.setVoice(quiet); player.load(segments); player.play(); return player }

  it('一段中间布置的：停住，答案不念；点了才接着讲', () => {
    const player = start([part(1, ['轮到你算。', '答案是 5。', '记住它。'])])
    run(player, 20_000)
    expect(player.getView()).toMatchObject({ phase: 'paused', yours: true, active: 0 })
    player.play(); run(player, 2000)
    expect(player.getView().active).toBeGreaterThan(0)
  })
  it('一段末尾布置的：不自己接下一段', () => {
    const player = start([part(1, ['先在纸上算一遍，再听后面的答案。']), part(2, ['答案是 5。'])])
    run(player, 20_000)
    expect(player.getView()).toMatchObject({ phase: 'part-end', yours: true, onward: false, active: 0 })
  })
  it('布置的话没听完就点下一步，先停在题上，再点才走；中途举手回来还停在这里', () => {
    const player = start([part(1, ['轮到你算。', '答案是 5。'])])
    player.skip()
    expect(player.getView()).toMatchObject({ phase: 'paused', yours: true, active: 0 })
    player.interrupt(); player.resume()
    expect(player.getView()).toMatchObject({ phase: 'paused', yours: true, active: 0 })
    player.skip()
    expect(player.getView().active).toBe(1)
  })
  it('平常的步子照旧一直往下讲', () => {
    const player = start([part(1, ['先看这里。', '再看那里。']), part(2, ['下一段。'])])
    run(player, 20_000)
    expect(player.getView()).toMatchObject({ yours: false, active: 2 })
  })
})

describe('课堂提问打乱选项', () => {
  const back = (options: readonly string[]): string[] => [...options].reverse()
  const ask = (more: Partial<{ question: string; replies: string[]; options: string[] }> = {}): Step[] => [{ say: '想一想。' }, { say: '位移是多少？', do: { type: 'ask', question: '位移是多少？', options: ['5', '4', '3'], answer: '5', replies: ['对。就是 5。', '不对。少了 1。', '不对。少了 2。', '答案是 5。'], ...more } }]

  it('回应跟着自己的选项走，给跳过的人的那句还在最后', () => {
    expect(mixedAsk(ask(), back)[1]!.do).toMatchObject({ options: ['3', '4', '5'], answer: '5', replies: ['不对。少了 2。', '不对。少了 1。', '对。就是 5。', '答案是 5。'] })
  })
  it('话里按位置指选项的，照原来的顺序', () => {
    const named = ask({ replies: ['对。', '不对，选项 B 少了 1。', '不对。'] })
    expect(mixedAsk(named, back)).toBe(named)
    const all = ask({ options: ['5', '4', '以上都不对'] })
    expect(mixedAsk(all, back)).toBe(all)
  })
  it('「第二个坐标」「第二个数」说的是内容，不是选项，照样打乱', () => {
    expect(mixedAsk(ask({ replies: ['对。', '不对，第二个坐标漏了负号。', '不对，纵坐标加的是第二个数。'] }), back)[1]!.do).toMatchObject({ options: ['3', '4', '5'] })
  })
  it('没有选项的、不是提问的，原样放着', () => {
    const open: Step[] = [{ say: '说说看。', do: { type: 'ask', question: '说说看。' } }]
    expect(mixedAsk(open, back)).toBe(open)
  })
})
