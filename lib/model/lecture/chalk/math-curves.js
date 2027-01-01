import { field, formula, numberStr as num, polySum } from './math-expression.js';
import { divide, fitRegions, gapOf, regionMark, windowFor } from './math-regions.js';
import { rootsOf, transform } from './math-polynomial.js';
export const curveKinds = ['curve', 'shift', 'vertex', 'probe', 'tangent', 'secant', 'integral', 'cross'];
export const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export function checked(value, note) {
    if (!Number.isFinite(value) || Math.abs(value) > 1e15)
        throw Error(note + ' is undefined or outside the drawable range');
    return value;
}
const different = (u, v) => Math.abs(u - v) > Math.max(1e-14, Math.max(Math.abs(u), Math.abs(v)) * 1e-12);
export const between = (x, lo, hi) => (x >= lo || !different(x, lo)) && (x <= hi || !different(x, hi));
// Numerically stable quadratic formula. For non-polynomial input we only claim the
// crossings actually found on the displayed interval, never a global root count.
function lowRoots([c, b, a]) {
    if (a === 0)
        return b !== 0 ? [-c / b] : c === 0 ? undefined : [];
    const d = b * b - 4 * a * c;
    if (!Number.isFinite(d))
        throw Error('Rescale the quadratic before solving');
    if (d < 0)
        return [];
    if (!d)
        return [-b / (2 * a)];
    const r = -(b + Math.sign(b || 1) * Math.sqrt(d)) / 2;
    return [r / a, c / r].sort((u, v) => u - v);
}
export function cutsBetween(f, u, v) {
    return f.cuts.some(test => {
        const a = test(u), b = test(v);
        return !Number.isFinite(a) || !Number.isFinite(b) || a === 0 || b === 0 || Math.sign(a) !== Math.sign(b);
    });
}
function zeros(fn, lo, hi, fs) {
    const n = 768, roots = [];
    let all = true;
    const add = (x) => {
        if (roots.every(r => Math.abs(x - r) > 1e-8 * Math.max(1, hi - lo)))
            roots.push(x);
        if (roots.length > 24)
            throw Error('More than 24 crossings. Specify a smaller interval');
    };
    let left = lo, y = fn(left);
    if (y === 0)
        add(lo);
    for (let i = 1; i <= n; i++) {
        const right = lo + (hi - lo) * i / n, z = fn(right);
        if (z !== 0 || y !== 0)
            all = false;
        if (z === 0 && y !== 0)
            add(right);
        if (y * z < 0 && Number.isFinite(y) && Number.isFinite(z) && !fs.some(f => cutsBetween(f, left, right))) {
            let l = left, h = right;
            for (let j = 0; j < 58; j++) {
                const m = (h + l) / 2, v = fn(m);
                if (Math.sign(v) === Math.sign(y))
                    l = m;
                else
                    h = m;
            }
            const x = (l + h) / 2;
            if (Math.abs(fn(x)) < 1e-7 * Math.max(1, Math.abs(y), Math.abs(z)))
                add(x);
        }
        left = right;
        y = z;
    }
    return all ? undefined : roots;
}
export function ordinate(c, x) {
    if (!between(x, c.lo, c.hi))
        throw Error('x lies outside ' + c.part.id + '’s interval');
    return checked(c.fn(x), c.part.id + '(' + x + ')');
}
function derivative(f, x) {
    if (f.poly)
        return checked(f.poly[1] + 2 * x * f.poly[2], 'slope');
    const h = 1e-5 * Math.max(1, Math.abs(x)), f0 = f.fn(x);
    const central = (r) => (f.fn(x + r) - f.fn(x - r)) / (2 * r);
    const d = central(h / 2), left = (f0 - f.fn(x - h / 2)) * 2 / h, right = (f.fn(x + h / 2) - f0) * 2 / h;
    if (!Number.isFinite(d) || Math.abs(central(h) - d) > 1e-4 * (1 + Math.abs(d)) ||
        Math.abs((left - right) - (2 * f0 - f.fn(x - h) - f.fn(x + h)) / (2 * h)) > 1e-4 * (1 + Math.abs(d)))
        throw Error('A two-sided tangent is not resolved here. Check for a corner, endpoint or pole');
    return checked(d, 'slope');
}
// Simpson quadrature at two resolutions. Refuse visibly non-converged or discontinuous cases.
export function areaValue(f, g, a, b, unsigned) {
    for (const c of (g ? [f, g] : [f])) {
        ordinate(c, a);
        ordinate(c, b);
    }
    if (a === b)
        return 0;
    const exact = gapOf(f, g);
    if (exact) {
        const r = divide(exact, [a, b]);
        return unsigned ? r.area : r.net;
    }
    const p = polySum(f.poly, g ? g.poly : [0, 0, 0]);
    if (p) {
        const part = (u, v) => (v - u) * (p[0] + p[1] * (u + v) / 2 + p[2] * (u * u + u * v + v * v) / 3);
        if (!unsigned)
            return checked(part(a, b), 'integral');
        const xs = [Math.min(a, b), ...(lowRoots(p) ?? []).filter(x => x > Math.min(a, b) && x < Math.max(a, b)), Math.max(a, b)];
        return checked(xs.slice(1).reduce((r, x, i) => r + Math.abs(part(xs[i], x)), 0), 'area');
    }
    const sample = (n) => {
        const h = (b - a) / n;
        let sum = 0, u = a;
        for (let i = 0; i <= n; i++) {
            const x = a + i * h, v = checked(f.fn(x) - (g ? g.fn(x) : 0), 'integrand');
            if (f.cuts.length && cutsBetween(f, u, x) || g && g.cuts.length && cutsBetween(g, u, x))
                throw Error('Split at the discontinuity before integrating');
            sum += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * (unsigned ? Math.abs(v) : v);
            u = x;
        }
        return sum * (unsigned ? Math.abs(h) : h) / 3;
    };
    const coarse = sample(320), fine = sample(960);
    if (Math.abs(coarse - fine) > 1e-5 * Math.max(1, Math.abs(fine)))
        throw Error('Numerical integral does not converge. Narrow the interval');
    return checked(fine, 'integral');
}
function operation(p, plots, zh, offset) {
    const ref = (id) => {
        const f = plots.find(q => q.part.id === id);
        if (!f)
            throw Error(p.id + ' needs curve ' + String(id));
        return f;
    };
    const f = ref(p.f), g = p.g === undefined ? undefined : ref(p.g);
    const both = g ? f.part.id + ' − ' + g.part.id : f.part.id;
    if (p.kind === 'integral') {
        if (p.unsigned !== undefined && typeof p.unsigned !== 'boolean')
            throw Error('unsigned must be a boolean');
        for (const k of ['enclosed', 'split'])
            if (p[k] !== undefined && typeof p[k] !== 'boolean')
                throw Error(k + ' must be a boolean');
        if (p.enclosed || p.split || p.stage !== undefined)
            return regionMark(p, f, g, zh, offset);
        const from = field(p.from, p.id + '.from'), to = field(p.to, p.id + '.to');
        const value = areaValue(f, g, from, to, p.unsigned === true);
        const label = p.unsigned ? (zh ? '几何面积' : 'Geometric area') : (zh ? '定积分' : 'Signed integral');
        let note = label + ' · ' + both + '  [' + num(from) + ', ' + num(to) + '] ≈ ' + num(value);
        let sum;
        if (p.slices !== undefined) {
            const N = field(p.slices, 'slices', 128);
            if (!Number.isInteger(N) || N < 1)
                throw Error('Use 1–128 midpoint rectangles');
            const dx = (to - from) / N;
            sum = seq(N, i => {
                const x = from + (i + .5) * dx, h = f.fn(x) - (g?.fn(x) ?? 0);
                return checked(p.unsigned ? Math.abs(h * dx) : h * dx, 'midpoint rectangle');
            }).reduce((a, b) => a + b, 0);
            note += ' · ' + N + (zh ? ' 个中点矩形 ≈ ' : ' midpoints ≈ ') + num(sum);
        }
        return { part: p, f, g, note, label, value, sum };
    }
    if (p.kind === 'cross') {
        if (p.adaptive !== undefined && typeof p.adaptive !== 'boolean')
            throw Error('adaptive must be a boolean');
        let lo = Math.max(f.lo, g?.lo ?? f.lo), hi = Math.min(f.hi, g?.hi ?? f.hi);
        if (lo > hi)
            throw Error('The two curves have no interval in common');
        const poly = polySum(f.poly, g ? g.poly : [0, 0, 0]);
        const exact = gapOf(f, g);
        const found = exact ? rootsOf(exact, p.adaptive ? undefined : [lo, hi]) : poly ? lowRoots(poly) : zeros(x => f.fn(x) - (g?.fn(x) ?? 0), lo, hi, g ? [f, g] : [f]);
        if (p.adaptive && exact && found?.length && (exact.n.length > 3 || found.some(x => !between(x, lo, hi)))) {
            ;
            [lo, hi] = windowFor(found);
            for (const c of g ? [f, g] : [f]) {
                c.lo = lo;
                c.hi = hi;
                c.samples = seq(401, i => checked(c.fn(lo + (hi - lo) * i / 400), 'y'));
            }
        }
        const label = (exact || poly ? (zh ? '区间内' : 'In range · ') : (zh ? '采样检出的' : 'Sampled ')) + (g ? (zh ? '交点' : 'intersections') : (zh ? '零点' : 'zeros'));
        if (!found)
            return { part: p, f, g, label, note: exact || poly ? (zh ? '两条图线在区间内重合。' : 'The graphs coincide over this interval.') : (zh ? '采样值重合，不能据此数出孤立的交点。' : 'The samples coincide. No isolated intersection count.') };
        const roots = found.filter(x => between(x, lo, hi));
        const coords = roots.map(x => '(' + num(x) + ', ' + num(g ? ordinate(f, x) : 0) + ')');
        const note = label + ' · ' + (coords.length ? coords.join('  ') : exact || poly ? (zh ? '无' : 'none') : (zh ? '未找到，采样可能漏掉相切点。' : 'none found. Tangencies may be missed.'));
        return { part: p, f, g, roots, label, note, value: exact || poly ? roots.length : undefined };
    }
    if (p.kind === 'vertex') {
        if (!f.poly || !f.poly[2])
            throw Error('A parabola vertex requires a nonzero quadratic coefficient');
        const x = -f.poly[1] / (2 * f.poly[2]), y = ordinate(f, x), label = zh ? '顶点纵坐标' : 'Vertex height';
        return { part: p, f, x, y, label, value: y, note: (zh ? '顶点' : 'Vertex') + ' (' + num(x) + ', ' + num(y) + ')' };
    }
    const x = field(p.x, p.id + '.x'), y = ordinate(f, x);
    if (p.kind === 'secant' && p.h !== 0) {
        const h = field(p.h, p.id + '.h'), second = x + h;
        if (!different(x, second))
            throw Error('Use h = 0 for the limiting tangent');
        const slope = checked((ordinate(f, second) - y) / h, 'secant slope');
        const label = zh ? '割线斜率' : 'Secant slope';
        return { part: p, f, x, y, second, slope, note: 'Δx = ' + num(h) + ' · ' + label + ' ≈ ' + num(slope), label, value: slope };
    }
    const tangent = p.kind === 'tangent' || p.kind === 'secant', slope = tangent ? derivative(f, x) : undefined;
    const label = tangent ? (zh ? '切线斜率' : 'Tangent slope') : f.part.id + '(' + num(x) + ')';
    const note = (tangent ? '(' + num(x) + ', ' + num(y) + ')  ' : '') + label + ' ≈ ' + num(slope ?? y);
    return { part: p, f, x, y, slope, note, label, value: slope ?? y };
}
function shifted(p, source, serial) {
    const x = field(p.dx ?? 0, 'dx'), y = field(p.dy ?? 0, 'dy'), sx = field(p.sx ?? 1, 'sx'), sy = field(p.sy ?? 1, 'sy');
    if (sx === 0)
        throw Error('Horizontal stretch must be nonzero');
    const arg = (v) => (v - x) / sx, fn = (v) => sy * source.fn(arg(v)) + y;
    const u = source.lo * sx + x, v = source.hi * sx + x;
    const lo = field(Math.min(u, v), 'shift bounds'), hi = field(Math.max(u, v), 'shift bounds');
    if (!different(lo, hi))
        throw Error('The transformed interval is too narrow');
    const samples = seq(401, i => fn(lo + i * (hi - lo) / 400));
    if (!samples.some(v => Number.isFinite(v) && Math.abs(v) < 1e15))
        throw Error('No visible transformed values');
    const name = /^[a-zA-Z]$/.test(source.part.id) ? source.part.id : 'f';
    const delta = (a) => a === 0 ? '' : (a < 0 ? '-' : '+') + Math.abs(a);
    const tex = (sy === 1 ? '' : sy + '\\,') + name + '\\left(' + (sx === 1 ? 'x' + delta(-x) : '\\frac{x' + delta(-x) + '}{' + sx + '}') + '\\right)' + delta(y);
    let poly;
    if (source.poly) {
        const [c, b, a] = source.poly;
        poly = [y + sy * (c - x * b / sx + a * (x / sx) ** 2), sy * (b - 2 * a * x / sx) / sx, sy * a / (sx * sx)];
    }
    const part = { ...p, fn: sy + '·' + source.part.id + '((x' + delta(-x) + ')/' + sx + ')' + delta(y) };
    return { fn, poly, coefficients: transform(source.coefficients, x, y, sx, sy), tex, part, serial, lo, hi, samples, cuts: source.cuts.map(test => z => test(arg(z))), params: [] };
}
export function curvesFor(scene, zh) {
    const pieces = scene.parts.filter(p => curveKinds.includes(p.kind)), plots = [];
    const marks = pieces.filter(p => p.kind !== 'curve' && p.kind !== 'shift');
    if (pieces.length - marks.length > 6 || marks.length > 12)
        throw Error('Show at most 6 curves and 12 probes at a time');
    for (const part of pieces.filter(p => p.kind === 'curve')) {
        if (typeof part.fn !== 'string')
            throw Error(part.id + ' needs fn');
        const vars = new Map((scene.vars ?? []).map(v => [v.name, v.value]));
        for (const [k, v] of Object.entries(part))
            if (/^[a-z]$/.test(k))
                vars.set(k, field(v, k));
        const expr = formula(part.fn, vars);
        const lo = field(part.xMin ?? -5, 'xMin'), hi = field(part.xMax ?? 5, 'xMax');
        if (hi <= lo || !different(hi, lo))
            throw Error('Use two distinct bounds with xMin < xMax');
        const samples = seq(401, i => expr.fn(lo + i * (hi - lo) / 400));
        if (!samples.some(n => Number.isFinite(n) && Math.abs(n) < 1e15))
            throw Error('This expression has no drawable points here');
        plots.push({ ...expr, part, lo, hi, samples, serial: plots.length });
    }
    const pending = pieces.filter(p => p.kind === 'shift');
    while (pending.length) {
        const index = pending.findIndex(p => plots.some(f => f.part.id === p.of));
        if (index < 0)
            throw Error('Check the source curve or cyclic shift references');
        const child = pending.splice(index, 1)[0];
        plots.push(shifted(child, plots.find(f => f.part.id === child.of), plots.length));
    }
    let offset = 0;
    const operations = marks.map(p => {
        const m = operation(p, plots, zh, offset);
        offset += m.region?.sections.length ?? 0;
        return m;
    });
    fitRegions(operations);
    return { plots, marks: operations };
}
//# sourceMappingURL=math-curves.js.map