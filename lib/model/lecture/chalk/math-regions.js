import { bandName } from './math-region-key.js';
import { add, integrate, rootsOf, scalar, stableValue } from './math-polynomial.js';
import { field, numberStr as n } from './math-expression.js';
export const gapOf = (f, g) => add(f.coefficients, g ? g.coefficients : scalar(0));
export const letter = (i) => bandName(i);
export function boundName(x, r) {
    const xs = [...r.roots, r.from, r.to];
    for (const digits of [6, 9, 12, 15]) {
        const shown = n(x, digits);
        if (!xs.some(y => y !== undefined && y !== x && n(y, digits) === shown))
            return shown;
    }
    return String(x);
}
function finite(x) {
    if (!Number.isFinite(x) || Math.abs(x) > 1e15)
        throw Error('The area is outside the drawable range');
    return x;
}
/** A distant near miss should still look like a gap. A few local samples
 * set the viewing scale only; the root count is already known independently. */
function gapWindow(gap) {
    const d = gap.n.slice(1).map((n, i) => n * BigInt(i + 1));
    const candidates = d.length > 1 ? rootsOf({ n: d, d: gap.d }, [-1e8, 1e8]) ?? [] : [0];
    if (!candidates.length)
        return;
    const size = (x) => Math.abs(stableValue(gap, x));
    const x = candidates.reduce((a, b) => size(a) < size(b) ? a : b), distance = size(x);
    if (!(distance > 0) || !Number.isFinite(distance))
        return;
    let radius = 1;
    for (let i = 0; i < 28 && Math.max(size(x - radius), size(x + radius)) > distance * 6; i++)
        radius /= 2;
    const lo = Math.max(-1e8, x - radius), hi = Math.min(1e8, x + radius);
    if (hi - lo <= 1e-12 * Math.max(1, Math.abs(x)))
        return;
    return { x, distance, lo, hi };
}
/** Split at every distinct root, even a contact without a change of order.
 * A geometric area adds vertical distances. An integral follows its limits.
 * https://openstax.org/books/calculus-volume-1/pages/6-1-areas-between-curves */
