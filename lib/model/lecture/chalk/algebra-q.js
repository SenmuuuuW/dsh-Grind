export const zero = { n: 0n, d: 1n }, one = { n: 1n, d: 1n };
const gcd = (x, y) => {
    while (y) {
        const z = x % y;
        x = y;
        y = z;
    }
    return x < 0n ? -x : x;
};
const bound = 10n ** 96n;
function rational(n, d) {
    if (!d)
        throw Error('分母不能是 0 / division by zero');
    if (!n)
        return zero;
    const g = gcd(n, d) * (d < 0n ? -1n : 1n);
    n /= g;
    d /= g;
    if (n <= -bound || n >= bound || d >= bound)
        throw Error('中间分数超过 96 位，请缩小数值 / intermediate fraction exceeds 96 digits');
    return { n, d };
}
export const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
export const mul = (a, b) => rational(a.n * b.n, a.d * b.d);
export const div = (a, b) => rational(a.n * b.d, a.d * b.n);
export const neg = (a) => ({ n: -a.n, d: a.d });
export const sub = (a, b) => add(a, neg(b));
export const abs = (a) => a.n < 0n ? neg(a) : a;
export const eq = (a, b) => a.n === b.n && a.d === b.d;
export const nonzero = (q) => q.n !== 0n;
export const repr = (a) => String(a.n) + (a.d === 1n ? '' : '/' + a.d);
export const pretty = (a) => repr(a).replace('-', '−');
export const approx = (a) => Number(a.n) / Number(a.d);
export const dot = (row, v) => v.reduce((sum, x, j) => add(sum, mul(row[j], x)), zero);
export function tidy(s) {
    return s.normalize('NFKC').replace(/[−–﹣]/g, '-').replace(/[⁄∕]/g, '/')
        .replace(/[·×⋅]|\\(?:cdot|times)\b/g, '*').replace(/\\(?:,|;| |!|quad\b)/g, ' ')
        .replace(/\\(?:d?frac|tfrac)\s*\{([-+]?\d+(?:\.\d+)?)\}\s*\{([-+]?\d+(?:\.\d+)?)\}/g, '($1/$2)')
        .replace(/\\(?:d?frac|tfrac)\s*\{([a-zA-Z\d+\-*/.()\s]+)\}\s*\{([-+]?\d+(?:\.\d+)?)\}/g, '(($1)/$2)')
        .replace(/([a-zA-Z])_(?:\{(\d+)\}|(\d+))/g, '$1$2$3');
}
function readDecimal(s) {
    const t = s.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/);
    if (!t)
        throw Error('只接受整数、有限小数和分数 / enter an integer, decimal or fraction');
    const places = t[3] ?? t[4] ?? '', raw = (t[2] ?? '') + places, exp = Number(t[5] ?? 0) - places.length;
    if (raw.length > 96 || Math.abs(exp) > 96)
        throw Error('数字超过精确计算范围 / number too long');
    const n = BigInt((t[1] === '-' ? '-' : '') + raw);
    return exp >= 0 ? rational(n * 10n ** BigInt(exp), 1n) : rational(n, 10n ** BigInt(-exp));
}
export function num(value) {
    if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER))
        throw Error('超出精确数字范围，大整数请写成字符串 / supply large integers as strings');
    if (typeof value !== 'number' && typeof value !== 'string')
        throw Error('请给出数字或分数 / supply a number or fraction');
    let s = tidy(String(value)).trim().replace(/\s*\/\s*/g, '/');
    if (s.startsWith('(') && s.endsWith(')'))
        s = s.slice(1, -1);
    const [n, d, ...extra] = s.split('/');
    if (!n || extra.length)
        throw Error('请给出单个数字或分数 / one number or fraction per entry');
    return d === undefined ? readDecimal(n) : div(readDecimal(n), readDecimal(d));
}
//# sourceMappingURL=algebra-q.js.map