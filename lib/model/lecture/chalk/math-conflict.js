import { curvesFor } from './math-curves.js';
import { geometryFor } from './math-geometry.js';
import { formula } from './math-expression.js';
import { gapOf } from './math-regions.js';
import { rootsOf } from './math-polynomial.js';
import { atX, enclosing, equations, givenNames, givenText, interval, marks } from './math-function-read.js';
import { coords, readMatrix, threeSides } from './math-geometry-plan.js';
import { dataCue, sample } from './math-data-plan.js';
import { plain } from './math-lesson.js';
import { curveGivens } from './math-request.js';
const same = (a, b) => typeof a === 'number' && Math.abs(a - b) <= 1e-11 * Math.max(1e-8, Math.abs(a), Math.abs(b));
function incompatible(f, g, lo, hi) {
    if (f.poly && g.poly)
        return f.poly.some((x, i) => !same(x, g.poly[i]));
    let disagreements = 0;
    for (const t of [.13, .24, .39, .52, .68, .9]) {
        const x = lo + (hi - lo) * t, a = f.fn(x), b = g.fn(x);
        if (Number.isFinite(a) && Number.isFinite(b) && !same(a, b))
            disagreements++;
    }
    return disagreements >= 2;
}
/** A distance problem can give an unnamed point. Match the actual coordinates
 * and supporting line, not the tutor's arbitrary anchor names or labels. */
