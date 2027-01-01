/** Orthographic classroom geometry. Positions are centres in one right-handed
 * frame: +x right, +y back, +z up. The drafting primitives keep their real
 * dimensions; no named model, pre-baked view or axis-specific bitmap is used. */
import { readable } from './readable.js';
import { block, bounds, cylinder } from '../labs/drafting-solid.js';
import { cells, revolved } from './solid-revolve.js';
export const axes = [0, 1, 2];
export const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const letters = ['x', 'y', 'z'];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const scale = (a, b) => [a[0] * b, a[1] * b, a[2] * b];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const unit = (a) => scale(a, 1 / Math.hypot(...a));
export const pair = (a) => a === 0 ? [1, 2] : a === 1 ? [0, 2] : [0, 1];
export const pretty = (n) => readable(n).toString().replace(/^-/, '−');
export const isBody = (p) => ['box', 'cube', 'cylinder', 'sphere', 'cone', 'revolve'].includes(p.kind);
export const limit = 64;
function fail(p, reason) { throw Error(`${p.id} · ${reason}`); }
function val(p, key, fallback, positive = false) {
    const n = p[key] ?? fallback;
    if (typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > 1e8 || positive && n < 1e-6)
        fail(p, key + (positive ? ' 需要正长度 / positive length required' : ' 需要有限数 / finite number required'));
    return n;
}
function axis(p, fallback = 2) {
    const x = p.axis ?? letters[fallback];
    if (x !== 'x' && x !== 'y' && x !== 'z')
        fail(p, 'axis 只能是 x / y / z');
    return x === 'x' ? 0 : x === 'y' ? 1 : 2;
}
function radialSize(a, r, h) {
    const result = [2 * r, 2 * r, 2 * r];
    result[a] = h;
    return result;
}
function extrude(a, c, size, r, id, paint) {
    const [u, v] = pair(a), s = scale(size, .5);
    return r ? cylinder(a, c[a] - s[a], c[a] + s[a], c[u], c[v], r, id, paint) : block(a, sub(c, s), add(c, s), id, paint);
}
export function span(b, d) {
    const x = dot(b.center, d);
    if (b.part.kind === 'sphere') {
        const r = b.r * Math.hypot(...d);
        return [x - r, x + r];
    }
    if (b.revolved) {
        const [i, j] = pair(b.a), m = Math.hypot(d[i], d[j]), h = b.size[b.a];
        let lo = Infinity, hi = -Infinity;
        b.revolved.outer.forEach((q, n) => {
            const s = x + (n / cells - .5) * h * d[b.a], r = Math.sqrt(q) * m;
            lo = Math.min(lo, s - r);
            hi = Math.max(hi, s + r);
        });
        return [lo, hi];
    }
    if (b.part.kind === 'cone') {
        const [i, j] = pair(b.a), dy = b.size[b.a] * d[b.a] / 2, r = b.r * Math.hypot(d[i], d[j]);
        return [x + Math.min(dy, -dy - r), x + Math.max(dy, -dy + r)];
    }
    return bounds([b.extrusion], d);
}
/** Full extents stay fixed while a part slides. */
export function extent(bodies, d, sweep = false) {
    let low = Infinity, high = -Infinity;
    for (const b of bodies) {
        const [lo, hi] = span(b, d);
        const start = sweep ? dot(sub(b.start, b.center), d) : 0, end = sweep ? start + dot(b.shift, d) : 0;
        low = Math.min(low, lo + Math.min(start, end));
        high = Math.max(high, hi + Math.max(start, end));
    }
    return [low, high];
}
const colors = ['enamel', 'brass', 'jade', 'steel'];
function body(p, index, base, move, t) {
    const turned = p.kind === 'revolve' ? revolved(p) : undefined;
    const a = axis(p, turned ? 0 : 2), length = (key) => val(p, key, undefined, true);
    const r = turned ? turned.max : p.kind === 'box' || p.kind === 'cube' ? 0 : length('r');
    const size = p.kind === 'box' ? [length('w'), length('d'), length('h')] :
        turned ? radialSize(a, r, turned.to - turned.from) : p.kind === 'cube' ? Array(3).fill(length('size')) : radialSize(a, r, p.kind === 'sphere' ? 2 * r : length('h'));
    let start = [val(p, 'x', 0), val(p, 'y', 0), val(p, 'z', 0)];
    if (turned)
        start[a] += (turned.from + turned.to) / 2;
    if (base)
        start = add(start, base.start);
    if (p.face !== undefined) {
        if (!base || typeof p.face !== 'string' || !/^[-+]?[xyz]$/.test(p.face))
            fail(p, 'face 需要 base 和 ±x、±y 或 ±z / specify a base and face');
        const d = letters.indexOf(p.face.slice(-1));
        start[d] += (p.face.startsWith('-') ? -1 : 1) * ((base.size[d] + size[d]) / 2 + val(p, 'gap', 0));
    }
    else if (p.gap !== undefined)
        fail(p, 'gap 要指定接合面 face / gap needs a face');
    const motion = move ? [val(move, 'dx', 0), val(move, 'dy', 0), val(move, 'dz', 0)] : [0, 0, 0];
    const shift = base ? add(base.shift, motion) : motion, center = add(start, scale(shift, t));
    if (p.finish !== undefined && !colors.includes(p.finish))
        fail(p, 'finish = enamel | brass | jade | steel');
    const finish = (p.finish ?? colors[index % 4]);
    return { part: p, id: index, a, center, start, shift, size, r, finish, holes: [], extrusion: extrude(a, center, size, r, index, finish), ...turned && { revolved: turned } };
}
function bore(b, p, id) {
    const a = axis(p, b.a), r = val(p, 'r', undefined, true), depth = val(p, 'depth', b.size[a], true);
    if (['sphere', 'cone', 'revolve'].includes(b.part.kind) || b.r && a !== b.a)
        fail(p, '孔限于方块或同轴向的圆柱 / bores require a block or an axial cylinder');
    if (depth > b.size[a])
        fail(p, '孔深超过实体厚度 / depth exceeds thickness');
    if (p.side !== undefined && p.side !== '-' && p.side !== '+')
        fail(p, 'side = + | -');
    const center = [...b.center], u = val(p, 'u', 0), v = val(p, 'v', 0), [i, j] = pair(a);
    center[i] += u;
    center[j] += v;
    center[a] += (p.side === '-' ? -1 : 1) * (b.size[a] - depth) / 2;
    if (b.r ? Math.hypot(u, v) + r >= b.r : Math.abs(u) + r >= b.size[i] / 2 || Math.abs(v) + r >= b.size[j] / 2)
        fail(p, '孔须在轮廓内并留有壁厚 / keep a wall around the hole');
    for (const other of b.holes) {
        if (other.a !== a || Math.hypot(other.center[i] - center[i], other.center[j] - center[j]) <= r + other.r)
            fail(p, '同一零件上的孔须平行且分离 / use separate parallel bores');
    }
    const size = radialSize(a, r, depth), extrusion = extrude(a, center, size, r, id, b.finish);
    b.holes.push({ part: p, id, a, center, size, r, blind: depth < b.size[a], extrusion });
}
function plane(p, bodies, t) {
    if (p.axis !== undefined && p.normal !== undefined)
        fail(p, 'axis 和 normal 只选 1 个 / use axis or normal');
    const n = p.normal ?? basis[axis(p)];
    if (!Array.isArray(n) || n.length !== 3 || !n.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e6) ||
        Math.hypot(...n) < 1e-8)
        fail(p, 'normal 需要 3 个分量且非零 / nonzero normal required');
    const normal = n, axisIndex = axes.find(i => normal[i] !== 0 && axes.every(j => i === j || normal[j] === 0));
    const target = val(p, 'pos'), start = val(p, 'from', target), pos = t === 1 ? target : start + (target - start) * t;
    const eye = unit(normal), distance = pos / Math.hypot(...normal);
    // Deliberately allow sections completely outside the object. Empty is a result.
    return { part: p, n: normal, pos, eye, distance, axis: axisIndex, range: extent(bodies, normal, true) };
}
const fields = {
    box: 'w d h', cube: 'size', cylinder: 'axis r h', sphere: 'r', cone: 'axis r h', revolve: 'axis fn inner from to',
    hole: 'of r axis u v depth side', slice: 'axis normal from pos', move: 'of dx dy dz', views: '',
};
export function world(scene) {
    const parts = scene.parts, shapes = parts.filter(isBody), holes = parts.filter(p => p.kind === 'hole');
    if (!shapes.length || shapes.length > 16 || holes.length > 24)
        throw Error('需要 1–16 个实体，孔最多 24 个 / 1–16 solids, up to 24 holes');
    const units = new Set(parts.filter(p => p.unit !== undefined).map(p => p.unit));
    const lengthUnit = [...units][0] ?? '';
    if (units.size > 1 || typeof lengthUnit !== 'string' || !['', 'm', 'cm', 'mm', 'km', 'in', 'ft', 'µm', 'μm', 'dm', 'nm'].includes(lengthUnit))
        throw Error('统一长度单位 / use a single length unit (mm, cm, m, …)');
    const moves = new Map(), done = new Map(), path = new Set();
    let slice, views = false;
    for (const p of parts) {
        if (!Object.hasOwn(fields, p.kind))
            fail(p, '不支持这个实体 / unsupported solid');
        const keys = ('kind id label name unit ' + fields[p.kind] + (isBody(p) ? ' x y z base face gap finish' : '')).split(' ');
        for (const key of Object.keys(p))
            if (!keys.includes(key))
                fail(p, '无法识别字段 / unknown field ' + key);
        if (p.kind === 'slice') {
            if (slice)
                fail(p, '只能有 1 个切面 / one cutting plane');
            slice = p;
        }
        if (p.kind === 'views')
            views = true;
        if (p.kind === 'move' || p.kind === 'hole') {
            if (typeof p.of !== 'string' || !shapes.some(b => b.id === p.of))
                fail(p, 'of 要引用已有实体 / choose an existing solid');
            if (p.kind === 'move') {
                if (moves.has(p.of))
                    fail(p, '每个实体只能有 1 个位移 / one translation per solid');
                if (!val(p, 'dx', 0) && !val(p, 'dy', 0) && !val(p, 'dz', 0))
                    fail(p, '给出非零位移 / displacement required');
                moves.set(p.of, p);
            }
        }
    }
    const end = moves.size || slice?.from !== undefined ? limit : 0;
    const at = scene.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        throw Error(`at 需要在 0–${end} / frame outside motion`);
    const t = end ? at / end : 1;
    function visit(p) {
        const prev = done.get(p.id);
        if (prev)
            return prev;
        if (path.has(p.id))
            fail(p, '装配引用形成循环 / cyclic base reference');
        path.add(p.id);
        let parent;
        if (p.base !== undefined) {
            const q = shapes.find(x => x.id === p.base);
            if (!q)
                fail(p, 'base 要引用已有实体 / missing base');
            parent = visit(q);
        }
        const result = body(p, parts.indexOf(p), parent, moves.get(p.id), t);
        path.delete(p.id);
        done.set(p.id, result);
        return result;
    }
    const bodies = shapes.map(visit);
    for (const p of holes)
        bore(done.get(String(p.of)), p, parts.indexOf(p));
    return { bodies, plane: slice ? plane(slice, bodies, t) : undefined, at, end, views, unit: lengthUnit };
}
//# sourceMappingURL=solid-space.js.map