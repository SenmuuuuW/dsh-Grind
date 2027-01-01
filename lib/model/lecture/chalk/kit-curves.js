/** 中学数学、高等数学、概率里第二批最常讲的图。 */
import { fnOf, num, p, roomy, swap } from './kit-parts.js';
import { material } from './kit-types.js';
/** 弧度写成 π 的几分之几，凑不成就写小数。 */
export function piText(x) {
    for (const d of [1, 2, 3, 4, 6, 8, 12]) {
        const n = x / Math.PI * d;
        if (Math.abs(n - Math.round(n)) > 1e-4)
            continue;
        const top = Math.round(n);
        if (top === 0)
            return '0';
        return (top < 0 ? '−' : '') + (Math.abs(top) === 1 ? '' : String(Math.abs(top))) + 'π' + (d === 1 ? '' : '/' + String(d));
    }
    return String(Number(x.toFixed(2))).replace('-', '−');
}
const slope = (f, x) => { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); };
/** 中间哪几处的切线和两端的连线一样斜。 */
export function meanPoints(f, a, b) {
    const k = (f(b) - f(a)) / (b - a), g = (x) => slope(f, x) - k, out = [], n = 400;
    for (let i = 0; i < n; i += 1) {
        let [l, r] = [a + (b - a) * (i + 0.001) / n, a + (b - a) * (i + 1.001) / n];
        if (r >= b || !(g(l) * g(r) <= 0))
            continue;
        for (let t = 0; t < 50; t += 1) {
            const m = (l + r) / 2;
            if (g(l) * g(m) <= 0)
                r = m;
            else
                l = m;
        }
        const c = (l + r) / 2;
        if (Math.abs(g(c)) < 1e-2 * (1 + Math.abs(k)) && !out.some((one) => Math.abs(one - c) < (b - a) / n))
            out.push(Number(c.toFixed(5)));
    }
    return out;
}
/** 每一组有几个数。左端算在组里，右端算下一组的，最后一组两头都算。 */
export function binned(data, from, width) {
    const n = Math.max(1, Math.ceil((Math.max(...data) - from) / width - 1e-9)), out = Array.from({ length: n }, () => 0);
    for (const v of data) {
        const i = Math.min(n - 1, Math.floor((v - from) / width + 1e-9));
        if (i >= 0)
            out[i] = out[i] + 1;
    }
    return out;
}
export const CURVES = [
    material({
        name: 'sine-wave', title: ['y = A sin(ωx + φ) 的图象', 'The graph of y = A sin(ωx + φ)'], course: 'school math',
        cue: /正弦型函数|三角函数(?:的)?图[象像]|五点(?:法|作图)|初相|正弦(?:函数|曲线)的?(?:图[象像]|周期|振幅)|A\s*\\?sin\s*\(?\s*(?:\\omega|ω)|sine (?:wave|curve|graph)|graph of (?:a )?sine|sinusoid|phase shift/i,
        shows: 'one period of y = A·sin(ωx + φ) with its five key points, the amplitude and the period marked, over the plain sin x',
        inputs: { A: num(2, 0.2, 10, ['振幅 A', 'amplitude A'], { step: 0.1 }), w: num(2, 0.2, 10, ['ω', 'ω'], { step: 0.1 }), phi: num(Math.PI / 3, -6.3, 6.3, ['φ（弧度）', 'φ (radians)'], { step: 0.01, is: 'radians, may be "pi/3"' }) },
        parts: ({ A, w, phi }, z) => {
            const T = 2 * Math.PI / w, start = -phi / w, five = [0, 1, 2, 3, 4].map((i) => start + i * T / 4);
            return [
                p('axes', 'plane', { x: [Math.min(0, start) - T * 0.16, Math.max(0, start + T) + T * 0.16], y: [-A * 1.55, A * 1.75], xLabel: 'x', yLabel: 'y', bare: true }),
                p('curve', 'graph', { y: 'A*sin(w*x+phi)', thick: true }),
                ...five.map((x, i) => p('dot', 'key' + String(i), { x, y: 'A*sin(' + String(i) + '*pi/2)', tone: i % 2 ? 'hot' : 'ink' })),
                ...five.map((x, i) => p('text', 'at' + String(i), { x: x + (i % 2 ? 0 : i === 2 ? -T * 0.055 : T * 0.055), y: 0, text: piText(x), side: i === 1 ? 'below' : i === 3 ? 'above' : 'below', tone: 'muted' })),
                p('line', 'top', { x: five[1], y: 0, x2: five[1], y2: 'A', dash: true, tone: 'hot', text: 'A = {A}' }),
                p('dim', 'period', { x: start, y: -A * 1.32, x2: start + T, y2: -A * 1.32, text: 'T = ' + piText(T), secret: true }),
                p('read', 'T', { is: '2*pi/w', text: z('周期 T', 'period T'), ask: true }), p('read', 'start', { is: '-phi/w', text: z('这一个周期从 x', 'this period starts at x') }),
            ];
        },
    }),
    material({
        name: 'exp-log', title: ['指数函数和对数函数', 'Exponential and logarithm'], course: 'school math',
        cue: /指数函数|对数函数|对数(?:的)?(?:定义|图[象像]|运算)|反函数|指数(?:增长|式)|exponential (?:function|growth)|logarithm|inverse function|\\log_|y\s*=\s*a\^\{?x/i,
        shows: 'y = a^x and y = log_a x as mirror images in the line y = x. The point (x, a^x) on one is (a^x, x) on the other',
        inputs: { a: num(2, 0.1, 10, ['底数 a', 'base a'], { step: 0.1 }), x: num(1, -3, 3, ['x', 'x'], { step: 0.5 }) },
        check: ({ a, x }) => (Math.abs(a - 1) < 1e-9 ? 'the base cannot be 1' : a ** x > 100 ? 'a^x is over 100 here: take a smaller x' : undefined),
        parts: ({ a, x }) => {
            const S = roomy(Math.max(4, Math.abs(x) * 1.25, a ** x * 1.2));
            return [
                p('axes', 'plane', { x: [-S * 0.7, S], y: [-S * 0.7, S], xLabel: 'x', yLabel: 'y', equal: true }),
                p('line', 'mirror', { x: -S * 0.7, y: -S * 0.7, x2: S, y2: S, dash: true, tone: 'muted' }),
                p('curve', 'exp', { y: 'a^x', thick: true }), p('curve', 'log', { y: 'ln(x)/ln(a)', from: S * 1e-5, to: S, thick: true, tone: 'hot' }),
                p('text', 'nameExp', { x: a > 1 ? -S * 0.45 : S * 0.75, y: S * 0.13, text: 'y = {a}^x', tone: 'blue' }), p('text', 'nameLog', { x: S * 0.24, y: a > 1 ? -S * 0.55 : S * 0.86, text: 'y = log_{{a}} x', tone: 'hot', side: 'right' }),
                p('line', 'over', { x: 'x', y: 'a^x', x2: 'a^x', y2: 'x', dash: true, tone: 'green' }),
                p('dot', 'P', { x: 'x', y: 'a^x', text: '({x}, {a^x})', tone: 'ink', hollow: true, move: ['x'] }), p('dot', 'Q', { x: 'a^x', y: 'x', text: '({a^x}, {x})', tone: 'hot' }),
                p('read', 'y', { is: 'a^x', text: 'a^x', ask: true }),
            ];
        },
    }),
    material({
        name: 'similar-triangles', title: ['平行线截出相似三角形', 'Similar triangles from a parallel line'], course: 'school math',
        cue: /相似三角形|三角形(?:的)?相似|相似比|平行线分线段|similar triangles|scale factor|triangle similarity/i,
        shows: 'triangle ABC with DE parallel to BC: the small triangle on top has the same shape, so its sides are all shorter by the same factor',
        inputs: { part: num(4, 0.5, 100, ['AD', 'AD'], { step: 0.5 }), whole: num(6, 1, 100, ['AB', 'AB'], { step: 0.5 }), base: num(9, 1, 200, ['BC', 'BC'], { step: 0.5 }) },
        check: ({ part, whole }) => (part >= whole ? 'AD has to be shorter than AB' : undefined),
        parts: ({ part, whole }, z) => {
            // 图上的大小是定的，只有 D、E 的位置跟着比例走
            const k = part / whole, at = (x, y) => ({ x, y }), A = at(2.1, 4), B = at(0, 0), C = at(6, 0);
            const D = at(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k), E = at(A.x + (C.x - A.x) * k, A.y + (C.y - A.y) * k);
            return [
                p('space', 'sheet', { x: [-1.3, 7.1], y: [-0.7, 4.6] }),
                p('poly', 'big', { points: [A, B, C].map((o) => String(o.x) + ',' + String(o.y)), tone: 'blue' }), p('poly', 'small', { points: [A, D, E].map((o) => String(o.x) + ',' + String(o.y)), tone: 'hot', fill: true }),
                p('line', 'DE', { x: D.x, y: D.y, x2: E.x, y2: E.y, thick: true, tone: 'hot' }), p('text', 'len', { x: (D.x + E.x) / 2, y: D.y, text: 'DE = {part/whole*base}', side: 'below', tone: 'hot' }),
                p('text', 'BC', { x: 3, y: 0, text: 'BC = {base}', side: 'below', tone: 'blue' }),
                p('text', 'nA', { x: A.x, y: A.y, text: 'A', side: 'above', tone: 'ink' }), p('text', 'nB', { x: 0, y: 0, text: 'B', side: 'left', tone: 'ink' }), p('text', 'nC', { x: 6, y: 0, text: 'C', side: 'right', tone: 'ink' }),
                p('text', 'nE', { x: E.x, y: E.y, text: 'E', side: 'right', tone: 'ink' }), p('text', 'nD', { x: D.x, y: D.y, text: z('D（AD = {part}，AB = {whole}）', 'D (AD = {part}, AB = {whole})').replace(/[（(].*/, ''), side: 'left', tone: 'ink' }),
                p('dim', 'AB', { x: A.x - 1.75, y: A.y + 0.05, x2: B.x - 0.85, y2: B.y + 0.35, text: '{whole}' }), p('text', 'AD', { x: (A.x + D.x) / 2, y: (A.y + D.y) / 2, text: '{part}', side: 'left', tone: 'hot' }),
                p('read', 'DE', { is: 'part/whole*base', text: 'DE', ask: true }), p('read', 'ratio', { is: 'part/whole', text: z('相似比', 'ratio') }), p('read', 'areas', { is: '(part/whole)^2', text: z('面积比', 'ratio of areas') }),
            ];
        },
    }),
    material({
        name: 'venn', title: ['两个集合的韦恩图', 'Venn diagram of two sets'], course: 'school math',
        cue: /韦恩|文氏图|(?:集合|事件).{0,8}(?:交|并|补)(?:集|运算)?|交集|并集|补集|\\cup|\\cap|venn|(?:union|intersection) of (?:two )?(?:sets|events)/i,
        shows: 'two overlapping circles with how many are only in A, in both, only in B and in neither',
        inputs: { A: { value: '会游泳', en: 'swims', is: 'name of A' }, B: { value: '会骑车', en: 'cycles', is: 'name of B' }, a: num(18, 0, 1e5, ['A 一共', 'all of A'], { step: 1 }), b: num(25, 0, 1e5, ['B 一共', 'all of B'], { step: 1 }), both: num(8, 0, 1e5, ['两样都有', 'in both'], { step: 1 }), all: num(40, 0, 1e6, ['总共', 'everybody'], { step: 1 }) },
        check: ({ a, b, both, all }) => (both > Math.min(a, b) ? 'both cannot be larger than A or B' : a + b - both > all ? 'A and B together are more than everybody' : undefined),
        parts: ({ A, B }, z) => [
            p('space', 'sheet', { x: [-4, 4], y: [-2.3, 2.6] }), p('box', 'world', { x: 0, y: 0, w: 7.8, h: 4.4, square: true, tone: 'ink' }),
            p('circle', 'setA', { x: -1, y: 0, r: 1.6, fill: true, tone: 'blue' }), p('circle', 'setB', { x: 1, y: 0, r: 1.6, fill: true, tone: 'hot' }),
            p('text', 'nameA', { x: -1.9, y: 1.62, text: A + ' {a}', side: 'above', tone: 'blue' }), p('text', 'nameB', { x: 1.9, y: 1.62, text: B + ' {b}', side: 'above', tone: 'hot' }),
            p('text', 'onlyA', { x: -1.55, y: 0, text: '{a-both}', tone: 'blue', big: true, secret: true }), p('text', 'mid', { x: 0, y: 0, text: '{both}', tone: 'violet', big: true }), p('text', 'onlyB', { x: 1.55, y: 0, text: '{b-both}', tone: 'hot', big: true, secret: true }),
            p('text', 'out', { x: 3.1, y: -1.75, text: '{all-(a+b-both)}', tone: 'ink', big: true }),
            p('read', 'union', { is: 'a+b-both', text: z('至少有一样的', 'in A or B'), ask: true }), p('read', 'neither', { is: 'all-(a+b-both)', text: z('两样都没有的', 'in neither') }),
        ],
    }),
    material({
        name: 'histogram', title: ['频率分布直方图', 'Histogram'], course: 'probability',
        cue: /直方图|频率分布|组距|histogram|frequency distribution|class width/i,
        shows: 'the data sorted into groups of equal width, one bar for each group, and one bar picked out. With density the area of a bar is its share',
        inputs: {
            data: { value: [152, 155, 158, 161, 162, 163, 165, 166, 168, 171, 172, 178], most: 60, is: 'the numbers' }, from: num(150, -1e5, 1e5, ['第一组从', 'first group from']), width: num(5, 0.01, 1e5, ['组距', 'width of a group']),
            bin: num(3, 1, 12, ['看第几组', 'group picked out'], { step: 1, opt: true }), how: { value: 'count', pick: ['count', 'density'], opt: true, is: 'bar height: how many, or share ÷ width' },
        },
        check: ({ data, from, width, bin }) => (Math.min(...data) < from ? 'the first group starts above the smallest number' : binned(data, from, width).length > 12 ? 'more than 12 groups: take a larger width' : bin > binned(data, from, width).length ? 'there are only ' + String(binned(data, from, width).length) + ' groups' : undefined),
        parts: ({ data, from, width, bin, how }, z) => {
            const counts = binned(data, from, width), n = data.length, high = (c) => (how === 'density' ? c / n / width : c), top = Math.max(...counts.map(high));
            const edge = (i) => String(Number((from + i * width).toPrecision(6)));
            return [
                p('axes', 'plane', { x: [from - width * 0.6, from + (counts.length + 0.6) * width], y: [0, top * 1.28], xLabel: z('数值', 'value'), yLabel: how === 'density' ? z('频率 / 组距', 'share ÷ width') : z('有几个', 'count') }),
                ...counts.flatMap((c, i) => (c ? [p('box', 'bar' + String(i + 1), { x: from + (i + 0.5) * width, y: high(c) / 2, w: width, h: high(c), square: true, fill: true, tone: i + 1 === bin ? 'hot' : 'blue' }),
                    ...(how === 'count' ? [p('text', 'top' + String(i + 1), { x: from + (i + 0.5) * width, y: c, text: String(c), side: 'above', tone: i + 1 === bin ? 'hot' : 'blue' })] : [])] : [])),
                p('read', 'share', { is: counts[bin - 1] / n, text: z('落在 ' + edge(bin - 1) + ' 到 ' + edge(bin) + ' 的频率', 'share from ' + edge(bin - 1) + ' to ' + edge(bin)), ask: true }),
                p('read', 'n', { is: n, text: z('一共几个数', 'numbers in all') }),
            ];
        },
    }),
    material({
        name: 'mean-value', title: ['中值定理', 'Mean value theorem'], course: 'calculus',
        cue: /(?:微分)?中值定理|罗尔(?:定理)?|拉格朗日中值|mean value theorem|\brolle\b/i,
        shows: 'the chord from (a, f(a)) to (b, f(b)) and every tangent in between that runs parallel to it',
        inputs: { f: { value: 'x^3-3x', is: 'formula in x' }, a: num(-2, -100, 100, ['a', 'a'], { step: 0.1 }), b: num(2, -100, 100, ['b', 'b'], { step: 0.1 }) }, end: 1,
        check: ({ f, a, b }) => {
            if (a >= b)
                return 'a has to be less than b';
            const run = fnOf(f);
            if (!Array.from({ length: 101 }, (_, i) => run(a + (b - a) * i / 100)).every(Number.isFinite))
                return 'f has no value somewhere between a and b';
            return meanPoints(run, a, b).length ? undefined : 'no tangent between a and b runs parallel to the chord: f has a corner or a jump there';
        },
        parts: ({ f, a, b }, z) => {
            const run = fnOf(f), s = b - a, k = Number(((run(b) - run(a)) / s).toPrecision(8)), cs = meanPoints(run, a, b).slice(0, 3);
            const ys = Array.from({ length: 81 }, (_, i) => run(a - s * 0.12 + s * 1.24 * i / 80)).filter(Number.isFinite), low = Math.min(...ys), high = Math.max(...ys), pad = (high - low || 1) * 0.16;
            return [
                p('axes', 'plane', { x: [a - s * 0.15, b + s * 0.15], y: [low - pad, high + pad], xLabel: 'x', yLabel: 'y' }), p('curve', 'graph', { y: f, thick: true }),
                p('line', 'chord', { x: 'a', y: swap(f, 'a'), x2: 'b', y2: swap(f, 'b'), tone: 'hot' }), p('dot', 'left', { x: 'a', y: swap(f, 'a'), text: 'a', tone: 'ink' }), p('dot', 'right', { x: 'b', y: swap(f, 'b'), text: 'b', tone: 'ink' }),
                ...cs.flatMap((c, i) => {
                    const y = run(c), r = s * 0.2;
                    return [
                        p('line', 'touch' + String(i), { x: c - r, y: y - k * r, x2: c + r, y2: y + k * r, tone: 'green', dash: true, show: 1, secret: true }), p('dot', 'c' + String(i), { x: c, y, text: 'ξ = {' + String(Number(c.toFixed(3))) + '}', tone: 'green', show: 1, secret: true }),
                    ];
                }),
                p('read', 'k', { is: k, text: z('连线的斜率', 'slope of the chord'), ask: true }), p('read', 'c', { is: Number(cs[0].toFixed(3)), text: 'ξ', show: 1 }),
            ];
        },
    }),
    material({
        name: 'density-cdf', title: ['密度和分布函数', 'Density and distribution function'], course: 'probability',
        cue: /概率密度|密度函数|分布函数|均匀分布|指数分布|probability density|density function|cumulative distribution|\bCDF\b|uniform distribution|exponential distribution/i,
        shows: 'above, the density with the area up to x; below, the distribution function: its height at x is that area. For uniform and exponential',
        inputs: {
            law: { value: 'uniform', pick: ['uniform', 'exponential'] }, a: num(0, -1000, 1000, ['从 a', 'from a'], { opt: true, is: 'uniform only' }), b: num(10, -1000, 1000, ['到 b', 'to b'], { opt: true, is: 'uniform only' }),
            rate: num(0.5, 0.001, 100, ['λ', 'λ'], { opt: true, is: 'exponential only', step: 0.1 }), x: num(4, -1000, 1000, ['x', 'x'], { step: 0.1 }),
        },
        check: ({ law, a, b, x, rate }) => (law === 'uniform' ? (a >= b ? 'a has to be less than b' : x < a || x > b ? 'x has to lie between a and b' : undefined) : x < 0 || x * rate > 8 ? 'x has to lie between 0 and 8/λ' : undefined),
        parts: ({ law, a, b, rate, x }, z) => {
            const flat = law === 'uniform', left = flat ? a - (b - a) * 0.15 : 0, right = flat ? b + (b - a) * 0.15 : Math.max(5 / rate, x * 1.15), high = flat ? 1 / (b - a) : rate;
            const f = flat ? 'if(x>=' + String(a) + ',if(x<=' + String(b) + ',1/(b-a),0),0)' : 'rate*exp(-rate*x)', F = flat ? 'max(0,min(1,(x-a)/(b-a)))' : '1-exp(-rate*x)', area = flat ? '(x-a)/(b-a)' : '1-exp(-rate*x)';
            return [
                p('axes', 'top', { x: [left, right], y: [0, high * 1.3], xLabel: 'x', yLabel: 'f(x)' }), p('axes', 'low', { x: [left, right], y: [0, 1.25], xLabel: 'x', yLabel: 'F(x)' }),
                p('area', 'part', { in: 'top', y: f, from: flat ? a : 0, to: x, tone: 'hot' }), p('curve', 'dense', { in: 'top', y: f, thick: true }),
                p('curve', 'sum', { in: 'low', y: F, thick: true, tone: 'violet' }), p('line', 'height', { in: 'low', x: 'x', y: 0, x2: 'x', y2: area, tone: 'hot', thick: true }),
                p('dot', 'now', { in: 'low', x: 'x', y: area, text: '{' + area + '}', tone: 'hot', hollow: true, move: ['x'] }),
                p('read', 'F', { is: area, text: 'P(X ≤ {x})', ask: true }), p('read', 'mean', { is: flat ? '(a+b)/2' : '1/rate', text: z('平均', 'mean') }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-curves.js.map