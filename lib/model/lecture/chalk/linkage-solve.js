import { add, cross, deg, dot, mul, norm, origin, perp, radial, sub, tau } from './linkage-machine.js';
const roundoff = (...values) => 32 * Number.EPSILON * Math.max(...values.map(Math.abs));
const spinning = (d, v) => cross(d, v) / dot(d, d);
const collinear = (u, v) => Math.abs(cross(u, v)) <= roundoff(norm(u) * norm(v));
function slide(n, a) {
    const normal = perp(n.u), d = sub(a.p, n.rail), q = dot(d, n.u), h = dot(d, normal);
    const gap = n.r - Math.abs(h), eps = roundoff(n.r, h);
    if (gap < -eps)
        return { node: n, reason: 'rail', distance: Math.abs(h) };
    const tangent = Math.abs(gap) <= eps;
    const span = tangent ? 0 : n.branch * Math.sqrt(gap * (n.r + Math.abs(h)));
    const travel = q + span, p = add(n.rail, mul(n.u, travel));
    if (tangent || !a.v)
        return { p, travel, singular: true };
    // Differentiate |B−A|²=L² with B = rail + s·u.
    const rod = sub(p, a.p), raw = dot(rod, a.v) / span;
    const dead = n.a.kind === 'crank' && collinear(sub(a.p, n.a.p), rod);
    const rate = dead ? 0 : raw;
    return { p, v: mul(n.u, rate), travel, rate, dead };
}
function meet(n, a, b) {
    const d = sub(b.p, a.p), len = norm(d), outer = n.ra + n.rb, inner = Math.abs(n.ra - n.rb);
    const eps = roundoff(n.ra, n.rb, len);
    if (len <= eps)
        return { node: n, reason: inner <= eps ? 'underdetermined' : 'coincident', distance: len };
    if (len > outer + eps || len < inner - eps)
        return { node: n, reason: len > outer ? 'far' : 'near', distance: len };
    const u = mul(d, 1 / len), along = (len + (n.ra - n.rb) * (n.ra + n.rb) / len) / 2;
    const tangent = Math.abs(len - outer) <= eps || Math.abs(len - inner) <= eps;
    const height = tangent ? 0 : Math.sqrt((outer - len) * (outer + len) * (len - inner) * (len + inner)) / (2 * len);
    const p = add(a.p, add(mul(u, along), mul(perp(u), n.branch * height)));
    const f = sub(p, a.p), g = sub(p, b.p), angle = Math.atan2(g.y, g.x);
    if (tangent || !a.v || !b.v)
        return { p, angle, singular: true };
    // Two constant-length constraints, differentiated once, give a 2×2
    // linear system. Do not divide by the determinant at a singularity.
    const k = cross(f, g), us = dot(f, a.v), vs = dot(g, b.v);
    if (!k)
        return { p, angle, singular: true };
    const v = { x: (us * g.y - vs * f.y) / k, y: (vs * f.x - us * g.x) / k };
    const dead = n.a.kind === 'crank' && (n.b.kind === 'pivot' || n.b.kind === 'gear') && collinear(sub(a.p, n.a.p), f);
    return { p, v: dead ? origin : v, angle, gain: dead ? 0 : spinning(g, sub(v, b.v)), dead };
}
function moving(n, states, input) {
    if (n.kind === 'pivot')
        return { p: n.p, v: origin };
    if (n.kind === 'gear' || n.kind === 'crank') {
        const angle = n.phase + n.gain * input;
        if (n.kind === 'gear')
            return { p: n.p, v: origin, angle, gain: n.gain };
        const radius = mul(radial(angle), n.r);
        return { p: add(n.p, radius), v: mul(perp(radius), n.gain), angle, gain: n.gain };
    }
    const a = states.get(n.a.id);
    if (!a)
        return { node: n, reason: 'upstream', distance: 0 };
    if (n.kind === 'slider')
        return slide(n, a);
    const b = states.get(n.b.id);
    if (!b)
        return { node: n, reason: 'upstream', distance: 0 };
    if (n.kind === 'joint')
        return meet(n, a, b);
    const d = sub(b.p, a.p), length = norm(d);
    if (!length && n.offset)
        return { node: n, reason: 'coincident', distance: 0 };
    const side = length ? mul(perp(d), n.offset / length) : origin;
    const p = add(a.p, add(mul(d, n.fraction), side));
    if (!a.v || !b.v)
        return { p, singular: true };
    const dv = sub(b.v, a.v), gain = length ? spinning(d, dv) : 0;
    return { p, v: add(a.v, add(mul(dv, n.fraction), mul(perp(side), gain))) };
}
export function read(m, state, delta) {
    switch (m.quantity) {
        case 'x': return state.p.x;
        case 'y': return state.p.y;
        case 'position': return state.travel;
        case 'rate': return state.rate;
        case 'angle': return state.angle === undefined ? undefined : state.angle / deg;
        case 'rpm': return state.gain === undefined ? undefined : state.gain * m.rpm;
        case 'turns': return state.gain === undefined ? undefined : state.gain * delta / tau;
        case 'speed':
            if (!state.v)
                return undefined;
            return state.rate !== undefined ? state.rate * m.rpm * tau / 60 : norm(state.v) * Math.abs(m.rpm) * tau / 60;
    }
}
export function readingUnit(m, zh) {
    const length = m.length || (zh ? '长度单位' : 'units');
    switch (m.quantity) {
        case 'angle': return '°';
        case 'rpm': return 'rpm';
        case 'turns': return zh ? '圈' : 'turns';
        case 'speed': return length + '/s';
        case 'rate': return length + '/rad';
        default: return m.length;
    }
}
export function pose(m, fraction = m.end ? m.at / m.end : 0) {
    const delta = m.sweep * fraction, input = m.start + delta;
    const states = new Map(), stops = [];
    for (const n of m.ordered) {
        const s = moving(n, states, input);
        if ('reason' in s)
            stops.push(s);
        else
            states.set(n.id, s);
    }
    const output = states.get(m.output.id);
    return { states, stops, input, delta, fraction, output, reading: output ? read(m, output, delta) : undefined };
}
export function labelOf(n) { return String(n.part.label ?? n.id); }
//# sourceMappingURL=linkage-solve.js.map