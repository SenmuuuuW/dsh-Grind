export const zero = { n: 0n, d: 1n }, one = { n: 1n, d: 1n };
export const hundred = { n: 100n, d: 1n };
export function fail(what) { throw new Error(what); }
export const message = (e) => e instanceof Error ? e.message : '请核对给定数据。Check the data.';
export function mass(n, d = 1n) {
    if (d <= 0n)
        fail('分母必须大于 0。Use a positive denominator.');
    if (!n)
        return zero;
    let a = n < 0n ? -n : n, b = d;
    while (b)
        [a, b] = [b, a % b];
    return { n: n / a, d: d / a };
}
export const add = (x, y) => mass(x.n * y.d + x.d * y.n, x.d * y.d);
export const sub = (x, y) => mass(x.n * y.d - x.d * y.n, x.d * y.d);
export const mul = (x, y) => mass(x.n * y.n, x.d * y.d);
export const ratio = (x, y) => mass(x.n * y.d, x.d * y.n);
export const eq = (x, y) => x.n === y.n && x.d === y.d;
export const sum = (values) => values.reduce(add, zero);
export const complement = (x) => sub(one, x);
export function parse(raw) {
    const s = raw.trim().replace(/\s*\/\s*/g, '/').replace(/\s+(?=%$)/, '');
    if (s.length > 48)
        fail('数值太长。Use a shorter number.');
    const scale = s.endsWith('%') ? 100n : 1n;
    const text = s.replace(/%$/, '');
    const pair = text.match(/^([+-]?\d+)\/(\d+)$/);
    if (pair)
        return mass(BigInt(pair[1]), BigInt(pair[2]) * scale);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d{1,2})?$/i.test(text))
        fail('请用数字、百分比或分数，例如 0.2、20%、1/5。Use a number, percentage or fraction.');
    const [mantissa, power = '0'] = text.toLowerCase().split('e');
    const digits = (mantissa.split('.')[1]?.length ?? 0) - Number(power);
    return mass(BigInt(mantissa.replace('.', '')) * 10n ** BigInt(Math.max(0, -digits)), scale * 10n ** BigInt(Math.max(0, digits)));
}
export function read(raw, id, mode = 'probability') {
    if (typeof raw !== 'string' && !(typeof raw === 'number' && Number.isFinite(raw)))
        fail(id + ' 需要一个数。A number is required.');
    const v = parse(String(raw));
    if (v.d > 10n ** 18n)
        fail(id + ' 的分母过大，请用更简短的分数。Use a simpler fraction.');
    if (mode === 'probability') {
        if (v.n < 0n || v.n > v.d)
            fail(id + ' 的概率应在 0 到 1 之间，20% 可写 0.2。Use a probability from 0 to 1.');
    }
    else {
        if (v.n < 0n || v.n > v.d * 1000000000000n)
            fail(id + ' 的数量应为 0 到 10¹²。Use an amount from 0 to 10¹².');
        if (mode === 'count' && (v.d !== 1n || String(raw).includes('%')))
            fail(id + ' 的频数要用整数。Observed frequencies must be integers.');
    }
    return v;
}
export function numeric(q) {
    if (!q.n)
        return 0;
    if (q.n < 0n)
        return -numeric({ n: -q.n, d: q.d });
    if (q.n <= 9007199254740991n && q.d <= 9007199254740991n)
        return Number(q.n) / Number(q.d);
    const digits = Math.max(0, q.d.toString().length - q.n.toString().length + 22);
    return Number(String(q.n * 10n ** BigInt(digits) / q.d) + 'e-' + digits);
}
export const exact = (q) => q.d === 1n ? String(q.n) : q.n + '/' + String(q.d);
export function literal(q) {
    const v = numeric(q);
    return Number.isFinite(v) && Math.abs(v) < 1e25 && Math.abs(v) > 1e-25 && eq(parse(String(v)), q) || q.n === 0n ? v : exact(q);
}
export function values(q) {
    const nums = q.map(literal);
    return nums.every((x) => typeof x === 'number') ? nums : nums.map(String);
}
export function show(q, percentage = false, digits = 6) {
    const f = percentage ? mul(q, hundred) : q, v = numeric(f);
    const suffix = percentage ? '%' : '';
    if (!f.n)
        return '0' + suffix;
    if (v > 0 && v < 1e-10)
        return '<10⁻¹⁰' + suffix;
    const s = String(Number(v.toPrecision(digits)));
    return (eq(parse(s), f) ? '' : '≈') + s + suffix;
}
export const pct = (x) => show(x, true);
export function normalized(row, id) {
    const total = sum(row);
    if (!eq(total, one))
        fail(id + ' 的概率和应正好为 1，当前 ' + show(total) + '。Probabilities must add to 1.');
}
//# sourceMappingURL=chance-mass.js.map