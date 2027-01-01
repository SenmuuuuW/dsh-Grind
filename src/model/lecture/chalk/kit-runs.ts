/** 数据结构和操作系统里要一步步走的几样：往哈希表里放、换页、银行家算法、排队用 CPU。过程都由程序真的走一遍，换一组数，过程跟着换。 */
import { num, p } from './kit-parts.js'
import { material, type Material, type Say } from './kit-types.js'
import type { Part } from './types.js'

const INT = { step: 1 } as const
const whole = (list: readonly number[], least = 0): boolean => list.every((v) => Number.isInteger(v) && v >= least)
/** 图下面跟着步子换的那一句。 */
const line = (k: number, x: number, y: number, text: string, last = false): Part => p('text', `say${k}`, { x, y, text, tone: 'ink', show: k, ...(last ? {} : { hide: k + 1 }) })

interface Drop { readonly key: number; readonly home: number; readonly path: readonly number[]; readonly found: boolean }
/** 一个个放进去：从算出来的那一格开始，撞上了就照规矩换下一格。 */
export function hashRun(size: number, mod: number, keys: readonly number[], how: string, find: number): { drops: Drop[]; held: (number | undefined)[]; look: Drop | undefined; stuck: number | undefined } {
  const held: (number | undefined)[] = Array.from({ length: size }, () => undefined), drops: Drop[] = []
  const walk = (key: number, stop: (slot: number | undefined) => boolean): Drop => {
    const home = key % mod, path: number[] = []
    for (let i = 0; i < size; i += 1) { const at = (home + (how === 'quadratic' ? i * i : i)) % size; path.push(at); if (stop(held[at])) return { key, home, path, found: true } }
    return { key, home, path, found: false }
  }
  let stuck: number | undefined
  for (const key of keys) { const drop = walk(key, (one) => one === undefined); if (!drop.found) { stuck = key; break } held[drop.path.at(-1)!] = key; drops.push(drop) }
  const look = find < 0 ? undefined : walk(find, (one) => one === undefined || one === find)
  return { drops, held, look, stuck }
}

/** 走到第 j 次时，框里的页照「谁先被换走」排：先进先出看谁来得早，最久没用看谁上次用得早。 */
export function leaving(refs: readonly number[], all: readonly Visit[], j: number, how: string): number[] {
  const since = (page: number): number => { for (let t = j; t >= 0; t -= 1) if (refs[t] === page && (how !== 'fifo' || all[t]!.miss)) return t; return -1 }
  return all[j]!.slots.filter((one): one is number => one !== undefined).sort((a, b) => since(a) - since(b))
}

interface Visit { readonly page: number; readonly slots: readonly (number | undefined)[]; readonly at: number; readonly out: number | undefined; readonly miss: boolean }
/** 每访问一页，页框里变成什么样。 */
export function pageRun(refs: readonly number[], frames: number, how: string): Visit[] {
  const slots: (number | undefined)[] = Array.from({ length: frames }, () => undefined), came = new Map<number, number>(), used = new Map<number, number>()
  return refs.map((page, t) => {
    let at = slots.indexOf(page), out: number | undefined
    const miss = at < 0
    if (miss) {
      at = slots.indexOf(undefined)
      if (at < 0) {
        const next = (one: number): number => { const i = refs.indexOf(one, t + 1); return i < 0 ? Infinity : i }
        const rank = (one: number): number => (how === 'fifo' ? came.get(one)! : how === 'lru' ? used.get(one)! : -next(one))
        out = (slots as number[]).reduce((a, b) => (rank(b) < rank(a) ? b : a)); at = slots.indexOf(out)
      }
      slots[at] = page; came.set(page, t)
    }
    used.set(page, t)
    return { page, slots: [...slots], at, out, miss }
  })
}

