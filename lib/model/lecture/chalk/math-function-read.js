import { constants, formula, polySum } from './math-expression.js';
import { decimal, plain } from './math-lesson.js';
import { combinedLeft, curveGivens, equationSeparator } from './math-request.js';
export const curveCue = /(?:sin|cos|tan|ln|log|exp|sqrt)\s*\(?.{0,8}\bx\b|三角函数|正弦函数|余弦函数|指数函数|对数函数|函数(?:图|的|学|值|最|单调|曲线|零点|求导|平移|伸缩|交点|对称|连续|极值|变换|[。?？]|$)|一次函数|二次函数|反比例|抛物线|割线|切线|导数|微分中值|定积分|黎曼和|积分上下限|曲线下面积|两条直线|函数交点|函数零点|正弦曲线|余弦曲线|一元二次(?:方程)?|[fg]\s*\(\s*x\s*\)\s*=|[yY][12]?\s*=\s*[^，,。.；;]{0,24}x\b|\bx\s*\^\s*[\d-]|\b(?:parabola|quadratic|derivative|tangent line|secant line|definite integral|riemann sum|intersection of (?:two )?(?:lines|curves)|linear function|graph of (?:a )?function)\b/i;
export const enclosing = /围[成住起出]|所围|圈[成出]|围的|封闭|有界区域|夹(?:的|着的|出|成)|enclos|bounded (?:by|region)|area (?:bounded|between)/i;
export const xAxis = /(?:横|[xX]\s*)轴|[xX][\s-]*axis\b|horizontal axis/i;
export const regionCue = (s) => (enclosing.test(s) || /面积|积分|[Aa]rea|integral/i.test(s)) &&
    (/(?:函数|曲线|积分|抛物线|多项式|定积分|[0-9(]x\b|\bx\s*[(*^/]|\bx\s*[-+]|\bcurves?\b|\bpolynomial|\bintegral\b)/i.test(s) || xAxis.test(s));
const op = /(?:^[a-z](?:\d)?\s*=)|(?:^[a-z]\s*\(\s*x\s*\)\s*=)/i;
const delimiters = /^[,、;。\n!?？！:，=≤≥<>[\]]/;
const exponent = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)/;
const pastEnd = /^(?:my|(?:i|we)\s+(?:get|got|tried|found|think|was|were)|and|vs|or|whose|for|from|on|over|at|when|where|with|between|as|what|when|to|dx|intersect\w*|cross\w*|meet\w*|find|compare|if|the|share|how|in|is|given|now|by|then|has|slope|enclos\w*|bound\w*|area|regions?|curves?|form\w*|axis|touch\w*|are|using|again|above|below|around|versus|integral|instead|respectively)\b/i;
const term = /^(?:asin|acos|atan|sin|cos|tan|exp|ln|log|sqrt|abs|pi|[a-z]|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[-+*/^()])/i;
// A trailing term such as “− 2x = 0” belongs to the polynomial. Only
// independent assignments can specify a parameter or a probe position.
const inTerm = (s, at) => /[+\-*/^]\s*(?:\d+(?:\.\d+)?)?\s*$|[\d)]$/.test(s.slice(0, at));
export function givenNames(s) {
    const vars = new Map();
    const re = new RegExp(String.raw `(?<![a-z])([a-df-wz])\s*(?:=|取值?为?|等于|为)\s*(${decimal}(?:\s*/\s*${decimal})?)`, 'ig');
    for (const m of s.matchAll(re)) {
        if (inTerm(s, m.index))
            continue;
        const value = constants(m[2]);
        if (value !== undefined)
            vars.set(m[1].toLowerCase(), value);
    }
    return vars;
}
export function cleanMath(s) {
    return s.replaceAll('$', '').replace(/([yY]|[a-zA-Z]\s*\(\s*x\s*\))\s*(?:等于|为)\s*(?=[+\-.\d(x])/g, '$1=')
        .replace(/([xX)\d])\s*(加上?|减去?|乘以|除以)\s*(?=[(\d.xX])/g, (_, last, op) => last + ({ 加: '+', 减: '-', 乘: '*', 除: '/' }[op[0]]))
        .replace(/\b(sin|cos|tan|exp|ln|log|sqrt)\s+([+-]?(?:\d*\.?\d*\*?)?x)(?!\w)/ig, '$1($2)')
        .replace(/\b(sin|cos|tan|ln|log|sqrt)x\b/ig, '$1(x)').replace(/(?:正弦|sin)\s*x/gi, 'sin(x)')
        .replace(/\s*(?:的)?(?:平方|的二次方)/g, '^2').replace(/(?:的)?(?:立方|三次方)/g, '^3')
        .replace(/([a-z])\s*下标\s*([12])/ig, '$1$2').replaceAll('₁', '1').replaceAll('₂', '2');
}
export function readFn(str) {
    let source = str.trim(), depth = 0, fn = '';
    if (!source)
        return;
    for (let i = 0; i < 98 && source; i++) {
        if (delimiters.test(source) || pastEnd.test(source) || op.test(source) && fn)
            break;
        if (source.startsWith(')') && !depth)
            break;
        const token = term.exec(source)?.[0];
        if (!token)
            break;
        if (token === '(')
            depth++;
        if (token === ')')
            depth--;
        fn += token;
        const rest = source.slice(token.length);
        if (token.endsWith('.') && /^\s+[a-z]/i.test(rest))
            break;
        source = rest.trimStart();
        if (rest !== source && /[\d.]$/.test(token) && /^[\d.]/.test(source))
            return;
    }
    if (depth || /^[√×÷%!\u2070-\u2079]/.test(source) || !fn)
        return;
    return fn.replace(/\.$/, '').replace(/dx$/i, '');
}
export const marks = (s) => ({
    derivative: /[割切]线|斜率|微分|导数|求导|derivative|differentiat|tangent|secant|slope/i.test(s),
    secant: /割线|差商|两(?:个)?点.{0,9}(?:靠近|重合|逼近|合拢)|沿(?:着)?横轴(?:挪|移动)一点|secant|difference quotient|bring the (?:two )?points together/i.test(s),
    cross: /交点|相交|相切|几个交|相遇|联立|交于|有几个解|零点|方程|实根|轴交|intersect|cross|root|real solut|x.intercept|zeros?\b/i.test(s),
    integral: (enclosing.test(s) || /积分|曲线下|面积|围成|黎曼|矩形和|∫|integral|integrat|area|riemann/i.test(s)) && !/积分电路|积分器|PID/i.test(s),
    unsigned: (enclosing.test(s) || /面积|area/i.test(s)) && !/有向面积|(?<![不无])带符号|\b(?:signed|net) area\b/i.test(s),
    slices: /矩形|黎曼|riemann|rectangles?|midpoint sum/i.test(s),
});
export const unbound = (s) => Boolean(s.match(/[a-z]\s*[(]\s*x\s*\)\s*=|(?:^|[^a-z])y\s*=|∫|\bx\s*[\^*/]/i));
/** Read mixed notation ("y = ... 和 2x"), including a leading constant,
 * while avoiding a second parse of the tail in "x³ − 2x + 1". */
function mixed(s) {
    const seen = new Set();
    const found = [];
    const fragments = s.replace(/x\s*[- ]?(?:轴|axis\b)|横轴/ig, ' ')
        .replace(/(?:^|[^a-z])(?:[a-z]\s*)?∈\s*\[[^\]]*\]/ig, ' ')
        .split(equationSeparator);
    const add = (fn, name) => {
        const id = name && !seen.has(name) ? name : ['f', 'g', 'h', 'j'].find(k => !seen.has(k));
        if (id) {
            seen.add(id);
            found.push({ id, fn });
        }
    };
    for (const chunk of fragments) {
        const marker = /(?:^|[^a-z])(?:([a-z])\s*\(\s*x\s*\)|(y[12]?))\s*=\s*/i.exec(chunk);
        if (marker) {
            const fn = readFn(chunk.slice(marker.index + marker[0].length));
            if (!fn)
                throw Error('Incomplete expression');
            add(fn, marker[1] ?? (marker[2].length > 1 ? marker[2] : undefined));
            continue;
        }
        if (/(?:^|[^a-z])[xa-df-wz]\s*(?:=|取|等于|∈)/i.test(chunk))
            continue;
        const terms = /(?:^|[^a-z0-9().+\-*^/])([+\-]?(?:[.(\d]|x\b|[a-df-w](?:x\b|\b)|pi\b|(?:asin|acos|atan|sin|cos|tan|sqrt|exp|ln|log|abs)\s*\())/ig;
        for (const t of chunk.matchAll(terms)) {
            const src = chunk.slice(t.index + t[0].length - t[1].length);
            const fn = readFn(src);
            if (!fn || !fn.toLowerCase().includes('x') || /^[a-z]\(x\)$/i.test(fn))
                continue;
            if (fn === 'x' && /^\s*(?:[≤≥<>=∈]|处|值|取|坐标|为)/.test(src.slice(1)))
                continue;
            add(fn);
            break;
        }
    }
    return found;
}
export function equations(raw) {
    const s = cleanMath(raw), out = [];
    if (combinedLeft(s))
        throw Error('请先把每条边界写成 y = f(x) 的形式。 / Isolate y in each equation first.');
    const lhs = /(?:^|[^a-z])(?:([a-z])\s*\(\s*x\s*\)|(y[12]?))\s*=\s*/ig;
    const names = new Set();
    const add = (fn, name) => {
        if (!name || names.has(name))
            name = ['f', 'g', 'h', 'j', 'k', 'l'].find(k => !names.has(k));
        if (!name)
            return;
        names.add(name);
        out.push({ id: name, fn });
    };
    const starts = [...s.matchAll(lhs)];
    if (starts.length < 2 && (marks(s).integral || marks(s).cross && !s.includes('='))) {
        const fs = mixed(s);
        if (fs.length)
            return fs;
    }
    for (const [i, m] of starts.entries()) {
        const text = s.slice((m.index ?? 0) + m[0].length, starts[i + 1]?.index);
        const fn = readFn(text);
        if (!fn)
            throw Error('Incomplete expression');
        add(fn, m[1] ?? (m[2].length > 1 ? m[2] : undefined));
    }
    if (out.length)
        return out;
    // Bare polynomials and explicit equations. Ignore x=... (a point), coordinate
    // pairs and interval endpoints, none of which specifies a function.
    const terms = /(?:^|[，,。:、;\s]|[^a-z0-9()+\-*/.^])([+\-]?(?:(?:\d+(?:\.\d+)?|\.\d+)\*?)?(?:x\b|[a-df-w]x\b|(?:asin|acos|atan|sin|cos|tan|sqrt|exp|ln|log|abs)\s*\(|e\^|\(x\s*[-+]))/ig;
    for (const m of s.matchAll(terms)) {
        const at = (m.index ?? 0) + m[0].length - m[1].length;
        if (at > 0 && /[+\-*/^(]/.test(s.slice(0, at).trimEnd().at(-1) ?? ''))
            continue;
        const fragment = s.slice(at), fn = readFn(fragment.split('=', 1)[0]);
        if (!fn)
            continue;
        const rhs = fragment.replace(/\s/g, '').slice(fn.length);
        if (fn === 'x' && /^(?:=|轴|处|为|取|坐标|值|的值)/.test(rhs))
            continue;
        if (fn === 'x' && !marks(s).integral && !/函数\s*x\b/i.test(s))
            continue;
        add(fn);
        if (rhs.startsWith('=')) {
            const r = readFn(rhs.slice(1));
            if (r && r !== '0')
                add(r);
            break;
        }
        if (out.length > 2)
            break;
    }
    return out;
}
const bound = String.raw `[+-]?(?:(?:\d+\.?\d*|\.\d+)\*?)?(?:pi|e)?(?:\/[+-]?\d+(?:\.\d+)?)?`;
const pairInterval = [
    new RegExp(String.raw `\[\s*(${bound})\s*[,、;]\s*(${bound})\s*\]`, 'i'),
    new RegExp(String.raw `(?:从|from|起点|下限|区间|between|积分|interval)\s*(?:为|是|=|:)?\s*(${bound})\s*(?:到|至|和|to|and|~|[,;]?\s*上限[为是=:]?)\s*(${bound})`, 'i'),
    new RegExp(String.raw `(${bound})\s*(?:≤|<=)\s*x\s*(?:≤|<=)\s*(${bound})`, 'i'),
    new RegExp(String.raw `∫\s*_?\(?\s*(${bound})\s*\)?\s*\^\s*\(?\s*(${bound})\s*\)?`, 'i'),
    new RegExp(String.raw `x\s*=\s*(${bound})\s*(?:,?\s*(?:和|与|到|至|and|to)|[,、])\s*x\s*=\s*(${bound})`, 'i'),
    new RegExp(String.raw `(?:x\s*=\s*)?(${decimal})\s*(?:到|至|to)\s*(?:x\s*=\s*)?(${bound})`, 'i')
];
export function interval(s) {
    for (const r of pairInterval) {
        const m = r.exec(s);
        if (!m?.[1] || !m[2] || /[+\-]$/.test(m[2]) || /^[a-z(]\s*/i.test(s.slice(m.index + m[0].length)) && !m[0].startsWith('∫') && !/[\])]$/.test(m[0]))
            continue;
        const a = constants(m[1]), b = constants(m[2]);
        if (a !== undefined && b !== undefined)
            return [a, b];
    }
    return;
}
export const atX = (s) => {
    const positions = /(?:(?<![a-z])x|横坐标|切点(?:的横坐标)?|at)\s*(?:=|为|是|取|等于|在|移到|换到|改成|改为|改到|变成|变为|调到|to)\s*/ig;
    const found = [...s.matchAll(positions)].find(m => !/^x/i.test(m[0]) || !inTerm(s, m.index));
    const term = found ? s.slice((found.index ?? 0) + found[0].length) : s.split(/在|处|at\s+/i)[1];
    // "把切点移到 x=…" gives the coordinate twice, but only one number.
    const expr = term ? new RegExp('^(' + bound + ')', 'i').exec(term.trim().replace(/^x\s*(?:=|为|是|取|等于)\s*/i, ''))?.[1] : undefined;
    return expr ? constants(expr) : undefined;
};
export const numberAfter = (s, key) => {
    const m = key.exec(s);
    const rest = m ? s.slice((m.index ?? 0) + m[0].length).replace(/^\s*(?:改|换|设|调|变|移|取|移动)?(?:成|为|到|等于|是|:|=|to)?\s*/i, '') : '';
    return rest ? Number(exponent.exec(rest)?.[1] ?? NaN) : undefined;
};
export const ranges = (fs, vars, range, x) => {
    let lo = Math.min(-4, (x ?? 0) - 1), hi = Math.max(4, (x ?? 0) + 1);
    const polys = fs.map(f => formula(f.fn, vars).poly);
    if (fs.length > 1)
        polys.push(polySum(polys[0], polys[1]));
    for (const poly of polys) {
        if (poly) {
            const [c, b, a] = poly;
            const center = a ? -b / (2 * a) : b ? -c / b : 0;
            const radius = a ? Math.sqrt(Math.max(0, center ** 2 - c / a)) : 0;
            if (Math.abs(center) + radius < 1e7) {
                lo = Math.min(lo, center - radius - 1);
                hi = Math.max(hi, center + radius + 1);
            }
        }
    }
    if (range && range[1] !== range[0]) {
        lo = Math.min(...range);
        hi = Math.max(...range);
    }
    return fs.map(f => ({ ...f, kind: 'curve', xMin: lo, xMax: hi }));
};
export const shown = (fs) => fs.map(f => f.id + '(x) = ' + f.fn).join('，');
export function givenText(q) {
    const s = curveGivens(plain(q));
    return cleanMath(s).replace(/∫\s*_?\(?([+\-\d.pi]+)\)?\^\(?([+\-\d.pi]+)\)?/gi, ' ∫ ');
}
//# sourceMappingURL=math-function-read.js.map