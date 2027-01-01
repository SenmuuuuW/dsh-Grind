export const ZERO = { n: 0n, d: 1n };
export const ONE = { n: 1n, d: 1n };
export const add = (a, b) => fraction(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => fraction(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => fraction(a.n * b.n, a.d * b.d);
export const div = (a, b) => fraction(a.n * b.d, a.d * b.n);
export const plus = (l) => l.reduce(add, ZERO);
export const eq = (a, b) => a.n * b.d === b.n * a.d;
export function gcd(a, b) {
    while (b !== 0n)
        [a, b] = [b, a % b];
    return a < 0n ? -a : a;
}
export const lcm = (a, b) => a / gcd(a, b) * b;
export function fail(message) { throw new Error(message); }
export const reason = (err) => err instanceof Error ? err.message : '请核对转移条件。Check transition data.';
export function fraction(n, d = 1n) {
    if (d === 0n)
        fail('分母不能为 0。Zero denominator.');
    if (n === 0n)
        return ZERO;
    const g = gcd(n, d) * (d < 0n ? -1n : 1n);
    return { n: n / g, d: d / g };
}
export function exact(s, where = '') {
    if (s.length > 60)
        fail(where + ' 数字过长。Number too long.');
    const text = s.replace(/\s+/g, '').replace(/%$/, '');
    const k = s.endsWith('%') ? 100n : 1n;
    const pair = text.match(/^([+-]?\d+)\/(\d+)$/);
    if (pair)
        return fraction(BigInt(pair[1]), BigInt(pair[2]) * k);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))
        fail(where + ' 要写明数值、分数或百分比。Specify a number, fraction or percentage.');
    const [a, e = '0'] = text.toLowerCase().split('e');
    const p = (a.split('.')[1]?.length ?? 0) - Number(e);
    if (Math.abs(p) > 40)
        fail(where + ' 数量级太大或太小。Exponent outside range.');
    return fraction(BigInt(a.replace('.', '')) * 10n ** BigInt(Math.max(0, -p)), k * 10n ** BigInt(Math.max(0, p)));
}
export function read(v, key, rate = false) {
    if (!(typeof v === 'string' || typeof v === 'number' && Number.isFinite(v)) || typeof v === 'string' && !/^[+-]?\d+\/\d+$/.test(v))
        fail(key + ' 请给出数字或像 1/3 这样的分数。Use a number or a fraction such as 1/3.');
    const q = exact(String(v), key);
    if (q.n < 0n || q.n > q.d * (rate ? 1n : 1000000000000n))
        fail(key + (rate ? ' 应在 0 到 1 之间，25% 写成 0.25。Use a rate from 0 to 1.' : ' 应在 0 到 10¹² 之间。Use a nonnegative amount up to 10¹².'));
    return q;
}
export function denominator(row, what) {
    const d = row.map(q => q.d).reduce(lcm, 1n);
    if (d > 10n ** 24n)
        fail(what + ' 分母过大。请使用更简单的分数。Combined denominator is too large.');
    return d;
}
export const integers = (row, d) => row.map(x => x.n * (d / x.d));
/** Avoid evaluating Infinity/Infinity when repeated multiplication needs thousands of digits. */
export function value(x) {
    const { n, d } = x;
    if (n === 0n)
        return 0;
    if (n < 0n)
        return -value({ n: -n, d });
    if (n <= 9007199254740991n && d <= 9007199254740991n)
        return Number(n) / Number(d);
    const places = Math.max(0, 21 + d.toString().length - n.toString().length);
    return Number(String(n * 10n ** BigInt(places) / d) + 'e-' + places);
}
export const percent = (x) => ({ n: x.n * 100n, d: x.d });
export const probability = (x) => fraction(x.n, 100n * x.d);
export function literal(x) {
    const f = fraction(x.n, x.d), num = value(f);
    if (Number.isFinite(num) && num >= 1e-30 && num <= 1e20 && eq(exact(String(num)), f) || num === 0 && f.n === 0n)
        return num;
    return f.n + '/' + String(f.d);
}
export function show(x, percentMode = false, digits = 6) {
    const f = percentMode ? percent(x) : x;
    const v = value(f), suffix = percentMode ? '%' : '';
    if (f.n === 0n)
        return '0' + suffix;
    if (Math.abs(v) < 1e-9)
        return (f.n < 0n ? '−' : '') + '<10⁻⁹' + suffix;
    const str = String(Number(v.toPrecision(digits)));
    return (eq(exact(str), f) ? '' : '≈') + str + suffix;
}
export function rational(q) {
    const f = fraction(q.n, q.d);
    return f.d === 1n ? String(f.n) : f.n + '/' + String(f.d);
}
//# sourceMappingURL=exchange-number.js.map