interface Grant { readonly who: number; readonly free: readonly number[] }
export const numbersIn = (text: string): number[] => text.trim().split(/[\s,，、]+/).map(Number)
/** 按顺序找剩下的够用的那一个，跑完把占着的都还回来。 */
export function bankRun(held: readonly (readonly number[])[], need: readonly (readonly number[])[], free: readonly number[]): { order: Grant[]; stuck: number[] } {
  let now = [...free]
  const left = new Set(held.map((_, i) => i)), order: Grant[] = []
  for (let from = 0; left.size;) {
    const who = [...Array(held.length).keys()].map((i) => (from + i) % held.length).find((i) => left.has(i) && need[i]!.every((v, j) => v <= now[j]!))
    if (who === undefined) break
    now = now.map((v, j) => v + held[who]![j]!); left.delete(who); order.push({ who, free: [...now] }); from = who + 1
  }
  return { order, stuck: [...left] }
}

interface Turn { readonly who: number; readonly from: number; readonly to: number }
/** 谁在什么时候用 CPU。 */
export function cpuRun(arrive: readonly number[], burst: readonly number[], how: string, quantum: number): Turn[] {
  const left = [...burst], out: Turn[] = [], queue: number[] = [], seen = new Set<number>()
  let t = 0
  const come = (until: number): void => { [...arrive.keys()].filter((i) => !seen.has(i) && arrive[i]! <= until).sort((a, b) => arrive[a]! - arrive[b]! || a - b).forEach((i) => { seen.add(i); queue.push(i) }) }
  const run = (who: number, long: number): void => { const last = out.at(-1); if (last?.who === who && last.to === t) out[out.length - 1] = { ...last, to: t + long }; else out.push({ who, from: t, to: t + long }); left[who]! -= long; t += long }
  while (left.some((v) => v > 1e-9)) {
    come(t)
    if (!queue.length) { t = Math.min(...arrive.filter((_, i) => !seen.has(i))); continue }
    const wait = (i: number): number => t - arrive[i]!
    const rank = (i: number): number => (how === 'sjf' ? burst[i]! : how === 'srtf' ? left[i]! : how === 'hrrn' ? -(1 + wait(i) / burst[i]!) : 0)
    const pick = how === 'fcfs' || how === 'rr' ? 0 : queue.reduce((best, who, i) => (rank(who) < rank(queue[best]!) ? i : best), 0), who = queue.splice(pick, 1)[0]!
    const next = Math.min(Infinity, ...arrive.filter((_, i) => !seen.has(i)))
    run(who, how === 'rr' ? Math.min(quantum, left[who]!) : how === 'srtf' ? Math.min(left[who]!, next - t) : left[who]!)
    come(t)
    if (left[who]! > 1e-9) queue.push(who)
  }
  return out
}
const MATRIX = (value: string[], is: string) => ({ value, most: 6, is })

