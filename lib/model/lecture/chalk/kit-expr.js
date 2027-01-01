const tidy = (n) => Math.round(n);
const factorial = (n) => { let out = 1; for (let i = 2; i <= tidy(n); i += 1)
    out *= i; return n < 0 ? NaN : out; };
export function choose(n, k) {
    const [m, r] = [tidy(n), Math.min(tidy(k), tidy(n) - tidy(k))];
    if (r < 0)
        return 0;
    let out = 1;
    for (let i = 1; i <= r; i += 1)
        out = out * (m - r + i) / i;
    return tidy(out);
}
/** 标准正态分布从最左边到 z 的面积。 */
export function phi(z) {
    if (Math.abs(z) > 8)
        return z > 0 ? 1 : 0;
    let sum = z, term = z;
    for (let i = 3; i < 200; i += 2) {
        term *= z * z / i;
        sum += term;
        if (Math.abs(term) < 1e-16)
            break;
    }
    return 0.5 + sum * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
}
const DEG = Math.PI / 180;
const FUNCTIONS = {
    sin: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan], asin: [1, Math.asin], acos: [1, Math.acos], atan: [1, Math.atan], atan2: [2, Math.atan2],
    sind: [1, (v) => Math.sin(v * DEG)], cosd: [1, (v) => Math.cos(v * DEG)], tand: [1, (v) => Math.tan(v * DEG)],
    exp: [1, Math.exp], sqrt: [1, Math.sqrt], abs: [1, Math.abs], ln: [1, Math.log], log: [1, Math.log10], log2: [1, Math.log2],
    floor: [1, Math.floor], ceil: [1, Math.ceil], round: [1, Math.round], sign: [1, Math.sign], mod: [2, (a, b) => a - b * Math.floor(a / b)],
    min: [-1, Math.min], max: [-1, Math.max], hypot: [-1, Math.hypot], fact: [1, factorial], choose: [2, choose], phi: [1, phi],
    if: [3, (yes, a, b) => (yes ? a : b)],
};
const CONSTANTS = { pi: Math.PI, e: Math.E };
export const FUNCTION_NAMES = Object.keys(FUNCTIONS);
const NAME = /^[\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*/u;
const made = new Map();
export function formula(source) {
    const old = made.get(source);
    if (old)
        return old;
    const fresh = parse(source);
    if (made.size > 4000)
        made.clear();
    made.set(source, fresh);
    return fresh;
}
function parse(source) {
    const text = source.replace(/\s+/g, ' ').trim().replace(/\*\*/g, '^').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3');
    let at = 0;
    let depth = 0;
    const fail = (why) => { throw new Error(`cannot read "${source}": ${why}`); };
    const skip = () => { while (text[at] === ' ')
        at += 1; };
    const eat = (what) => { skip(); if (!text.startsWith(what, at))
        return false; at += what.length; return true; };
    function compare() {
        const a = sum();
        for (const op of ['<=', '>=', '==', '!=', '<', '>']) {
            if (!eat(op))
                continue;
            const b = sum();
            const near = (x, y) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
            return (env) => { const [x, y] = [a(env), b(env)]; return Number(op === '==' ? near(x, y) : op === '!=' ? !near(x, y) : op === '<=' ? x < y || near(x, y) : op === '>=' ? x > y || near(x, y) : op === '<' ? x < y && !near(x, y) : x > y && !near(x, y)); };
        }
        return a;
    }
    function sum() {
        if ((depth += 1) > 40)
            fail('too deeply nested');
        let left = product();
        for (;;) {
            const plus = eat('+');
            if (!plus && !eat('-'))
                break;
            const [a, b] = [left, product()];
            left = plus ? (env) => a(env) + b(env) : (env) => a(env) - b(env);
        }
        depth -= 1;
        return left;
    }
    function product() {
        let left = unary();
        for (;;) {
            skip();
            const times = eat('*');
            const divided = !times && eat('/');
            // 省掉的乘号：前面已经有东西，后面紧跟着字母或括号
            if (!times && !divided && !/^[\p{L}_(]/u.test(text.slice(at)))
                return left;
            const [a, b] = [left, times || divided ? unary() : power()];
            left = divided ? (env) => a(env) / b(env) : (env) => a(env) * b(env);
        }
    }
    function unary() {
        let negative = false;
        for (;;) {
            if (eat('-'))
                negative = !negative;
            else if (!eat('+'))
                break;
        }
        const value = power();
        return negative ? (env) => -value(env) : value;
    }
    function power() {
        const base = atom();
        if (!eat('^'))
            return base;
        const exponent = unary();
        return (env) => base(env) ** exponent(env);
    }
    function atom() {
        skip();
        if (eat('(')) {
            const inner = compare();
            if (!eat(')'))
                fail('missing ")"');
            return inner;
        }
        const number = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+(?![\p{L}\d]))?/u.exec(text.slice(at))?.[0];
        if (number !== undefined) {
            at += number.length;
            const value = Number(number);
            return () => value;
        }
        const name = NAME.exec(text.slice(at))?.[0];
        if (name === undefined)
            return fail(at >= text.length ? 'it ends too early' : `unexpected "${text[at]}"`);
        at += name.length;
        const known = Object.hasOwn(FUNCTIONS, name) ? FUNCTIONS[name] : undefined;
        if (known && text[at] === '(') {
            at += 1;
            const [count, run] = known;
            const inside = [compare()];
            while (eat(','))
                inside.push(compare());
            if (!eat(')'))
                fail('missing ")"');
            if (count > 0 && inside.length !== count)
                fail(`${name} takes ${count} value${count > 1 ? 's' : ''}`);
            return (env) => run(...inside.map((one) => one(env)));
        }
        return (env) => env(name) ?? (Object.hasOwn(CONSTANTS, name) ? CONSTANTS[name] : fail(known ? `write ${name}(…)` : `unknown name "${name}"`));
    }
    const result = compare();
    skip();
    if (at < text.length)
        fail(`unexpected "${text[at]}"`);
    return result;
}
/** 字里的 `{式子}` 换成算出来的数，`{式子:2}` 指定小数位。 */
export function filled(text, value, show) {
    return text.replace(/\{([^{}]+?)(?::(\d))?\}/g, (_, source, digits) => show(value(source), digits === undefined ? undefined : Number(digits)));
}
/** 给人看的数：负号用真负号，去掉多余的零。 */
export function shown(n, digits) {
    if (!Number.isFinite(n))
        return '—';
    const round = digits === undefined ? Number(n.toPrecision(Math.abs(n) >= 1000 ? 6 : 4)) : Number(n.toFixed(digits));
    return (digits === undefined ? String(round === 0 ? 0 : round) : round.toFixed(digits)).replace('-', '−');
}
//# sourceMappingURL=kit-expr.js.map