/** 操作系统和计算机组成原理的素材。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
const STATES = ['new', 'ready', 'running', 'waiting', 'done'];
const NAMES = { new: ['新建', 'new'], ready: ['就绪', 'ready'], running: ['运行', 'running'], waiting: ['阻塞', 'waiting'], done: ['结束', 'done'] };
const SPOTS = { new: [0, 2.6], ready: [0.9, 1], running: [5.1, 1], waiting: [3, -1], done: [6, 2.6] };
const MOVES = {
    'new>ready': ['建好了', 'admitted'], 'ready>running': ['轮到它', 'scheduled'], 'running>ready': ['时间片用完', 'time is up'],
    'running>waiting': ['等输入输出', 'waits for I/O'], 'waiting>ready': ['等到了', 'I/O done'], 'running>done': ['做完了', 'exits'],
};
/** 生产者放、消费者拿；放不下、没得拿就等着，条件一有就叫醒一个。 */
export function buffer(size, start, run) {
    let full = start;
    const waits = [];
    return [{ full, waits: [], what: 'start' }, ...run.map((one) => {
            const put = /^p/i.test(one);
            if (put ? full >= size : full <= 0) {
                waits.push(put ? 'P' : 'C');
                return { full, waits: [...waits], what: 'wait' };
            }
            const i = waits.indexOf(put ? 'C' : 'P');
            // 刚放进去的正好给等着的拿走（或者刚腾出的位子正好给等着的放），件数不变
            if (i >= 0) {
                waits.splice(i, 1);
                return { full, waits: [...waits], what: 'wake' };
            }
            full += put ? 1 : -1;
            return { full, waits: [...waits], what: 'ok' };
        })];
}
export function cacheRun(blocks, sets, ways) {
    const lines = Array.from({ length: sets }, () => []);
    return blocks.map((block) => {
        const set = block % sets, line = lines[set], at = line.indexOf(block);
        if (at >= 0)
            line.splice(at, 1);
        else if (line.length >= ways)
            line.shift();
        line.push(block);
        return { set, hit: at >= 0, held: lines.map((one) => Array.from({ length: ways }, (_, i) => one[i])) };
    });
}
const bin = (v, n) => Math.floor(v).toString(2).padStart(n, '0');
/** 带小数的：小数点左边是 1、2、4，右边是 1/2、1/4、1/8。 */
function fraction(value, z) {
    const [head = '0', tail = ''] = Math.abs(value).toString(2).split('.'), bits = [...head, ...tail], point = head.length, x = (i) => i + (i >= point ? 0.45 : 0), wide = x(bits.length - 1), weight = (i) => (i < point ? String(2 ** (point - 1 - i)) : '1/' + String(2 ** (i - point + 1)));
    const on = bits.flatMap((bit, i) => (bit === '1' ? [weight(i)] : []));
    return [
        p('space', 'sheet', { x: [Math.min(-0.9, (wide - 5) / 2), Math.max(wide + 0.7, (wide + 5) / 2)], y: [-2.2, 0.7] }),
        ...bits.flatMap((bit, i) => [p('box', `bit${i}`, { x: x(i), y: 0, w: 1, h: 1, square: true, text: bit, fill: bit === '1', tone: i < point ? 'blue' : 'green' }), p('text', `weight${i}`, { x: x(i), y: -0.5, text: weight(i), side: 'below', tone: 'muted' })]),
        p('dot', 'point', { x: point - 0.275, y: -0.4, tone: 'ink' }),
        ...(on.length <= 6 ? [p('text', 'sum', { x: wide / 2, y: -1.95, text: `${value < 0 ? '−(' : ''}${on.join(' + ')}${value < 0 ? ')' : ''} = {${value}}`, tone: 'ink', secret: true })] : []),
        p('read', 'value', { is: value, text: z('这个数', 'the number'), ask: true }),
    ];
}
export const SYSTEM = [
    material({
        name: 'process-states', title: ['进程的几种状态', 'Process states'], course: 'operating systems',
        cue: /进程(?:的)?(?:状态|五态|三态)|就绪态|运行态|阻塞态|process states?|ready (?:state|queue)|blocked state/i,
        shows: 'the five states with the event on every arrow, and one process walking along them, one move per step',
        inputs: { path: { value: ['new', 'ready', 'running', 'waiting', 'ready', 'running', 'done'], most: 14, opt: true, is: `states in order: ${STATES.join(', ')}` } },
        end: ({ path }) => path.length - 1,
        check: ({ path }) => {
            const odd = path.find((one) => !STATES.includes(one));
            if (odd)
                return `"${odd}" is not one of ${STATES.join(', ')}`;
            const i = path.findIndex((one, k) => k > 0 && !MOVES[`${path[k - 1]}>${one}`]);
            return i > 0 ? `a process cannot go straight from ${path[i - 1]} to ${path[i]}` : undefined;
        },
        parts: ({ path }, z) => [
            p('space', 'sheet', { x: [-0.7, 6.7], y: [-1.5, 3.1] }),
            ...STATES.map((id) => p('box', id, { x: SPOTS[id][0], y: SPOTS[id][1], text: z(...NAMES[id]), fill: true })),
            ...Object.entries(MOVES).map(([key, words]) => { const [from, to] = key.split('>'); return p('arrow', `to_${from}_${to}`, { from, to, text: z(...words), tone: 'muted', bend: key === 'ready>running' || key === 'running>ready' ? 0.12 : 0 }); }),
            ...path.map((id, i) => p('box', `now${i}`, { x: SPOTS[id][0], y: SPOTS[id][1], text: z(...NAMES[id]), tone: 'hot', fill: true, over: true, show: i, hide: i + 1 })),
        ],
    }),
    material({
        name: 'semaphore-buffer', title: ['生产者消费者和信号量', 'Producer, consumer and semaphores'], course: 'operating systems',
        cue: /信号量|生产者.{0,3}消费者|PV\s*操作|P、V|semaphore|producer.{0,6}consumer|bounded buffer/i,
        shows: 'a buffer with its two counters, free and filled. Each step one producer (P) puts in or one consumer (C) takes out, or has to wait',
        inputs: { size: num(3, 1, 6, ['缓冲区几格', 'slots'], { step: 1 }), full: num(0, 0, 6, ['开始有几件', 'filled at first'], { step: 1, opt: true }), run: { value: ['P', 'P', 'C', 'C', 'C', 'P'], most: 12, is: 'who comes, in order: P or C' } },
        end: ({ run }) => run.length,
        check: ({ size, full, run }) => (full > size ? 'more filled slots than slots' : run.some((one) => !/^[pc]$/i.test(one)) ? 'run takes only P and C' : undefined),
        parts: ({ size, full, run }, z) => {
            const mid = (size - 1) / 2;
            const said = (make, what) => (make ? z('生产者', 'producer') : z('消费者', 'consumer')) + (what === 'wait' ? make ? z('：满了，等', ': full, waits') : z('：空的，等', ': empty, waits')
                : what === 'wake' ? make ? z('放进一件，等着的消费者拿走', ' adds one, a waiting consumer takes it') : z('拿走一件，等着的生产者补上', ' takes one, a waiting producer refills') : make ? z('放进一件', ' puts one in') : z('拿走一件', ' takes one'));
            return [
                p('space', 'sheet', { x: [-2.4, size + 1.4], y: [-1.9, 1.6] }),
                ...buffer(size, full, run).flatMap((one, k) => {
                    const more = { show: k, hide: k + 1 }, make = /^p/i.test(run[k - 1] ?? ''), wait = one.what === 'wait', tone = wait ? 'hot' : 'green';
                    return [
                        ...Array.from({ length: size }, (_, i) => p('box', `s${k}_${i}`, { x: i, y: 0, w: 1, h: 1, square: true, text: i < one.full ? '●' : '', fill: i < one.full, ...more })),
                        p('text', `free${k}`, { x: mid, y: 1.15, text: z(`空位 ${size - one.full}，有货 ${one.full}`, `free ${size - one.full}, filled ${one.full}`), tone: 'ink', ...more }),
                        ...(k ? [p('text', `who${k}`, { x: mid, y: -1, text: said(make, one.what), tone, ...more }), p('arrow', `hand${k}`, { x: make ? -2 : size - 0.4, y: 0, x2: make ? -0.6 : size + 1, y2: 0, tone, dash: wait, ...more })] : []),
                        p('text', `queue${k}`, { x: mid, y: -1.6, text: z('正等着：', 'waiting: ') + (one.waits.join(' ') || z('没有', 'nobody')), tone: 'muted', ...more }),
                    ];
                }),
            ];
        },
    }),
    material({
        name: 'page-walk', title: ['顺着页表找地址', 'Walking the page tables'], course: 'operating systems',
        cue: /多级页表|二级页表|页目录|页号.{0,8}(?:页内偏移|页框|物理块)|查页表|分页(?:存储|机制|管理)|逻辑地址.{0,8}物理地址|地址(?:变换|转换)|page table|multi-?level paging|address translation|page walk/i,
        shows: 'a virtual address cut into one index per level and the offset. Every index picks a row, the row names the next table, and the last one gives the frame',
        inputs: {
            address: num(4206, 0, 4294967295, ['虚拟地址', 'virtual address'], { step: 1, is: 'decimal' }), bits: { value: [2, 2, 10], most: 4, is: 'bits of each index from the top, offset last' },
            entries: { value: [3, 7], most: 3, is: 'the number found at each level: next table, at last the frame' },
        },
        end: ({ bits }) => bits.length,
        check: ({ address, bits, entries }) => (bits.length < 2 || entries.length !== bits.length - 1 ? 'entries needs one number for every index in bits, all but the offset'
            : bits.some((v) => v < 1 || v > 20) || bits.reduce((a, b) => a + b, 0) > 48 ? 'each piece takes 1 to 20 bits' : address >= 2 ** bits.reduce((a, b) => a + b, 0) ? 'this address needs more bits than given' : undefined),
        note: ({ bits, entries, address }, z) => { const size = 2 ** bits.at(-1), off = address % size, frame = entries.at(-1); return `${z('物理地址', 'physical address')} = ${frame} × ${size} + ${off} = ${frame * size + off}`; },
        parts: ({ address, bits, entries }, z) => {
            let rest = bits.reduce((a, b) => a + b, 0);
            const pieces = bits.map((n) => { rest -= n; return Math.floor(address / 2 ** rest) % 2 ** n; }), last = bits.length - 1, w = 2.4, frame = entries.at(-1);
            return [
                p('space', 'sheet', { x: [-w / 2 - 0.1, last * w + w / 2 + 0.1], y: [-4.45, 0.95] }),
                ...pieces.flatMap((v, i) => [
                    p('box', `piece${i}`, { x: i * w, y: 0, w, h: 0.95, square: true, fill: true, tone: i === last ? 'green' : 'blue', text: String(v), note: bits[i] <= 10 ? bin(v, bits[i]) : z(`${bits[i]} 位`, `${bits[i]} bits`) }),
                    p('text', `name${i}`, { x: i * w, y: 0.74, text: i === last ? z('页内偏移', 'offset') : z(`第 ${i + 1} 级`, `level ${i + 1}`), tone: 'muted' }),
                ]),
                ...entries.flatMap((entry, i) => [
                    p('box', `above${i}`, { x: i * w, y: -1.55, w: 1.5, h: 0.5, square: true, tone: 'muted', show: i + 1 }), p('box', `row${i}`, { x: i * w, y: -2.05, w: 1.5, h: 0.5, square: true, tone: 'hot', fill: true, text: String(entry), show: i + 1 }),
                    p('box', `under${i}`, { x: i * w, y: -2.55, w: 1.5, h: 0.5, square: true, tone: 'muted', show: i + 1 }),
                    p('arrow', `pick${i}`, { x: i * w, y: -0.5, x2: i * w, y2: -1.25, show: i + 1 }), p('text', `at${i}`, { x: i * w, y: -0.87, text: z(`第 ${pieces[i]} 行`, `row ${pieces[i]}`), side: 'right', show: i + 1 }),
                    ...(i < entries.length - 1 ? [p('arrow', `next${i}`, { x: i * w + 0.78, y: -2.05, x2: (i + 1) * w - 0.78, y2: -2.05, tone: 'hot', show: i + 2 })] : []),
                ]),
                p('arrow', 'down', { x: (last - 1) * w, y: -2.85, x2: (last - 1) * w, y2: -3.45, tone: 'hot', show: last + 1 }), p('arrow', 'keep', { x: last * w, y: -0.5, x2: last * w, y2: -3.45, tone: 'green', text: z('照抄', 'copied'), show: last + 1 }),
                p('box', 'frame', { x: (last - 1) * w, y: -3.95, w, h: 0.9, square: true, tone: 'hot', fill: true, text: String(frame), note: z('页框号', 'frame'), show: last + 1 }),
                p('box', 'offset', { x: last * w, y: -3.95, w, h: 0.9, square: true, tone: 'green', fill: true, text: String(pieces[last]), note: z('偏移', 'offset'), show: last + 1 }),
                p('read', 'physical', { is: frame * 2 ** bits[last] + pieces[last], text: z('物理地址', 'physical address'), show: last + 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'instruction-path', title: ['一条指令怎么走', 'The path of one instruction'], course: 'computer organization',
        cue: /取指(?!数)|指令(?:译码|周期|执行|怎么)|数据通路|程序计数器|\bPC\b.{0,8}寄存器|instruction cycle|fetch.{0,4}decode|datapath|program counter/i,
        shows: 'program counter, memory, instruction register, registers and ALU, with the arrow that is busy in each step of one add, load or store',
        inputs: {
            op: { value: 'add', pick: ['add', 'load', 'store'] }, pc: num(100, 0, 99999, ['PC 里的地址', 'address in PC'], { step: 4 }),
            a: num(7, -999, 9999, ['第一个数（或内存地址）', 'first number (or memory address)'], { step: 1 }), b: num(5, -999, 9999, ['第二个数（或搬的数）', 'second number (or value moved)'], { step: 1 }),
        }, end: 4,
        parts: ({ op, pc, a, b }, z) => {
            const step = (id, from, to, text, k, bend = 0) => [p('arrow', id, { from, to, text, tone: 'hot', thick: true, bend, show: k, hide: k + 1 }), p('arrow', `${id}_`, { from, to, tone: 'muted', bend, show: k + 1 })];
            const tail = op === 'add' ? [...step('work', 'regs', 'alu', `${a}, ${b}`, 3, 0.16), ...step('back', 'alu', 'regs', '{a+b}', 4, 0.16)]
                : op === 'load' ? [...step('where', 'alu', 'mem', z(`地址 ${a}`, `address ${a}`), 3), ...step('read', 'mem', 'regs', String(b), 4, 0.1)]
                    : [...step('where', 'alu', 'mem', z(`地址 ${a}`, `address ${a}`), 3), ...step('write', 'regs', 'mem', String(b), 4, -0.1)];
            return [
                p('space', 'sheet', { x: [-0.6, 7.2], y: [-0.5, 4.1] }),
                p('box', 'pc', { x: 0.4, y: 3.5, text: 'PC', note: String(pc), fill: true }), p('box', 'mem', { x: 0.4, y: 0.2, text: z('内存', 'memory'), fill: true, tone: 'violet' }),
                p('box', 'ir', { x: 3.5, y: 3.5, text: z('指令寄存器', 'instr. register'), note: op, fill: true }), p('box', 'regs', { x: 6.4, y: 2.1, text: z('寄存器', 'registers'), fill: true, tone: 'green' }), p('box', 'alu', { x: 3.9, y: 0.2, text: 'ALU', fill: true }),
                ...step('fetch', 'pc', 'mem', z(`按 ${pc} 去取`, `fetch at ${pc}`), 1), ...step('bring', 'mem', 'ir', z('指令', 'instruction'), 1), ...step('decode', 'ir', 'regs', z('看懂用谁', 'decode'), 2), ...tail,
                p('read', 'result', { is: op === 'add' ? 'a+b' : b, text: op === 'add' ? z('写回寄存器的数', 'written back') : op === 'load' ? z('读进寄存器的数', 'loaded') : z('写进内存的数', 'stored'), show: 4, ask: true }),
            ];
        },
    }),
    material({
        name: 'memory-levels', title: ['存储层次', 'Memory hierarchy'], course: 'computer organization',
        cue: /存储(?:器)?层次|存储体系|平均访问时间|命中率|memory hierarchy|average (?:memory )?access time|AMAT|hit rate/i,
        shows: 'the levels from small and fast to large and slow, with size and time, and the average time for the given hit rates',
        inputs: { names: { value: ['L1', 'L2', '内存'], en: ['L1', 'L2', 'RAM'], most: 5, is: 'levels from the fastest' }, sizes: { value: ['32 KB', '1 MB', '16 GB'], most: 5, is: 'a size for each' }, times: { value: [1, 10, 100], most: 5, is: 'ns for each' }, hits: { value: [0.9, 0.95, 1], most: 5, is: 'hit rate at each level, the last is 1' } },
        check: ({ names, sizes, times, hits }) => (new Set([names.length, sizes.length, times.length, hits.length]).size > 1 ? 'names, sizes, times and hits need the same number of entries' : hits.some((v) => v < 0 || v > 1) ? 'hit rates lie between 0 and 1' : undefined),
        parts: ({ names, sizes, times, hits }, z) => {
            const n = names.length;
            let [reach, mean] = [1, 0];
            times.forEach((t, i) => { mean += reach * t; reach *= 1 - hits[i]; });
            return [
                p('space', 'sheet', { x: [-3.2, 3.2], y: [-(n - 1) - 0.55, 0.55] }),
                ...names.map((name, i) => p('box', `level${i}`, { x: 0, y: -i, w: 2.4 + 3.4 * i / Math.max(1, n - 1), h: 0.9, square: true, fill: true, tone: ['hot', 'violet', 'blue', 'green', 'ink'][i] ?? 'blue', text: name, note: `${sizes[i]} · ${times[i]} ns` })),
                p('text', 'fast', { x: -2.4, y: 0, text: z('小而快', 'small, fast'), tone: 'muted' }),
                p('read', 'mean', { is: mean, text: z('平均每次', 'average access'), unit: 'ns', ask: true }),
            ];
        },
    }),
    material({
        name: 'cache-lines', title: ['Cache 映射和命中', 'Cache mapping, hits and misses'], course: 'computer organization',
        cue: /直接映射|组相联|全相联|cache\s*(?:映射|行|组|的?地址)|direct-?mapped|set[- ]associative|cache (?:line|mapping|set)/i,
        shows: 'which set each block goes to (block number mod sets), what the cache holds after every access, and whether it was a hit. The one unused for longest leaves first',
        inputs: { blocks: { value: [0, 4, 0, 1, 4], most: 14, is: 'block numbers in the order they are used' }, sets: num(4, 1, 8, ['几组', 'sets'], { step: 1 }), ways: num(1, 1, 4, ['每组几行', 'lines in a set'], { step: 1 }) },
        end: ({ blocks }) => blocks.length,
        check: ({ blocks }) => (blocks.some((v) => v < 0 || !Number.isInteger(v)) ? 'block numbers are whole numbers from 0' : undefined),
        parts: ({ blocks, sets, ways }, z) => {
            const run = cacheRun(blocks, sets, ways), empty = Array.from({ length: sets }, () => Array.from({ length: ways }, () => undefined)), h = 0.75;
            return [
                p('space', 'sheet', { x: [-2.6, ways * 1.4 + 1.8], y: [-(sets - 1) * h - 0.5, 1.1] }),
                ...Array.from({ length: sets }, (_, i) => p('text', `set${i}`, { x: -1.4, y: -i * h, text: z(`第 ${i} 组`, `set ${i}`), tone: 'muted' })),
                ...[{ set: -1, hit: false, held: empty }, ...run].flatMap(({ set, hit, held }, k) => {
                    const block = blocks[k - 1], more = { show: k, hide: k + 1 };
                    return [
                        ...held.flatMap((line, i) => line.map((v, j) => { const on = i === set && v === block; return p('box', `c${k}_${i}_${j}`, { x: j * 1.4, y: -i * h, w: 1.4, h, square: true, text: v === undefined ? '' : String(v), tone: on ? hit ? 'green' : 'hot' : 'blue', fill: on, ...more }); })),
                        ...(k ? [p('text', `say${k}`, { x: (ways - 1) * 0.7, y: 0.8, text: z(`${block} 号块，${block} mod ${sets} = ${set}，`, `block ${block}: ${block} mod ${sets} = ${set}, `) + (hit ? z('命中', 'hit') : z('没命中', 'miss')), tone: hit ? 'green' : 'hot', ...more })] : []),
                    ];
                }),
                p('read', 'rate', { is: run.filter(({ hit }) => hit).length, text: z(`${blocks.length} 次里命中`, `hits in ${blocks.length}`), show: blocks.length, ask: true }),
            ];
        },
    }),
    material({
        name: 'binary-digits', title: ['二进制的每一位', 'The bits of a number'], course: 'computer organization',
        cue: /二进制|补码|原码|反码|进制转换|位权|binary (?:number|representation)|two'?s complement|bit weight/i,
        shows: 'a number in bits with the weight of each place. In a whole number the top place counts as minus, so negative numbers fit too; a number with a fraction is written with places after the point',
        inputs: { value: num(-6, -32768, 32767, ['数', 'number'], { step: 1 }), width: { value: '8', pick: ['4', '8', '16'], opt: true, is: 'bits, for whole numbers' } },
        check: ({ value, width }) => { const n = Number(width); if (!Number.isInteger(value))
            return Math.abs(value) >= 64 || !Number.isInteger(value * 64) ? 'a number with a fraction has to stay below 64 and end within six places after the point; take float-bits for others' : undefined; return value < -(2 ** (n - 1)) || value >= 2 ** (n - 1) ? `this number does not fit into ${n} bits` : undefined; },
        parts: ({ value, width }, z) => {
            if (!Number.isInteger(value))
                return fraction(value, z);
            const n = Number(width), bits = bin(value < 0 ? value + 2 ** n : value, n).split(''), rows = n > 8 ? 2 : 1, per = n / rows, gap = 2.1;
            const on = bits.flatMap((bit, i) => (bit === '1' ? [(i ? 1 : -1) * 2 ** (n - 1 - i)] : []));
            return [
                p('space', 'sheet', { x: [-0.7, per - 0.3], y: [-(rows - 1) * gap - 2.2, 0.6] }),
                ...bits.flatMap((bit, i) => {
                    const x = i % per, y = -Math.floor(i / per) * gap;
                    return [
                        p('box', `bit${i}`, { x, y, w: 1, h: 1, square: true, text: bit, fill: bit === '1', tone: i === 0 ? 'hot' : 'blue' }), p('text', `weight${i}`, { x, y: y - 0.5, text: (i ? '' : '−') + (n > 8 ? '2^' + String(n - 1 - i) : String(2 ** (n - 1 - i))), side: 'below', tone: i === 0 ? 'hot' : 'muted' }),
                    ];
                }),
                ...(on.length > 1 && on.length <= 6 ? [p('text', 'sum', { x: (per - 1) / 2, y: -(rows - 1) * gap - 1.95, text: `${on.map((w, i) => (w < 0 ? '−' : i ? '+ ' : '') + String(Math.abs(w))).join(' ')} = {${value}}`, tone: 'ink', secret: true })] : []),
                p('read', 'value', { is: value, text: z('这个数', 'the number'), ask: true }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-system.js.map