import { readable } from './readable.js';
export const pt = (x = 0, y = 0) => ({ x, y });
export const add = (a, b) => pt(a.x + b.x, a.y + b.y);
export const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
export const mul = (a, t) => pt(a.x * t, a.y * t);
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const length = (a) => Math.hypot(a.x, a.y);
export const unit = (a) => mul(a, 1 / length(a));
export const normal = (a) => pt(-a.y, a.x);
export const angle = (a) => Math.atan2(a.y, a.x) * 180 / Math.PI;
export function axis(deg) {
    const a = (deg % 360) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return pt(Math.abs(c) < 1e-15 ? 0 : c, Math.abs(s) < 1e-15 ? 0 : s);
}
export const atAlong = (a, b, t) => add(a, mul(sub(b, a), t));
export const tol = (size) => Math.max(Math.abs(size) * 2e-10, Number.MIN_VALUE * 10);
export const small = (v, size) => Math.abs(v) < tol(size) ? 0 : v;
export const text = (zh) => (cn, en) => zh ? cn : en;
export function n(v, precision) {
    if (!Number.isFinite(v))
        return '?';
    if (v === 0)
        return '0';
    return (precision ? Number(v.toPrecision(precision)) : readable(v)).toString().replace(/^-/, '−');
}
export function checked(v, name, min = -1e9, max = 1e9) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || v !== 0 && Math.abs(v) < 1e-10)
        throw Error(`${name} 请输入 ${min}…${max} 的数，非零量绝对值至少 10⁻¹⁰ / enter a number in range`);
    return v;
}
export function choose(v, options, name) {
    if (typeof v !== 'string' || !options.includes(v))
        throw Error(`${name} 只接受 / use ${options.join(' / ')}`);
    return v;
}
export function ref(v) {
    if (typeof v !== 'string' || !v)
        throw Error('请用点或部件的名字引用 / reference a named part');
    return v;
}
export function pointOn(v, b) {
    const d = sub(v, b.a);
    return Math.abs(cross(d, b.axis)) <= tol(b.len) && dot(d, b.axis) >= -tol(b.len) && dot(d, b.axis) <= b.len + tol(b.len);
}
const primitives = {
    setup: 'about length force ask target component magnitude',
    point: 'x y on t d',
    beam: 'from to', rod: 'from to', bar: 'from to',
    pin: 'at', roller: 'at angle', fixed: 'at',
    force: 'at value angle fx fy to unknown', load: 'at value angle fx fy to unknown',
    weight: 'at mass g',
    spring: 'from to k rest', cable: 'from to tension angle',
    couple: 'at value', moment: 'at value',
    distributed: 'from to w w2 angle',
};
export const isBeam = (p) => ['beam', 'bar', 'rod'].includes(p.kind);
export const isSupport = (p) => ['pin', 'roller', 'fixed'].includes(p.kind);
export const isForce = (p) => ['force', 'load'].includes(p.kind);
export const isCouple = (p) => ['couple', 'moment'].includes(p.kind);
export const isLink = (p) => ['cable', 'spring'].includes(p.kind);
export const onBody = (s, a) => !s.beams.length || s.beams.some(b => pointOn(a, b));
export function resolve(source) {
    const parts = source.parts.map(p => {
        const copy = { ...p };
        for (const [k, v] of Object.entries(p)) {
            if (typeof v === 'string' && v[0] === '$') {
                const b = source.vars?.find(x => x.name === v.slice(1));
                if (b)
                    copy[k] = b.value;
            }
        }
        return copy;
    });
    return { ...source, parts };
}
export function geometry(source) {
    const parts = new Map();
    let config;
    for (const p of source.parts) {
        if (parts.has(p.id))
            throw Error('同名部件 / duplicate id ' + p.id);
        if (!Object.hasOwn(primitives, p.kind))
            throw Error('不认识的器材 / unknown apparatus ' + p.kind);
        const fields = ['id', 'kind', ...primitives[p.kind].split(' ')];
        const wrong = Object.keys(p).find(k => !fields.includes(k) && p[k] !== undefined);
        if (wrong)
            throw Error('请检查字段 / check field ' + p.id + '.' + wrong);
        if (p.kind === 'setup') {
            if (config)
                throw Error('只用一个 setup / one setup only');
            config = p;
        }
        parts.set(p.id, p);
    }
    const l = choose(config?.length ?? 'm', ['mm', 'cm', 'm'], 'length');
    const u = choose(config?.force ?? 'N', ['N', 'kN'], 'force');
    const lm = l === 'mm' ? 0.001 : l === 'cm' ? 0.01 : 1, un = u === 'kN' ? 1000 : 1;
    const points = new Map(), members = new Map(), resolving = new Set();
    function point(id) {
        const k = ref(id), p = parts.get(k);
        if (!p || p.kind !== 'point')
            throw Error('找不到点 / missing point ' + k);
        if (points.has(k))
            return points.get(k);
        if (resolving.has(k))
            throw Error('锚点循环引用 / circular anchors ' + k);
        resolving.add(k);
        let result;
        if (p.on !== undefined) {
            const beam = member(ref(p.on));
            if (p.x !== undefined || p.y !== undefined || (p.t === undefined) === (p.d === undefined))
                throw Error(k + ' 用 on 配 t 比例或 d 距离，两者只选一个 / use one of t or d on the beam');
            const t = p.t === undefined ? checked(p.d, k + '.d', 0, beam.len) / beam.len : checked(p.t, k + '.t', 0, 1);
            result = { id: k, p, ...atAlong(beam.a, beam.b, t), on: beam.id, fraction: t };
        }
        else {
            if (p.d !== undefined || p.t !== undefined)
                throw Error(k + ' 需要指定杆 on / specify the beam');
            result = { id: k, p, x: checked(p.x, k + '.x'), y: checked(p.y, k + '.y') };
        }
        points.set(k, result);
        resolving.delete(k);
        return result;
    }
    function member(id) {
        const p = parts.get(id);
        if (!p || !isBeam(p))
            throw Error('找不到杆 / missing beam ' + id);
        if (members.has(id))
            return members.get(id);
        const a = point(p.from), b = point(p.to);
        const d = sub(b, a), len = length(d);
        if (len < 1e-9)
            throw Error(id + ' 的杆长太小 / endpoints must differ by at least 10⁻⁹');
        const m = { id, p, a, b, len, axis: unit(d) };
        members.set(id, m);
        return m;
    }
    const nodes = source.parts.filter(p => p.kind === 'point').map(p => point(p.id));
    if (!nodes.length)
        throw Error('先放一个具名锚点 / add a named point');
    const beams = source.parts.filter(isBeam).map(p => member(p.id));
    // This is one rigid body. Members must actually meet at a marked joint.
    const seen = new Set(beams.slice(0, 1));
    for (let i = 0; i < beams.length; i++) {
        for (const b of beams)
            if (!seen.has(b))
                for (const j of seen)
                    if (pointOn(b.a, j) || pointOn(b.b, j) || pointOn(j.a, b) || pointOn(j.b, b)) {
                        seen.add(b);
                        break;
                    }
    }
    if (seen.size < beams.length)
        throw Error('只求同一刚体，梁端须实际连接 / connect the members into a single rigid body');
    const origin = point(config?.about ?? beams[0]?.a.id ?? nodes[0].id);
    let span = Math.max(...beams.map(b => b.len), ...nodes.map(a => length(sub(a, origin))));
    if (span === 0)
        span = 1;
    return { source, nodes, beams, parts: source.parts, config, origin, l, u, lm, un, point, span };
}
//# sourceMappingURL=rig-geo.js.map