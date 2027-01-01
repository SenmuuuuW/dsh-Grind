const abs = (n) => n < 0n ? -n : n;
function gcd(a, b) {
    a = abs(a);
    b = abs(b);
    while (b)
        [a, b] = [b, a % b];
    return a;
}
function trim(ns) {
    while (ns.length > 1 && !ns.at(-1))
        ns.pop();
    return ns;
}
function pack(ns, d) {
    trim(ns);
    if (!d || ns.length > 13)
        return;
    const g = ns.reduce(gcd, d) * (d < 0 ? -1n : 1n);
    const result = { n: ns.map(n => n / g), d: d / g };
    // Bound expansion even if a short expression raises a large constant repeatedly.
    if ([result.d, ...result.n].some(n => abs(n) > 1n << 512n))
        return;
    return result;
}
function decimal(a) {
    const [s, e = '0'] = String(a).split('e');
    const power = Number(e) - (s.split('.')[1]?.length ?? 0);
    const n = BigInt(s.replace('.', ''));
    return power >= 0 ? [n * 10n ** BigInt(power), 1n] : [n, 10n ** BigInt(-power)];
}
export function scalar(a) {
    if (!Number.isFinite(a))
        return;
    const [n, d] = decimal(a);
    return pack([n], d);
}
export const indeterminate = { n: [0n, 1n], d: 1n };
export function add(a, b, sign = -1) {
    if (!a || !b)
        return;
    return pack(Array.from({ length: Math.max(a.n.length, b.n.length) }, (_, i) => (a.n[i] ?? 0n) * b.d + BigInt(sign) * (b.n[i] ?? 0n) * a.d), a.d * b.d);
}
export function product(a, b) {
    if (!a || !b || a.n.length + b.n.length > 14)
        return;
    const ns = Array(a.n.length + b.n.length - 1).fill(0n);
    for (const [i, v] of a.n.entries())
        for (const [j, w] of b.n.entries())
            ns[i + j] = ns[i + j] + v * w;
    return pack(ns, a.d * b.d);
}
export function quotient(a, b) {
    if (!a || !b || b.n.length !== 1)
        return;
    return pack(a.n.map(n => n * b.d), a.d * b.n[0]);
}
export function power(a, b) {
    if (!a || !b || b.n.length !== 1 || b.d !== 1n)
        return;
    const k = Number(b.n[0]);
    if (k < 0 || k > 12)
        return;
    let out = scalar(1);
    for (let i = 0; i < k; i++)
        out = product(out, a);
    return out;
}
export function transform(a, x, y, sx, sy) {
    if (!a)
        return;
    const arg = quotient(add(indeterminate, scalar(x)), scalar(sx));
    let out = scalar(0);
    for (let i = a.n.length - 1; i >= 0; i--)
        out = add(product(out, arg), { n: [a.n[i]], d: a.d }, 1);
    return add(product(out, scalar(sy)), scalar(y), 1);
}
function primitive(ns) {
    const common = ns.reduce(gcd, 0n) || 1n;
    return trim(ns.map(n => n / common));
}
function negativeRemainder(a, b) {
    // Positive scaling throughout preserves the signs in the Sturm chain.
    const h = b.at(-1), s = h < 0n ? -1n : 1n;
    let r = a;
    while (r.length >= b.length) {
        const k = r.length - b.length, t = s * r.at(-1);
        r = primitive(r.map((x, i) => x * abs(h) - (b[i - k] ?? 0n) * t));
        if (r.length === 1 && !r[0])
            break;
        if (r.some(n => abs(n) > 1n << 8192n))
            throw Error('Polynomial too large. Rescale its coefficients.');
    }
    return r.map(n => -n);
}
function chain(ns) {
    const v = [ns, primitive(ns.slice(1).map((x, i) => x * BigInt(i + 1)))];
    while (v.at(-1).length > 1) {
        const r = negativeRemainder(v.at(-2), v.at(-1));
        if (r.length === 1 && !r[0]) {
            // Repeated factors. Divide the primitive polynomial by gcd(p,p')
            // exactly before counting distinct roots, including tangencies.
            const b = v.at(-1), q = ns.slice();
            for (let i = q.length - 1; i >= b.length - 1; i--) {
                const t = q[i] / b.at(-1);
                for (let j = 0; j < b.length - 1; j++) {
                    const k = i + 1 - b.length + j;
                    q[k] = q[k] - t * b[j];
                }
                q[i] = t;
            }
            return chain(q.slice(b.length - 1));
        }
        v.push(r);
    }
    return v;
}
function numerator(ns, a, b) {
    // b^degree * p(a/b)
    let top = ns.at(-1), scale = b;
    for (let i = ns.length - 2; i >= 0; i--) {
        top = top * a + ns[i] * scale;
        scale *= b;
    }
    return top;
}
function ratio(u, v) {
    if (!u)
        return 0;
    const a = Number(u), b = Number(v);
    if (Number.isFinite(a) && Number.isFinite(b))
        return a / b;
    const ns = abs(u).toString(), ds = abs(v).toString();
    const lead = (s) => Number(s.slice(0, 16)) / 10 ** (Math.min(16, s.length) - 1);
    return (u < 0n ? -1 : 1) * (lead(ns) / lead(ds)) * 10 ** (ns.length - ds.length);
}
/** Distinct roots sorted in [lo,hi]. Without bounds count all real roots,
 * including those off screen. Never infer a global answer from a sample grid.
 * See https://mathworld.wolfram.com/SturmTheorem.html */
