/** 操作系统、组成原理、网络第二批。过程都由程序真的走一遍得来。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
export function headRun(start, asks, how, way, size) {
    if (how === 'fcfs')
        return [start, ...asks];
    if (how === 'sstf') {
        const left = [...asks], out = [start];
        while (left.length) {
            const here = out.at(-1), next = left.reduce((best, one) => (Math.abs(one - here) < Math.abs(best - here) ? one : best));
            left.splice(left.indexOf(next), 1);
            out.push(next);
        }
        return out;
    }
    const up = way === 'up', sorted = [...asks].sort((a, b) => a - b), ahead = sorted.filter((v) => (up ? v >= start : v <= start)), behind = sorted.filter((v) => !ahead.includes(v));
    if (!up)
        ahead.reverse();
    else
        behind.reverse();
    // SCAN 走到头才掉头；LOOK 走到最后一个就掉头。那一头没有要去的，就不用先跑过去
    return [start, ...ahead, ...(how === 'scan' && behind.length ? [up ? size - 1 : 0] : []), ...behind].filter((v, i, all) => i === 0 || v !== all[i - 1]);
}
/** 停等是窗口为 1 的回退 N 步。只丢一次，补发的那次都收得到。 */
export function arqRun(how, count, window, lost, rtt, timeout) {
    const wide = how === 'stop' ? 1 : window, each = how === 'selective', gap = rtt * 0.2, half = rtt / 2;
    const sent = [], replies = [], got = new Set(), acked = new Set(), dues = new Map();
    const queue = [];
    let [base, next, free, want, now] = [1, 1, 0, 1, 0], done = 0;
    const push = (n) => {
        const at = Math.max(now, free), again = sent.some((one) => one.n === n), gone = n === lost && !again;
        free = at + gap;
        sent.push({ n, at, lost: gone, again });
        if (!gone)
            queue.push({ at: at + half, kind: 'frame', n });
        if (each)
            dues.set(n, at + timeout);
        else if (!dues.has(0) || again && n === base)
            dues.set(0, at + timeout);
    };
    for (let turn = 0; turn < 200 && base <= count; turn += 1) {
        while (next < base + wide && next <= count) {
            push(next);
            next += 1;
        }
        queue.sort((a, b) => a.at - b.at);
        const due = [...dues].sort((a, b) => a[1] - b[1])[0];
        if (due && (!queue.length || due[1] < queue[0].at)) {
            now = due[1];
            dues.delete(due[0]);
            if (each)
                push(due[0]);
            else {
                const to = next;
                next = base;
                for (let n = base; n < to; n += 1) {
                    push(n);
                    next = n + 1;
                }
            }
            continue;
        }
        const { at, kind, n } = queue.shift();
        now = at;
        if (kind === 'frame') {
            const keep = each || n === want;
            if (each)
                got.add(n);
            else if (keep) {
                got.add(n);
                want += 1;
            }
            const say = each ? n : want;
            replies.push({ n: say, at, drop: !keep });
            queue.push({ at: at + half, kind: 'ack', n: say });
        }
        else {
            const before = base;
            if (each) {
                acked.add(n);
                dues.delete(n);
                while (acked.has(base))
                    base += 1;
            }
            else
                base = Math.max(base, n);
            if (!each && base > before) {
                dues.delete(0);
                if (base < next)
                    dues.set(0, now + timeout);
            }
            done = now;
        }
    }
    return { sent, replies, done };
}
export function learnRun(ports, frames) {
    const table = new Map();
    return frames.map((one) => {
        const [from, to] = one.split('>'), into = from.charCodeAt(0) - 64, hit = table.get(to);
        table.set(from, into);
        return { from, to, into, out: hit === undefined ? Array.from({ length: ports }, (_, i) => i + 1).filter((n) => n !== into) : [hit], table: [...table], known: hit !== undefined };
    });
}
const FRAME = /^([A-F])>([A-F])$/;
const hex = (n, w = 2) => Math.max(0, Math.floor(n)).toString(16).toUpperCase().padStart(w, '0');
export const MACHINE = [
    material({
        name: 'disk-head', title: ['磁头怎么走', 'The way of the disk head'], course: 'operating systems',
        cue: /磁盘调度|寻道|磁头|电梯算法|\bSSTF\b|\bSCAN\b|disk (?:scheduling|head|arm)|seek (?:time|distance)|elevator algorithm/i,
        shows: 'the head going from cylinder to cylinder, one request lower each time, so a long zigzag means a long way. FCFS, SSTF, SCAN and LOOK',
        inputs: { start: num(53, 0, 9999, ['磁头现在在', 'head starts at'], { step: 1 }), asks: { value: [98, 183, 37, 122, 14, 124, 65, 67], most: 10, is: 'cylinders asked for, in order of arrival' }, how: { value: 'sstf', pick: ['fcfs', 'sstf', 'scan', 'look'] }, way: { value: 'up', pick: ['up', 'down'], opt: true, is: 'first direction for scan and look' }, size: num(200, 2, 10000, ['一共几个柱面', 'cylinders in all'], { step: 1, opt: true }) },
        end: ({ start, asks, how, way, size }) => headRun(start, asks, how, way, size).length - 1,
        check: ({ start, asks, size }) => ([start, ...asks].some((v) => v < 0 || v >= size || !Number.isInteger(v)) ? `cylinders run from 0 to ${size - 1}` : undefined),
        parts: ({ start, asks, how, way, size }, z) => {
            const stops = headRun(start, asks, how, way, size), W = 10, x = (v) => Number((v / (size - 1) * W).toFixed(4)), H = stops.length * 0.62;
            // 数字放在折线没经过的那一边：接着往右下走的，右上角是空的；掉头的地方，外侧是空的
            const label = (i) => {
                const v = stops[i], came = i ? Math.sign(v - stops[i - 1]) : 0, goes = i + 1 < stops.length ? Math.sign(stops[i + 1] - v) : 0;
                if (came && came === goes)
                    return { x: x(v) + came * 0.12, y: -i * 0.62 + 0.2, side: came > 0 ? 'right' : 'left' };
                return { x: x(v), y: -i * 0.62, side: (came || -goes) > 0 ? 'right' : 'left' };
            };
            return [
                p('space', 'sheet', { x: [-0.8, W + 0.8], y: [-H - 0.2, 1] }), p('line', 'track', { x: 0, y: 0.35, x2: W, y2: 0.35, tone: 'ink', thick: true }), p('text', 'zero', { x: 0, y: 0.35, text: '0', side: 'above', tone: 'muted' }), p('text', 'last', { x: W, y: 0.35, text: String(size - 1), side: 'above', tone: 'muted' }),
                ...[...new Set(asks)].map((v, i) => p('line', `tick${i}`, { x: x(v), y: 0.22, x2: x(v), y2: 0.48, tone: 'blue' })),
                ...stops.map((v, i) => p('dot', `stop${i}`, { x: x(v), y: -i * 0.62, tone: i === 0 ? 'ink' : 'blue', show: i })), ...stops.map((v, i) => p('text', `at${i}`, { ...label(i), text: String(v), tone: i === 0 ? 'ink' : 'blue', show: i })),
                ...stops.slice(1).map((v, i) => p('line', `move${i + 1}`, { x: x(stops[i]), y: -i * 0.62, x2: x(v), y2: -(i + 1) * 0.62, tone: 'hot', show: i + 1 })),
                p('read', 'total', { is: stops.slice(1).reduce((sum, v, i) => sum + Math.abs(v - stops[i]), 0), text: z('磁头一共走过几个柱面', 'cylinders moved in all'), show: stops.length - 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'context-switch', title: ['换一个进程跑', 'Switching from one process to another'], course: 'operating systems',
        cue: /上下文切换|进程切换|线程切换|进程控制块|\bPCB\b|context switch|process control block/i,
        shows: 'time running down three lanes: process A works, the kernel saves its registers and loads those of B, B works, and later A goes on exactly where it stopped',
        inputs: { a: { value: '进程 A', en: 'process A', opt: true, is: 'first name' }, b: { value: '进程 B', en: 'process B', opt: true, is: 'second name' } }, end: 4,
        parts: ({ a, b }, z) => {
            const busy = (id, lane, from, to, show, tone = 'blue') => p('line', id, { x: lane, y: from, x2: lane, y2: to, thick: true, tone, show });
            return [
                p('lanes', 'time', { names: [a, z('内核', 'kernel'), b], end: 9 }),
                busy('runA', 0, 0.3, 1.7, 0), p('text', 'wA', { x: 0, y: 1, text: z('在跑', 'runs'), side: 'left', tone: 'blue', show: 0 }),
                p('arrow', 'tick', { x: 0, y: 1.7, x2: 1, y2: 1.9, text: z('时钟中断', 'timer'), tone: 'hot', show: 1 }), busy('k1', 1, 1.9, 3.7, 1, 'hot'), p('text', 'save', { x: 1, y: 2.3, text: z(`存 A 的寄存器`, 'save A'), side: 'right', tone: 'hot', show: 1 }),
                p('text', 'load', { x: 1, y: 3.3, text: z('装上 B 的', 'load B'), side: 'right', tone: 'hot', show: 2 }), p('arrow', 'go', { x: 1, y: 3.7, x2: 2, y2: 3.9, tone: 'hot', show: 2 }), busy('runB', 2, 3.9, 5.5, 2, 'violet'), p('text', 'wB', { x: 2, y: 4.7, text: z('在跑', 'runs'), side: 'right', tone: 'violet', show: 2 }),
                p('arrow', 'tick2', { x: 2, y: 5.5, x2: 1, y2: 5.7, tone: 'hot', show: 3 }), busy('k2', 1, 5.7, 7.3, 3, 'hot'), p('text', 'swap', { x: 1, y: 6.5, text: z('存 B，装 A', 'save B, load A'), side: 'right', tone: 'hot', show: 3 }),
                p('arrow', 'back', { x: 1, y: 7.3, x2: 0, y2: 7.5, tone: 'hot', show: 4 }), busy('runA2', 0, 7.5, 8.8, 4), p('text', 'wA2', { x: 0, y: 8.2, text: z('接着跑', 'goes on'), side: 'left', tone: 'blue', show: 4 }),
                p('line', 'waitA', { x: 0, y: 1.9, x2: 0, y2: 7.3, dash: true, tone: 'muted', show: 1 }), p('text', 'stay', { x: 0, y: 4.6, text: z('停着', 'waits'), side: 'left', tone: 'muted', show: 1 }),
            ];
        },
    }),
    material({
        name: 'io-ways', title: ['CPU 怎么等设备', 'How the CPU waits for a device'], course: 'computer organization',
        cue: /程序(?:查询|直接控制)方?式?|中断(?:驱动)?方式|\bDMA\b|I\/?O\s*(?:控制)?方式|programmed I\/O|interrupt[- ]driven|direct memory access|polling (?:and|vs\.?|versus|or) interrupt/i,
        shows: 'CPU and device side by side over time: asking again and again, being called when it is done, or a DMA controller that moves the whole block',
        inputs: { how: { value: 'interrupt', pick: ['polling', 'interrupt', 'dma'] }, polls: num(4, 2, 6, ['问几次', 'times it asks'], { step: 1, opt: true }) }, end: 3,
        parts: ({ how, polls }, z) => {
            const busy = (id, lane, from, to, show, tone = 'blue') => p('line', id, { x: lane, y: from, x2: lane, y2: to, thick: true, tone, show });
            const note = (id, lane, y, text, show, tone = 'ink', side = lane ? 'right' : 'left') => p('text', id, { x: lane, y, text, side, tone, show });
            const start = [p('arrow', 'ask', { x: 0, y: 0.4, x2: 1, y2: 0.7, text: z('开始', 'start'), show: 0 }), busy('work', 1, 0.7, 6.2, 1, 'violet'), note('wD', 1, 3.3, z('设备在准备', 'device works'), 1, 'violet')];
            if (how === 'polling')
                return [
                    p('lanes', 'time', { names: ['CPU', z('设备', 'device')], end: 9 }), ...start, busy('spin', 0, 0.4, 6.7, 1, 'hot'), note('wC', 0, 3.3, z('一直在问', 'keeps asking'), 1, 'hot'),
                    ...Array.from({ length: polls }, (_, i) => p('arrow', `poll${i}`, { x: 0, y: 1.3 + i * 4.8 / polls, x2: 1, y2: 1.5 + i * 4.8 / polls, dash: true, both: true, tone: 'hot', show: 2 })),
                    p('arrow', 'move', { x: 1, y: 6.7, x2: 0, y2: 7, text: z('好了，自己搬', 'done, CPU copies'), tone: 'green', show: 3 }), busy('copy', 0, 7, 8.6, 3, 'green'),
                ];
            return [
                p('lanes', 'time', { names: ['CPU', how === 'dma' ? z('DMA 和设备', 'DMA + device') : z('设备', 'device')], end: 9 }), ...start, busy('other', 0, 0.8, 6.4, 1), note('wC', 0, 3.3, z('去做别的', 'other work'), 1, 'blue'),
                ...(how === 'dma' ? [note('mem', 1, 5.2, z('整块直接进内存', 'whole block to memory'), 2, 'green')] : []),
                p('arrow', 'irq', { x: 1, y: 6.2, x2: 0, y2: 6.5, text: z('中断', 'interrupt'), tone: 'hot', show: 2 }), busy('copy', 0, 6.5, how === 'dma' ? 7 : 8.2, 3, 'hot'), note('wEnd', 0, how === 'dma' ? 7.4 : 7.5, how === 'dma' ? z('只收个尾', 'only finishes up') : z('自己搬数据', 'copies the data'), 3, 'hot'),
            ];
        },
    }),
    material({
        name: 'byte-order', title: ['大端和小端', 'Big and little endian'], course: 'computer organization',
        cue: /字节序|大端|小端|endian|byte order/i,
        shows: 'the same four bytes put into memory both ways, address by address: big endian starts with the high byte, little endian with the low one',
        inputs: { value: { value: '12345678', is: 'up to 8 hex digits' }, address: num(256, 0, 1048576, ['从哪个地址放起', 'first address'], { step: 4, opt: true }) },
        check: ({ value }) => (/^(?:0x)?[0-9a-f]{1,8}$/i.test(value) ? undefined : 'value is up to 8 hex digits, like 12345678'),
        parts: ({ value, address }, z) => {
            const bytes = value.replace(/^0x/i, '').toUpperCase().padStart(8, '0').match(/../g), tone = ['hot', 'violet', 'green', 'blue'];
            const row = (id, y, order) => order.map((b, i) => p('box', `${id}${i}`, { x: i * 1.5, y, w: 1.4, h: 0.95, square: true, fill: true, text: bytes[b], tone: tone[b] }));
            return [
                p('space', 'sheet', { x: [-2.2, 5.4], y: [-4, 1.6] }), ...bytes.map((b, i) => p('box', `v${i}`, { x: i * 1.5, y: 0.9, w: 1.5, h: 0.95, square: true, text: b, fill: true, tone: tone[i] })), p('text', 'nV', { x: -0.85, y: 0.9, text: z('这个数', 'value'), side: 'left', tone: 'ink' }),
                ...[0, 1, 2, 3].map((i) => p('text', `ad${i}`, { x: i * 1.5, y: -0.85, text: hex(address + i, 4), tone: 'muted' })), p('text', 'nA', { x: -0.85, y: -0.85, text: z('地址', 'address'), side: 'left', tone: 'muted' }),
                ...row('big', -1.7, [0, 1, 2, 3]), p('text', 'nB', { x: -0.85, y: -1.7, text: z('大端', 'big'), side: 'left', tone: 'ink' }), ...row('small', -3.1, [3, 2, 1, 0]), p('text', 'nL', { x: -0.85, y: -3.1, text: z('小端', 'little'), side: 'left', tone: 'ink' }),
            ];
        },
    }),
    material({
        name: 'address-modes', title: ['操作数在哪里：几种寻址', 'Where the operand is: addressing modes'], course: 'computer organization',
        cue: /寻址方式|(?:立即|直接|间接|寄存器|变址|基址|相对)寻址|有效地址|addressing mode|effective address/i,
        shows: 'from the address field of an instruction to the operand: right there, in memory, through a second address, or through a register',
        inputs: {
            how: { value: 'indirect', pick: ['immediate', 'direct', 'indirect', 'register', 'register-indirect', 'indexed'] }, field: num(100, 0, 99999, ['指令里写的 A', 'field A'], { step: 1 }), reg: num(200, 0, 99999, ['寄存器里的数', 'register holds'], { step: 1, opt: true, is: 'register, register-indirect, indexed' }),
            inner: num(300, 0, 99999, ['A 处存着的地址', 'address kept at A'], { step: 1, opt: true, is: 'indirect only' }), operand: num(42, -99999, 99999, ['操作数', 'operand'], { step: 1, opt: true }),
        }, end: 2,
        parts: ({ how, field, reg, inner, operand }, z) => {
            const kept = how === 'immediate' ? operand : how.startsWith('register') ? 'R' : field, where = how === 'direct' ? field : how === 'indirect' ? inner : how === 'indexed' ? field + reg : reg;
            const inMem = how !== 'immediate' && how !== 'register', cell = (id, y, at, v, hot, show) => [p('box', id, { x: 6, y, w: 1.9, h: 0.9, square: true, text: String(v), fill: hot, tone: hot ? 'hot' : 'violet', show }), p('text', `${id}at`, { x: 7, y, text: String(at), side: 'right', tone: 'muted', show })];
            const usesReg = how.startsWith('register') || how === 'indexed';
            return [
                p('space', 'sheet', { x: [-1.3, 8.4], y: [-3, 1.5] }), p('box', 'op', { x: 0, y: 0.6, w: 1.6, h: 0.9, square: true, text: z('操作', 'opcode'), tone: 'ink' }), p('box', 'A', { x: 1.7, y: 0.6, w: 1.8, h: 0.9, square: true, text: String(kept), fill: true, tone: how === 'immediate' ? 'hot' : 'blue' }), p('text', 'nI', { x: 0.9, y: 1.1, text: z('指令', 'instruction'), side: 'above', tone: 'ink' }),
                ...(usesReg ? [p('box', 'R', { x: 1.7, y: -1.9, w: 1.8, h: 0.9, square: true, text: String(how === 'register' ? operand : reg), fill: true, tone: how === 'register' ? 'hot' : 'green' }), p('text', 'nR', { x: 0.7, y: -1.9, text: z('寄存器 R', 'register R'), side: 'left', tone: 'green' })] : []),
                ...(inMem ? [p('text', 'nM', { x: 6, y: 1.1, text: z('内存', 'memory'), side: 'above', tone: 'violet' })] : []),
                ...(how === 'direct' ? [p('arrow', 'go', { x: 2.6, y: 0.6, x2: 5.05, y2: 0.6, tone: 'hot', show: 1 }), ...cell('hit', 0.6, where, operand, true, 1)] : []),
                ...(how === 'indirect' ? [p('arrow', 'go', { x: 2.6, y: 0.6, x2: 5.05, y2: 0.6, tone: 'violet', show: 1 }), ...cell('link', 0.6, field, inner, false, 1), p('arrow', 'then', { x: 5.05, y: 0.35, x2: 5.05, y2: -1.9, bend: -0.45, tone: 'hot', show: 2 }), ...cell('hit', -1.9, where, operand, true, 2)] : []),
                ...(how === 'register' || how === 'register-indirect' ? [p('arrow', 'go', { x: 1.7, y: 0.12, x2: 1.7, y2: -1.43, tone: how === 'register' ? 'hot' : 'green', show: 1 })] : []), ...(how === 'register-indirect' ? [p('arrow', 'then', { x: 2.6, y: -1.9, x2: 5.05, y2: -1.9, tone: 'hot', show: 2 }), ...cell('hit', -1.9, where, operand, true, 2)] : []),
                ...(how === 'indexed' ? [p('circle', 'plus', { x: 3.9, y: -0.65, r: 0.32, tone: 'ink' }), p('text', 'sign', { x: 3.9, y: -0.65, text: '+', tone: 'ink' }), p('arrow', 'one', { x: 2.6, y: 0.45, x2: 3.68, y2: -0.42, tone: 'blue', show: 1 }), p('arrow', 'two', { x: 2.6, y: -1.75, x2: 3.68, y2: -0.88, tone: 'green', show: 1 }), p('arrow', 'then', { x: 4.22, y: -0.65, x2: 5.05, y2: -0.65, tone: 'hot', show: 2 }), ...cell('hit', -0.65, where, operand, true, 2)] : []),
                ...(inMem ? [p('read', 'EA', { is: where, text: z('有效地址', 'effective address'), ask: true, show: 1 })] : []), p('read', 'trips', { is: how === 'indirect' ? 2 : inMem ? 1 : 0, text: z('为了取操作数，访问内存几次', 'memory accesses for the operand'), show: 1 }),
            ];
        },
    }),
    material({
        name: 'send-window', title: ['停等、回退 N 步、选择重传', 'Stop-and-wait, go-back-N, selective repeat'], course: 'networks',
        cue: /停等|停止[-–]?等待|回退\s*N|后退\s*N|选择(?:性)?重传|滑动窗口协议|\bGBN\b|\bARQ\b|stop[- ]and[- ]wait|go[- ]back[- ]N|selective repeat|sliding window protocol/i,
        shows: 'numbered frames going over with one lost: how many may be on the way at once, and which ones have to be sent again after the timer',
        inputs: { how: { value: 'goback', pick: ['stop', 'goback', 'selective'] }, count: num(4, 1, 5, ['一共几帧', 'frames'], { step: 1 }), window: num(3, 1, 4, ['窗口', 'window'], { step: 1, opt: true }), lost: num(2, 0, 5, ['丢第几帧（0 是不丢）', 'which one is lost (0 = none)'], { step: 1 }), rtt: num(100, 1, 5000, ['往返时延', 'round trip'], { step: 10, unit: 'ms', opt: true }), timeout: num(160, 1, 20000, ['超时', 'timeout'], { step: 10, unit: 'ms', opt: true }) }, end: 3,
        check: ({ count, lost, rtt, timeout }) => (lost > count ? 'the lost one has to be among those sent' : timeout < rtt * 1.2 || timeout > rtt * 4 ? 'the timeout lies between 1.2 and 4 round trips' : undefined),
        parts: ({ how, count, window, lost, rtt, timeout }, z) => {
            const { sent, replies, done } = arqRun(how, count, window, lost, rtt, timeout), again = sent.filter((one) => one.again), late = again[0]?.at ?? Infinity;
            return [
                p('lanes', 'time', { names: [z('发送方', 'sender'), z('接收方', 'receiver')], end: done * 1.03 }),
                ...sent.flatMap(({ n, at, lost: gone, again: twice }, i) => [p('arrow', `f${i}`, { x: 0, y: at, x2: 1, y2: at + rtt / 2, lost: gone ? 1 : 0, tone: twice ? 'hot' : 'blue', show: at >= late - 1e-9 ? 2 : 0 }), p('text', `n${i}`, { x: 0, y: at, text: String(n), side: 'left', tone: twice ? 'hot' : 'blue', show: at >= late - 1e-9 ? 2 : 0 })]),
                ...replies.flatMap(({ n, at, drop }, i) => [p('arrow', `a${i}`, { x: 1, y: at, x2: 0, y2: at + rtt / 2, tone: 'violet', dash: drop, show: at >= late ? 3 : 1 }), p('text', `r${i}`, { x: 1, y: at, text: how === 'selective' ? z(`收到 ${n}`, `got ${n}`) : drop ? z(`扔掉，还要 ${n}`, `dropped, need ${n}`) : z(`要 ${n}`, `need ${n}`), side: 'right', tone: drop ? 'hot' : 'violet', show: at >= late ? 3 : 1 })]),
                p('read', 'again', { is: again.length, text: z('补发了几帧', 'frames sent again'), show: 2, ask: true }), p('read', 'done', { is: Number(done.toPrecision(6)), text: z('全部确认用时', 'all confirmed after'), unit: 'ms', show: 3 }),
            ];
        },
    }),
    material({
        name: 'nat', title: ['NAT：出门换地址，回来换回去', 'NAT: another address on the way out'], course: 'networks',
        cue: /\bNAPT?\b|\bNAT\b|网络地址转换|内网(?:的)?(?:地址|\s?IP)|私有地址|network address translation|private ip address/i,
        shows: 'one packet going out and the answer coming back: the router writes its own address and a port of its own, and keeps the pair in a table to find the way back',
        inputs: { inside: { value: '192.168.1.5', opt: true, is: 'private address' }, port: num(3345, 1, 65535, ['电脑的端口', 'port of the computer'], { step: 1, opt: true }), outside: { value: '203.0.113.7', opt: true, is: 'public address of the router' }, mapped: num(5001, 1, 65535, ['路由器给的端口', 'port given by the router'], { step: 1, opt: true }), server: { value: '198.51.100.8:80', opt: true, is: 'server with port' } }, end: 4,
        parts: ({ inside, port, outside, mapped, server }, z) => {
            const own = `${inside}:${port}`, out = `${outside}:${mapped}`;
            return [
                p('space', 'sheet', { x: [-1.2, 12.6], y: [-3.3, 2.2] }), p('box', 'pc', { x: 0.4, y: 0, w: 2.2, h: 1.1, text: z('电脑', 'computer'), fill: true }), p('box', 'nat', { x: 5, y: 0, w: 2.2, h: 1.1, text: z('路由器', 'router'), fill: true, tone: 'violet' }), p('box', 'far', { x: 10.7, y: 0, w: 2.2, h: 1.1, text: z('服务器', 'server'), fill: true, tone: 'green' }),
                p('arrow', 'o1', { x: 1.5, y: 0.25, x2: 3.9, y2: 0.25, tone: 'hot', show: 1 }), p('text', 'o1t', { x: 2.3, y: 1.45, text: z('从 ', 'from ') + own, tone: 'blue', show: 1 }),
                p('arrow', 'o2', { x: 6.1, y: 0.25, x2: 9.6, y2: 0.25, tone: 'hot', show: 2 }), p('text', 'o2t', { x: 7.6, y: 1.45, text: z('从 ', 'from ') + out, tone: 'violet', show: 2 }),
                p('arrow', 'b1', { x: 9.6, y: -0.25, x2: 6.1, y2: -0.25, tone: 'green', show: 3 }), p('text', 'b1t', { x: 7.6, y: -1.25, text: z('到 ', 'to ') + out, tone: 'violet', show: 3 }),
                p('arrow', 'b2', { x: 3.9, y: -0.25, x2: 1.5, y2: -0.25, tone: 'green', show: 4 }), p('text', 'b2t', { x: 2.3, y: -1.25, text: z('到 ', 'to ') + own, tone: 'blue', show: 4 }),
                p('text', 'name', { x: 11, y: 0.6, text: server, side: 'above', tone: 'green' }), p('box', 'rowA', { x: 3.1, y: -2.6, w: 3.8, h: 0.85, square: true, text: own, tone: 'blue', show: 2 }), p('box', 'rowB', { x: 6.9, y: -2.6, w: 3.8, h: 0.85, square: true, text: z('端口 ', 'port ') + String(mapped), tone: 'violet', show: 2 }), p('text', 'tab', { x: 1.1, y: -2.6, text: z('记在表里', 'table'), side: 'left', tone: 'ink', show: 2 }),
            ];
        },
    }),
    material({
        name: 'switch-learning', title: ['交换机怎么学会送信', 'How a switch learns'], course: 'networks',
        cue: /(?:以太网|二层)?交换机(?!理)|MAC\s*(?:地址)?表|自学习|泛洪|MAC (?:address )?table|(?:ethernet|learning) switch|switch learn|flooding/i,
        shows: 'computers on the ports of a switch and its table: each frame teaches it where the sender is; an unknown receiver means sending to everybody else',
        inputs: { ports: num(4, 2, 6, ['几台电脑', 'computers'], { step: 1 }), frames: { value: ['A>C', 'C>A', 'B>A'], most: 8, is: 'frames in order as sender>receiver; computers are A, B, C … on port 1, 2, 3 …' } },
        end: ({ frames }) => frames.length,
        check: ({ ports, frames }) => { const last = String.fromCharCode(64 + ports), odd = frames.find((one) => { const [, a, b] = FRAME.exec(one) ?? []; return !a || !b || a === b || a > last || b > last; }); return odd === undefined ? undefined : `"${odd}" should look like A>C, with computers from A to ${last}`; },
        parts: ({ ports, frames }, z) => {
            const all = learnRun(ports, frames), x = (i) => (i - 1) * 1.8, mid = x(ports) / 2, w = Math.max(3.4, x(ports) + 1.2);
            return [
                p('space', 'sheet', { x: [mid - w / 2 - 0.5, mid + w / 2 + 3.6], y: [-2.6, 2.2] }), p('box', 'switch', { x: mid, y: 1.2, w, h: 0.9, square: true, text: z('交换机', 'switch'), fill: true, tone: 'violet' }),
                ...Array.from({ length: ports }, (_, i) => p('box', `pc${i + 1}`, { x: x(i + 1), y: -1.1, w: 0.95, h: 0.8, text: String.fromCharCode(65 + i), fill: true })), ...Array.from({ length: ports }, (_, i) => p('line', `wire${i + 1}`, { x: x(i + 1), y: 0.75, x2: x(i + 1), y2: -0.7, tone: 'muted' })), ...Array.from({ length: ports }, (_, i) => p('text', `port${i + 1}`, { x: x(i + 1) + 0.13, y: 0.45, text: String(i + 1), side: 'right', tone: 'muted' })),
                p('text', 'tab', { x: mid + w / 2 + 1.9, y: 1.75, text: z('地址表', 'table'), tone: 'ink' }),
                ...all.flatMap(({ from, to, into, out, table, known }, k) => {
                    const at = k + 1, only = { show: at, hide: at + 1 };
                    return [
                        p('arrow', `in${at}`, { x: x(into), y: -0.7, x2: x(into), y2: 0.75, tone: 'hot', thick: true, ...only }), ...out.map((n) => p('arrow', `out${at}_${n}`, { x: x(n), y: 0.75, x2: x(n), y2: -0.7, tone: known ? 'green' : 'hot', thick: true, dash: !known, ...only })),
                        ...table.map(([who, port], i) => p('text', `row${at}_${i}`, { x: mid + w / 2 + 1.9, y: 1.2 - i * 0.55, text: z(`${who} 在 ${port} 口`, `${who}: port ${port}`), tone: who === from ? 'hot' : 'ink', ...only })),
                        p('text', `say${at}`, { x: mid + 0.9, y: -2.2, text: known ? z(`${from} 给 ${to}：表里有 ${to}，只送到那一口`, `${from} to ${to}: known, one port only`) : z(`${from} 给 ${to}：表里没有 ${to}，别的口都送`, `${from} to ${to}: unknown, all other ports`), tone: 'ink', ...only }),
                    ];
                }),
                p('read', 'known', { is: all.at(-1).table.length, text: z('表里记住了几台', 'computers in the table'), show: frames.length, ask: true }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-machine.js.map