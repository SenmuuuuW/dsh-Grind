import { args, compile, firstSample, gates, indexAt, invalid, num, sampling, source, sources } from './signal-network.js';
function safe(x, p) {
    if (x === null)
        return null;
    if (!Number.isFinite(x) || Math.abs(x) > 1e15)
        invalid(`${p.id} 超过此图数值范围 ±10¹⁵ / magnitude out of range`);
    return x === 0 ? 0 : x;
}
function logic(x, p) {
    if (x !== null && x !== 0 && x !== 1)
        invalid(`${p.id} 需要 0/1 输入，可先接 threshold / binary input required`);
    return x;
}
function truth(p, a) {
    const k = p.kind;
    const bits = a.map(x => logic(x, p));
    const unknown = bits.includes(null);
    const v = k.endsWith('and') ? bits.includes(0) ? 0 : unknown ? null : 1 :
        (k === 'xor' || k === 'xnor') ? unknown ? null : bits.reduce((x, y) => x ^ y, 0) :
            bits.includes(1) ? 1 : unknown ? null : 0;
    return v === null ? null : k.startsWith('n') || k === 'xnor' ? 1 - v : v;
}
export function weight(p, i) { return p.weights?.[i] ?? 1; }
function algebra(p, a) {
    if (gates.includes(p.kind))
        return truth(p, a);
    if (a.includes(null))
        return null;
    const v = a, x = v[0];
    switch (p.kind) {
        case 'gain': return x * num(p, 'gain') + num(p, 'bias', 0);
        case 'sum': return v.reduce((s, y, i) => s + y * weight(p, i), 0);
        case 'mul': return v.reduce((s, y) => s * y, 1);
        case 'compare': return +(x >= v[1]);
        case 'threshold': return +(x >= num(p, 'level'));
        case 'bipolar':
            logic(x, p);
            return 1 - 2 * x;
        case 'clip': return Math.max(num(p, 'min'), Math.min(num(p, 'max'), x));
        default: return invalid(`未实现 / unsupported ${p.kind}`);
    }
}
/**
 * Compile one continuous scalar state with arbitrary affine feedback wiring.
 * Between breakpoints, u = m*y + c, dy/dt = (K*m−1)y/τ + K*c/τ.
 * Reject additional dynamics rather than quietly inserting a sample delay.
 */
function affine(net, plant, n) {
    const cache = new Map(), visiting = new Set();
    function form(id) {
        if (id === plant.id)
            return [1, 0];
        const cached = cache.get(id);
        if (cached)
            return cached;
        if (visiting.has(id))
            invalid(`${id} 存在瞬时闭环 / algebraic loop`);
        visiting.add(id);
        const p = net.byId.get(id);
        let value;
        if (p.kind === 'sum') {
            value = args(p).reduce(([m, c], ref, i) => {
                const [x, y] = form(ref), a = weight(p, i);
                return [m + x * a, c + y * a];
            }, [0, 0]);
        }
        else if (p.kind === 'gain') {
            const [m, c] = form(p.input), a = num(p, 'gain');
            value = [m * a, c * a + num(p, 'bias', 0)];
        }
        else if (['step', 'bits', 'pulse', 'clock', 'seq'].includes(p.kind)) {
            value = [0, source(p, n, net.dt)];
        }
        else
            invalid(`${plant.id} 连续环只支持单一一阶状态、分段常值源和加权和 / single-state affine feedback only`);
        cache.set(id, value);
        visiting.delete(id);
        return value;
    }
    return form(plant.input);
}
function nextLag(net, p, n, u, y) {
    const gain = num(p, 'gain', 1), tau = num(p, 'tau');
    if (!p.continuous && n === 0)
        return num(p, 'initial', 0);
    const [m, c] = p.continuous ? affine(net, p, Math.max(0, n - 1)) : [0, u];
    if (n === 0)
        return num(p, 'initial', 0);
    if (y === null || c === null)
        return null;
    const slope = gain * m - 1, h = net.dt / tau;
    const rise = slope === 0 ? h : Math.expm1(slope * h) / slope;
    return y + (slope * y + gain * c) * rise;
}
function filter(p, n, now, prev) {
    const b = p.b, a = p.a ?? [1];
    let y = 0;
    for (let j = 0; j < b.length && j <= n; j++) {
        if (b[j] === 0)
            continue;
        const x = j ? prev(p.input, n - j) : now();
        if (x === null)
            return null;
        y += b[j] * x;
    }
    for (let j = 1; j < a.length && j <= n; j++) {
        if (a[j] === 0)
            continue;
        const x = prev(p.id, n - j);
        if (x === null)
            return null;
        y -= a[j] * x;
    }
    return y / a[0];
}
/** Frame is zero-based, k and n−k are the actual signed sequence indices. */
export function products(net, p, frame) {
    const ids = args(p), a = net.byId.get(ids[0]), b = net.byId.get(ids[1]);
    const x = a.values, h = b.values;
    const x0 = firstSample(a), h0 = firstSample(b), n = indexAt(net, frame);
    const v = [];
    for (let k = Math.max(x0, n - h0 - h.length + 1); k <= n - h0 && k < x0 + x.length; k++) {
        const left = x[k - x0], right = h[n - k - h0];
        v.push({ k, left, right, term: left * right });
    }
    return v;
}
/** Read-only expansion of the finite sum over x. The solver still sums only
 * the intersection via products(). An explicit 0 in h is never padding. */
