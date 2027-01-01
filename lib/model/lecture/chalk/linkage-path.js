import { deg, dot, norm, perp, sub, tau } from './linkage-machine.js';
import { pose } from './linkage-solve.js';
function roots(x, mode, phase) {
    if (!Number.isFinite(x) || Math.abs(x) > 1 + 1e-13)
        return [];
    const v = Math.max(-1, Math.min(1, x));
    return mode === 'cos' ? [phase + Math.acos(v), phase - Math.acos(v)] : [phase + Math.asin(v), phase + Math.PI - Math.asin(v)];
}
function lineAngles(a, s) {
    const k = dot(sub(a.p, s.rail), perp(s.u)), az = Math.atan2(s.u.y, s.u.x);
    const out = [];
    for (const sign of [1, -1]) {
        // Tangency: the perpendicular from the crank pin equals the rod length.
        out.push({ what: 'singular', angles: roots((sign * s.r - k) / a.r, 'sin', az) });
        // At a reverse dead centre the crank and connecting link lie on a
        // common line. The corresponding distance to the pin is r ± L.
        out.push({ what: 'dead', angles: roots(-k / (a.r + sign * s.r), 'sin', az) });
    }
    return out;
}
function circleAngles(a, j) {
    if (j.b.kind !== 'gear' && j.b.kind !== 'pivot')
        return [];
    const d = sub(j.b.p, a.p), k = norm(d), az = Math.atan2(d.y, d.x);
    const triangle = (radius, opposite) => {
        return roots((k * k + radius * radius - opposite * opposite) / (2 * k * radius), 'cos', az);
    };
    const out = [];
    for (const sign of [1, -1]) {
        out.push({ what: 'singular', angles: triangle(a.r, j.ra + sign * j.rb) });
        out.push({ what: 'dead', angles: triangle(a.r + sign * j.ra, j.rb) });
    }
    return out;
}
/** Exact geometric events for the first dyad after a crank. Reject the
 * other assembly branch by checking the original constraints at the angle. */
export function landmarks(m) {
    const out = [];
    if (!m.sweep)
        return out;
    for (const link of m.links) {
        if ((link.kind !== 'joint' && link.kind !== 'slider') || link.a.kind !== 'crank')
            continue;
        const a = link.a, lo = a.phase + a.gain * m.start, d = a.gain * m.sweep, hi = lo + d;
        if (Math.abs(d) > 8 * tau)
            continue;
        const candidates = link.kind === 'slider' ? lineAngles(a, link) : circleAngles(a, link);
        for (const { what, angles } of candidates)
            for (const target of angles) {
                const first = Math.ceil((Math.min(lo, hi) - target) / tau - 1e-12);
                const last = Math.floor((Math.max(lo, hi) - target) / tau + 1e-12);
                for (let k = first; k <= last; k++) {
                    const f = (target + k * tau - lo) / d;
                    if (f < -1e-10 || f > 1 + 1e-10)
                        continue;
                    const fraction = Math.min(1, Math.max(0, f)), s = pose(m, fraction).states.get(link.id);
                    if (!s?.[what] || out.some(q => q.id === link.id && q.what === what && Math.abs(q.fraction - fraction) < 1e-10))
                        continue;
                    out.push({ what, id: link.id, fraction, sweep: Math.abs(m.sweep) * fraction / deg });
                }
            }
    }
    return out.sort((a, b) => a.fraction - b.fraction);
}
/** The clock is uniform in input angle. Critical positions are *additional
 * plot samples*, never shifted playback ticks. Preserve gaps in infeasible arcs. */
export function path(m) {
    const turns = Math.max(0, ...m.links.map(n => n.kind === 'crank' ? Math.abs(n.gain * m.sweep) / tau : 0));
    const fast = turns > 8, marks = landmarks(m);
    const count = !m.end ? 0 : fast ? m.end : m.links.length ? Math.max(120, Math.ceil(72 * turns)) : 12;
    const times = new Set([0]);
    for (let j = 1; j <= count; j++)
        times.add(j / count);
    let prior = 0;
    for (const event of marks) {
        times.add(event.fraction);
        if (event.what === 'singular') {
            times.add((prior + event.fraction) / 2);
            prior = event.fraction;
        }
    }
    if (prior && prior < 1)
        times.add((prior + 1) / 2);
    const samples = [...times].sort((a, b) => a - b).map(t => pose(m, t));
    return { samples, marks, fast, blocked: samples.some(p => p.stops.length > 0),
        singular: samples.some(p => [...p.states.values()].some(s => s.singular)) };
}
export function driveExtent(m, link) {
    if (link.a.kind !== 'crank')
        return;
    const e = Math.abs(dot(sub(link.a.p, link.rail), perp(link.u))), L = link.r, r = link.a.r;
    if (L <= e + r)
        return;
    // On a regular full turn the right or left assembly has the same stroke.
    const upper = Math.sqrt((L + r - e) * (L + r + e)), lower = Math.sqrt((L - r - e) * (L - r + e));
    const stroke = 4 * L * r / (upper + lower);
    const base = dot(sub(link.a.p, link.rail), link.u);
    return { min: base + (link.branch > 0 ? lower : -upper), max: base + (link.branch > 0 ? upper : -lower), stroke,
        traversed: Math.abs(link.a.gain * m.sweep) >= tau - 1e-10 };
}
//# sourceMappingURL=linkage-path.js.map