/** 概率统计的素材。 */
import { choose } from './kit-expr.js';
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
export const CHANCE = [
    material({
        name: 'binomial', title: ['二项分布', 'Binomial distribution'], course: 'probability',
        cue: /二项分布|伯努利试验|独立重复|n 次试验|binomial|bernoulli trial/i,
        shows: 'one bar for each number of successes in n trials, with the bars from … to … coloured and their probabilities added up',
        inputs: { n: num(10, 1, 30, ['试验次数 n', 'trials n'], { step: 1 }), p: num(0.3, 0, 1, ['每次成功的概率 p', 'chance p'], { step: 0.01 }), from: num(2, 0, 30, ['从几次', 'from'], { step: 1 }), to: num(4, 0, 30, ['到几次', 'to'], { step: 1 }) },
        check: ({ from, to, n }) => (from > to || to > n ? 'the range has to lie inside 0 to n' : undefined),
        parts: ({ n, p: chance, from, to }, z) => {
            const P = Array.from({ length: n + 1 }, (_, k) => choose(n, k) * chance ** k * (1 - chance) ** (n - k)), top = Math.max(...P);
            const bar = 'choose(n,k)*p^k*(1-p)^(n-k)';
            return [
                p('axes', 'plane', { x: [-0.8, n + 0.8], y: [0, top * 1.22], xLabel: z('成功几次', 'successes'), yLabel: z('概率', 'probability') }),
                p('box', 'bar', { each: 'k=0..n', x: 'k', y: bar + '/2', w: 0.72, h: bar, square: true, fill: true, tone: 'muted' }),
                p('box', 'pick', { each: 'k=from..to', x: 'k', y: bar + '/2', w: 0.72, h: bar, square: true, fill: true, tone: 'hot' }),
                ...(n <= 12 ? [p('text', 'value', { each: 'k=from..to', x: 'k', y: bar, text: '{' + bar + ':2}', side: 'above', tone: 'hot' })] : []),
                p('read', 'P', { is: P.slice(from, to + 1).reduce((a, b) => a + b, 0), text: 'P(' + String(from) + ' ≤ X ≤ ' + String(to) + ')', ask: true }), p('read', 'mean', { is: 'n*p', text: z('平均成功几次', 'mean') }),
            ];
        },
    }),
    material({
        name: 'normal', title: ['正态分布', 'Normal distribution'], course: 'probability',
        cue: /正态分布|标准差.{0,8}范围|3\s*σ|钟形曲线|标准化(?:变量|正态)|normal distribution|bell curve|z-score|empirical rule/i,
        shows: 'the bell curve with mean μ and standard deviation σ and the area between two values, which is the probability',
        inputs: { mu: num(170, -1000, 1000, ['平均 μ', 'mean μ']), sigma: num(6, 0.1, 500, ['标准差 σ', 'standard deviation σ']), from: num(164, -5000, 5000, ['从', 'from']), to: num(176, -5000, 5000, ['到', 'to']) },
        check: ({ from, to }) => (from >= to ? 'from has to be less than to' : undefined),
        parts: ({ mu, sigma }, z) => {
            const curve = 'exp(-((x-mu)/sigma)^2/2)/(sigma*sqrt(2*pi))';
            return [
                p('axes', 'plane', { x: [mu - 4 * sigma, mu + 4 * sigma], y: [0, 0.4 / sigma * 1.22], xLabel: 'x', yLabel: z('密度', 'density') }),
                p('area', 'part', { y: curve, from: 'max(from,mu-4*sigma)', to: 'min(to,mu+4*sigma)', tone: 'hot' }), p('curve', 'bell', { y: curve, thick: true }),
                p('line', 'middle', { x: 'mu', y: 0, x2: 'mu', y2: '1/(sigma*sqrt(2*pi))', dash: true, tone: 'ink' }), p('text', 'name', { x: 'mu', y: '1/(sigma*sqrt(2*pi))', text: 'μ = {mu}', side: 'above', tone: 'ink' }),
                p('read', 'P', { is: 'phi((to-mu)/sigma)-phi((from-mu)/sigma)', text: 'P({from} < X < {to})', ask: true }),
                p('read', 'z1', { is: '(from-mu)/sigma', text: z('左端离平均几个 σ', 'left end in σ') }), p('read', 'z2', { is: '(to-mu)/sigma', text: z('右端离平均几个 σ', 'right end in σ') }),
            ];
        },
    }),
    material({
        name: 'chance-tree', title: ['概率树', 'Probability tree'], course: 'probability',
        cue: /概率树|树状图|全概率|条件概率|贝叶斯公式|先验概率|后验概率|不放回|probability tree|total probability|conditional probability|bayes'? (?:theorem|rule|formula)|without replacement/i,
        shows: 'first the cases with their chances, then what happens in each. Multiply along a path, add the paths that end the same way',
        inputs: { first: { value: ['患病', '健康'], en: ['ill', 'healthy'], most: 3, is: 'the 2 or 3 first cases' }, p: { value: [0.01, 0.99], most: 3, is: 'their chances, adding up to 1' }, second: { value: ['阳性', '阴性'], en: ['positive', 'negative'], most: 2, is: 'the two outcomes' }, q: { value: [0.9, 0.05], most: 3, is: 'for each case the chance of the first outcome' } },
        end: 2,
        check: ({ first, p: P, second, q }) => (first.length !== P.length || q.length !== P.length || first.length < 2 ? 'first, p and q need the same number of entries, 2 or 3' : second.length !== 2 ? 'second needs exactly two outcomes' : [...P, ...q].some((v) => v < 0 || v > 1) || Math.abs(P.reduce((a, b) => a + b, 0) - 1) > 1e-6 ? 'chances lie between 0 and 1 and p adds up to 1' : undefined),
        parts: ({ first, p: P, second, q }, z) => {
            const rows = first.length * 2, y = (i) => (rows - 1) / 2 - i, total = P.reduce((sum, v, i) => sum + v * q[i], 0), n = (v) => '{' + String(Number(v.toPrecision(6))) + '}';
            return [
                p('dot', 'start', { x: 0, y: 0, tone: 'ink' }),
                ...first.flatMap((name, i) => {
                    const mid = (y(i * 2) + y(i * 2 + 1)) / 2;
                    return [
                        p('box', 'case' + String(i), { x: 2, y: mid * 1, text: name }), p('line', 'way' + String(i), { from: 'start', to: 'case' + String(i), text: n(P[i]) }),
                        ...[0, 1].flatMap((j) => {
                            const chance = j ? 1 - q[i] : q[i], id = String(i) + String(j);
                            return [
                                p('box', 'end' + id, { x: 4.2, y: y(i * 2 + j) * 1, text: second[j], tone: j ? 'muted' : 'hot', show: 1 }), p('line', 'way' + id, { from: 'case' + String(i), to: 'end' + id, text: n(chance), tone: j ? 'muted' : 'hot', show: 1 }),
                                p('text', 'path' + id, { x: 5.6, y: y(i * 2 + j) * 1, text: n(P[i] * chance), tone: j ? 'muted' : 'hot', show: 2 })
                            ];
                        })
                    ];
                }),
                p('read', 'total', { is: Number(total.toPrecision(8)), text: 'P(' + second[0] + ')', show: 2 }),
                ...(total > 0 ? [p('read', 'back', { is: Number((P[0] * q[0] / total).toPrecision(8)), text: 'P(' + first[0] + ' | ' + second[0] + ')', show: 2, ask: true })] : []),
            ];
        },
    }),
    material({
        name: 'data-dots', title: ['一组数的中心和散开', 'Centre and spread of data'], course: 'probability',
        cue: /中位数|众数|离散程度|(?:数据|一组数)的?(?:平均数|方差|标准差)|平均数(?:和|与|、)中位数|方差(?:和|与|、)标准差|\bmedian\b|variance and standard deviation|spread of (?:the )?data/i,
        shows: 'each number as a dot, the mean as the balance point, the median in the middle, and how far each dot is from the mean',
        inputs: { data: { value: [2, 3, 3, 4, 8], most: 20, is: 'the numbers' } }, end: 1,
        check: ({ data }) => (new Set(data).size < 2 ? 'give at least two different numbers' : undefined),
        parts: ({ data }, z) => {
            const sorted = [...data].sort((a, b) => a - b), n = sorted.length, mean = data.reduce((a, b) => a + b, 0) / n, median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
            const pile = new Map(), most = Math.max(...sorted.map((v) => sorted.filter((one) => one === v).length)), s = (sorted.at(-1) - sorted[0]) || 1;
            const m = String(Number(mean.toPrecision(8)));
            return [
                p('axes', 'plane', { x: [sorted[0] - s * 0.15, sorted.at(-1) + s * 0.15], y: [0, Math.max(3, most) + 2.6], xLabel: z('数值', 'value'), yLabel: z('有几个', 'count') }),
                p('line', 'mean', { x: m, y: 0, x2: m, y2: Math.max(3, most) + 0.6, tone: 'hot', thick: true, secret: true }), p('text', 'meanText', { x: m, y: Math.max(3, most) + 0.6, text: z('平均 ', 'mean ') + '{' + m + '}', tone: 'hot', side: 'above', secret: true }),
                p('line', 'median', { x: median, y: 0, x2: median, y2: Math.max(3, most) + 1.7, tone: 'green', dash: true }), p('text', 'medianText', { x: median, y: Math.max(3, most) + 1.7, text: z('中位数 ', 'median ') + '{' + String(median) + '}', tone: 'green', side: 'above' }),
                ...sorted.map((v, i) => { const h = (pile.get(v) ?? 0) + 1; pile.set(v, h); return p('dot', 'one' + String(i), { x: v, y: h }); }),
                p('read', 'mean', { is: m, text: z('平均数', 'mean'), ask: true }), p('read', 'sd', { is: Math.sqrt(data.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n), text: z('标准差（除以 n）', 'standard deviation (÷ n)'), show: 1 }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-chance.js.map