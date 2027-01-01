/** 力学第二批，和两种最常讲的数据结构走法。 */
import { fnOf, num, p, swap } from './kit-parts.js';
import { material } from './kit-types.js';
const G = num(9.8, 0.1, 30, ['g', 'g'], { step: 0.1, unit: 'm/s²', opt: true });
const neat = (n) => Number(n.toPrecision(7));
const area = (f, a, b) => { const n = 400, h = (b - a) / n; let sum = f(a) + f(b); for (let i = 1; i < n; i += 1)
    sum += f(a + i * h) * (i % 2 ? 4 : 2); return sum * h / 3; };
export const MOVES = [
    material({
        name: 'connected-blocks', title: ['连接体：先看整体，再拆开', 'Connected blocks: together, then one alone'], course: 'mechanics',
        cue: /连接体|整体法|隔离法|绳(?:子)?(?:的|上的|中的)?(?:拉力|张力)|connected (?:bodies|blocks|objects|masses)|tension in the (?:string|rope|cord)/i,
        shows: 'two blocks on a table joined by a string and pulled by F: first both as one body, which gives a, then the rear block alone, which gives the tension',
        inputs: { m1: num(2, 0.1, 1000, ['后面的 m₁', 'rear m₁'], { step: 0.5, unit: 'kg' }), m2: num(3, 0.1, 1000, ['前面的 m₂', 'front m₂'], { step: 0.5, unit: 'kg' }), F: num(10, 0.1, 10000, ['拉力 F', 'pull F'], { step: 1, unit: 'N' }), mu: num(0, 0, 1.5, ['摩擦系数 μ', 'friction μ'], { step: 0.05, opt: true }), g: G }, end: 1,
        check: ({ m1, m2, F, mu, g }) => (F <= mu * (m1 + m2) * g ? 'the pull does not overcome friction, so the blocks stay at rest' : undefined),
        parts: ({ mu }, z) => [
            p('space', 'sheet', { x: [-3.6, 5.6], y: [-1.9, 2.2] }), p('line', 'floor', { x: -3.4, y: -0.55, x2: 5.4, y2: -0.55, tone: 'ink' }),
            p('box', 'whole', { x: 0.2, y: 0, w: 4.8, h: 1.7, square: true, dash: true, tone: 'green', show: 0, hide: 1 }), p('box', 'one', { x: -1.2, y: 0, w: 2.1, h: 1.7, square: true, dash: true, tone: 'hot', show: 1 }),
            p('box', 'rear', { x: -1.2, y: 0, w: 1.5, h: 1.1, square: true, fill: true, tone: 'blue', text: 'm_1', note: '{m1} kg' }), p('box', 'front', { x: 1.6, y: 0, w: 1.5, h: 1.1, square: true, fill: true, tone: 'violet', text: 'm_2', note: '{m2} kg' }),
            p('line', 'string', { x: -0.45, y: 0, x2: 0.85, y2: 0, tone: 'ink' }), p('arrow', 'pull', { x: 2.35, y: 0, x2: 4.3, y2: 0, text: 'F = {F} N', tone: 'hot', thick: true }),
            p('text', 'say0', { x: 0.2, y: 1.45, text: z('当成一个东西：一共 {m1+m2} kg', 'as one body: {m1+m2} kg'), tone: 'green', show: 0, hide: 1 }),
            p('text', 'say1', { x: -1.2, y: 1.45, text: z('只看后面这一个', 'the rear block alone'), tone: 'hot', show: 1 }),
            p('arrow', 'T', { x: -0.45, y: 0, x2: 0.5, y2: 0, text: 'T', tone: 'hot', thick: true, show: 1 }),
            ...(mu > 0 ? [p('arrow', 'f1', { x: -1.95, y: -0.38, x2: -2.9, y2: -0.38, text: z('摩擦', 'friction'), tone: 'green' }), p('arrow', 'f2', { x: 1.6, y: -0.95, x2: 0.65, y2: -0.95, text: z('摩擦', 'friction'), tone: 'green' })] : []),
            p('read', 'a', { is: 'F/(m1+m2)-mu*g', text: z('加速度', 'acceleration'), unit: 'm/s²', ask: true }), p('read', 'T', { is: 'm1*F/(m1+m2)', text: z('绳子的拉力 T', 'tension T'), unit: 'N', show: 1 }),
        ],
    }),
    material({
        name: 'work-area', title: ['力–位移图下面的面积是功', 'Work as area under force and distance'], course: 'mechanics',
        cue: /变力(?:做的?)?功|力\s*[-–—]?\s*位移(?:的)?图|F\s*[-–—]\s*x\s*图|弹力做(?:的)?功|拉(?:开|长)弹簧.{0,8}功|work done by a (?:variable|varying|changing)|force[-–—\s]+(?:displacement|distance|position) graph/i,
        shows: 'the force at every position and the area under it, which is the work done from one place to another',
        inputs: { f: { value: '3x', is: 'force in N as a formula in x (m)' }, from: num(0, -1000, 1000, ['从', 'from'], { unit: 'm' }), to: num(4, -1000, 1000, ['到', 'to'], { unit: 'm' }) },
        check: ({ from, to }) => (from >= to ? 'from has to be less than to' : undefined),
        parts: ({ f, from, to }, z) => {
            const s = to - from;
            return [
                p('axes', 'plane', { x: [Math.min(0, from), to + s * 0.25], xLabel: 'x / m', yLabel: 'F / N' }),
                p('area', 'work', { y: f, y2: 0, from: 'from', to: 'to', tone: 'hot' }), p('curve', 'force', { y: f, thick: true }),
                p('line', 'left', { x: 'from', y: 0, x2: 'from', y2: swap(f, 'from'), dash: true, tone: 'ink' }), p('line', 'right', { x: 'to', y: 0, x2: 'to', y2: swap(f, 'to'), dash: true, tone: 'ink' }),
                p('dot', 'end', { x: 'to', y: swap(f, 'to'), text: '{' + swap(f, 'to') + '} N', tone: 'ink', hollow: true, move: ['to'] }),
                p('read', 'W', { is: neat(area(fnOf(f), from, to)), text: z('做的功', 'work'), unit: 'J', ask: true }),
            ];
        },
    }),
    material({
        name: 'vertical-loop', title: ['竖直圆周的最高点和最低点', 'Top and bottom of a vertical loop'], course: 'mechanics',
        cue: /竖直(?:平面内?的?|面内?的?)?圆周|绳球|(?:圆周|圆轨道|轨道|绳).{0,8}最高点|最高点.{0,12}(?:向心|轨道|绳)|过山车|vertical (?:circle|loop)|top of the (?:loop|circle)|loop[- ]the[- ]loop/i,
        shows: 'a body inside a vertical loop: at the top gravity and the push of the track both point down, at the bottom the push points up against gravity',
        inputs: { m: num(0.5, 0.01, 1000, ['质量 m', 'mass m'], { step: 0.1, unit: 'kg' }), v: num(4, 0, 200, ['最高点的速度 v', 'speed at the top v'], { step: 0.5, unit: 'm/s' }), r: num(1, 0.05, 500, ['半径 r', 'radius r'], { step: 0.1, unit: 'm' }), g: G, where: { value: 'top', pick: ['top', 'bottom'], opt: true, is: 'which point shows its forces' } },
        check: ({ v, r, g }) => (v * v < g * r - 1e-9 ? 'at this speed the body leaves the track before the top: v² has to be at least g·r (' + String(neat(Math.sqrt(g * r))) + ' m/s)' : undefined),
        parts: ({ m, v, r, g, where }, z) => {
            const top = where === 'top', none = m * v * v / r - m * g < 1e-6 * m * g;
            return [
                p('space', 'sheet', { x: [-3.4, 3.4], y: [-2.5, 2.5] }), p('circle', 'track', { x: 0, y: 0, r: 2, tone: 'ink' }), p('dot', 'centre', { x: 0, y: 0, tone: 'muted' }), p('line', 'radius', { x: 0, y: 0, x2: 2 * 0.94, y2: -2 * 0.342, text: 'r = {r} m', tone: 'muted', dash: true }),
                p('dot', 'top', { x: 0, y: 1.86, tone: 'blue' }), p('dot', 'bottom', { x: 0, y: -1.86, tone: 'blue' }),
                p('arrow', 'speed', { x: 0, y: 1.86, x2: -1.5, y2: 1.86, text: 'v = {v} m/s', tone: 'green', side: 'above' }),
                ...(top ? [p('force', 'gTop', { x: -0.16, y: 1.72, size: 'm*g', angle: -90, text: 'G = {m*g} N' }), ...(none ? [] : [p('force', 'nTop', { x: 0.16, y: 1.72, size: 'm*v^2/r-m*g', angle: -90, text: 'N = {m*v^2/r-m*g} N', tone: 'hot' })])]
                    : [p('force', 'nLow', { x: 0, y: -1.72, size: 'm*(v^2+4*g*r)/r+m*g', angle: 90, text: 'N = {m*(v^2+4*g*r)/r+m*g} N', tone: 'hot' }), p('force', 'gLow', { x: 0, y: -2, size: 'm*g', angle: -90, text: 'G = {m*g} N' })]),
                p('read', 'top', { is: 'm*v^2/r-m*g', text: z('最高点轨道压它', 'push at the top'), unit: 'N', ask: true }), p('read', 'least', { is: 'sqrt(g*r)', text: z('最高点最慢', 'least speed at the top'), unit: 'm/s' }), p('read', 'low', { is: 'm*(v^2+4*g*r)/r+m*g', text: z('最低点轨道托它', 'push at the bottom'), unit: 'N' }),
            ];
        },
    }),
    material({
        name: 'ring-queue', title: ['循环队列', 'Circular queue'], course: 'data structures',
        cue: /循环队列|环形(?:队列|缓冲)|假溢出|circular (?:queue|buffer)|ring buffer/i,
        shows: 'a queue in a ring of places: values go in at rear, come out at front, and both pointers wrap round to 0. One place stays empty so full and empty look different',
        inputs: { size: num(5, 3, 10, ['一共几格', 'places'], { step: 1 }), run: { value: ['a', 'b', 'c', '-', '-', 'd', 'e'], most: 14, is: 'what happens in order: a value goes in, "-" takes one out' } },
        end: ({ run }) => run.length,
        check: ({ size, run }) => ringRun(size, run).bad,
        parts: ({ size, run }, z) => {
            const { all } = ringRun(size, run), R = 2, at = (i, r = R) => { const way = Math.PI / 2 - i * 2 * Math.PI / size; return { x: neat(r * Math.cos(way)), y: neat(r * Math.sin(way)) }; };
            const w = Math.min(1.05, 2 * R * Math.sin(Math.PI / size) * 0.72);
            return [
                p('space', 'sheet', { x: [-3.4, 3.4], y: [-3.5, 2.9] }),
                ...Array.from({ length: size }, (_, i) => p('text', `no${i}`, { ...at(i, R + 0.75), text: String(i), tone: 'muted' })),
                ...all.flatMap(({ held, front, rear, say }, k) => [
                    ...held.map((v, i) => p('box', `c${k}_${i}`, { ...at(i), w, h: w * 0.8, square: true, text: v, fill: v !== '', tone: v === '' ? 'muted' : 'blue', show: k, hide: k + 1 })),
                    p('arrow', `front${k}`, { x: 0, y: 0, x2: at(front, R - w * 0.62).x, y2: at(front, R - w * 0.62).y, tone: 'green', text: z('队头', 'front'), show: k, hide: k + 1, bend: front === rear ? 0.1 : 0 }), p('arrow', `rear${k}`, { x: 0, y: 0, x2: at(rear, R - w * 0.62).x, y2: at(rear, R - w * 0.62).y, tone: 'hot', text: z('队尾', 'rear'), show: k, hide: k + 1, bend: front === rear ? -0.1 : 0 }),
                    p('text', `say${k}`, { x: 0, y: -3.3, text: say(z), tone: 'ink', show: k, hide: k + 1 }),
                ]),
                p('read', 'count', { is: all.at(-1).held.filter((v) => v !== '').length, text: z('现在有几个', 'values inside'), show: all.length - 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'mono-stack', title: ['单调栈找下一个更大的数', 'Next greater number with a stack'], course: 'data structures',
        cue: /单调栈|下一个更大|每日温度|monoton\w+ stack|next (?:greater|larger|warmer)/i,
        shows: 'numbers read one by one with a stack of those still waiting: a larger number pops the smaller ones, and that is their answer',
        inputs: { data: { value: [5, 2, 4, 6, 1, 3], most: 10, is: 'the numbers' } }, end: ({ data }) => data.length,
        parts: ({ data }, z) => {
            const all = stackRun(data), n = data.length, wide = Math.max(n, 4);
            return [
                p('space', 'sheet', { x: [-1.9, wide - 0.3], y: [-3.7, 0.8] }),
                ...all.flatMap(({ i, stack, found, popped }, k) => [
                    ...data.map((v, j) => p('box', `c${k}_${j}`, { x: j, y: 0, w: 1, h: 1, square: true, text: String(v), tone: j === i ? 'hot' : stack.includes(j) ? 'violet' : 'blue', fill: j === i || stack.includes(j), show: k, hide: k + 1 })),
                    ...found.flatMap((v, j) => (v === undefined ? [] : [p('text', `a${k}_${j}`, { x: j, y: -0.95, text: String(v), tone: popped.includes(j) ? 'hot' : 'green', show: k, hide: k + 1 })])),
                    ...stack.map((j, at) => p('box', `s${k}_${at}`, { x: at, y: -2.1, w: 1, h: 0.9, square: true, text: String(data[j]), tone: 'violet', fill: true, show: k, hide: k + 1 })),
                    p('text', `say${k}`, { x: (wide - 1) / 2, y: -3.35, text: i < 0 ? z('一个个读进来，还没找到更大的先放进栈', 'read one by one; those still waiting go on the stack') : popped.length ? z(`来了 ${data[i]}，比它小的 ${popped.map((j) => data[j]).join('、')} 出栈`, `${data[i]} arrives, the smaller ${popped.map((j) => data[j]).join(', ')} pop`) : z(`${data[i]} 进栈等着`, `${data[i]} waits on the stack`), tone: 'ink', show: k, hide: k + 1 }),
                ]),
                p('text', 'nameA', { x: -0.6, y: -0.95, text: z('更大的', 'greater'), side: 'left', tone: 'green' }), p('text', 'nameS', { x: -0.6, y: -2.1, text: z('栈', 'stack'), side: 'left', tone: 'violet' }),
            ];
        },
    }),
    material({
        name: 'string-table', title: ['两个字符串填一张表', 'Filling the table for two strings'], course: 'data structures',
        cue: /最长公共子序列|\bLCS\b|编辑距离|longest common subsequence|edit distance|levenshtein/i,
        shows: 'the table for the longest common subsequence or the edit distance, one row per step, and at the end the path back through the choices',
        inputs: { a: { value: 'ABCB', is: 'first string, up to 7 letters' }, b: { value: 'BDCB', is: 'second string, up to 7 letters' }, how: { value: 'lcs', pick: ['lcs', 'edit'], is: 'longest common subsequence or edit distance' } },
        end: ({ a }) => [...a].length + 1,
        check: ({ a, b }) => (!a || !b || [...a].length > 7 || [...b].length > 7 ? 'each string has 1 to 7 letters' : undefined),
        parts: ({ a, b, how }, z) => {
            const { grid, path } = tableRun([...a], [...b], how), n = [...a].length, m = [...b].length, on = new Set(path.map(([i, j]) => `${i}_${j}`));
            return [
                p('space', 'sheet', { x: [-1.7, m + 0.7], y: [-n - 0.7, 1.6] }),
                ...[...b].map((c, j) => p('text', `top${j}`, { x: j + 1, y: 1, text: c, tone: 'ink', big: true })), ...[...a].map((c, i) => p('text', `side${i}`, { x: -1, y: -i - 1, text: c, tone: 'ink', big: true })),
                ...grid.flatMap((row, i) => row.flatMap((v, j) => [
                    p('box', `c${i}_${j}`, { x: j, y: -i, w: 1, h: 1, square: true, text: i === n && j === m ? `{${v}}` : String(v), tone: i && j && a[i - 1] === b[j - 1] ? 'violet' : 'blue', fill: Boolean(i && j && a[i - 1] === b[j - 1]), show: i, ...(on.has(`${i}_${j}`) ? { hide: n + 1 } : {}) }),
                    ...(on.has(`${i}_${j}`) ? [p('box', `p${i}_${j}`, { x: j, y: -i, w: 1, h: 1, square: true, text: i === n && j === m ? `{${v}}` : String(v), tone: 'hot', fill: true, show: n + 1 })] : []),
                ])),
                p('read', 'best', { is: grid[n][m], text: how === 'edit' ? z('最少改几次', 'fewest edits') : z('最长有几个字符', 'longest length'), show: n, ask: true }),
            ];
        },
    }),
];
export function ringRun(size, run) {
    const held = Array.from({ length: size }, () => ''), all = [{ held: [...held], front: 0, rear: 0, say: (z) => z('front = rear，队是空的', 'front = rear: empty') }];
    let [front, rear] = [0, 0], bad;
    for (const one of run) {
        const out = one === '-', full = (rear + 1) % size === front;
        if (out && front === rear) {
            bad ??= 'nothing is left to take out at that point';
            break;
        }
        let line;
        if (out) {
            const v = held[front];
            held[front] = '';
            front = (front + 1) % size;
            const f = front;
            line = (z) => z(`${v} 出队，front 走到 ${f}`, `${v} leaves, front goes to ${f}`);
        }
        else if (full)
            line = (z) => z(`rear 的下一格就是 front：满了，${one} 进不去`, `the place after rear is front: full, ${one} stays out`);
        else {
            held[rear] = one;
            rear = (rear + 1) % size;
            const r = rear;
            line = (z) => z(`${one} 进队，rear 走到 ${r}`, `${one} goes in, rear goes to ${r}`);
        }
        all.push({ held: [...held], front, rear, say: line });
    }
    return { all, bad };
}
export function stackRun(data) {
    const stack = [], found = data.map(() => undefined), all = [{ i: -1, stack: [], found: [...found], popped: [] }];
    data.forEach((v, i) => {
        const popped = [];
        while (stack.length && data[stack.at(-1)] < v) {
            const j = stack.pop();
            found[j] = v;
            popped.push(j);
        }
        stack.push(i);
        all.push({ i, stack: [...stack], found: [...found], popped });
    });
    return all;
}
export function tableRun(a, b, how) {
    const edit = how === 'edit', grid = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (edit ? (i === 0 ? j : j === 0 ? i : 0) : 0)));
    const at = (i, j) => grid[i][j];
    for (let i = 1; i <= a.length; i += 1)
        for (let j = 1; j <= b.length; j += 1) {
            const same = a[i - 1] === b[j - 1];
            grid[i][j] = edit ? Math.min(at(i - 1, j - 1) + (same ? 0 : 1), at(i - 1, j) + 1, at(i, j - 1) + 1) : same ? at(i - 1, j - 1) + 1 : Math.max(at(i - 1, j), at(i, j - 1));
        }
    const path = [];
    let [i, j] = [a.length, b.length];
    while (i > 0 || j > 0) {
        path.push([i, j]);
        const same = i > 0 && j > 0 && a[i - 1] === b[j - 1];
        if (same || (edit && i > 0 && j > 0 && at(i, j) === at(i - 1, j - 1) + 1)) {
            i -= 1;
            j -= 1;
        }
        else if (i > 0 && at(i, j) === at(i - 1, j) + (edit ? 1 : 0))
            i -= 1;
        else
            j -= 1;
    }
    path.push([0, 0]);
    return { grid, path };
}
//# sourceMappingURL=kit-moves.js.map