export function columns(net, p, frame = net.at) {
    const ids = args(p), a = net.byId.get(ids[0]), b = net.byId.get(ids[1]);
    const x = a.values, h = b.values;
    const x0 = firstSample(a), h0 = firstSample(b), n = indexAt(net, frame);
    return x.map((left, i) => {
        const k = x0 + i, j = n - k, offset = j - h0;
        const padded = offset < 0 || offset >= h.length;
        const right = padded ? 0 : h[offset];
        return { k, j, left, right, padded, term: padded ? 0 : left * right };
    });
}
export function solve(scene) {
    const net = compile(scene);
    const { byId, parts, dt, end, at } = net;
    const edges = new Map();
    const wire = new Map();
    const held = new Map();
    const samplers = parts.filter(sampling);
    for (const p of parts)
        wire.set(p.id, []);
    for (const p of samplers) {
        const sampleZero = p.initial === 'source';
        held.set(p.id, sampleZero ? source(byId.get(p.input), 0, dt ?? 1) : p.initial === 'X' ? null : num(p, 'initial'));
        edges.set(p.id, sampleZero ? [0] : []);
    }
    const prev = (id, n = at) => wire.get(id)[n];
    const active = new Set();
    const memo = new Map();
    for (let n = 0; n <= end; n++) {
        memo.clear();
        function evaluate(p) {
            const x = p.input;
            if (sources.includes(p.kind))
                return source(p, indexAt(net, n), dt ?? 1);
            if (sampling(p))
                return held.get(p.id);
            switch (p.kind) {
                case 'delay': return n < num(p, 'lag') ? num(p, 'initial', 0) : prev(x, n - num(p, 'lag'));
                case 'filter': return filter(p, n, () => get(x), prev);
                case 'conv': return products(net, p, n).reduce((s, t) => s + t.term, 0);
                case 'lag': return nextLag(net, p, n, n ? prev(x, n - 1) : null, n ? prev(p.id, n - 1) : null);
                case 'integral': {
                    if (!n)
                        return num(p, 'initial', 0);
                    const last = prev(p.id, n - 1), v = prev(x, n - 1);
                    return last === null || v === null ? null : last + dt * v;
                }
            }
            return algebra(p, args(p).map(get));
        }
        function get(id) {
            if (memo.has(id))
                return memo.get(id);
            if (active.has(id))
                invalid(`${id} 瞬时环路，请明确加入储能或延时 / algebraic loop; add state or delay`);
            active.add(id);
            const p = byId.get(id);
            const v = safe(evaluate(p), p);
            memo.set(id, v);
            active.delete(id);
            return v;
        }
        // Edge-triggered elements read all OLD Qs together, independently of classroom insertion order.
        // A primary D change on the clock tick cannot be resolved with this ideal discrete model.
        const pending = new Map();
        if (n)
            for (const p of samplers) {
                const clk = p.clock, d = p.input, high = +(p.edge !== 'fall');
                if (prev(clk, n - 1) === high || get(clk) !== high)
                    continue;
                const value = get(d);
                edges.get(p.id).push(n);
                pending.set(p.id, p.kind === 'dff' && value !== prev(d, n - 1) ? null : value);
            }
        if (pending.size) {
            for (const [id, v] of pending)
                held.set(id, v);
            memo.clear();
        }
        for (const p of parts) {
            if (p.kind === 'dff')
                logic(get(p.input), p);
            wire.get(p.id).push(get(p.id));
        }
    }
    return { ...net, wire, edges, atWire: prev };
}
//# sourceMappingURL=signal-solve.js.map