export function divide(gap, limits, stage = 14) {
    if (!Number.isInteger(stage) || stage < 0 || stage > 14)
        throw Error('stage must be a whole number from 0 to 14');
    const span = limits ? [Math.min(...limits), Math.max(...limits)] : undefined;
    const found = rootsOf(gap, span);
    const roots = found ?? [], same = !found, sections = [];
    const auto = !limits;
    const blank = { roots, sections, same, shown: 0, total: true, auto, direction: 1 };
    if (!limits && roots.length < 2)
        return { ...blank, contact: roots.length === 1 && gap.n.length % 2 === 1,
            approach: roots.length || same ? undefined : gapWindow(gap) };
    const from = limits?.[0] ?? roots[0], to = limits?.[1] ?? roots.at(-1);
    const direction = from <= to ? 1 : -1;
    const low = Math.min(from, to), high = Math.max(from, to);
    const xs = [low, ...roots.filter(x => x > low && x < high), high];
    for (let i = 1; i < xs.length && !same; i++) {
        const a = xs[i - 1], b = xs[i];
        if (a === b)
            continue;
        const v = finite(integrate(gap, a, b));
        if (!v || b - a <= 1e-12 * Math.max(Math.abs(a), Math.abs(b)))
            throw Error('The interval is too narrow. Rescale x.');
        sections.push({ a, b, above: v > 0, signed: direction * v, area: Math.abs(v) });
    }
    const area = finite(sections.reduce((s, m) => s + m.area, 0)), net = finite(integrate(gap, from, to));
    const shown = Math.min(stage, sections.length);
    return { roots, sections, shown, total: stage > sections.length, from, to, area, net, same, auto, direction };
}
export function regionText(r, zh) {
    if (r.auto && !r.sections.length) {
        if (r.same)
            return zh ? '两条边界重合，围不出有面积的区域。' : 'The boundaries coincide. They enclose no region.';
        if (!r.roots.length)
            return zh ? '两条边界没有交点，围不成封闭区域。' : 'The boundaries do not meet. There is no enclosed region.';
        const x = boundName(r.roots[0], r);
        const how = r.contact ? (zh ? '两条边界相切，没有换边。' : 'The curves touch without switching order. ') : '';
        return how + (zh ? '只有 1 个交点，x ≈ ' + x + '。缺少另一端，围不成封闭区域。' :
            'Only one meeting at x ≈ ' + x + '. There is no second endpoint to enclose a region.');
    }
    if (!r.sections.length)
        return r.same ? (zh ? '边界重合，竖直距离处处为 0。' : 'The boundaries coincide. Every vertical gap is 0.') :
            (zh ? '上下限相同，区间宽度是 0。' : 'The limits agree. The interval has zero width.');
    if (!r.shown)
        return zh ? '先找两条边界同高的位置，再逐段比较上下。' : 'Locate equal heights, then compare the order on each interval.';
    if (!r.total) {
        const k = r.shown - 1;
        if (k === 0)
            return zh ? '在两端之间取一个横坐标，竖直线段的长度就是这条窄带的高度。' :
                'Take a point between the endpoints. The vertical gap gives the strip height.';
        return r.sections[k].above === r.sections[k - 1].above ?
            (zh ? '这里两条边界相切，左右两段的上下顺序相同。' : 'The boundaries touch. Their order stays the same on both sides.') :
            (zh ? '经过这个交点，上下顺序交换，带符号的贡献也变号。' : 'The boundaries switch order here. The signed contribution changes sign.');
    }
    if (r.direction < 0)
        return zh ? '交换上下限，定积分变号。两条边界之间的距离不变。' : 'Reversing the limits flips the integral. The distances stay unchanged.';
    const pos = r.sections.some(s => s.above), neg = r.sections.some(s => !s.above);
    if (pos && neg)
        return zh ? '定积分里，正负两部分会相抵。求面积时，每段都按上方减下方。' :
            'Opposite signs cancel in the integral. Area always uses the upper height minus the lower.';
    if (neg)
        return zh ? '第一条边界在下方，按原顺序积分是负数。算面积要把顺序倒过来。' :
            'The first boundary stays below the other. Its integral is negative. Reverse the subtraction for area.';
    return zh ? '第一条边界始终不低于另一条，所以这里的定积分和面积一样大。' :
        'The first boundary stays on or above the other. Here the integral equals the area.';
}
export function sectionText(r, i, f, g, zh, offset = 0) {
    const s = r.sections[i], a = boundName(s.a, r), b = boundName(s.b, r);
    const gap = s.above ? f + ' − ' + g : g + ' − ' + f;
    return letter(i + offset) + ' [' + a + ', ' + b + '] ' + (zh ? '上减下用 ' : 'upper − lower: ') + gap + (zh ? '，面积 ≈ ' : ', area ≈ ') + n(s.area);
}
export function regionMark(p, f, g, zh, offset = 0) {
    if (p.slices !== undefined)
        throw Error('Use a separate integral for midpoint rectangles');
    const gap = gapOf(f, g);
    if (!gap)
        throw Error('For automatic splitting use polynomials of degree ≤ 12 with finite coefficients');
    if (p.cursor !== undefined && field(p.cursor, 'cursor', 1) < 0)
        throw Error('Use a cursor between 0 and 1');
    const a = String(f.part.id), b = g?.part.id ?? '0';
    if (p.enclosed === true && (p.from !== undefined || p.to !== undefined))
        throw Error('Use either enclosed:true or fixed limits');
    const bounds = p.enclosed === true ? undefined : [field(p.from, p.id + '.from'), field(p.to, p.id + '.to')];
    const r = divide(gap, bounds, p.stage === undefined ? 14 : field(p.stage, 'stage'));
    const part = { ...p, from: r.from, to: r.to };
    const label = p.unsigned ? (zh ? '几何面积' : 'Geometric area') : (zh ? '定积分' : 'Signed integral');
    const value = r.total ? (p.unsigned ? r.area : r.net) : undefined;
    if (r.area === undefined) {
        const gap = r.approach ? ' · x ≈ ' + n(r.approach.x) + (zh ? '，间距 ≈ ' : ', gap ≈ ') + n(r.approach.distance) : '';
        return { part, f, g, label, note: regionText(r, zh) + gap, region: r };
    }
    const roots = r.roots.map(x => boundName(x, r)).join(', ');
    const info = [a + (g ? ' = ' + b : ' = 0') + (roots ? ' · x ≈ ' + roots : r.same ? (zh ? ' · 重合' : ' · coincident') : (zh ? ' · 区间内无交点' : ' · no intersection in range'))];
    for (let i = 0; i < r.shown; i++)
        info.push(sectionText(r, i, a, b, zh, offset));
    const cursor = sampleStrip(r, p, f, g);
    if (cursor)
        info.push('x ≈ ' + n(cursor.x) + (zh ? ' · 竖直间距 ≈ ' : ' · vertical gap ≈ ') + n(cursor.distance));
    if (r.total)
        info.push((zh ? '几何面积 ≈ ' : 'Area ≈ ') + n(r.area) + (zh ? ' · 定积分 ' : ' · Integral ') +
            (g ? a + ' − ' + b : a) + ' [' + boundName(r.from, r) + ', ' + boundName(r.to, r) + '] ≈ ' + n(r.net));
    return { part, f, g, note: info.join(' · '), label, value, region: r };
}
export function sampleStrip(r, p, f, g) {
    if (r.total || !r.shown)
        return;
    const k = r.sections[r.shown - 1], x = k.a + (k.b - k.a) * Number(p.cursor ?? .5);
    return { x, y1: f.fn(x), y2: g?.fn(x) ?? 0, distance: Math.abs(stableValue(gapOf(f, g), x)), section: k };
}
/** A viewing window only. Changing a coefficient always recomputes the intersections.
 * In particular the left and right edges of the drawing never serve as limits. */