function distanceConflict(s, p, actual, zh) {
    if (!/垂足|垂距|距离|distance|perpendicular/i.test(s) || !/(?:直线|\bline\b).{0,24}\by\s*=/i.test(s))
        return;
    if (!actual.parts.some(o => o.kind === 'line' || o.kind === 'foot') || actual.parts.some(o => o.kind === 'sweep' || o.kind === 'curve'))
        return;
    const given = equations(s);
    if (given.length !== 1)
        return;
    const poly = formula(given[0].fn).poly;
    if (!poly || poly[2] !== 0)
        return;
    const onLine = ([x, y]) => Math.abs(poly[1] * x + poly[0] - y) <= 1e-11 * Math.max(1, Math.abs(y), Math.abs(poly[0]), Math.abs(poly[1] * x));
    const atPoint = ([x, y]) => same(x, p.x) && same(y, p.y);
    const geo = geometryFor(actual, zh);
    const feet = geo.filter(o => o.part.kind === 'foot'), lines = geo.filter(o => o.part.kind === 'line');
    const wrongPoint = zh ? '作垂线的点与题目给的坐标不同。' : 'Use the given point for the perpendicular.';
    const wrongLine = zh ? '直线上的两个点都要满足题给的方程。' : 'Both anchors must lie on the given line.';
    if (feet.length === 1) {
        const [a, b, source] = feet[0].via;
        if (!atPoint(source))
            return wrongPoint;
        if (!onLine(a) || !onLine(b))
            return wrongLine;
    }
    if (lines.length !== 1)
        return;
    const base = lines[0];
    const extra = geo.filter(o => o.part.kind === 'point' && o.part.id !== base.part.from && o.part.id !== base.part.to);
    if (extra.length !== 1)
        return;
    if (!base.ps.every(onLine))
        return wrongLine;
    if (!feet.length && !atPoint(extra[0].ps[0]))
        return wrongPoint;
}
/** A subset is fine while the tutor draws. Only dispute positive, named evidence. */
export function conflict(q, actual) {
    if (actual.domain !== 'math' || q.text.length > 1300)
        return;
    const parts = actual.parts, zh = q.zh;
    const s = parts.some(p => p.kind === 'curve') ? curveGivens(plain(q)) : plain(q);
    const msg = (cn, en) => zh ? cn : en;
    try {
        if (dataCue.test(s)) {
            const ds = sample(s);
            const data = parts.filter(p => p.kind === 'series' || p.kind === 'scatter');
            if (ds && data.length === 1) {
                const d = data[0], raw = ds.values, ys = d.values;
                if (d.kind === 'series' && ds.kind === 'series') {
                    const left = raw.slice();
                    if (ys.length > raw.length || ys.some(y => {
                        const k = left.findIndex(v => same(v, y));
                        if (k < 0)
                            return true;
                        left.splice(k, 1);
                        return false;
                    }) || ys.length < raw.length && parts.some(p => p.kind === 'summary' && p.of === d.id))
                        return msg('观测值或重复次数与题目不符。', 'The observations or their multiplicities differ.');
                    if (ds.unit && d.unit && d.unit !== ds.unit)
                        return msg('数据单位不同。', 'Different units.');
                }
                if (d.kind === 'scatter' && ds.kind === 'scatter') {
                    const remaining = raw.map((y, i) => [ds.x[i], y]);
                    for (let i = 0; i < ys.length; i++) {
                        const index = remaining.findIndex(([x, y]) => same(x, d.x[i]) && same(y, ys[i]));
                        if (index === -1)
                            return msg('横纵坐标配对不符。', 'A data pair is not in the question.');
                        remaining.splice(index, 1);
                    }
                    if (remaining.length && parts.some(p => p.kind === 'summary' && p.of === d.id))
                        return msg('还没放齐全部数据。', 'The statistics omit observations.');
                }
            }
            if (!/样本.*总体|总体.*样本|population.*sample|sample.*population/i.test(s)) {
                const shows = parts.filter(p => p.kind === 'summary').map(p => String(p.show));
                if (/样本|sample/i.test(s) && shows.some(k => ['variance', 'sd'].includes(k)) && !shows.some(k => ['sample', 'sampleSD'].includes(k)))
                    return msg('题问样本统计量，图中用了总体分母。', 'Use the sample denominator, not the population one.');
                if (/总体|population/i.test(s) && shows.some(k => ['sample', 'sampleSD'].includes(k)) && !shows.some(k => ['variance', 'sd'].includes(k)))
                    return msg('题问总体统计量，图中用了样本分母。', 'Use the population denominator.');
            }
            return;
        }
        const { matrix, rest } = readMatrix(s);
        const maps = parts.filter(p => p.kind === 'matrix');
        if (matrix && maps.length === 1 && matrix.some((v, i) => !same(maps[0]['abcd'[i]], v)))
            return msg('线性变换的矩阵与题目不同，请按行对齐。', 'The matrix entries differ. Check the row order.');
        const pts = coords(rest);
        for (const point of pts.filter(p => p.named)) {
            const visible = parts.find(p => p.id === point.id && (p.kind === 'point' || p.kind === 'vector' && p.to === undefined));
            if (visible && (!same(visible.x, point.x) || !same(visible.y, point.y)))
                return msg(point.id + ' 的坐标与题目不同。', 'Different coordinates for ' + point.id + '.');
        }
        if (pts.length === 1) {
            const error = distanceConflict(s, pts[0], actual, zh);
            if (error)
                return error;
        }
        const lengths = threeSides(s);
        if (lengths && /AB\s*=/.test(s)) {
            for (const [i, pair] of ['AB', 'BC', 'AC'].entries()) {
                const [a, b] = pair.split('').map(id => parts.find(p => p.id === id && p.kind === 'point'));
                if (a && b && !same(Math.hypot(Number(a.x) - Number(b.x), Number(a.y) - Number(b.y)), lengths[i]))
                    return msg(pair + ' 的长度与题目不同。', 'Different length for ' + pair + '.');
            }
        }
        if (!parts.some(p => p.kind === 'curve'))
            return;
        const limits = interval(s), position = atX(s), asked = marks(s);
        const vars = givenNames(s);
        for (const v of actual.vars ?? [])
            if (vars.has(v.name) && !same(v.value, vars.get(v.name)))
                return msg('参数 ' + v.name + ' 的值与题目不同。', 'Different parameter ' + v.name + '.');
        const { plots, marks: active } = curvesFor(actual, zh);
        for (const m of active) {
            if (limits && asked.integral && m.part.kind === 'integral') {
                const a = Number(m.part.from), b = Number(m.part.to);
                if (Math.min(a, b) < Math.min(...limits) || Math.max(a, b) > Math.max(...limits) ||
                    !m.part.unsigned && (a - b) * (limits[0] - limits[1]) < 0)
                    return msg('积分边界或方向与题设不同。', 'The integration interval or direction differs.');
            }
            if (position !== undefined && asked.derivative && m.part.kind === 'tangent' && !same(m.x, position))
                return msg('切点的横坐标与题设不同。', 'Different x-coordinate for the tangent.');
        }
        const askedCurves = equations(givenText(q));
        if (!askedCurves.length)
            return;
        const wanted = askedCurves.map(f => ({ id: f.id, ...formula(f.fn, vars) }));
        if (!limits && enclosing.test(s) && wanted.length <= 2) {
            const gap = gapOf(wanted[0], wanted[1]);
            if (gap) {
                const roots = rootsOf(gap) ?? [];
                for (const m of active) {
                    if (m.part.kind !== 'integral' || m.part.from === undefined || m.part.to === undefined)
                        continue;
                    const xs = [Number(m.part.from), Number(m.part.to)];
                    // Partial bands may be introduced one at a time. An interval entirely
                    // or partly outside the outer crossings cannot be part of the enclosure.
                    if (roots.length < 2 || xs.some(x => !roots.some(r => same(x, r)) && (x < roots[0] || x > roots.at(-1))))
                        return msg('积分边界超出了图线所围的区域，请重新找交点。', 'The limits extend outside the enclosed regions. Recheck the crossings.');
                }
            }
        }
        for (const f of plots) {
            const match = wanted.find(g => g.id === f.part.id && new RegExp('(?:^|[^a-z])' + g.id + '\\s*\\(\\s*x\\s*\\)\\s*=', 'i').test(s));
            if (match && incompatible(f, match, f.lo, f.hi))
                return msg(match.id + ' 的表达式与题目不同。', 'The expression for ' + match.id + ' differs.');
        }
        if (plots.length <= wanted.length && plots.some(f => wanted.every(g => incompatible(f, g, f.lo, f.hi))))
            return msg('图线与题目所给函数不符。', 'A curve differs from all given functions.');
        if (plots.length === wanted.length && wanted.some(g => plots.every(f => incompatible(f, g, f.lo, f.hi))))
            return msg('有一条给定函数未按题设出现。', 'A given function is missing.');
    }
    catch {
        return;
    }
}
//# sourceMappingURL=math-conflict.js.map