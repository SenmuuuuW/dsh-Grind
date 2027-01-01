import { mathText } from './math-expression.js';
export const shapeWords = /三角形|[三四五六]个角(?:点)?|多边形|四边形|五边形|六边形|正方形|平行四边形|矩形|顶点|每(?:一)?个点|点\s*[A-Za-z]?\d?\s*[(（]|各点|\b(?:triangle|polygon|quadrilateral|rectangle|vertices|vertex|points?|square|pentagon|hexagon)\b/i;
export const mappingCue = /(?:变成|变为|改成|改为|对应到|映到|映射[为到]?|变换[为到]?|换成|送到|↦|→|->|\\mapsto|\b(?:map|transform)s?(?:\s+to)?\b)\s*\$?\s*[\[(]\s*(?=[\dxy.,+\-*/()\s]{0,100}[xy])[\dxy.+\-*/()\s]+,\s*[\dxy.+\-*/()\s]+[)\]]/i;
export function shapeText(s) {
    return mathText(s.replace(/\\begin\{[pb]?matrix\}([^{}]+)\\end\{[pb]?matrix\}/g, (_, body) => {
        const rows = body.split(/\\\\/).map(line => line.trim().split('&'));
        if (rows.length === 2 && rows.every(row => row.length === 1))
            return '(' + rows.join(',') + ')';
        return '[[' + rows.map(row => row.join(',')).join('],[') + ']]';
    }).replace(/\\(?:mapsto|longmapsto|to|rightarrow)\b/g, '↦').replace(/\$|\\[,;! ]/g, ''))
        .replace(/([A-Za-z])_\(?(\d+)\)?(?=\s*[(=])/g, '$1$2');
}
const constant = ([a, b]) => a === 0 && b === 0;
const scalar = (r, n) => [r[0] * n, r[1] * n, r[2] * n];
/** Symbolic linear arithmetic. Do not fit a matrix to a few sampled points.
 * A number may multiply an expression, but two variable factors may not. */
function row(source) {
    if (source.length > 128)
        return;
    const scanner = /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[xy()+*/-]|\s+/iy;
    let i = 0;
    const tokens = [];
    while (i < source.length) {
        scanner.lastIndex = i;
        const part = scanner.exec(source)?.[0];
        if (!part || tokens.length >= 64)
            return;
        if (part.trim())
            tokens.push(part.toLowerCase());
        i += part.length;
    }
    let at = 0;
    const take = (s) => tokens[at] === s && ++at > 0;
    const fail = () => { throw Error('Expected a homogeneous linear expression in x and y'); };
    function atom() {
        if (take('-'))
            return scalar(atom(), -1);
        if (take('+'))
            return atom();
        if (take('(')) {
            const v = sum();
            if (!take(')'))
                fail();
            return v;
        }
        if (take('x'))
            return [1, 0, 0];
        if (take('y'))
            return [0, 1, 0];
        const k = Number(tokens[at++]);
        return Number.isFinite(k) ? [0, 0, k] : fail();
    }
    function product() {
        let out = atom();
        while (at < tokens.length && !['+', '-', ')'].includes(tokens[at])) {
            const divide = take('/');
            if (!divide && !take('*') && !['x', 'y', '('].includes(tokens[at]))
                fail();
            const v = atom();
            if (divide) {
                if (!constant(v) || !v[2])
                    fail();
                out = scalar(out, 1 / v[2]);
            }
            else if (constant(v))
                out = scalar(out, v[2]);
            else if (constant(out))
                out = scalar(v, out[2]);
            else
                fail();
        }
        return out;
    }
    function sum() {
        let a = product();
        while (tokens[at] === '+' || tokens[at] === '-') {
            const sign = tokens[at++] === '-' ? -1 : 1, b = product();
            a = [a[0] + sign * b[0], a[1] + sign * b[1], a[2] + sign * b[2]];
        }
        return a;
    }
    try {
        const [a, b, k] = sum();
        if (k === 0 && at === tokens.length && [a, b].every(v => Number.isFinite(v) && Math.abs(v) <= 1e8))
            return [a || 0, b || 0];
    }
    catch { /* Invalid input is never evaluated as code or approximated. */ }
}
export function coordinateRule(s) {
    const candidates = [];
    const open = [];
    for (let i = 0; i < s.length; i++) {
        const c = s[i], top = open.at(-1);
        if (c === '(' || c === '[')
            open.push({ start: i });
        else if (top && c === ',') {
            if (top.separator !== undefined)
                top.many = true;
            top.separator = i;
        }
        else if (top && (c === ')' || c === ']')) {
            open.pop();
            if (!top.separator || top.many)
                continue;
            const a = s.slice(top.start + 1, top.separator).trim(), b = s.slice(top.separator + 1, i).trim();
            const prefix = s.slice(0, top.start).trimEnd();
            if (!/[xy]/i.test(a + b))
                continue;
            const explicit = /(?:[=↦→]|->|变为|变成|改为|改成|送到|换成|映到|映射[为到]|变换[为到]|maps? to|transformed to|becomes?)$/i.test(prefix);
            if (!explicit && a === 'x' && b === 'y')
                continue;
            if (!explicit && (!/^[+\-*/.()\d\sxy]+$/i.test(a + b) || !shapeWords.test(s)))
                continue;
            candidates.push([a, b]);
        }
    }
    const primes = /\bx\s*['′]\s*=\s*([^,;；。]+)[,;；]\s*y\s*['′]\s*=\s*([\dxy+*/().\-\s]+)/i.exec(s);
    if (primes)
        candidates.push([primes[1], primes[2].trim().replace(/\.$/, '')]);
    let matrix;
    for (const [first, second] of candidates) {
        const x = row(first), y = row(second);
        if (!x || !y)
            return { bad: true };
        const next = [...x, ...y];
        if (matrix && next.some((v, i) => matrix[i] !== v))
            return { bad: true };
        matrix = next;
    }
    return matrix ? { matrix } : {};
}
export const applyTo = (m, p) => [m[0] * p.x + m[1] * p.y, m[2] * p.x + m[3] * p.y];
export const mapPart = (m, on, id) => ({ id, kind: 'matrix', on, a: m[0], b: m[1], c: m[2], d: m[3] });
export const blockedShape = /线性方程组|向量相加|向量和|投影|三维|空间向量|行向量|绕(?!原点)[^,，。]{1,16}旋转|向[上下左右]平移|3[×*x]3|linear system|row vector|\b3d\b|projection|vector sum|translate by/i;
export const shapeMapTopic = /线性变换|矩阵|剪切|错切|映射|旋转|旋转矩阵|每(?:一)?个点.{0,12}(?:变|改|挪|换)|顶点.{0,18}(?:变成|改成)|平移|[↦→]|->|\b(?:matrix|linear (?:map|transformation)|rotation|shear|transform(?:ation|ed)?|maps?|translate)\b/i;
export const differentShape = (s) => /换一道|换个例|反例|另一个|换成别的|反过来考虑|new example|another shape/i.test(s);
//# sourceMappingURL=math-shape-rule.js.map