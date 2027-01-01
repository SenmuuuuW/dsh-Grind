/** 高等数学的素材。函数由题目给，写成 x 的算式。 */
import { fnOf, num, p, swap } from './kit-parts.js';
import { material } from './kit-types.js';
const F = { value: 'x^2', is: 'formula in x' };
const slope = (f, x) => { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); };
const area = (f, a, b) => { const n = 400, h = (b - a) / n; let sum = f(a) + f(b); for (let i = 1; i < n; i += 1)
    sum += f(a + i * h) * (i % 2 ? 4 : 2); return sum * h / 3; };
const near = (n, zero = 1e-7) => (Math.abs(n) < zero ? 0 : Number(n.toPrecision(7)));
export const CALCULUS = [
    material({
        name: 'sequence-limit', title: ['数列一项项靠近极限', 'A sequence closing in on its limit'], course: 'calculus',
        cue: /数列(?:的)?极限|数列收敛|ε\s*[-—]\s*N|epsilon-?N|limit of (?:a|the) sequence|converg\w+ sequence|\\lim_\{n/i,
        shows: 'the terms a_n as dots and a band of half width ε around the limit: after some N every dot stays inside, however thin the band',
        inputs: { term: { value: '1/n', is: 'formula in n' }, limit: num(0, -100, 100, ['极限', 'limit'], { step: 0.1 }), eps: num(0.2, 0.01, 2, ['ε', 'ε'], { step: 0.01 }), n: num(20, 6, 60, ['画几项', 'terms shown'], { step: 1, opt: true }) },
        check: ({ term, limit }) => { const f = fnOf(term, 'n'); const far = [1e3, 1e5].map((n) => Math.abs(f(n) - limit)); return far.every(Number.isFinite) && far[1] <= Math.max(1e-3, far[0] * 0.6) ? undefined : 'the terms do not approach this limit'; },
        parts: ({ term, limit, eps, n }, z) => {
            const f = fnOf(term, 'n');
            let N = 0;
            for (let i = 1; i <= 5000; i += 1)
                if (!(Math.abs(f(i) - limit) < eps))
                    N = i;
            return [
                p('axes', 'plane', { x: [0, n + 1], xLabel: 'n', yLabel: 'a_n' }),
                p('area', 'band', { y: 'limit+eps', y2: 'limit-eps', from: 0, to: n + 1, tone: 'green' }),
                p('line', 'aim', { x: 0, y: 'limit', x2: n + 1, y2: 'limit', dash: true, tone: 'green' }),
                p('dot', 'out', { each: 'n=1..' + String(Math.min(N, n)), x: 'n', y: term, tone: 'hot' }),
                ...(N < n ? [p('dot', 'in', { each: 'n=' + String(N + 1) + '..' + String(n), x: 'n', y: term })] : []),
                p('text', 'edge', { x: (n + 1) * 0.94, y: 'limit+eps', text: '+ε', side: 'above', tone: 'green' }),
                p('read', 'N', { is: N, text: z('N（往后全在带子里）', 'N (all later terms inside)'), ask: true }),
            ];
        },
    }),
    material({
        name: 'tangent', title: ['割线变成切线', 'Secant turning into the tangent'], course: 'calculus',
        cue: /切线|导数的(?:定义|几何意义)|瞬时(?:速度|变化率)|平均变化率|割线|(?:definition|meaning) of (?:the )?derivative|tangent line|secant|(?:instantaneous|average) rate of change/i,
        shows: 'the curve y = f(x), the secant through x = p and x = p + h, and the tangent at p. Shrink h and the secant falls onto the tangent',
        inputs: { f: F, p: num(1, -20, 20, ['切点 p', 'point p'], { step: 0.1 }), h: num(1.5, 0.01, 4, ['间隔 h', 'gap h'], { step: 0.01, opt: true }) },
        parts: ({ f, p: at, h }, z) => {
            const run = fnOf(f), s = Math.max(2.5, h * 1.5), ys = Array.from({ length: 61 }, (_, i) => run(at - s + 2 * s * i / 60)).filter(Number.isFinite), k = near(slope(run, at));
            const low = Math.min(0, ...ys), high = Math.max(...ys, run(at) + 1), pad = (high - low) * 0.12;
            return [
                p('axes', 'plane', { x: [at - s, at + s], y: [low - pad, high + pad], xLabel: 'x', yLabel: 'y' }),
                p('curve', 'graph', { y: f, thick: true }),
                p('let', 'y0', { is: swap(f, 'p') }), p('let', 'y1', { is: swap(f, 'p+h') }), p('let', 'k', { is: '(y1-y0)/h' }), p('let', 'm', { is: k }),
                p('curve', 'secant', { y: 'y0+k*(x-p)', tone: 'hot' }), p('curve', 'touch', { y: 'y0+m*(x-p)', tone: 'green', dash: true, secret: true }),
                p('dot', 'P', { x: 'p', y: 'y0', text: 'P', tone: 'ink' }), p('dot', 'Q', { x: 'p+h', y: swap(f, 'p+h'), text: 'Q', tone: 'hot', hollow: true, move: ['h'] }),
                p('read', 'k', { is: 'k', text: z('割线斜率', 'slope of the secant') }), p('read', 'm', { is: 'm', text: z('切线斜率', 'slope of the tangent'), ask: true }),
            ];
        },
    }),
    material({
        name: 'rise-fall', title: ['哪里升哪里降', 'Where a function rises and falls'], course: 'calculus',
        cue: /单调(?:性|递增|递减|区间)|极值|极大值|极小值|最值|驻点|增区间|减区间|monotonic(?:ity)?\b|extrem(?:um|a)|increasing and decreasing|critical point|local (?:max|min)/i,
        shows: 'f above and its derivative below on the same x: rising parts are green, falling parts orange, and each turning point stands over a zero of f′',
        inputs: { f: { value: 'x^3-3x', is: 'formula in x' }, from: num(-2.5, -100, 100, ['从', 'from'], { is: 'left end' }), to: num(2.5, -100, 100, ['到', 'to'], { is: 'right end' }) },
        check: ({ from, to }) => (from >= to ? 'from has to be less than to' : undefined),
        parts: ({ f, from, to }, z) => {
            const run = fnOf(f), d = (x) => slope(run, x), n = 400, turns = [];
            for (let i = 1; i < n; i += 1) {
                let [a, b] = [from + (to - from) * i / n, from + (to - from) * (i + 1) / n];
                if (!(d(a) * d(b) < 0) || !Number.isFinite(run((a + b) / 2)))
                    continue;
                for (let k = 0; k < 50; k += 1) {
                    const m = (a + b) / 2;
                    if (d(a) * d(m) <= 0)
                        b = m;
                    else
                        a = m;
                }
                if (Math.abs(d(a)) < 1)
                    turns.push(near((a + b) / 2, 1e-6));
            }
            const cuts = [from, ...turns, to].filter((x, i, all) => i === 0 || x - all[i - 1] > 1e-6);
            const word = (x) => (d(x - (to - from) / 200) > 0 ? z('极大 ', 'max ') : z('极小 ', 'min '));
            const h = String((to - from) * 1e-5), prime = '((' + swap(f, 'x+' + h) + ')-(' + swap(f, 'x-' + h) + '))/(2*' + h + ')';
            return [
                p('axes', 'top', { x: [from, to], xLabel: 'x', yLabel: 'f(x)' }), p('axes', 'low', { x: [from, to], xLabel: 'x', yLabel: "f′(x)" }),
                ...cuts.slice(1).map((end, i) => p('curve', 'run' + String(i), { in: 'top', y: f, from: cuts[i], to: end, thick: true, tone: d((cuts[i] + end) / 2) >= 0 ? 'green' : 'hot' })),
                ...turns.map((x, i) => p('dot', 'turn' + String(i), { in: 'top', x, y: near(run(x)), text: word(x) + '{' + String(near(run(x))) + '}', tone: 'ink' })),
                p('curve', 'rate', { in: 'low', y: prime }),
                ...turns.map((x, i) => p('dot', 'zero' + String(i), { in: 'low', x, y: 0, text: 'x = {' + String(x) + '}', tone: 'ink' })),
            ];
        },
    }),
    material({
        name: 'area-between', title: ['两条线夹住的面积', 'Area between curves'], course: 'calculus',
        cue: /(?<!不)定积分|曲边梯形|围[成住](?:的)?(?:图形|面积|区域)|面积.{0,6}积分|definite integral|area (?:under|between|enclosed)/i,
        shows: 'the region between y = f(x) and y = g(x) from one x to another, with its area. g is 0 for the area down to the axis',
        inputs: { f: { value: 'x', is: 'upper formula' }, g: { value: '0', opt: true, is: 'lower formula' }, from: num(0, -100, 100, ['从', 'from']), to: num(2, -100, 100, ['到', 'to']) },
        check: ({ from, to }) => (from >= to ? 'from has to be less than to' : undefined),
        note: ({ f, g, from, to }, z) => { const d = Array.from({ length: 60 }, (_, i) => fnOf(f)(from + (to - from) * (i + 0.5) / 60) - fnOf(g)(from + (to - from) * (i + 0.5) / 60)); return d.some((v) => v > 1e-9) && d.some((v) => v < -1e-9) ? z('两条线在中间换了上下，面积要分段算', 'The curves cross in between, so the area is worked out piece by piece') : undefined; },
        parts: ({ f, g, from, to }, z) => {
            const s = to - from, up = fnOf(f), low = fnOf(g);
            return [
                p('axes', 'plane', { x: [Math.min(0, from - s * 0.25), Math.max(0, to + s * 0.25)], xLabel: 'x', yLabel: 'y' }),
                p('area', 'region', { y: f, y2: g, from: 'from', to: 'to' }),
                p('curve', 'upper', { y: f, text: 'y = ' + f }), ...(g === '0' ? [] : [p('curve', 'lower', { y: g, tone: 'violet', text: 'y = ' + g })]),
                p('line', 'left', { x: 'from', y: swap(g, 'from'), x2: 'from', y2: swap(f, 'from'), dash: true, tone: 'ink' }), p('line', 'right', { x: 'to', y: swap(g, 'to'), x2: 'to', y2: swap(f, 'to'), dash: true, tone: 'ink' }),
                p('read', 'area', { is: near(area((x) => Math.abs(up(x) - low(x)), from, to)), text: z('面积', 'area'), ask: true }),
                ...(g === '0' ? [p('read', 'integral', { is: near(area(up, from, to)), text: z('定积分', 'integral') })] : []),
            ];
        },
    }),
    material({
        name: 'limit-at', title: ['从两边靠近一点', 'Closing in on a point from both sides'], course: 'calculus',
        cue: /函数(?:的)?极限|左极限|右极限|函数的?连续性|间断点|可去间断|左右极限|limit of (?:a|the) function|one-sided limit|continuity of|discontinuit|\\lim_\{x/i,
        shows: 'y = f(x) near x = p, with one dot closing in from each side. A hole is drawn when f has no value at p. Works for sin(x)/x at 0',
        inputs: { f: { value: 'sin(x)/x', is: 'formula in x' }, p: num(0, -50, 50, ['靠近的点 p', 'point p'], { step: 0.5 }), gap: num(1.5, 0.02, 2.5, ['离 p 多远', 'distance from p'], { step: 0.02, opt: true }) },
        parts: ({ f, p: at }, z) => {
            const run = fnOf(f), here = run(at), sides = [-1, 1].map((s) => run(at + s * 1e-6));
            const met = Math.abs(sides[0] - sides[1]) < 1e-3 * Math.max(1, Math.abs(sides[0])) && Math.abs(sides[0]) < 1e4;
            return [
                p('axes', 'plane', { x: [at - 3, at + 3], xLabel: 'x', yLabel: 'y' }), p('curve', 'before', { y: f, from: at - 3, to: at - 1e-6 }), p('curve', 'after', { y: f, from: at + 1e-6, to: at + 3 }),
                p('dot', 'fromLeft', { x: 'p-gap', y: swap(f, 'p-gap'), text: '{' + swap(f, 'p-gap') + '}', tone: 'violet', hollow: true, move: ['gap'] }), p('dot', 'fromRight', { x: 'p+gap', y: swap(f, 'p+gap'), text: '{' + swap(f, 'p+gap') + '}', tone: 'hot', hollow: true, move: ['gap'] }),
                ...(met ? [p('dot', 'aim', { x: at, y: near(sides[0], 1e-5), hollow: !Number.isFinite(here), tone: 'green', secret: true }), p('read', 'limit', { is: Number(near(sides[0], 1e-5).toFixed(5)), text: z('极限', 'limit'), ask: true })] : [p('text', 'none', { x: at, y: 0, text: z('两边不碰头', 'the sides do not meet'), tone: 'hot' })]),
            ];
        },
    }),
];
//# sourceMappingURL=kit-calculus.js.map