export const RUNS: readonly Material[] = [
  material<{ size: number; mod: number; keys: number[]; how: string; find: number }>({
    name: 'hash-probe', title: ['往哈希表里放', 'Filling a hash table'], course: 'data structures',
    cue: /哈希|散列|线性探测|开放地址|冲突处理|hash (?:table|function|map)|linear probing|open addressing|collision/i,
    shows: 'the slots of a hash table, one key per step: an arrow points at the slot its remainder gives, arcs show every taken slot it passes. Last, how a key is looked up',
    inputs: {
      size: num(7, 2, 13, ['表长', 'table size'], INT), mod: num(0, 0, 13, ['除以几取余', 'remainder by'], { ...INT, opt: true, is: '0 means the table size' }), keys: { value: [15, 22, 8, 29, 10], most: 10, is: 'whole numbers in the order they arrive' },
      how: { value: 'linear', pick: ['linear', 'quadratic'], opt: true, is: 'where to look after a collision' }, find: num(-1, -1, 9999, ['要找的数', 'key to find'], { ...INT, opt: true, is: 'looked up in the last step, -1 for none' }),
    },
    end: ({ keys, find }) => keys.length + (find < 0 ? 0 : 1),
    check: ({ size, mod, keys, how, find }) => (!whole(keys) ? 'keys are whole numbers from 0 on' : new Set(keys).size < keys.length ? 'the same key is given twice' : keys.length > size ? 'more keys than slots' : mod > size ? 'the remainder has to fit the table' : hashRun(size, mod || size, keys, how, find).stuck !== undefined ? `${hashRun(size, mod || size, keys, how, find).stuck} never reaches a free slot this way` : undefined),
    parts: ({ size, mod: given, keys, how, find }, z) => {
      const mod = given || size, { drops, look } = hashRun(size, mod, keys, how, find), mid = (size - 1) / 2, all = look ? [...drops, look] : drops
      const passes = drops.reduce((sum, { path }) => sum + path.length, 0)
      return [
        p('space', 'sheet', { x: [-0.9, size - 0.1], y: [-2, 2.5] }),
        ...Array.from({ length: size }, (_, i) => p('box', `slot${i}`, { x: i, y: 0, w: 1, h: 1, square: true, tone: 'muted' })), ...Array.from({ length: size }, (_, i) => p('text', `no${i}`, { x: i, y: -0.78, text: String(i), tone: 'muted' })),
        line(0, mid, -1.6, z('空表，格子从 0 编号', 'an empty table, slots from 0'), all.length === 0),
        ...drops.flatMap(({ key, path }, k) => [p('box', `new${k}`, { x: path.at(-1)!, y: 0, w: 1, h: 1, square: true, text: String(key), tone: 'hot', fill: true, show: k + 1, hide: k + 2 }), p('box', `key${k}`, { x: path.at(-1)!, y: 0, w: 1, h: 1, square: true, text: String(key), tone: 'blue', fill: true, show: k + 2 })]),
        ...all.flatMap(({ key, home, path, found }, k) => { const s = k + 1, on = { show: s, hide: s + 1 }, asked = look !== undefined && k === all.length - 1, hit = asked && found && drops.some((one) => one.key === key), to = path.at(-1)!; return [
          p('arrow', `aim${k}`, { x: home, y: 1.75, x2: home, y2: 0.62, tone: 'green', ...on }), p('text', `rest${k}`, { x: home, y: 1.8, text: `${key} mod ${mod} = ${home}`, tone: 'green', side: 'above', ...on }),
          ...path.slice(1).map((slot, i) => p('arrow', `hop${k}_${i}`, { x: path[i]!, y: 0.55, x2: slot, y2: 0.55, bend: slot > path[i]! ? 0.35 : -0.16, tone: 'hot', ...on })),
          ...(asked ? [p('box', 'hit', { x: to, y: 0, w: 1.14, h: 1.14, square: true, fill: true, text: hit ? String(key) : '', tone: hit ? 'green' : 'hot', show: s })] : []),
          line(s, mid, -1.6, asked ? (hit ? z(`找 ${key}：一格格比，第 {${path.length}} 次比上`, `${key}: found at comparison {${path.length}}`) : z(`找 ${key}：碰到空格 ${to}，表里没有`, `${key}: slot ${to} is empty, so it is not there`))
            : path.length === 1 ? z(`${home} 号空着，${key} 直接放进去`, `slot ${home} is free, ${key} goes in`) : z(`${path.slice(0, -1).join('、')} 号有数了，${key} 放进 ${to} 号`, `slots ${path.slice(0, -1).join(', ')} are taken, ${key} goes to ${to}`), s === all.length),
        ] }),
        ...(look ? [p('read', 'looks', { is: look.path.length, text: z(`找 ${find} 看了几格`, `slots looked at for ${find}`), show: all.length, ask: true })] : []),
        ...(drops.length ? [p('read', 'mean', { is: Number((passes / drops.length).toPrecision(6)), text: z('每个数平均比几次找到', 'average comparisons for a key in the table'), show: all.length, ask: !look })] : []),
      ]
    },
  }),
  material<{ refs: number[]; frames: number; how: string }>({
    name: 'page-replace', title: ['页框不够时换哪一页', 'Which page to replace'], course: 'operating systems',
    cue: /页面置换|页面淘汰|缺页(?:率|次数|中断)?|页框|\b(?:FIFO|LRU|OPT)\b.{0,10}(?:置换|缺页|页)|page (?:replacement|fault)|least recently used|belady/i,
    shows: 'pages asked for from left to right and what every frame holds after each one; loaded pages orange, found ones green. Pages stay in their frames; a line under them lists the order they leave in, first to go on the left',
    inputs: { refs: { value: [2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2], most: 16, is: 'pages in the order they are asked for' }, frames: num(3, 1, 5, ['页框数', 'frames'], INT), how: { value: 'lru', pick: ['fifo', 'lru', 'opt'] } },
    end: ({ refs }) => refs.length,
    check: ({ refs }) => (refs.length < 2 || !whole(refs) ? 'give at least two pages, whole numbers from 0 on' : undefined),
    parts: ({ refs, frames, how }, z) => {
      const all = pageRun(refs, frames, how), mid = (refs.length - 1) / 2, why = how === 'fifo' ? z('最早进来', 'came in first') : how === 'lru' ? z('最久没用', 'unused for longest') : z('往后最晚才用', 'needed latest')
      let faults = 0
      const queue = (j: number): number[] => leaving(refs, all, j, how)
      return [
        p('space', 'sheet', { x: [-1.9, refs.length - 0.3], y: [-frames - (how === 'opt' ? 1.9 : 2.7), 1.7] }),
        p('text', 'asked', { x: -0.7, y: 1.05, text: z('要', 'page'), side: 'left', tone: 'ink' }), ...Array.from({ length: frames }, (_, i) => p('text', `frame${i}`, { x: -0.7, y: -i, text: z(`框 ${i + 1}`, `f${i + 1}`), side: 'left', tone: 'muted' })),
        ...refs.map((v, j) => p('text', `ref${j}`, { x: j, y: 1.05, text: String(v), tone: 'ink' })),
        line(0, mid, -frames - 1.35, z(`${frames} 个页框，都空着`, `${frames} empty frames`)),
        ...all.flatMap(({ page, slots, at, out, miss }, j) => { if (miss) faults += 1; const s = j + 1; return [
          ...slots.map((v, i) => p('box', `c${j}_${i}`, { x: j, y: -i, w: 0.92, h: 0.92, square: true, text: v === undefined ? '' : String(v), tone: i === at ? (miss ? 'hot' : 'green') : v === undefined ? 'muted' : 'blue', fill: i === at, show: s })),
          p('text', `mark${j}`, { x: j, y: -frames - 0.1, text: miss ? z('缺', 'F') : '·', tone: miss ? 'hot' : 'green', show: s }),
          p('box', `now${j}`, { x: j, y: 1.05, w: 0.92, h: 0.92, square: true, tone: 'ink', show: s, hide: s + 1 }),
          line(s, mid, -frames - 1.35, !miss ? z(`${page} 已经在里面`, `${page} is already in`) : out === undefined ? z(`${page} 不在，放进空框`, `${page} is missing, a frame is free`) : z(`${page} 不在，换掉${why}的 ${out}`, `${page} is missing, ${out} ${why}`), s === refs.length),
          ...(how === 'opt' ? [] : [p('text', `order${j}`, { x: mid, y: -frames - 2.2, text: (how === 'fifo' ? z('先来后到：', 'by arrival: ') : z('从久到近：', 'by last use: ')) + queue(j).join(z('、', ', ')) + z('，最左边的先换走', '; the leftmost goes first'), tone: 'muted', show: s, ...(s === refs.length ? {} : { hide: s + 1 }) })]),
        ] }),
        p('read', 'faults', { is: faults, text: z('缺页几次', 'page faults'), show: refs.length, ask: true }), p('read', 'rate', { is: Number((faults / refs.length).toPrecision(6)), text: z('缺页率', 'fault rate'), show: refs.length }),
      ]
    },
  }),
  material<{ held: string[]; need: string[]; free: number[]; names: string[] }>({
    name: 'banker', title: ['银行家算法：能不能都跑完', "Banker's algorithm: can all finish"], course: 'operating systems',
    cue: /银行家|安全状态|安全序列|死锁(?:避免|检测)|banker'?s algorithm|safe (?:state|sequence)|deadlock (?:avoidance|detection)/i,
    shows: 'what every process holds and still needs, and what is free. Each step one process whose need fits runs to the end and gives back what it holds. Nobody fits: not safe',
    inputs: {
      held: MATRIX(['0 1 0', '2 0 0', '3 0 2', '2 1 1', '0 0 2'], 'one entry per process: what it holds, a number per kind, such as "0 1 0"'), need: MATRIX(['7 4 3', '1 2 2', '6 0 0', '0 1 1', '4 3 1'], 'one entry per process: what it still needs (most minus held)'),
      free: { value: [3, 3, 2], most: 4, is: 'what is free, a number per kind' }, names: { value: ['P0', 'P1', 'P2', 'P3', 'P4'], most: 6, opt: true, is: 'their names' },
    },
    end: ({ held, need, free }) => { const { order, stuck } = bankRun(held.map(numbersIn), need.map(numbersIn), free); return order.length + (stuck.length ? 1 : 0) },
    check: ({ held, need, free }) => { const rows = [...held, ...need].map(numbersIn); return !held.length || held.length !== need.length ? 'held and need have one entry per process' : rows.some((row) => row.length !== free.length || !whole(row)) || !whole(free) ? 'every entry of held and need has as many whole numbers as free' : undefined },
    parts: ({ held, need, free, names }, z) => {
      const have = held.map(numbersIn), want = need.map(numbersIn), { order, stuck } = bankRun(have, want, free), n = held.length, name = (i: number): string => (names.length === n ? names[i]! : `P${i}`), put = (list: readonly number[]): string => list.join('  ')
      const w = Math.max(1.7, free.length * 0.62 + 0.5), [x1, x2, x3] = [1.1 + w / 2, 1.9 + w * 1.5, 2.9 + w * 2.5], last = order.length + (stuck.length ? 1 : 0), done = new Map(order.map(({ who }, k) => [who, k + 1]))
      return [
        p('space', 'sheet', { x: [-0.3, x3 + w / 2 + 0.4], y: [-n - 0.9, 1.3] }),
        p('text', 'h1', { x: x1, y: 0.85, text: z('占着', 'holds'), tone: 'ink' }), p('text', 'h2', { x: x2, y: 0.85, text: z('还要', 'needs'), tone: 'ink' }), p('text', 'h3', { x: x3, y: 0.85, text: z('空着', 'free'), tone: 'ink' }),
        ...have.flatMap((row, i) => { const s = done.get(i) ?? Infinity, y = -i; return [
          p('text', `who${i}`, { x: 0.3, y, text: name(i), tone: 'ink' }),
          ...(s === Infinity ? [p('box', `h${i}`, { x: x1, y, w, h: 0.78, square: true, text: put(row), tone: 'blue' }), p('box', `n${i}`, { x: x2, y, w, h: 0.78, square: true, text: put(want[i]!), tone: 'blue', hide: last }), p('box', `no${i}`, { x: x2, y, w, h: 0.78, square: true, text: put(want[i]!), tone: 'hot', fill: true, show: last })]
            : [p('box', `h${i}`, { x: x1, y, w, h: 0.78, square: true, text: put(row), tone: 'blue', hide: s }), p('box', `n${i}`, { x: x2, y, w, h: 0.78, square: true, text: put(want[i]!), tone: 'blue', hide: s }),
              p('box', `hh${i}`, { x: x1, y, w, h: 0.78, square: true, text: put(row), tone: 'hot', fill: true, show: s, hide: s + 1 }), p('box', `nn${i}`, { x: x2, y, w, h: 0.78, square: true, text: put(want[i]!), tone: 'hot', fill: true, show: s, hide: s + 1 }),
              p('box', `hd${i}`, { x: x1, y, w, h: 0.78, square: true, text: z('还了', 'back'), tone: 'green', fill: true, show: s + 1 }), p('box', `nd${i}`, { x: x2, y, w, h: 0.78, square: true, text: z('跑完', 'done'), tone: 'green', fill: true, show: s + 1 })]),
        ] }),
        p('box', 'f0', { x: x3, y: 0, w, h: 0.78, square: true, text: put(free), tone: 'green', fill: true }),
        ...order.map(({ free: now }, k) => p('box', `f${k + 1}`, { x: x3, y: -(k + 1) * Math.min(1, (n - 0.1) / Math.max(1, order.length)), w, h: 0.78, square: true, text: put(now), tone: 'green', fill: true, show: k + 1 })),
        line(0, x2, -n - 0.35, z('先找还要的不超过空着的', 'who needs no more than what is free?'), last === 0),
        ...order.map(({ who }, k) => line(k + 1, x2, -n - 0.35, z(`${name(who)} 够：跑完，占着的都还回来`, `${name(who)} fits: it runs and gives back`), k + 1 === last)),
        ...(stuck.length ? [line(last, x2, -n - 0.35, z(`${stuck.map(name).join('、')} 谁都不够：不安全`, `nobody left fits (${stuck.map(name).join(', ')}): not safe`), true)] : []),
        p('read', 'safe', { is: stuck.length ? 0 : 1, options: z('不安全,安全', 'not safe,safe').split(','), text: z('这个状态', 'this state is'), show: last, ask: true }),
        ...(order.length ? [p('read', 'count', { is: order.length, text: z(`能跑完几个（${order.map(({ who }) => name(who)).join(' → ')}）`, `how many finish (${order.map(({ who }) => name(who)).join(' → ')})`), show: last })] : []),
      ]
    },
  }),
  material<{ arrive: number[]; burst: number[]; how: string; quantum: number; names: string[] }>({
    name: 'cpu-turns', title: ['CPU 轮到谁：调度甘特图', 'Whose turn on the CPU'], course: 'operating systems',
    cue: /(?:进程|作业|CPU)\s*调度|先来先服务|短作业优先|时间片轮转|周转时间|高响应比|甘特图|CPU scheduling|round[- ]robin|shortest job|turnaround|gantt/i,
    shows: 'one lane per process along time: a dashed bar while it waits, a full bar while it runs, one turn per step, then the average turnaround and waiting time',
    inputs: {
      arrive: { value: [0, 1, 2, 3], most: 6, is: 'when each one arrives' }, burst: { value: [7, 4, 1, 4], most: 6, is: 'how long each one needs the CPU' }, how: { value: 'fcfs', pick: ['fcfs', 'sjf', 'srtf', 'rr', 'hrrn'] },
      quantum: num(2, 0.5, 100, ['时间片', 'time slice'], { ...INT, opt: true, is: 'for rr' }), names: { value: ['P1', 'P2', 'P3', 'P4'], most: 6, opt: true, is: 'their names' },
    },
    end: ({ arrive, burst, how, quantum }) => cpuRun(arrive, burst, how, quantum).length,
    check: ({ arrive, burst, how, quantum }) => (!arrive.length || arrive.length !== burst.length ? 'arrive and burst have one entry per process' : arrive.some((v) => v < 0) || burst.some((v) => v <= 0) ? 'arrival times are not negative and every burst is longer than 0' : cpuRun(arrive, burst, how, quantum).length > 14 ? 'that takes more than 14 turns, too many to show; use a longer time slice or fewer processes' : undefined),
    parts: ({ arrive, burst, how, quantum, names }, z) => {
      const turns = cpuRun(arrive, burst, how, quantum), n = arrive.length, total = turns.at(-1)!.to, W = 11, x = (t: number): number => Number((t / total * W).toFixed(4)), name = (i: number): string => (names.length === n ? names[i]! : `P${i + 1}`)
      const stop = arrive.map((_, i) => turns.filter(({ who }) => who === i).at(-1)!.to), turnaround = stop.map((t, i) => t - arrive[i]!), mean = (list: readonly number[]): number => Number((list.reduce((a, b) => a + b, 0) / n).toPrecision(6))
      const marks = [...new Set([0, ...turns.flatMap(({ from, to }) => [from, to])])].sort((a, b) => a - b), last = turns.length
      // 挨得太近的时刻错开写两行，再近的就只留一条线
      const spots = marks.map((t, i) => ({ t, low: i > 0 && x(t) - x(marks[i - 1]!) < 0.75 && i % 2 === 1 }))
      return [
        p('space', 'sheet', { x: [-1.2, W + 0.5], y: [-n - 1.5, 0.8] }),
        ...arrive.map((_, i) => p('text', `who${i}`, { x: -0.3, y: -i, text: name(i), side: 'left', tone: 'ink' })), ...arrive.map((t, i) => p('line', `come${i}`, { x: x(t), y: -i - 0.42, x2: x(t), y2: -i + 0.42, tone: 'green', thick: true })),
        // 到了还没轮上的那几段是虚线
        ...arrive.flatMap((t, i) => { const mine = turns.map((one, k) => ({ ...one, k })).filter(({ who }) => who === i); return mine.flatMap(({ from, k }, j) => { const since = j ? mine[j - 1]!.to : t; return from - since > 1e-9 ? [p('line', `wait${i}_${j}`, { x: x(since), y: -i, x2: x(from), y2: -i, dash: true, tone: 'muted', show: k + 1 })] : [] }) }),
        ...turns.map(({ who, from, to }, k) => p('box', `run${k}`, { x: (x(from) + x(to)) / 2, y: -who, w: Math.max(0.05, x(to) - x(from)), h: 0.7, square: true, tone: 'hot', fill: true, show: k + 1, hide: k + 2 })), ...turns.map(({ who, from, to }, k) => p('box', `ran${k}`, { x: (x(from) + x(to)) / 2, y: -who, w: Math.max(0.05, x(to) - x(from)), h: 0.7, square: true, tone: 'blue', fill: true, show: k + 2 })),
        p('line', 'time', { x: 0, y: -n + 0.3, x2: W, y2: -n + 0.3, tone: 'ink' }), ...spots.map(({ t, low }, i) => p('text', `t${i}`, { x: x(t), y: -n + (low ? -0.38 : 0), text: String(Number(t.toFixed(2))), tone: 'muted', show: Math.max(0, turns.findIndex(({ to }) => to >= t) + (t ? 1 : 0)) })),
        line(0, W / 2, -n - 1.05, z('绿线是到达的时刻', 'green: when it arrives')),
        ...turns.map(({ who, from, to }, k) => line(k + 1, W / 2, -n - 1.05, z(`${name(who)} 从 ${from} 跑到 ${to}`, `${name(who)} runs from ${from} to ${to}`), k + 1 === last)),
        p('read', 'turnaround', { is: mean(turnaround), text: z('平均周转时间', 'average turnaround'), show: last, ask: true }), p('read', 'wait', { is: mean(turnaround.map((t, i) => t - burst[i]!)), text: z('平均等待时间', 'average waiting time'), show: last }),
      ]
    },
  }),
]