export function rootsOf(p, limits) {
    const ns = primitive(p.n);
    if (ns.length === 1)
        return ns[0] ? [] : undefined;
    const series = chain(ns);
    const sign = (x) => x < 0n ? -1 : x > 0n ? 1 : 0;
    const variation = (x) => {
        const [a, b] = Number.isFinite(x) ? decimal(x) : [0n, 0n];
        let changes = 0, last = 0, root = false;
        for (const f of series) {
            const s = b ? sign(numerator(f, a, b)) : sign(f.at(-1)) * (x < 0 && f.length % 2 === 0 ? -1 : 1);
            if (!s) {
                if (f === series[0])
                    root = true;
                continue;
            }
            if (last && last !== s)
                changes++;
            last = s;
        }
        return { x, changes, root };
    };
    const lo = variation(limits?.[0] ?? -1e8), hi = variation(limits?.[1] ?? 1e8);
    if (!limits && variation(-Infinity).changes - variation(Infinity).changes !== lo.changes - hi.changes + Number(lo.root))
        throw Error('A crossing lies outside |x| ≤ 10^8. Specify an interval.');
    const out = lo.root ? [lo.x] : [];
    const unresolved = () => Error('Crossings are too close to resolve. Rescale x.');
    // V(a)−V(b) counts (a,b], so a root on a split appears exactly once.
    function split(a, b, depth = 0) {
        const count = a.changes - b.changes;
        if (count <= 0)
            return;
        if (count === 1 && b.root) {
            out.push(b.x);
            return;
        }
        const m = a.x < 0 && b.x > 0 ? 0 : a.x + (b.x - a.x) / 2;
        if (m === a.x || m === b.x || depth >= 180) {
            if (count !== 1 || depth >= 180)
                throw unresolved();
            out.push(m);
            return;
        }
        const mid = variation(m);
        split(a, mid, depth + 1);
        split(mid, b, depth + 1);
    }
    split(lo, hi);
    if (out.some((x, i) => i && x - out[i - 1] <= 1e-12 * Math.max(Math.abs(x), Math.abs(out[i - 1]))))
        throw unresolved();
    return out;
}
export function integrate(p, from, to) {
    // Exact antiderivative at the represented endpoints. Differencing before
    // conversion prevents losing a small lobe far from x=0 by cancellation.
    const scale = 360360n; // lcm(1,…,13)
    const ns = [0n, ...p.n.map((n, i) => n * (scale / BigInt(i + 1)))];
    const at = (x) => {
        const [a, b] = decimal(x);
        return { n: numerator(ns, a, b), d: b ** BigInt(ns.length - 1) };
    };
    const l = at(from), r = at(to);
    return ratio(r.n * l.d - l.n * r.d, l.d * r.d * scale * p.d);
}
/** Near a root, large expanded terms can cancel to fewer than a handful
 * of correct digits. Re-evaluate only those samples with the rational form. */
export function stableValue(p, x) {
    if (!Number.isFinite(x))
        return NaN;
    let y = 0, size = 0;
    for (let i = p.n.length - 1; i >= 0; i--) {
        const coefficient = Number(p.n[i]);
        y = y * x + coefficient;
        size = size * Math.abs(x) + Math.abs(coefficient);
    }
    if (!size || Number.isFinite(size) && Math.abs(y) > size * 1e-7)
        return y / Number(p.d);
    const [a, b] = decimal(x);
    return ratio(numerator(p.n, a, b), p.d * b ** BigInt(p.n.length - 1));
}
//# sourceMappingURL=math-polynomial.js.map