export function windowFor(xs, fallback = [-4, 4]) {
    if (!xs.length)
        return fallback;
    const lo = Math.min(...xs), hi = Math.max(...xs);
    const pad = hi === lo ? Math.max(1, Math.abs(lo) * .08) : (hi - lo) * .055;
    const left = Math.max(-1e8, lo - pad), right = Math.min(1e8, hi + pad);
    if (right <= left)
        throw Error('Rescale x to show the crossings');
    return [left, right];
}
export function fitRegions(ops) {
    const groups = new Map();
    for (const op of ops) {
        const r = op.region;
        if (!r)
            continue;
        const xs = r.from !== undefined ? [r.from, r.to] : r.approach ? [r.approach.lo, r.approach.hi] : r.roots;
        for (const f of op.g ? [op.f, op.g] : [op.f]) {
            const kept = groups.get(f) ?? [];
            kept.push(...xs);
            groups.set(f, kept);
        }
    }
    for (const [curve, xs] of groups) {
        for (const m of ops.filter(m => !m.region && (m.f === curve || m.g === curve))) {
            if (m.x !== undefined)
                xs.push(m.x);
            if (m.second !== undefined)
                xs.push(m.second);
            if (m.roots)
                xs.push(...m.roots);
            if (m.part.kind === 'integral')
                xs.push(Number(m.part.from), Number(m.part.to));
        }
        if (!xs.length)
            continue;
        const [lo, hi] = windowFor(xs);
        curve.lo = lo;
        curve.hi = hi;
        curve.samples = Array.from({ length: 401 }, (_, i) => curve.fn(lo + i * (hi - lo) / 400));
        if (curve.samples.some(v => !Number.isFinite(v) || Math.abs(v) > 1e15))
            throw Error('Rescale the vertical axis');
    }
}
//# sourceMappingURL=math-regions.js.map