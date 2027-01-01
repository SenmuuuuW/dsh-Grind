import { bookish } from './readable.js';
import { field, numberStr as n } from './math-expression.js';
import { checked } from './math-curves.js';
export const geoKinds = ['point', 'segment', 'line', 'polygon', 'peak', 'mid', 'foot', 'circle', 'orbit', 'meet', 'center', 'vector', 'combine', 'matrix', 'angle'];
export const origin = [0, 0];
export const xy = ([x, y]) => '(' + n(x) + ', ' + n(y) + ')';
export const plus = ([x, y], [u, v]) => [x + u, y + v];
export const minus = ([x, y], [u, v]) => [x - u, y - v];
export const times = ([x, y], k) => [k * x, k * y];
export const dot = ([x, y], [u, v]) => x * u + y * v;
export const det = ([x, y], [u, v]) => x * v - y * u;
export const length = ([x, y]) => Math.hypot(x, y);
const mean = (ps) => times(ps.reduce(plus, origin), 1 / ps.length);
function parallel(u, v) { return Math.abs(det(u, v)) <= length(u) * length(v) * 1e-12; }
function nonzero(a, name) {
    if (!length(a))
        throw Error(name + ' cannot be the zero vector');
    return a;
}
const asList = (raw, min = 1) => {
    if (Array.isArray(raw) && raw.length >= min && raw.length <= 24 && raw.every(id => typeof id === 'string'))
        return raw;
    throw Error('List ' + min + '–24 object ids');
};
export const corners = (g) => {
    if (g.r === undefined)
        return g.ps;
    const [x, y] = g.ps[0];
    return [[x - g.r, y - g.r], [x + g.r, y + g.r]];
};
const vectorKinds = ['vector', 'combine'];
const pointKinds = ['point', 'peak', 'mid', 'foot', 'orbit', 'meet', 'center'];
const around = (C, r, deg) => plus(C, [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)]);
function checkPolygon(ps) {
    const crosses = (a, b, c, d) => {
        const v = minus(b, a), w = minus(d, c), k = det(v, w), e = minus(c, a);
        if (k === 0) {
            if (det(v, e) !== 0)
                return false;
            const t = dot(e, v), u = t + dot(w, v);
            return Math.min(t, u) <= dot(v, v) && Math.max(t, u) >= 0;
        }
        const s = det(e, w) / k, t = det(e, v) / k;
        return s >= 0 && s <= 1 && t >= 0 && t <= 1;
    };
    for (let i = 0; i < ps.length; i++) {
        const a = ps[i], b = ps[(i + 1) % ps.length];
        if (!length(minus(b, a)))
            throw Error('Consecutive vertices coincide');
        for (let j = i + 2; j < ps.length; j++)
            if (!(i === 0 && j === ps.length - 1) && crosses(a, b, ps[j], ps[(j + 1) % ps.length]))
                throw Error('Use a simple polygon in boundary order');
    }
}
/** Resolve references in dependency order. A drag changes a free point, never a dependent one. */
export function geometryFor(scene, zh) {
    const parts = scene.parts.filter(p => geoKinds.includes(p.kind)), cache = new Map(), open = new Set();
    if (parts.length > 48)
        throw Error('Use at most 48 geometric objects per drawing');
    const resolve = (id) => {
        const p = parts.find(a => a.id === id);
        if (!p)
            throw Error('Missing geometric object ' + String(id));
        const prev = cache.get(p.id);
        if (prev)
            return prev;
        if (open.has(p.id))
            throw Error('Cyclic reference at ' + p.id);
        open.add(p.id);
        const item = build(p);
        for (const [x, y] of corners(item)) {
            checked(x, p.id);
            checked(y, p.id);
        }
        if (item.value !== undefined)
            checked(item.value, p.id);
        open.delete(p.id);
        cache.set(p.id, item);
        return item;
    };
    const point = (id) => {
        const item = resolve(id);
        if (pointKinds.includes(item.part.kind))
            return item.ps[0];
        if (vectorKinds.includes(item.part.kind) && item.part.op !== 'dot')
            return item.ps[1];
        throw Error(String(id) + ' needs a point or vector tip');
    };
    const vector = (id) => {
        const item = resolve(id);
        if (vectorKinds.includes(item.part.kind) && item.part.op !== 'dot')
            return minus(item.ps[1], item.ps[0]);
        return point(id);
    };
    const line = (id) => {
        const item = resolve(id);
        if (!['line', 'segment', 'vector', 'combine'].includes(item.part.kind))
            throw Error('Expected a line, segment or vector');
        return [item.ps[0], item.ps[1]];
    };
    /** 给人看的名字：有短标签用标签，编号像课本上的用编号，都没有就不写。 */
    const called = (id) => {
        const label = String(parts.find(a => a.id === id)?.label ?? '').replace(/\s*[（(][^()（）]*[)）]\s*$/, '').trim();
        return label && label.length <= 6 && !/[=＝:：]/.test(label) ? label : bookish(String(id)) ? String(id) : '';
    };
    /** 几个点连成的名字，像 AB、A′B′C′。有一个点不好念就用后备的说法。 */
    const joined = (ids, otherwise) => {
        const names = ids.map(called);
        return names.every(name => name && name.length <= 3 && !/[\u3400-\u9fff]/.test(name)) ? names.join('') : otherwise;
    };
    const lead = (id, by = ' ') => called(id) ? called(id) + by : '';
    function build(p) {
        const id = p.id, kind = p.kind;
        const scalar = (key) => field(p[key], id + '.' + key);
        const free = () => [scalar('x'), scalar('y')];
        const position = (P, via, extra = '') => ({ part: p, ps: [P], via, note: lead(id) + xy(P) + extra });
        if (kind === 'point')
            return position(free());
        if (kind === 'segment' || kind === 'line' || kind === 'mid' || kind === 'foot' || kind === 'peak') {
            const A = point(p.from), B = point(p.to), V = minus(B, A), len = length(V);
            if (kind === 'peak') {
                nonzero(V, id);
                const t = p.t === undefined ? .5 : scalar('t');
                const foot = plus(A, times(V, t)), height = scalar('height');
                const apex = plus(foot, times([-V[1], V[0]], height));
                return position(apex, [A, B, foot]);
            }
            if (kind === 'mid') {
                const t = p.t === undefined ? .5 : scalar('t');
                if (t < 0 || t > 1)
                    throw Error('The segment fraction t must lie in [0,1]');
                return position(plus(A, times(V, t)), [A, B], t === .5 ? (zh ? ' · 中点' : ' · midpoint') : ' · t = ' + n(t));
            }
            if (kind === 'foot') {
                nonzero(V, id);
                const P = point(p.point), H = plus(A, times(V, dot(minus(P, A), V) / dot(V, V))), d = length(minus(P, H));
                const caption = zh ? '垂距' : 'Distance';
                return { ...position(H, [A, B, P], ' · ' + caption + ' ' + n(d)), caption, value: d };
            }
            if (kind === 'line') {
                nonzero(V, id);
                return { part: p, ps: [A, B], note: lead(id, ' · ') + xy(A) + ' → ' + xy(B) };
            }
            return { part: p, ps: [A, B], note: joined([p.from, p.to], called(id) || (zh ? '长度' : 'Length')) + ' = ' + n(len), caption: zh ? '线段长' : 'Length', value: len };
        }
        if (kind === 'meet') {
            const [A, B] = line(p.a), [C, D] = line(p.b), u = minus(B, A), v = minus(D, C);
            if (parallel(u, v))
                throw Error('Parallel or coincident supporting lines have no unique intersection');
            return position(plus(A, times(u, det(minus(C, A), v) / det(u, v))), [A, B, C, D], zh ? ' · 直线交点' : ' · intersection of supporting lines');
        }
        if (kind === 'center') {
            const ids = asList(p.points, 3);
            if (ids.length !== 3)
                throw Error('Specify 3 points for the triangle');
            const ps = ids.map(point), A = ps[0], u = minus(ps[1], A), v = minus(ps[2], A);
            if (parallel(u, v))
                throw Error('A triangle needs three non-collinear points');
            const G = mean(ps);
            if (p.mode === 'centroid')
                return position(G, ps, zh ? ' · 重心' : ' · centroid');
            const d = 2 * det(u, v), s = dot(u, u), t = dot(v, v);
            const O = plus(A, [(s * v[1] - t * u[1]) / d, (t * u[0] - s * v[0]) / d]);
            if (p.mode === 'circumcenter')
                return position(O, ps, zh ? ' · 外心' : ' · circumcenter');
            if (p.mode === 'orthocenter')
                return position(minus(times(G, 3), times(O, 2)), ps, zh ? ' · 垂心' : ' · orthocenter');
            throw Error('Use centroid, circumcenter or orthocenter');
        }
        if (kind === 'circle' || kind === 'orbit') {
            const C = point(p.center);
            const parent = kind === 'orbit' && p.circle !== undefined ? resolve(p.circle) : undefined;
            if (parent && (parent.part.kind !== 'circle' || parent.part.center !== p.center))
                throw Error('An orbit must use the source circle center');
            if ([parent, p.r, p.through].filter(k => k !== undefined).length !== 1)
                throw Error('Specify one radius, through-point or source circle');
            const T = p.through ? point(p.through) : undefined;
            const r = parent?.r ?? (T ? length(minus(T, C)) : scalar('r'));
            if (!(r > 0))
                throw Error('A circle must have positive radius');
            if (kind === 'orbit')
                return position(around(C, r, scalar('angle')), [C, plus(C, [r, 0])], ' · ' + n(scalar('angle')) + '°');
            return { part: p, ps: [C], r, via: T ? [T] : undefined, note: lead(id, ' · ') + 'r = ' + n(r), caption: zh ? '半径' : 'Radius', value: r };
        }
        if (kind === 'polygon') {
            const ids = asList(p.points, 3), ps = ids.map(point);
            if (new Set(ids).size !== ids.length)
                throw Error('Name each vertex once');
            // A constrained vertex can reach an endpoint. The limiting triangle has area zero.
            if (ps.length > 3)
                checkPolygon(ps);
            const area = Math.abs(ps.reduce((s, P, i) => s + det(minus(P, ps[0]), minus(ps[(i + 1) % ps.length], ps[0])), 0)) / 2;
            const caption = zh ? '面积' : 'Area';
            return { part: p, ps, value: area, caption, note: joined(ids, '') + (joined(ids, '') ? ' · ' : '') + caption + ' = ' + n(area) };
        }
        if (kind === 'angle') {
            const A = point(p.from), B = point(p.at), C = point(p.to), v = nonzero(minus(A, B), id), w = nonzero(minus(C, B), id);
            const deg = Math.atan2(Math.abs(det(v, w)), dot(v, w)) * 180 / Math.PI;
            return { part: p, ps: [A, B, C], note: '∠' + joined([p.from, p.at, p.to], called(id)) + ' = ' + n(deg) + '°', caption: zh ? '夹角 / °' : 'Angle / °', value: deg };
        }
        if (kind === 'vector') {
            const from = p.from !== undefined ? point(p.from) : origin;
            if (p.to !== undefined && (p.x !== undefined || p.y !== undefined))
                throw Error('A vector needs components or a tip, not both');
            const v = p.to === undefined ? free() : minus(point(p.to), from);
            return { part: p, ps: [from, plus(from, v)], note: (called(id) ? called(id) + ' = ' + xy(v) + ' · |' + called(id) + '| = ' : xy(v) + ' · ' + (zh ? '长度' : 'length') + ' = ') + n(length(v)), value: length(v), caption: zh ? '长度' : 'Length' };
        }
        if (kind === 'combine') {
            const a = vector(p.u), b = vector(p.v);
            const caption = zh ? '内积' : 'Dot product';
            if (p.op === 'dot')
                return { part: p, ps: [origin, a, b], value: dot(a, b), caption, note: p.u + ' · ' + p.v + ' = ' + n(dot(a, b)) };
            let v;
            if (p.op === 'project')
                v = times(nonzero(b, id), dot(a, b) / dot(b, b));
            else if (p.op === 'sum' || p.op === 'difference')
                v = plus(times(a, p.a === undefined ? 1 : scalar('a')), times(b, (p.op === 'sum' ? 1 : -1) * (p.b === undefined ? 1 : scalar('b'))));
            else
                throw Error('Use sum, difference, dot or project');
            const via = p.op === 'project' ? [a, b] : [times(a, p.a === undefined ? 1 : scalar('a')), minus(v, times(a, p.a === undefined ? 1 : scalar('a')))];
            return { part: p, ps: [origin, v], via, note: (called(id) ? called(id) + ' = ' : '') + xy(v), value: length(v), caption: zh ? '长度' : 'Length' };
        }
        if (kind === 'matrix') {
            const ids = asList(p.on);
            const a = scalar('a'), b = scalar('b'), c = scalar('c'), d = scalar('d');
            const via = ids.map(vector), ps = via.map(([x, y]) => [a * x + b * y, c * x + d * y]), value = a * d - b * c;
            return { part: p, ps, via, images: ids, value, caption: zh ? '行列式' : 'Determinant',
                note: 'det' + (called(id) ? ' ' + called(id) : '') + ' = ' + n(value) + ' · ' + ids.map((name, i) => (called(name) || String(name)) + '′ ' + xy(ps[i])).join('  ') };
        }
        throw Error('Unknown geometry part ' + kind);
    }
    return parts.map(p => resolve(p.id));
}
//# sourceMappingURL=math-geometry.js.map