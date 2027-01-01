/** 网络和组成原理里最常算的几样：拥塞窗口一轮轮变、把一段地址分给几处、流水线一拍拍走、一个小数怎么存成 32 位。 */
import { num, p } from './kit-parts.js'
import { material, type Material, type Say } from './kit-types.js'
import type { Part } from './types.js'

const INT = { step: 1 } as const

interface Round { readonly t: number; readonly w: number; readonly thresh: number; readonly phase: 'slow' | 'avoid'; readonly lost: boolean }
/** 一轮一轮的窗口。`loss`：窗口涨到这么大时出事，0 就是一直顺利。 */
export function windowRun(start: number, thresh: number, loss: number, how: string, rounds: number, first: number): Round[] {
  const out: Round[] = []
  let w = start, limit = thresh, lost = false
  for (let i = 0; i < rounds; i += 1) {
    const bad = loss > 0 && !lost && w >= loss
    out.push({ t: first + i, w, thresh: limit, phase: w < limit ? 'slow' : 'avoid', lost: bad })
    if (bad) { lost = true; limit = Math.max(2, Math.floor(w / 2)); w = how === 'timeout' ? 1 : limit } else w = w < limit ? Math.min(w * 2, limit) : w + 1
  }
  return out
}

export const addressOf = (ip: string): number => { const list = ip.trim().split('.').map(Number); return list.length === 4 && list.every((v) => Number.isInteger(v) && v >= 0 && v <= 255) ? list.reduce((sum, v) => sum * 256 + v, 0) : NaN }
export const dotted = (n: number): string => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.')
interface Block { readonly who: number; readonly from: number; readonly size: number; readonly prefix: number }
/** 从大到小分，每一块都是放得下的最小的 2 的幂。 */
export function splitRun(base: number, prefix: number, hosts: readonly number[]): { blocks: Block[]; over: boolean } {
  const room = 2 ** (32 - prefix)
  let at = base
  const blocks = [...hosts.keys()].sort((a, b) => hosts[b]! - hosts[a]! || a - b).map((who) => { const bits = Math.ceil(Math.log2(hosts[who]! + 2) - 1e-9), size = 2 ** bits, one = { who, from: at, size, prefix: 32 - bits }; at += size; return one })
  return { blocks, over: at - base > room }
}

/** 每条指令的每一段在第几拍。前一条没离开一段，后一条就进不来。 */
export function pipeRun(stages: number, count: number, stalls: readonly number[], waits: (i: number) => number = () => 1): number[][] {
  const out: number[][] = []
  for (let i = 0; i < count; i += 1) {
    const last = out[i - 1], row: number[] = []
    // 前一条挪走了，这一级才空得出来
    for (let s = 0; s < stages; s += 1) row.push(Math.max(s ? row[s - 1]! + 1 + (s === waits(i) ? stalls[i] ?? 0 : 0) : 1, last ? last[s + 1] ?? last[s]! + 1 : 1))
    out.push(row)
  }
  return out
}
const HAND = /^(\d+)\.(.+?)\s*>\s*(\d+)\.(.+)$/
const handed = (one: string, stages: readonly string[], count: number): { a: number; s: number; b: number; t: number } | undefined => { const m = HAND.exec(one.trim()); if (!m) return undefined; const [a, s, b, t] = [Number(m[1]) - 1, stages.indexOf(m[2]!.trim()), Number(m[3]) - 1, stages.indexOf(m[4]!.trim())]; return a >= 0 && b > a && b < count && s >= 0 && t >= 0 ? { a, s, b, t } : undefined }

const handsIn = (text: string): string[] => text.split(/[,，;；]/).map((one) => one.trim()).filter(Boolean)

/** 单精度的三段。 */
export function floatOf(x: number): { sign: number; stored: number; fraction: string; hex: string; kept: number; bits: string } {
  const view = new DataView(new ArrayBuffer(4))
  view.setFloat32(0, x)
  const raw = view.getUint32(0), bits = raw.toString(2).padStart(32, '0')
  return { sign: Number(bits[0]), stored: parseInt(bits.slice(1, 9), 2), fraction: bits.slice(9), hex: raw.toString(16).toUpperCase().padStart(8, '0'), kept: view.getFloat32(0), bits }
}
const plain = (bits: string): string => bits.replace(/0+$/, '') || '0'
/** 太长的二进制只写前面一截。 */
const short = (bits: string, most = 14): string => (bits.length > most ? bits.slice(0, most) + '…' : bits)
const line = (k: number, x: number, y: number, text: string, last = false): Part => p('text', `say${k}`, { x, y, text, tone: 'ink', show: k, ...(last ? {} : { hide: k + 1 }) })
const phases = (all: readonly Round[]): number => (all.some(({ lost }, i) => lost && i < all.length - 1) ? 2 : all.some(({ phase }) => phase === 'avoid') ? 1 : 0)
const nth = (z: Say, t: number): string => z(`第 ${t} 轮`, `round ${t}`)

