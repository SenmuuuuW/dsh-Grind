/** 中学数学的素材。 */
import { num, p, roomy } from './kit-parts.js';
import { material } from './kit-types.js';
export const MATH = [
    material({
        name: 'complete-square', title: ['把方程拼成正方形', 'Completing the square'], course: 'school math',
        cue: /配方|完全平方|一元二次方程|求根公式|complet\w+ the square|quadratic (?:equation|formula)|x\^\{?2\}?\s*[+-]\s*\d*\.?\d*\s*x/i,
        shows: 'x² + bx = c as areas: the bx strip is cut in half and moved, the missing corner is (b/2)², and the side of the full square gives x',
        inputs: { b: num(2, 0.5, 12, ['b', 'b'], { step: 0.5 }), c: num(8, 0.5, 100, ['c', 'c'], { step: 0.5 }) }, end: 3,
        note: ({ b, c }, z) => { const r = Math.sqrt(c + b * b / 4); return z('边长画不出负数，另一个解是 ', 'A length cannot be negative. The other root is ') + String(Number((-r - b / 2).toFixed(3))); },
        parts: ({ b }, z) => {
            const [whole, half] = [b === 1 ? 'x' : '{b}x', b === 2 ? 'x' : '{b/2}x'];
            return [
                p('let', 'r', { is: 'sqrt(c+b^2/4)-b/2' }),
                p('box', 'square', { x: 'r/2', y: '-r/2', w: 'r', h: 'r', square: true, fill: true, text: 'x^2' }),
                p('box', 'strip', { x: 'r+b/2', y: '-r/2', w: 'b', h: 'r', square: true, tone: 'violet', fill: true, text: whole, hide: 1 }),
                p('box', 'right', { x: 'r+b/4', y: '-r/2', w: 'b/2', h: 'r', square: true, tone: 'violet', fill: true, text: half, show: 1 }),
                p('box', 'below', { x: 'r/2', y: '-r-b/4', w: 'r', h: 'b/2', square: true, tone: 'violet', fill: true, text: half, show: 1 }),
                p('box', 'gap', { x: 'r+b/4', y: '-r-b/4', w: 'b/2', h: 'b/2', square: true, tone: 'hot', dash: true, text: '?', show: 1, hide: 2 }),
                p('box', 'corner', { x: 'r+b/4', y: '-r-b/4', w: 'b/2', h: 'b/2', square: true, tone: 'hot', fill: true, text: '{b^2/4}', show: 2 }),
                p('dim', 'sideX', { x: 0, y: 0.35, x2: 'r', y2: 0.35, text: 'x', tone: 'ink', hide: 3 }),
                p('dim', 'sideB', { x: 'r', y: 0.35, x2: 'r+b', y2: 0.35, text: '{b}', tone: 'ink', hide: 1 }),
                p('dim', 'half', { x: 'r', y: 0.35, x2: 'r+b/2', y2: 0.35, text: '{b/2}', tone: 'ink', show: 1, hide: 3 }),
                p('dim', 'whole', { x: 0, y: 0.35, x2: 'r+b/2', y2: 0.35, text: 'x + {b/2} = {r+b/2}', tone: 'green', show: 3 }),
                p('read', 'before', { is: 'c', text: z('两块的面积', 'the two pieces') }),
                p('read', 'full', { is: 'c+b^2/4', text: z('补上一角以后', 'with the corner'), show: 2 }),
                p('read', 'root', { is: 'r', text: 'x', show: 3, ask: true }),
            ];
        },
    }),
    material({
        name: 'parabola', title: ['抛物线和它的解', 'Parabola and its roots'], course: 'school math',
        cue: /抛物线|二次函数|一元二次方程|判别式|开口方向|parabola|quadratic (?:function|equation|formula)|discriminant/i,
        shows: 'y = ax² + bx + c. Where it meets the x-axis are the roots of ax² + bx + c = 0. Drag c on the y-axis, slide a to 0 and it turns into a line',
        inputs: { a: num(1, -3, 3, ['a', 'a'], { step: 0.1 }), b: num(2, -10, 10, ['b', 'b'], { step: 0.5 }), c: num(-8, -20, 20, ['c', 'c'], { step: 0.5 }), mark: { value: 'roots', opt: true, pick: ['roots', 'vertex', 'both', 'none'] } },
        parts: ({ a, b, c, mark }, z) => {
            const D = b * b - 4 * a * c, flat = Math.abs(a) < 1e-9, roots = flat ? (Math.abs(b) < 1e-9 ? 0 : 1) : Math.abs(D) < 1e-9 ? 1 : D > 0 ? 2 : 0;
            const mid = flat ? 0 : -b / (2 * a), far = roots === 0 ? Math.abs(mid) + 3 : flat ? Math.abs(c / b) + 1 : Math.abs(mid) + Math.sqrt(Math.max(0, D)) / Math.abs(2 * a) + 1;
            const X = roomy(Math.min(100, Math.max(4, far))), ys = [0, c, ...(flat ? [] : [c - b * b / (4 * a)])], tall = Math.max(4, Math.max(...ys) - Math.min(...ys));
            // 开口那一头多留一截，两条臂才看得出是往上还是往下
            const low = -roomy(Math.min(1e5, -Math.min(...ys) + tall * (a < 0 ? 0.6 : 0.2))), high = roomy(Math.min(1e5, Math.max(...ys) + tall * (a < 0 ? 0.2 : 0.6)));
            const seen = mark === 'roots' || mark === 'both';
            return [
                p('axes', 'plane', { x: [-X, X], y: [low, high], xLabel: 'x', yLabel: 'y' }),
                p('curve', 'graph', { y: 'a*x^2+b*x+c', thick: true }),
                ...(flat ? [] : [p('let', 'half', { is: 'sqrt(max(0,b^2-4*a*c))/(2*abs(a))' })]),
                ...(roots === 2 ? [p('let', 'x1', { is: '-b/(2*a)-half' }), p('let', 'x2', { is: '-b/(2*a)+half' })] : roots === 1 ? [p('let', 'x1', { is: flat ? '-c/b' : '-b/(2*a)' })] : []),
                ...(seen && roots > 0 ? [p('dot', 'root1', { x: 'x1', y: 0, text: 'x = {x1}', tone: 'hot', secret: true })] : []),
                ...(seen && roots > 1 ? [p('dot', 'root2', { x: 'x2', y: 0, text: 'x = {x2}', tone: 'hot', secret: true })] : []),
                ...(!flat && mark !== 'roots' && mark !== 'none' ? [p('line', 'axis', { x: '-b/(2*a)', y: low, x2: '-b/(2*a)', y2: high, dash: true, tone: 'muted' }), p('dot', 'vertex', { x: '-b/(2*a)', y: 'c-b^2/(4*a)', text: '({-b/(2*a)}, {c-b^2/(4*a)})', tone: 'green', secret: true })] : []),
                p('dot', 'cut', { x: 0, y: 'c', text: 'c = {c}', tone: 'ink', hollow: true, move: ['c'] }),
                ...(roots === 0 ? [p('read', 'count', { is: 0, text: z('和横轴的交点个数', 'crossings with the x-axis') })] : [p('read', 'first', { is: 'x1', text: roots === 2 ? 'x_1' : 'x', ask: true }), ...(roots === 2 ? [p('read', 'second', { is: 'x2', text: 'x_2' })] : [])]),
                ...(flat ? [] : [p('read', 'delta', { is: 'b^2-4*a*c', text: 'b^2 − 4ac' })]),
            ];
        },
    }),
    material({
        name: 'line-graph', title: ['一次函数的图象', 'Straight-line graph'], course: 'school math',
        cue: /一次函数|正比例函数|直线的(?:斜率|截距|方程)|斜率.{0,4}截距|线性函数|linear function|slope.{0,8}intercept|y-intercept/i,
        shows: 'y = kx + b with its intercept and the slope triangle: one step right, k steps up',
        inputs: { k: num(2, -6, 6, ['斜率 k', 'slope k'], { step: 0.5 }), b: num(1, -8, 8, ['截距 b', 'intercept b'], { step: 0.5 }) },
        parts: ({ k, b }, z) => {
            const Y = roomy(Math.max(4, Math.abs(b) + Math.abs(k) * 2));
            return [
                p('axes', 'plane', { x: [-4, 4], y: [-Y, Y], xLabel: 'x', yLabel: 'y' }),
                p('curve', 'graph', { y: 'k*x+b', thick: true }),
                ...(k === 0 ? [] : [p('line', 'run', { x: 0, y: 'b', x2: 1, y2: 'b', text: '1', tone: 'hot' }), p('line', 'rise', { x: 1, y: 'b', x2: 1, y2: 'k+b', text: 'k = {k}', tone: 'hot' })]),
                p('dot', 'cut', { x: 0, y: 'b', text: 'b = {b}', tone: 'ink', hollow: true, move: ['b'] }),
                ...(k === 0 ? [] : [p('read', 'zero', { is: '-b/k', text: z('和横轴交在 x', 'meets the x-axis at x'), ask: true })]),
            ];
        },
    }),
    material({
        name: 'two-lines', title: ['两条直线的交点', 'Where two lines meet'], course: 'school math',
        cue: /二元一次方程组|两条直线|方程组的解|联立.{0,6}(?:方程|直线)|供需均衡|simultaneous equations|system of (?:two )?(?:linear )?equations|two lines/i,
        shows: 'y = k1·x + b1 and y = k2·x + b2: the solution of the two equations is the point on both lines. Equal slopes never meet',
        inputs: { k1: num(1, -6, 6, ['k₁', 'k₁'], { step: 0.5 }), b1: num(1, -10, 10, ['b₁', 'b₁'], { step: 0.5 }), k2: num(-1, -6, 6, ['k₂', 'k₂'], { step: 0.5 }), b2: num(5, -10, 10, ['b₂', 'b₂'], { step: 0.5 }) },
        note: ({ k1, k2, b1, b2 }, z) => (k1 === k2 ? (b1 === b2 ? z('两条线重合，有无数个解', 'The lines coincide: every point is a solution') : z('斜率一样，永远不相交，没有解', 'Same slope, so they never meet: no solution')) : undefined),
        parts: ({ k1, b1, k2, b2 }) => {
            const met = k1 !== k2, x = met ? (b2 - b1) / (k1 - k2) : 0, X = roomy(Math.max(4, Math.min(100, Math.abs(x) * 1.3))), Y = roomy(Math.max(4, Math.abs(b1) * 1.2, Math.abs(b2) * 1.2, Math.abs(k1 * x + b1) * 1.2));
            return [
                p('axes', 'plane', { x: [-X, X], y: [-Y, Y], xLabel: 'x', yLabel: 'y' }),
                p('curve', 'first', { y: 'k1*x+b1' }), p('curve', 'second', { y: 'k2*x+b2', tone: 'violet' }),
                p('dot', 'cut1', { x: 0, y: 'b1', hollow: true, move: ['b1'] }), p('dot', 'cut2', { x: 0, y: 'b2', hollow: true, tone: 'violet', move: ['b2'] }),
                ...(met ? [p('let', 'xm', { is: '(b2-b1)/(k1-k2)' }), p('let', 'ym', { is: 'k1*xm+b1' }), p('line', 'down', { x: 'xm', y: 'ym', x2: 'xm', y2: 0, dash: true, tone: 'hot', secret: true }), p('line', 'over', { x: 'xm', y: 'ym', x2: 0, y2: 'ym', dash: true, tone: 'hot', secret: true }),
                    p('dot', 'meet', { x: 'xm', y: 'ym', text: '({xm}, {ym})', tone: 'hot', secret: true }), p('read', 'x', { is: 'xm', text: 'x', ask: true }), p('read', 'y', { is: 'ym', text: 'y' })] : []),
            ];
        },
    }),
    material({
        name: 'inverse-graph', title: ['反比例函数', 'Inverse proportion'], course: 'school math',
        cue: /反比例|双曲线\s*y|inverse(?:ly)? proportion|y\s*=\s*\\?d?frac\{?k|reciprocal function/i,
        shows: 'y = k/x. The rectangle under any point of the curve keeps the same area |k|: drag the point',
        inputs: { k: num(6, -12, 12, ['k', 'k'], { step: 1 }), x: num(2, 0.5, 8, ['点的横坐标 x', 'x of the point'], { step: 0.5, opt: true }) },
        check: ({ k }) => (k === 0 ? 'k cannot be 0' : undefined),
        parts: ({ k }, z) => [
            p('axes', 'plane', { x: [-9, 9], y: [-roomy(Math.abs(k) * 1.2), roomy(Math.abs(k) * 1.2)], xLabel: 'x', yLabel: 'y' }),
            p('poly', 'patch', { points: ['0,0', 'x,0', 'x,k/x', '0,k/x'], fill: true, tone: 'hot' }),
            p('curve', 'right', { y: 'k/x', from: 0.05, to: 9 }), p('curve', 'left', { y: 'k/x', from: -9, to: -0.05 }),
            p('dot', 'point', { x: 'x', y: 'k/x', text: '({x}, {k/x})', tone: 'hot', hollow: true, move: ['x'] }),
            p('read', 'area', { is: 'abs(k)', text: z('方块的面积', 'area of the rectangle'), ask: true }),
        ],
    }),
    material({
        name: 'line-circle', title: ['直线和圆', 'Line and circle'], course: 'school math',
        cue: /直线(?:和|与)圆|圆(?:和|与)直线|相切|相离|弦心距|垂径|弦长|切线长|line and (?:a )?circle|tangent to (?:a|the) circle|chord/i,
        shows: 'a circle of radius r and a line at distance d from its centre: two, one or no common points, and the half chord √(r² − d²)',
        inputs: { r: num(5, 1, 20, ['半径 r', 'radius r'], { step: 0.5 }), d: num(3, 0, 25, ['圆心到直线的距离 d', 'distance d'], { step: 0.5 }) },
        parts: ({ r, d }, z) => [
            p('space', 'sheet', { x: ['-r*1.7', 'r*1.7'], y: ['-r*1.15', 'max(r,d)*1.15'] }),
            p('circle', 'ring', { x: 0, y: 0, r: 'r' }),
            p('line', 'line', { x: '-r*1.6', y: 'd', x2: 'r*1.6', y2: 'd', tone: 'ink' }),
            p('dot', 'centre', { x: 0, y: 0, text: 'O', tone: 'ink', side: 'below' }),
            p('line', 'gap', { x: 0, y: 0, x2: 0, y2: 'd', text: 'd = {d}', tone: 'hot' }),
            ...(d < r ? [p('let', 'half', { is: 'sqrt(max(0,r^2-d^2))' }), p('line', 'radius', { x: 0, y: 0, x2: 'half', y2: 'd', text: 'r = {r}' }), p('line', 'chord', { x: 0, y: 'd', x2: 'half', y2: 'd', text: '{half}', tone: 'green', thick: true, secret: true }), p('dot', 'a', { x: '-half', y: 'd', secret: true }), p('dot', 'b', { x: 'half', y: 'd', secret: true })]
                : [p('line', 'radius', { x: 0, y: 0, x2: 'r*0.8', y2: '-r*0.6', text: 'r = {r}' })]),
            p('dot', 'foot', { x: 0, y: 'd', hollow: true, tone: 'hot', move: ['d'] }),
            p('read', 'count', { is: 'if(d<r,2,if(d==r,1,0))', text: z('公共点个数', 'common points'), ask: true }),
            ...(d < r ? [p('read', 'chord', { is: '2*half', text: z('弦长', 'chord') })] : []),
        ],
    }),
    material({
        name: 'triangle', title: ['三角形的几条线', 'Lines in a triangle'], course: 'school math',
        cue: /中线|角平分线|中垂线|垂直平分线|三角形的高|三角形的?重心|垂心|内心|外心|内切圆|外接圆|中位线|medians? of a triangle|altitude of|angle bisector|perpendicular bisector|incircle|circumcircle|centroid|orthocent|midline|midsegment/i,
        shows: 'triangle ABC with A at 0, B at the end of the base and C draggable, and its three medians, altitudes, bisectors with the incircle, perpendicular bisectors with the circumcircle, or a midline',
        inputs: { base: num(6, 2, 12, ['底边 AB', 'base AB'], { step: 0.5 }), x: num(2, -4, 14, ['C 的横坐标', 'x of C'], { step: 0.25 }), y: num(4, 1, 10, ['C 的高', 'height of C'], { step: 0.25 }), lines: { value: 'medians', opt: true, pick: ['medians', 'altitudes', 'bisectors', 'perpendiculars', 'midline', 'none'] } },
        parts: ({ lines }, z) => {
            const own = { medians: 'G', altitudes: 'H', bisectors: 'I', perpendiculars: 'O' }[lines];
            const spoke = (id, x, y, x2, y2) => p('line', id, { x, y, x2, y2, tone: 'hot' });
            return [
                p('let', 'sa', { is: 'hypot(x-base,y)' }), p('let', 'sb', { is: 'hypot(x,y)' }), p('let', 'sum', { is: 'sa+sb+base' }),
                p('poly', 'body', { points: ['0,0', 'base,0', 'x,y'], fill: true }),
                p('text', 'A', { x: 0, y: 0, text: 'A', side: 'left', tone: 'ink' }), p('text', 'B', { x: 'base', y: 0, text: 'B', side: 'right', tone: 'ink' }),
                ...(lines === 'medians' ? [p('let', 'px', { is: '(base+x)/3' }), p('let', 'py', { is: 'y/3' }), spoke('ma', '0', '0', '(base+x)/2', 'y/2'), spoke('mb', 'base', '0', 'x/2', 'y/2'), spoke('mc', 'x', 'y', 'base/2', '0')] : []),
                ...(lines === 'altitudes' ? [p('let', 'px', { is: 'x' }), p('let', 'py', { is: 'x*(base-x)/y' }), p('let', 'ta', { is: 'base*(base-x)/sa^2' }), p('let', 'tb', { is: 'base*x/sb^2' }), p('line', 'on1', { x: '0', y: '0', x2: 'px', y2: 'py', dash: true, tone: 'hot' }), p('line', 'on2', { x: 'base', y: '0', x2: 'px', y2: 'py', dash: true, tone: 'hot' }), p('line', 'on3', { x: 'x', y: '0', x2: 'px', y2: 'py', dash: true, tone: 'hot' }), spoke('ha', '0', '0', 'base+(x-base)*ta', 'y*ta'), spoke('hb', 'base', '0', 'x*tb', 'y*tb'), spoke('hc', 'x', 'y', 'x', '0')] : []),
                ...(lines === 'bisectors' ? [p('let', 'px', { is: '(sb*base+base*x)/sum' }), p('let', 'py', { is: 'base*y/sum' }), spoke('ba', '0', '0', 'px', 'py'), spoke('bb', 'base', '0', 'px', 'py'), spoke('bc', 'x', 'y', 'px', 'py'), p('circle', 'inside', { x: 'px', y: 'py', r: 'py', tone: 'green' }), p('read', 'r', { is: 'py', text: z('内切圆半径', 'inradius'), ask: true })] : []),
                ...(lines === 'perpendiculars' ? [p('let', 'px', { is: 'base/2' }), p('let', 'py', { is: '(x^2+y^2-base*x)/(2*y)' }), spoke('pa', '(base+x)/2', 'y/2', 'px', 'py'), spoke('pb', 'x/2', 'y/2', 'px', 'py'), spoke('pc', 'base/2', '0', 'px', 'py'), p('circle', 'outside', { x: 'px', y: 'py', r: 'hypot(px,py)', tone: 'green' }), p('read', 'r', { is: 'hypot(px,py)', text: z('外接圆半径', 'circumradius'), ask: true })] : []),
                ...(lines === 'midline' ? [p('line', 'mid', { x: 'x/2', y: 'y/2', x2: '(base+x)/2', y2: 'y/2', text: '{base/2}', tone: 'hot', thick: true }), p('text', 'under', { x: 'base/2', y: 0, text: '{base}', side: 'below', tone: 'ink' }), p('read', 'len', { is: 'base/2', text: z('中位线', 'midline'), ask: true })] : []),
                ...(own ? [p('dot', 'centre', { x: 'px', y: 'py', text: own, tone: 'hot' })] : []),
                p('dot', 'C', { x: 'x', y: 'y', text: 'C', tone: 'ink', hollow: true, move: ['x', 'y'], side: 'above' }),
            ];
        },
    }),
    material({
        name: 'right-squares', title: ['勾股定理的三个正方形', 'Squares on a right triangle'], course: 'school math',
        cue: /勾股|直角三角形的三边|斜边|pythagor|hypotenuse/i,
        shows: 'a right triangle with legs a and b and a square on each side: the two small areas add up to the large one',
        inputs: { a: num(3, 1, 12, ['直角边 a', 'leg a'], { step: 0.5 }), b: num(4, 1, 12, ['直角边 b', 'leg b'], { step: 0.5 }) },
        parts: (_, z) => [
            p('let', 'c', { is: 'hypot(a,b)' }),
            p('poly', 'body', { points: ['0,0', 'b,0', '0,a'], fill: true, tone: 'ink' }),
            p('poly', 'onA', { points: ['0,0', '0,a', '-a,a', '-a,0'], fill: true, text: '{a^2}' }),
            p('poly', 'onB', { points: ['0,0', 'b,0', 'b,-b', '0,-b'], fill: true, tone: 'violet', text: '{b^2}' }),
            p('poly', 'onC', { points: ['b,0', 'b+a,b', 'a,a+b', '0,a'], fill: true, tone: 'hot', text: '{c^2}', }),
            p('read', 'sum', { is: 'a^2+b^2', text: z('两个小正方形', 'the two small squares') }), p('read', 'c', { is: 'c', text: z('斜边', 'hypotenuse'), ask: true }),
        ],
    }),
    material({
        name: 'right-triangle', title: ['直角三角形的三角函数', 'Sine, cosine and tangent'], course: 'school math',
        cue: /锐角三角函数|解直角三角形|仰角|俯角|(?:正弦|余弦|正切)(?:值|的定义|是)|对边.{0,6}(?:斜边|邻边)|right.triangle trig|opposite over hypotenuse|angle of (?:elevation|depression)/i,
        shows: 'a right triangle with one angle and the hypotenuse: opposite, adjacent and hypotenuse with their lengths. Drag the corner to change the angle',
        inputs: { angle: num(30, 5, 85, ['角 α', 'angle α'], { step: 1, unit: '°' }), c: num(10, 1, 100, ['斜边', 'hypotenuse'], { step: 1 }) },
        parts: (_, z) => [
            p('let', 'x', { is: 'c*cosd(angle)' }), p('let', 'y', { is: 'c*sind(angle)' }),
            p('space', 'sheet', { x: ['-c*0.06', 'c*1.02'], y: ['-c*0.06', 'c*max(0.6,sind(angle))*1.04'] }),
            p('poly', 'body', { points: ['0,0', 'x,0', 'x,y'], fill: true }),
            p('arc', 'angle', { x: 0, y: 0, r: 'c*0.16', from: 0, to: 'angle', text: '{angle}°', tone: 'hot' }),
            p('poly', 'square', { points: ['x-c*0.05,0', 'x-c*0.05,c*0.05', 'x,c*0.05'], open: true, tone: 'ink' }),
            p('line', 'slant', { x: 0, y: 0, x2: 'x', y2: 'y', text: z('斜边 {c}', 'hyp {c}'), tone: 'ink' }),
            p('text', 'near', { x: 'x/2', y: 0, text: z('邻边 {x}', 'adj {x}'), side: 'below', tone: 'green' }), p('text', 'far', { x: 'x', y: 'y/2', text: z('对边 {y}', 'opp {y}'), side: 'right', tone: 'hot' }),
            p('dot', 'corner', { x: 'c*cosd(angle)', y: 'c*sind(angle)', hollow: true, move: ['angle'] }),
            p('read', 'sin', { is: 'sind(angle)', text: 'sin α', ask: true }), p('read', 'cos', { is: 'cosd(angle)', text: 'cos α' }), p('read', 'tan', { is: 'tand(angle)', text: 'tan α' }),
        ],
    }),
    material({
        name: 'number-line', title: ['数轴上的范围', 'Interval on a number line'], course: 'school math',
        cue: /数轴|不等式(?:组)?的解集|(?:一元一次|绝对值|解)不等式|绝对值的|number line|solution set of|absolute value (?:equation|inequalit)/i,
        shows: 'the part of the number line between a and b. An open end is a hollow dot, a closed end a filled one, "none" runs on without end',
        inputs: { a: num(-2, -20, 20, ['左端', 'left end'], { step: 0.5 }), b: num(3, -20, 20, ['右端', 'right end'], { step: 0.5 }), left: { value: 'closed', pick: ['open', 'closed', 'none'], is: 'left end' }, right: { value: 'open', pick: ['open', 'closed', 'none'], is: 'right end' } },
        check: ({ a, b, left, right }) => (a >= b && left !== 'none' && right !== 'none' ? 'a has to be less than b: these conditions have no common part' : undefined),
        parts: ({ a, b, left, right }) => {
            const low = Math.floor(left === 'none' ? b - 6 : Math.min(a, 0)) - 1, high = Math.ceil(right === 'none' ? a + 6 : Math.max(b, 0)) + 1, step = [1, 2, 5, 10].find((one) => (high - low) / one <= 8.5) ?? 10, first = Math.ceil(low / step) * step;
            const from = left === 'none' ? low : 'a', to = right === 'none' ? high : 'b', unit = (high - low) / 12;
            return [
                p('arrow', 'base', { x: low, y: 0, x2: high, y2: 0, tone: 'ink' }),
                p('line', 'tick', { each: 'i=0..' + String(Math.floor((high - 0.3 * unit - first) / step)), x: String(first) + '+i*' + String(step), y: -0.12 * unit, x2: String(first) + '+i*' + String(step), y2: 0.12 * unit, tone: 'muted' }),
                p('text', 'num', { each: 'i=0..' + String(Math.floor((high - 0.3 * unit - first) / step)), x: String(first) + '+i*' + String(step), y: -0.12 * unit, text: '{' + String(first) + '+i*' + String(step) + '}', side: 'below', tone: 'muted' }),
                p(right === 'none' || left === 'none' ? 'arrow' : 'line', 'part', left === 'none' ? { x: to, y: 0.45 * unit, x2: from, y2: 0.45 * unit, thick: true, tone: 'hot' } : { x: from, y: 0.45 * unit, x2: to, y2: 0.45 * unit, thick: true, tone: 'hot' }),
                ...(left === 'none' ? [] : [p('line', 'riseA', { x: 'a', y: 0, x2: 'a', y2: 0.45 * unit, tone: 'hot' }), p('dot', 'endA', { x: 'a', y: 0, tone: 'hot', hollow: left === 'open', move: ['a'] }), p('text', 'nameA', { x: 'a', y: 0.45 * unit, text: '{a}', side: 'above', tone: 'hot' })]),
                ...(right === 'none' ? [] : [p('line', 'riseB', { x: 'b', y: 0, x2: 'b', y2: 0.45 * unit, tone: 'hot' }), p('dot', 'endB', { x: 'b', y: 0, tone: 'hot', hollow: right === 'open', move: ['b'] }), p('text', 'nameB', { x: 'b', y: 0.45 * unit, text: '{b}', side: 'above', tone: 'hot' })]),
            ];
        },
    }),
];
//# sourceMappingURL=kit-math.js.map