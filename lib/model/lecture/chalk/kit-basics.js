/** 真课里导师最常要、以前只能自己算坐标的几样：斜面上的物体、筛出来的人里有几个是真的、样本平均数离说好的数有多远、两个人相遇和追上、用多项式代替函数。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
const SLOPE = ['steady-up', 'steady-down', 'up', 'down', 'still'];
const even = (y, a, b) => { const n = 600, h = (b - a) / n; let sum = y(a) + y(b); for (let i = 1; i < n; i += 1)
    sum += y(a + i * h) * (i % 2 ? 4 : 2); return sum * h / 3; };
/** t 分布的密度系数。 */
const tHead = (df) => { let c = df % 2 ? 1 / Math.PI : 1 / (2 * Math.SQRT2); for (let k = df % 2 ? 3 : 4; k <= df; k += 2)
    c *= df % 2 ? (k - 1) / (k - 2) * Math.sqrt((k - 2) / k) : (k - 1) / (k - 2) * Math.sqrt((k - 2) / k); return c; };
/** 在 0 附近展开：第 k 次项前面的数。 */
const TERMS = {
    sin: { run: 'sin(x)', at: (k) => (k % 2 ? (k % 4 === 1 ? 1 : -1) / fact(k) : 0), word: 'sin x' }, cos: { run: 'cos(x)', at: (k) => (k % 2 ? 0 : (k % 4 ? -1 : 1) / fact(k)), word: 'cos x' },
    exp: { run: 'exp(x)', at: (k) => 1 / fact(k), word: 'e^x' }, log: { run: 'ln(1+x)', at: (k) => (k ? (k % 2 ? 1 : -1) / k : 0), word: 'ln(1+x)' }, geometric: { run: '1/(1-x)', at: () => 1, word: '1/(1−x)' },
};
function fact(k) { return k < 2 ? 1 : k * fact(k - 1); }
const polynomial = (name, n, x = 'x') => Array.from({ length: n + 1 }, (_, k) => [TERMS[name].at(k), k]).filter(([c]) => c).map(([c, k]) => `(${String(Number(c.toPrecision(12)))})*(${x})^${k}`).join('+') || '0';
const open = (name, x) => (name === 'log' ? x > -1 : name === 'geometric' ? x < 1 : true);
export const BASICS = [
    material({
        name: 'two-movers', title: ['两个人相遇和追上', 'Two movers meeting or catching up'], course: 'school math',
        cue: /相遇|相向而行|迎面|追及|追上|追赶|同向而行|行程问题|什么时候碰[上到]|catch(?:es|ing)? up|towards? each other|from opposite (?:ends|directions)|when (?:do|will) they meet/i,
        shows: 'above, both on one road at the time t; below, place against time as two lines that cross where they meet. toward: they start at the two ends. chase: the second starts at 0 and follows the first, who is gap ahead',
        inputs: {
            gap: num(180, 0, 10000, ['相距', 'distance apart'], { step: 1 }), v1: num(60, 0.1, 2000, ['先走的速度', 'speed of the first'], { step: 1 }), v2: num(90, 0.1, 2000, ['后走的速度', 'speed of the second'], { step: 1 }), late: num(0, 0, 1000, ['后走的晚多久', 'second starts later by'], { step: 0.25, opt: true }),
            motion: { value: 'toward', pick: ['toward', 'chase'] }, t: num(1, 0, 10000, ['时间', 'time'], { step: 0.1, opt: true }), names: { value: ['甲', '乙'], en: ['A', 'B'], most: 2, opt: true, is: 'the first and the second' }, length: { value: 'km', opt: true, is: 'unit of length' }, time: { value: 'h', opt: true, is: 'unit of time' },
        }, end: 1,
        check: ({ gap, v1, v2, late, motion, names }) => (names.length !== 2 ? 'names needs exactly two entries' : motion === 'chase' ? (v2 <= v1 ? 'the second has to be faster than the first to catch up' : gap === 0 && late === 0 ? 'they start together, so there is nothing to catch up' : undefined) : gap <= 0 ? 'they start at the same place' : v1 * late >= gap ? 'the first has already arrived before the second starts' : undefined),
        parts: ({ gap, v1, v2, late, motion, names, length, time }, z) => {
            const chase = motion === 'chase', meet = chase ? (gap + v2 * late) / (v2 - v1) : (gap + v2 * late) / (v1 + v2), place = (chase ? gap : 0) + v1 * meet, far = Math.max(gap, place) * 1.12, [one, two] = names;
            const first = (at) => (chase ? 'gap+' : '') + `v1*${at}`, second = (at) => (chase ? `v2*max(0,${at}-late)` : `gap-v2*max(0,${at}-late)`), now = `min(t,${meet})`;
            return [
                p('space', 'road', { x: [-far * 0.08, far * 1.08], y: [-far * 0.3, far * 0.28] }), p('axes', 'graph', { x: [0, meet * 1.3], y: [0, far * 1.1], xLabel: z('时间', 'time') + ` / ${time}`, yLabel: z('位置', 'place') + ` / ${length}` }),
                p('line', 'way', { in: 'road', x: 0, y: 0, x2: far, y2: 0, tone: 'ink', thick: true }),
                p('dot', 'a', { in: 'road', x: first(now), y: 0, tone: 'blue', text: one, side: 'above' }), p('dot', 'b', { in: 'road', x: second(now), y: 0, tone: 'hot', text: two, side: 'above' }),
                p('arrow', 'goA', { in: 'road', x: first(now), y: far * 0.2, x2: `${first(now)}+${far * 0.13}`, y2: far * 0.2, tone: 'blue', text: `{v1} ${length}/${time}` }), p('arrow', 'goB', { in: 'road', x: second(now), y: -far * 0.09, x2: `${second(now)}${chase ? '+' : '-'}${far * 0.13}`, y2: -far * 0.09, tone: 'hot', text: `{v2} ${length}/${time}` }),
                ...(gap > 0 ? [p('dim', 'apart', { in: 'road', x: 0, y: -far * 0.21, x2: gap, y2: -far * 0.21, text: `{gap} ${length}`, tone: 'ink' })] : []),
                p('curve', 'la', { in: 'graph', y: first('x'), from: 0, to: meet, tone: 'blue', thick: true }), p('curve', 'lb', { in: 'graph', y: second('x'), from: 0, to: meet, tone: 'hot', thick: true }),
                p('dot', 'ga', { in: 'graph', x: now, y: first(now), tone: 'blue', hollow: true, move: ['t'] }), p('dot', 'gb', { in: 'graph', x: now, y: second(now), tone: 'hot', hollow: true }),
                p('line', 'when', { in: 'graph', x: meet, y: 0, x2: meet, y2: place, dash: true, tone: 'green', show: 1 }), p('dot', 'meet', { in: 'graph', x: meet, y: place, tone: 'green', text: z('碰上', 'here'), side: 'right', show: 1 }),
                p('dot', 'spot', { in: 'road', x: place, y: 0, tone: 'green', hollow: true, show: 1 }),
                p('read', 'time', { is: Number(meet.toPrecision(8)), text: z(`${one}出发多久以后${chase ? '被追上' : '相遇'}`, `time after ${one} starts`), unit: time, show: 1, ask: true }), p('read', 'place', { is: Number(place.toPrecision(8)), text: z(chase ? `离${two}出发的地方` : `离${one}出发的地方`, `from the start of ${chase ? two : one}`), unit: length, show: 1 }),
            ];
        },
    }),
    material({
        name: 'taylor', title: ['用多项式代替函数', 'A polynomial in place of a function'], course: 'calculus',
        cue: /泰勒|麦克劳林|(?:sin|cos|ln|e\^?x?)[^。]{0,24}(?:代替|近似|展开)|多项式(?:代替|逼近|近似)|高阶无穷小|taylor|maclaurin|series expansion|polynomial approximation/i,
        shows: 'a function and the polynomial of degree n that stands in for it near 0, with the lower degrees faint behind, then the gap between the two at one x',
        inputs: { f: { value: 'sin', pick: Object.keys(TERMS) }, n: num(3, 0, 9, ['到几次', 'degree n'], { step: 1 }), x: num(1, -6, 6, ['x', 'x'], { step: 0.1 }) }, end: 1,
        check: ({ f, x }) => (open(f, x) ? undefined : f === 'log' ? 'ln(1+x) needs x above -1' : 'x has to stay below 1 here'),
        parts: ({ f, n, x }, z) => {
            const { run, word, at } = TERMS[f], wide = Math.max(f === 'log' || f === 'geometric' ? 1.6 : 3.4, Math.abs(x) * 1.25), left = f === 'log' ? -0.96 : -wide, right = f === 'geometric' ? 0.93 : wide, value = (one) => ({ sin: Math.sin(one), cos: Math.cos(one), exp: Math.exp(one), log: Math.log(1 + one), geometric: 1 / (1 - one) })[f];
            const P = (one) => Array.from({ length: n + 1 }, (_, k) => at(k) * one ** k).reduce((a, b) => a + b, 0), high = f === 'sin' || f === 'cos' ? Math.max(2.4, Math.abs(P(x)) * 1.2) : Math.max(3, value(x) * 1.25, Math.abs(P(x)) * 1.25), low = f === 'sin' || f === 'cos' ? -high : Math.min(-1, value(x) * 1.25, P(x) * 1.25);
            const lower = Array.from({ length: n }, (_, k) => k).filter((k) => at(k) && Array.from({ length: n - k }, (_, j) => at(k + 1 + j)).some(Boolean)).slice(-2);
            return [
                p('axes', 'plane', { x: [left, right], y: [low, high], xLabel: 'x', yLabel: 'y' }),
                ...lower.map((k) => p('curve', `p${k}`, { y: polynomial(f, k), tone: 'muted', dash: true })),
                p('curve', 'real', { y: run, thick: true }), p('curve', 'poly', { y: polynomial(f, n), tone: 'hot', thick: true }),
                p('line', 'miss', { x, y: run, x2: x, y2: polynomial(f, n), tone: 'violet', thick: true, show: 1 }), p('dot', 'on', { x, y: run, show: 1 }), p('dot', 'off', { x, y: polynomial(f, n), tone: 'hot', show: 1 }),
                p('read', 'real', { is: run, text: word + z('（蓝）', ' (blue)'), show: 1 }), p('read', 'poly', { is: polynomial(f, n), text: z(`到 ${n} 次的多项式（橙）`, `polynomial of degree ${n} (orange)`), show: 1 }), p('read', 'miss', { is: `abs(${run}-(${polynomial(f, n)}))`, text: z('两条差多少', 'gap between them'), show: 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'on-slope', title: ['斜面上的物体', 'A body on a slope'], course: 'mechanics',
        cue: /斜面|斜坡|坡面|倾角|inclined? plane|on an? (?:incline|slope|ramp)|up (?:the|a) (?:incline|slope|ramp)/i,
        shows: 'a body on a slope, its weight split along and into the slope, then normal force and friction. steady-up and steady-down work out the pull (up the slope) for constant speed; up, down and still take a pull',
        inputs: {
            m: num(5, 0.1, 5000, ['质量 m', 'mass m'], { step: 0.5, unit: 'kg' }), angle: num(30, 1, 75, ['倾角 θ', 'angle θ'], { step: 1, unit: '°' }), mu: num(0.2, 0, 2, ['摩擦系数 μ', 'friction μ'], { step: 0.05 }),
            motion: { value: 'steady-up', pick: SLOPE }, pull: num(0, 0, 1e5, ['拉力 T', 'pull T'], { step: 1, unit: 'N', opt: true, is: 'not for steady-up or steady-down' }), g: num(9.8, 1, 30, ['重力加速度 g', 'g'], { step: 0.1, unit: 'm/s²', opt: true }),
        }, end: 3,
        check: ({ m, angle, mu, pull, motion, g }) => {
            const along = m * g * Math.sin(angle * Math.PI / 180), rub = mu * m * g * Math.cos(angle * Math.PI / 180);
            if (motion.startsWith('steady') && pull > 0)
                return 'the pull is what steady-up and steady-down work out, so leave pull out';
            if (motion === 'steady-down' && along < rub)
                return 'friction alone already stops it, so no pull up the slope keeps it sliding down at a constant speed';
            if (motion === 'still' && Math.abs(along - pull) > rub * (1 + 1e-9))
                return 'static friction cannot hold it with these values, so it does not stay still';
            return undefined;
        },
        parts: ({ m, angle, mu, pull, motion, g }, z) => {
            const along = m * g * Math.sin(angle * Math.PI / 180), rub = mu * m * g * Math.cos(angle * Math.PI / 180), steady = motion.startsWith('steady');
            // 摩擦朝哪边：滑动时和滑的方向相反，不动时看谁的劲大
            const down = motion === 'still' ? pull > along : motion.endsWith('up'), quiet = motion === 'still' ? Math.abs(pull - along) < 1e-9 : rub < 1e-9;
            const T = motion === 'steady-up' ? 'm*g*sind(angle)+mu*m*g*cosd(angle)' : motion === 'steady-down' ? 'm*g*sind(angle)-mu*m*g*cosd(angle)' : 'pull';
            const f = motion === 'still' ? 'abs(pull-m*g*sind(angle))' : 'mu*m*g*cosd(angle)', way = down ? '-1' : '1';
            /** 沿坡走 s、离坡面 h 的那一点。 */
            const at = (s, h) => ['(' + s + ')*cosd(angle)-(' + h + ')*sind(angle)', '(' + s + ')*sind(angle)+(' + h + ')*cosd(angle)'];
            const corner = (s, h) => at(s, h).join(','), [cx, cy] = at('4', '0.5'), [tx, ty] = at('4.65', '0.5'), [fx, fy] = at(down ? '3.35' : '4.65', '0.06');
            return [
                p('space', 'sheet', { x: [-1.4, Math.max(7.4 * Math.cos(angle * Math.PI / 180), 5) + 1.2], y: [-1.9, 7.4 * Math.sin(angle * Math.PI / 180) + 1.9] }),
                p('poly', 'hill', { points: ['0,0', '7.4*cosd(angle),0', '7.4*cosd(angle),7.4*sind(angle)'], tone: 'ink', fill: true }),
                p('arc', 'turn', { x: 0, y: 0, r: 1.1, from: 0, to: 'angle', tone: 'green' }), p('text', 'theta', { x: '1.75*cosd(angle/2)', y: '1.75*sind(angle/2)', text: '{angle}°', tone: 'green' }),
                p('poly', 'body', { points: [corner('3.35', '0'), corner('4.65', '0'), corner('4.65', '1'), corner('3.35', '1')], tone: 'blue', fill: true }),
                p('force', 'G', { x: cx, y: cy, size: 'm*g', angle: -90, text: 'G = {m*g} N', tone: 'ink' }),
                ...(steady || pull > 0 ? [p('force', 'T', { x: tx, y: ty, size: T, angle: 'angle', text: steady ? 'T = {' + T + '} N' : 'T = {pull} N', tone: 'hot' })] : []),
                p('force', 'along', { x: cx, y: cy, size: 'm*g*sind(angle)', angle: 'angle+180', text: 'G_1 = {m*g*sind(angle)} N', tone: 'violet', dash: true, show: 1 }),
                p('force', 'into', { x: cx, y: cy, size: 'm*g*cosd(angle)', angle: 'angle-90', text: 'G_2 = {m*g*cosd(angle)} N', tone: 'violet', dash: true, show: 1 }),
                p('force', 'N', { x: cx, y: cy, size: 'm*g*cosd(angle)', angle: 'angle+90', text: 'N = {m*g*cosd(angle)} N', tone: 'green', show: 2 }),
                ...(quiet ? [] : [p('force', 'f', { x: fx, y: fy, size: f, angle: down ? 'angle+180' : 'angle', text: 'f = {' + f + '} N', tone: 'hot', show: 2 })]),
                p('read', 'along', { is: 'm*g*sind(angle)', text: z('重力沿坡的一份 G_1', 'weight along the slope G_1'), unit: 'N', show: 1 }), p('read', 'into', { is: 'm*g*cosd(angle)', text: z('压向坡面的一份 G_2', 'weight into the slope G_2'), unit: 'N', show: 1 }),
                ...(quiet ? [] : [p('read', 'f', { is: f, text: z('摩擦力 f', 'friction f'), unit: 'N', show: 2 })]),
                ...(steady ? [p('read', 'T', { is: T, text: z('拉力 T', 'pull T'), unit: 'N', show: 3, ask: true })]
                    : motion === 'still' ? [] : [p('read', 'a', { is: '(pull-m*g*sind(angle)+(' + way + ')*' + f + ')/m', text: z('加速度（沿坡向上为正）', 'acceleration (up the slope +)'), unit: 'm/s²', show: 3, ask: true })]),
            ];
        },
    }),
    material({
        name: 'flagged-share', title: ['筛出来的人里，真的占多少', 'How many of the flagged are real'], course: 'probability',
        cue: /阳性|误报|假阳|患病率|贝叶斯|后验概率|垃圾邮件.{0,12}(?:概率|判)|false (?:positive|alarm)|positive predictive|base rate|bayes/i,
        shows: 'everybody as one bar, real cases and the rest, then everyone who gets flagged, then only the flagged at full width: the share of real cases there is the chance asked for',
        inputs: {
            n: num(10000, 10, 1e7, ['一共多少人', 'people in all'], { step: 1000, opt: true }), rate: num(0.01, 0.0001, 0.9, ['真有的比例', 'share of real cases'], { step: 0.001 }), hit: num(0.9, 0, 1, ['真的查得出', 'real ones flagged'], { step: 0.01 }), slip: num(0.05, 0, 1, ['没有的误报', 'others flagged'], { step: 0.01 }),
            names: { value: ['有病', '没病'], en: ['ill', 'healthy'], most: 2, opt: true, is: 'the real cases and the rest' }, flag: { value: '阳性', en: 'positive', opt: true, is: 'what being flagged is called' },
        }, end: 2,
        check: ({ names, rate, hit, slip }) => (names.length !== 2 ? 'names needs exactly two entries' : rate * hit + (1 - rate) * slip <= 0 ? 'with these values nobody is flagged' : undefined),
        parts: ({ rate, hit, slip, names, flag }, z) => {
            const [real, rest] = names, all = 'rate*hit+(1-rate)*slip';
            // 人数照算出来的写：嘴上说 7.6，图上就不能写 8
            const bar = (id, from, w, y, tone, more = {}) => p('box', id, { x: '10*(' + from + ')+5*(' + w + ')', y, w: 'max(0.04,10*(' + w + '))', h: 0.8, square: true, fill: true, tone, ...more });
            return [
                p('space', 'sheet', { x: [-0.2, 10.2], y: [-5.05, 1.5] }),
                p('text', 'all', { x: 5, y: 1.15, text: z('一共 {n} 人', '{n} people in all'), tone: 'ink' }),
                bar('real', '0', 'rate', 0.3, 'hot'), bar('rest', 'rate', '1-rate', 0.3, 'blue'),
                p('text', 'realN', { x: 0, y: -0.42, text: real + ' {round(100*n*rate)/100}', tone: 'hot', side: 'right' }), p('text', 'restN', { x: 6, y: -0.42, text: rest + ' {round(100*n*(1-rate))/100}', tone: 'blue' }),
                // 查出来的那些还照原来的比例画，看得出在一共的人里只有一小条
                bar('hits', '0', 'rate*hit', -1.5, 'hot', { show: 1 }), bar('slips', 'rate', '(1-rate)*slip', -1.5, 'blue', { show: 1 }),
                p('text', 'flagN', { x: '10*(rate+(1-rate)*slip)', y: -1.5, side: 'right', text: flag + z('：', ': ') + real + ' {round(100*n*rate*hit)/100}' + z('，', ', ') + rest + ' {round(100*n*(1-rate)*slip)/100}', tone: 'ink', show: 1 }),
                p('line', 'zoomL', { x: 0, y: -1.95, x2: 0, y2: -3.2, dash: true, tone: 'muted', show: 2 }), p('line', 'zoomR', { x: '10*(rate+(1-rate)*slip)', y: -1.95, x2: 10, y2: -3.2, dash: true, tone: 'muted', show: 2 }),
                p('text', 'only', { x: 0.1, y: -2.9, side: 'right', text: z('只看' + flag + '的这些人', 'only those ' + flag), tone: 'ink', show: 2 }),
                p('box', 'trueShare', { x: '5*rate*hit/(' + all + ')', y: -3.75, w: 'max(0.04,10*rate*hit/(' + all + '))', h: 0.9, square: true, fill: true, tone: 'hot', show: 2 }),
                p('box', 'falseShare', { x: '5+5*rate*hit/(' + all + ')', y: -3.75, w: 'max(0.04,10-10*rate*hit/(' + all + '))', h: 0.9, square: true, fill: true, tone: 'blue', show: 2 }),
                p('text', 'trueN', { x: 0, y: -4.6, side: 'right', text: real + ' {round(100*n*rate*hit)/100}', tone: 'hot', show: 2 }),
                p('text', 'falseN', { x: 10, y: -4.6, side: 'left', text: rest + ' {round(100*n*(1-rate)*slip)/100}', tone: 'blue', show: 2 }),
                p('read', 'flagged', { is: 'round(100*n*(' + all + '))/100', text: flag + z('一共', ' in all'), show: 1 }),
                p('read', 'share', { is: 'rate*hit/(' + all + ')', text: 'P(' + real + ' | ' + flag + ')', show: 2, ask: true }),
            ];
        },
    }),
    material({
        name: 'sample-vs-claim', title: ['样本平均数离说好的数有多远', 'A sample mean against a claim'], course: 'probability',
        cue: /假设检验|显著性|抽(?:了|取|查|检)[^。]{0,24}平均[^。]{0,24}标准差|[pP]\s*值|t\s*检验|z\s*检验|标准误|原假设|抽样分布|hypothesis test|p-value|t-test|z-test|standard error|null hypothesis|sampling distribution/i,
        shows: 'where sample means of this size would fall if the claim were true, then the mean that was found, then the tail beyond it, whose area is the p-value',
        inputs: {
            claim: num(500, -1e6, 1e6, ['说好的平均', 'claimed mean']), mean: num(497.6, -1e6, 1e6, ['样本平均', 'sample mean']), sd: num(6, 1e-4, 1e6, ['标准差', 'standard deviation']), n: num(36, 2, 2000, ['样本个数 n', 'sample size n'], { step: 1 }),
            side: { value: 'less', pick: ['less', 'greater', 'both'] }, law: { value: 't', opt: true, pick: ['t', 'z'] },
        }, end: 2,
        check: ({ claim, mean, sd, n }) => (Math.abs(mean - claim) / (sd / Math.sqrt(n)) > 12 ? 'the sample mean lies more than 12 standard errors away, far outside any picture' : undefined),
        parts: ({ claim, mean, sd, n, side, law }, z) => {
            const se = sd / Math.sqrt(n), stat = (mean - claim) / se, df = Math.round(n) - 1, reach = Math.max(4, Math.abs(stat) * 1.25), useT = law === 't' && df <= 300;
            const head = useT ? tHead(df) : 1 / Math.sqrt(2 * Math.PI), dense = (x) => (useT ? head * (1 + x * x / df) ** (-(df + 1) / 2) : head * Math.exp(-x * x / 2));
            const S = 'sd/sqrt(n)', curve = useT ? String(head) + '*(1+((x-claim)/(' + S + '))^2/' + String(df) + ')^(-' + String((df + 1) / 2) + ')/(' + S + ')' : 'exp(-((x-claim)/(' + S + '))^2/2)/(sqrt(2*pi)*' + S + ')';
            const inner = even(dense, 0, Math.abs(stat)), tail = side === 'both' ? 1 - 2 * inner : (side === 'less') === (stat < 0) ? 0.5 - inner : 0.5 + inner;
            const [left, right] = [claim - reach * se, claim + reach * se], far = 'abs(mean-claim)';
            return [
                p('axes', 'plane', { x: [left, right], y: [0, head / se * 1.28], xLabel: z('样本平均数', 'sample mean'), yLabel: z('密度', 'density') }),
                ...(side !== 'greater' ? [p('area', 'low', { y: curve, from: left, to: side === 'both' ? 'claim-' + far : 'mean', tone: 'hot', show: 2 })] : []),
                ...(side !== 'less' ? [p('area', 'high', { y: curve, from: side === 'both' ? 'claim+' + far : 'mean', to: right, tone: 'hot', show: 2 })] : []),
                p('curve', 'bell', { y: curve, thick: true }),
                p('line', 'centre', { x: 'claim', y: 0, x2: 'claim', y2: String(head) + '/(' + S + ')', dash: true, tone: 'ink' }), p('text', 'claimed', { x: 'claim', y: String(head) + '/(' + S + ')', side: 'above', text: z('说好的 {claim}', 'claimed {claim}'), tone: 'ink' }),
                p('line', 'found', { x: 'mean', y: 0, x2: 'mean', y2: String(0.5 * head) + '/(' + S + ')', tone: 'hot', thick: true, show: 1 }), p('text', 'foundN', { x: 'mean', y: String(0.5 * head) + '/(' + S + ')', side: 'above', text: z('抽到的 {mean}', 'found {mean}'), tone: 'hot', show: 1 }),
                p('read', 'se', { is: S, text: z('标准误', 'standard error') }), p('read', 'stat', { is: '(mean-claim)/(' + S + ')', text: useT ? 't' : 'z', show: 1 }),
                p('read', 'p', { is: Number(Math.max(0, tail).toPrecision(4)), text: z('p 值', 'p-value'), show: 2, ask: true }),
            ];
        },
    }),
];
//# sourceMappingURL=kit-basics.js.map