export const WIRES: readonly Material[] = [
  material<{ start: number; thresh: number; loss: number; how: string; rounds: number; first: number }>({
    name: 'congestion-window', title: ['拥塞窗口一轮轮怎么变', 'The congestion window round by round'], course: 'networks',
    cue: /拥塞(?:窗口|控制|避免)|慢开始|慢启动|快恢复|快重传|\bcwnd\b|\bssthresh\b|congestion (?:window|control|avoidance)|slow start|fast (?:recovery|retransmit)/i,
    shows: 'the window against the round: doubling up to the threshold, then one more each round, then the loss, the new threshold at half, and the restart from 1 (timeout) or from half (acks)',
    inputs: {
      start: num(1, 1, 1000, ['开头的窗口', 'window at first'], { ...INT, opt: true }), thresh: num(16, 2, 1000, ['门限', 'threshold'], INT), loss: num(24, 0, 1000, ['窗口到多少时出事', 'window at the loss'], { ...INT, is: '0 for no loss' }), how: { value: 'timeout', pick: ['timeout', 'acks'], is: 'acks: three duplicate acks' },
      rounds: num(20, 2, 40, ['画到第几轮', 'rounds shown'], INT), first: num(1, 0, 1, ['第一轮编号', 'number of the first round'], { ...INT, opt: true }),
    },
    end: ({ start, thresh, loss, how, rounds, first }) => phases(windowRun(start, thresh, loss, how, rounds, first)),
    check: ({ start, thresh, loss, how, rounds, first }) => (loss > 0 && !windowRun(start, thresh, loss, how, rounds, first).some(({ lost }) => lost) ? 'the window never gets that large in these rounds; show more rounds or take a smaller loss' : undefined),
    parts: ({ start, thresh, loss, how, rounds, first }, z) => {
      const all = windowRun(start, thresh, loss, how, rounds, first), end = phases(all), hit = all.findIndex(({ lost }) => lost), high = Math.max(...all.map(({ w }) => w), hit < 0 ? thresh : 0) * 1.25, from = first - 0.6, to = first + rounds - 0.4, last = all.at(-1)!
      const turn = all.findIndex(({ phase }) => phase === 'avoid'), step = (i: number): number => (hit >= 0 && i > hit ? 2 : turn >= 0 && i > turn ? 1 : 0), after = hit >= 0 && hit < all.length - 1 ? all[hit + 1]! : undefined
      const notable = new Set([0, turn, hit, hit + 1, all.length - 1].filter((i) => i >= 0 && i < all.length))
      return [
        p('axes', 'plane', { x: [from, to], y: [0, high], xLabel: z('第几轮', 'round'), yLabel: z('窗口', 'window') }),
        ...(thresh < high ? [p('line', 'limit', { x: from, y: thresh, x2: after ? first + hit + 0.5 : to, y2: thresh, dash: true, tone: 'green' }), p('text', 'limitN', { x: from, y: thresh + high * 0.055, text: z(`门限 ${thresh}`, `threshold ${thresh}`), side: 'right', tone: 'green' })] : []),
        ...all.slice(1).map(({ t, w }, i) => p('line', `go${i}`, { x: all[i]!.t, y: all[i]!.w, x2: t, y2: w, tone: all[i]!.lost ? 'muted' : all[i]!.phase === 'slow' ? 'blue' : 'violet', dash: all[i]!.lost, show: step(i + 1) })),
        ...all.map(({ t, w, lost, phase }, i) => p('dot', `at${i}`, { x: t, y: w, tone: lost ? 'hot' : phase === 'slow' ? 'blue' : 'violet', show: step(i) })),
        ...[...notable].map((i) => p('text', `n${i}`, { x: all[i]!.t, y: all[i]!.w, text: String(all[i]!.w), side: i === hit ? 'above' : i === hit + 1 && hit >= 0 ? 'right' : i === 0 ? 'right' : 'above', tone: i === hit ? 'hot' : 'ink', show: step(i) })),
        ...(after ? [p('line', 'limit2', { x: after.t, y: after.thresh, x2: to, y2: after.thresh, dash: true, tone: 'green', show: 2 }), p('text', 'limit2N', { x: to, y: after.thresh - high * 0.06, text: z(`新门限 ${after.thresh}`, `new threshold ${after.thresh}`), side: 'left', tone: 'green', show: 2 })] : []),
        ...(hit >= 0 ? [p('read', 'loss', { is: all[hit]!.t, text: z(how === 'timeout' ? '第几轮超时' : '第几轮收到三个重复确认', how === 'timeout' ? 'round of the timeout' : 'round of the three duplicate acks'), show: step(hit) })] : []),
        ...(after ? [p('read', 'thresh', { is: after.thresh, text: z('新门限', 'new threshold'), show: 2 })] : []), p('read', 'last', { is: last.w, text: z(`${nth(z, last.t)}的窗口`, `window in ${nth(z, last.t)}`), show: end, ask: true }),
      ]
    },
  }),
  material<{ ip: string; prefix: number; hosts: number[]; names: string[] }>({
    name: 'address-blocks', title: ['一段地址分给几处', 'Sharing out one block of addresses'], course: 'networks',
    cue: /(?:子网|网段|地址).{0,8}(?:划分|分配|分给|怎么分|怎么划)|划分子网|变长子网|\bVLSM\b|subnetting|variable[- ]length subnet|(?:split|divide).{0,20}(?:network|subnet)/i,
    shows: 'one address block as a bar. The place with most computers takes its piece first, each piece the smallest power of two that holds its computers plus 2, one piece per step',
    inputs: { ip: { value: '192.168.10.0', is: 'first address of the block' }, prefix: num(24, 8, 30, ['前缀', 'prefix'], INT), hosts: { value: [100, 50, 20, 10], most: 6, is: 'computers in each place' }, names: { value: ['A', 'B', 'C', 'D'], most: 6, opt: true, is: 'their names' } },
    end: ({ hosts }) => hosts.length,
    check: ({ ip, prefix, hosts }) => { const base = addressOf(ip), room = 2 ** (32 - prefix); return Number.isNaN(base) ? 'ip is four numbers from 0 to 255 with dots' : base % room ? `a /${prefix} block cannot start at ${ip}; it would start at ${dotted(base - base % room)}` : !hosts.length || hosts.some((v) => !Number.isInteger(v) || v < 1) ? 'hosts are whole numbers from 1 on' : splitRun(base, prefix, hosts).over ? 'the block is too small for all of them' : undefined },
    parts: ({ ip, prefix, hosts, names }, z) => {
      const base = addressOf(ip), room = 2 ** (32 - prefix), { blocks } = splitRun(base, prefix, hosts), W = 11, x = (v: number): number => Number(((v - base) / room * W).toFixed(4)), n = hosts.length, name = (i: number): string => (names.length === n ? names[i]! : String.fromCharCode(65 + i)), tones = ['blue', 'hot', 'green', 'violet', 'ink', 'muted']
      const end = blocks.at(-1)!.from + blocks.at(-1)!.size, tail = (v: number): string => (prefix >= 24 ? '.' + dotted(v).split('.')[3]! : prefix >= 16 ? '.' + dotted(v).split('.').slice(2).join('.') : dotted(v))
      return [
        p('space', 'sheet', { x: [-0.3, W + 0.3], y: [-n * 1.05 - 1.4, 1.3] }),
        p('text', 'all', { x: W / 2, y: 0.95, text: z(`${ip}/${prefix}，一共 {${room}} 个地址`, `${ip}/${prefix}, {${room}} addresses`), tone: 'ink' }), p('box', 'bar', { x: W / 2, y: 0, w: W, h: 0.9, square: true, tone: 'muted' }),
        ...blocks.flatMap(({ who, from, size, prefix: bits }, k) => { const [a, b] = [x(from), x(from + size)], tone = tones[k]!, y = -1.25 - k * 1.05, wide = b - a > 1.1; return [
          p('box', `piece${k}`, { x: (a + b) / 2, y: 0, w: b - a, h: 0.9, square: true, fill: true, tone, ...(wide ? { text: name(who) } : {}), show: k + 1 }),
          p('text', `row${k}`, { x: 0, y, side: 'right', text: z(`${name(who)}：${hosts[who]} 台 → {${size}} 个`, `${name(who)}: ${hosts[who]} → {${size}}`), tone, show: k + 1 }),
          p('text', `net${k}`, { x: W, y, side: 'left', text: `${tail(from)}/${bits}` + z(' 到 ', ' to ') + tail(from + size - 1), tone, show: k + 1 }),
        ] }),
        p('read', 'left', { is: base + room - end, text: z('还剩几个地址', 'addresses left'), show: n, ask: true }),
      ]
    },
  }),
  material<{ count: number; stages: string[]; stalls: number[]; waits: string; hands: string; code: string[] }>({
    name: 'pipeline-steps', title: ['流水线一拍一拍走', 'The pipeline cycle by cycle'], course: 'computer organization',
    cue: /流水线|(?:数据|结构|控制)冒险|流水段|(?:数据)?转发|旁路|吞吐率|加速比|instruction pipeline|pipelin(?:e|ing)|data hazard|forwarding|load-use|speedup/i,
    shows: 'one row per instruction, one column per cycle. A stall is a dashed box in front of the stage that waits. An arrow hands a result to a later instruction; if it points to the left, the result would come too late',
    inputs: {
      count: num(4, 1, 8, ['几条指令', 'instructions'], INT), stages: { value: ['IF', 'ID', 'EX', 'MEM', 'WB'], most: 7, opt: true, is: 'names of the stages' }, stalls: { value: [0, 0, 0, 0], most: 8, opt: true, is: 'cycles each instruction waits' }, waits: { value: '', opt: true, is: 'the stage it waits in front of; without it, the stage a result is handed to, else the second stage' },
      hands: { value: '', opt: true, is: 'where results are handed on, such as "1.MEM>2.EX, 1.EX>3.EX"' }, code: { value: ['I1', 'I2', 'I3', 'I4'], most: 8, opt: true, is: 'the instructions, short' },
    },
    end: ({ count, hands }) => count - 1 + (handsIn(hands).length ? 1 : 0),
    check: ({ count, stages, stalls, waits, hands }) => (stages.length < 2 ? 'a pipeline has at least two stages' : waits && stages.indexOf(waits.trim()) < 1 ? 'waits is one of the stages after the first' : stalls.some((v) => !Number.isInteger(v) || v < 0 || v > 4) ? 'a stall lasts 0 to 4 whole cycles' : handsIn(hands).some((one) => !handed(one, stages, count)) ? 'write a hand-over as "1.MEM>2.EX": from an instruction and stage to a later instruction and stage' : undefined),
    parts: ({ count, stages, stalls, waits, hands: wrote, code }, z) => {
      const hands = handsIn(wrote), front = (i: number): number => (waits ? stages.indexOf(waits.trim()) : Math.max(1, ...hands.flatMap((one) => { const to = handed(one, stages, count); return to?.b === i ? [to.t] : [] }))), all = pipeRun(stages.length, count, stalls, front), cycles = all.at(-1)!.at(-1)!, end = count - 1 + (hands.length ? 1 : 0), alone = count * stages.length, name = (i: number): string => (code.length >= count ? code[i]! : `I${i + 1}`), long = Math.max(...Array.from({ length: count }, (_, i) => [...name(i)].length)), tones = ['blue', 'violet', 'green', 'hot', 'ink', 'blue', 'violet'], left = Math.min(4, 0.6 + long * 0.28)
      const late = hands.some((one) => { const to = handed(one, stages, count); return to && all[to.b]![to.t]! <= all[to.a]![to.s]! })
      return [
        p('space', 'sheet', { x: [0.3 - left, cycles + 0.7], y: [-count + (late ? -0.4 : 0.3), 1.5] }),
        ...Array.from({ length: cycles }, (_, c) => p('text', `c${c}`, { x: c + 1, y: 0.95, text: String(c + 1), tone: 'muted' })),
        ...all.flatMap((row, i) => [
          p('text', `i${i}`, { x: 0.45, y: -i, text: name(i), side: 'left', tone: 'ink', show: i }),
          ...row.map((c, s) => p('box', `b${i}_${s}`, { x: c, y: -i, w: 0.94, h: 0.78, square: true, text: stages[s]!, tone: tones[s]!, fill: true, show: i })),
          ...row.flatMap((c, s) => (s ? Array.from({ length: c - row[s - 1]! - 1 }, (_, k) => row[s - 1]! + 1 + k) : [])).map((c) => p('box', `w${i}_${c}`, { x: c, y: -i, w: 0.94, h: 0.78, square: true, text: z('停', 'stall'), tone: 'muted', dash: true, show: i })),
        ]),
        ...hands.flatMap((one, k) => { const to = handed(one, stages, count); if (!to) return []; const [from, into] = [all[to.a]![to.s]! + 0.34, all[to.b]![to.t]! - 0.34]; return [p('arrow', `hand${k}`, { x: from, y: -to.a - 0.27, x2: into, y2: -to.b + 0.27, tone: into < from - 0.1 ? 'hot' : 'green', thick: true, show: end })] }),
        ...(late ? [p('text', 'late', { x: (cycles + 1) / 2, y: -count - 0.1, text: z('箭头往回指：要用的时候，数还没出来', 'the arrow points back: the result is not there yet'), tone: 'hot', show: end })] : []),
        p('read', 'cycles', { is: cycles, text: z('一共几拍', 'cycles in all'), show: count - 1, ask: true }),
        // 一两条、或者在讲谁等谁的时候，快几倍不是要看的
        ...(count > 2 && !hands.length ? [p('read', 'speedup', { is: Number((alone / cycles).toPrecision(5)), text: z('比一条条做快几倍', 'times as fast as one by one'), show: count - 1 })] : []),
      ]
    },
  }),
  material<{ x: number }>({
    name: 'float-bits', title: ['一个小数怎么存成 32 位', 'A number in 32-bit floating point'], course: 'computer organization',
    cue: /浮点数|IEEE\s*754|单精度|双精度|阶码|尾数|移码|floating[- ]point|mantissa|biased exponent|single precision/i,
    shows: 'the 32 empty bits split into 1, 8 and 23 and the number in binary, then as 1.… times a power of two, then one field filled at a time (sign, exponent plus 127, fraction), then the same bits in hexadecimal',
    inputs: { x: num(-6.75, -1e9, 1e9, ['这个数', 'the number'], { step: 0.25 }) }, end: 5,
    check: ({ x }) => (x === 0 || Math.abs(x) < 2 ** -126 ? 'zero and numbers below 2^-126 are stored in another way; take a larger one' : undefined),
    note: ({ x }, z) => (floatOf(x).kept === x ? undefined : z(`32 位存不下全部，存进去的其实是 ${floatOf(x).kept}`, `32 bits cannot hold all of it; what is stored is ${floatOf(x).kept}`)),
    parts: ({ x }, z) => {
      const { sign, stored, fraction, hex, kept, bits } = floatOf(x), e = stored - 127, two = Math.abs(kept).toString(2), minus = x < 0 ? '−' : '', row = bits.match(/.{4}/g)!
      return [
        p('space', 'sheet', { x: [-0.3, 12.4], y: [-5.5, 1.5] }),
        p('text', 'num', { x: 6, y: 1.05, text: `${minus}${Number(Math.abs(x).toPrecision(8))} = ${minus}${short(two, 22)}` + z('（二进制）', ' in binary'), tone: 'ink' }),
        p('text', 'norm', { x: 6, y: 0.15, text: `= ${minus}1.${short(plain(fraction))} × 2${[...String(e)].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join('')}`, tone: 'violet', show: 1 }),
        ...([['sign', 0.35, 0.7, String(sign), z('符号', 'sign'), 'hot', 2], ['expo', 2.15, 2.8, bits.slice(1, 9), z(`阶码 ${String(e).replace('-', '−')}+127`, `exponent ${String(e).replace('-', '−')}+127`), 'violet', 3], ['frac', 7.9, 8.6, fraction, z('尾数：小数点后面的', 'fraction: after the point'), 'blue', 4]] as const).flatMap(([id, at, w, text, label, tone, beat]) => [
          p('box', id, { x: at, y: -1.55, w, h: 1.35, square: true, fill: true, ...(id === 'frac' ? { text: text.slice(0, 12), note: text.slice(12) } : { text }), tone, show: beat }), p('text', id + 'N', { x: at, y: -2.6, text: label, tone, show: beat })]),
        ...([['sign', 0.35, 0.7, z('1 位', '1 bit'), 2], ['expo', 2.15, 2.8, z('8 位', '8 bits'), 3], ['frac', 7.9, 8.6, z('23 位', '23 bits'), 4]] as const).flatMap(([id, at, w, text, beat]) => [p('box', id + '0', { x: at, y: -1.55, w, h: 1.35, square: true, tone: 'muted', hide: beat }), p('text', id + 'W', { x: at, y: -2.6, text, tone: 'muted', hide: beat })]),
        ...row.map((four, i) => p('text', `four${i}`, { x: 0.75 + i * 1.5, y: -3.6, text: four, tone: 'muted', show: 5 })), ...row.map((_, i) => p('text', `hex${i}`, { x: 0.75 + i * 1.5, y: -4.6, text: hex[i]!, tone: 'ink', show: 5 })),
        p('read', 'stored', { is: stored, text: z('存进去的阶码', 'stored exponent'), show: 3, ask: true }), p('read', 'e', { is: e, text: z('2 的几次方', 'power of two'), show: 1 }),
      ]
    },
  }),
]
