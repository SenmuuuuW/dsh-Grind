import { add, atAlong, axis, checked, isCouple, isForce, isLink, isSupport, length, mul, normal, onBody, pointOn, pt, small, sub, unit } from './rig-geo.js';
export function action(s, p, a, f, couple = 0) {
    const d = sub(a, s.origin), magnitude = length(f);
    const rx = d.x * f.y, ry = -d.y * f.x;
    const m = small(rx + ry, Math.abs(rx) + Math.abs(ry)) + couple;
    const x = { id: p.id, p, a, force: f, couple, m, rx, ry, magnitude };
    if (magnitude) {
        const line = unit(f);
        const signed = m / magnitude;
        x.line = line;
        x.offset = Math.abs(signed);
        x.foot = add(s.origin, mul(normal(line), -signed));
    }
    return x;
}
function row(s, p, a, mode, f, c = 0) {
    return { p, id: p.id, a, mode, f, c, r: action(s, p, a, f, c).m };
}
function namedVector(s, p, a) {
    if (p.angle !== undefined && p.to !== undefined)
        throw Error(p.id + ' 的方向只能给一次 / choose angle or to');
    if (p.to !== undefined) {
        const b = s.point(p.to), d = sub(b, a);
        if (length(d) < 1e-9)
            throw Error(p.id + ' 指向点和施力点重合 / a direction needs two distinct points');
        return unit(d);
    }
    if (p.angle === undefined && p.kind !== 'load')
        throw Error(p.id + ' 需要角度或指向点 / supply angle or to');
    return axis(checked(p.angle ?? -90, p.id + '.angle'));
}
function spread(s, p, a, b) {
    if (s.beams.length && !s.beams.some(m => pointOn(a, m) && pointOn(b, m)))
        throw Error(p.id + ' 的分布力必须落在同一根杆上 / distribute along one member');
    const d = length(sub(b, a));
    if (d < 1e-9)
        throw Error(p.id + ' 分布区间不能为零 / choose a nonzero span');
    const w0 = checked(p.w, p.id + '.w', 0), w1 = checked(p.w2 ?? w0, p.id + '.w2', 0);
    const t = w0 + w1 === 0 ? 0.5 : (w0 + 2 * w1) / (3 * (w0 + w1));
    const center = { id: p.id, p, ...atAlong(a, b, t) };
    const vector = mul(axis(checked(p.angle ?? -90, p.id + '.angle')), d * (w0 + w1) / 2);
    return { ...action(s, p, center, vector), start: a, b, span: d, w0, w1 };
}
export function build(s) {
    const loads = [], channels = [];
    const anchors = new Set(), attached = new Set();
    for (const p of s.parts) {
        const id = p.id;
        if (p.kind === 'point' || p.kind === 'setup' || ['rod', 'bar', 'beam'].includes(p.kind))
            continue;
        const a = s.point(isLink(p) || p.kind === 'distributed' ? p.from : p.at);
        if (!onBody(s, a))
            throw Error(id + ' 的施力点须在杆上 / apply to a point on the body');
        attached.add(a.id);
        if (isForce(p)) {
            if (p.unknown !== undefined && typeof p.unknown !== 'boolean')
                throw Error(id + ' unknown 请用 true 或 false / use a boolean');
            if (p.fx !== undefined || p.fy !== undefined) {
                if (p.value !== undefined || p.angle !== undefined || p.to !== undefined || p.unknown)
                    throw Error(id + ' 只填分量或大小和方向 / use components or magnitude and direction');
                loads.push(action(s, p, a, pt(checked(p.fx, id + '.fx'), checked(p.fy, id + '.fy'))));
            }
            else {
                const e = namedVector(s, p, a);
                if (p.unknown) {
                    if (p.value !== undefined)
                        throw Error(id + ' 未知力不能同时指定大小 / omit value for an unknown');
                    channels.push(row(s, p, a, 'axial', e));
                }
                else
                    loads.push(action(s, p, a, mul(e, checked(p.value, id + '.value', 0))));
            }
        }
        else if (p.kind === 'weight') {
            const mass = checked(p.mass, id + '.mass', 0), g = checked(p.g, id + '.g', 0);
            loads.push(action(s, p, a, pt(0, -mass * g / s.un)));
        }
        else if (isCouple(p))
            loads.push(action(s, p, a, pt(), checked(p.value, id + '.value')));
        else if (p.kind === 'distributed') {
            const b = s.point(p.to);
            attached.add(b.id);
            loads.push(spread(s, p, a, b));
        }
        else if (p.kind === 'cable' && p.angle !== undefined) {
            if (p.to !== undefined)
                throw Error(id + ' 拉索方向只能由角度或挂点给定 / supply either angle or to');
            const v = axis(checked(p.angle, id + '.angle'));
            if (p.tension === undefined)
                channels.push({ ...row(s, p, a, 'axial', v), positive: true });
            else
                loads.push(action(s, p, a, mul(v, checked(p.tension, id + '.tension', 0))));
        }
        else if (isLink(p)) {
            const b = s.point(p.to), d = sub(b, a), len = length(d);
            if (len < 1e-9)
                throw Error(id + ' 两挂点重合，没有方向 / separate the anchors');
            if (s.beams.length && onBody(s, b))
                throw Error(id + ' 第二挂点须在刚体外 / attach the far end to the environment');
            anchors.add(b.id);
            if (p.kind === 'cable' && p.tension === undefined) {
                channels.push({ ...row(s, p, a, 'axial', unit(d)), b, positive: true });
            }
            else {
                const delta = p.kind === 'spring' ? len - checked(p.rest, id + '.rest', 0) : 0;
                const signed = p.kind === 'spring' ? checked(p.k, id + '.k', 0) * delta : checked(p.tension, id + '.tension', 0);
                loads.push({ ...action(s, p, a, mul(unit(d), signed)), b, span: len, delta, signed });
            }
        }
        else if (isSupport(p)) {
            if (p.kind === 'roller') {
                channels.push({ ...row(s, p, a, 'axial', axis(checked(p.angle ?? 90, id + '.angle'))), positive: true });
            }
            else {
                channels.push(row(s, p, a, 'x', pt(1, 0)), row(s, p, a, 'y', pt(0, 1)));
                if (p.kind === 'fixed')
                    channels.push(row(s, p, a, 'couple', pt(), 1));
            }
        }
    }
    for (const id of anchors)
        if (attached.has(id))
            throw Error(id + ' 不能既是固定挂点又在受力物体上 / keep the fixed end separate');
    return { ...s, loads, channels };
}
export function sumLoads(loads) {
    const f = loads.reduce((v, a) => add(v, a.force), pt());
    const strength = loads.reduce((r, a) => r + a.magnitude, 0);
    const total = loads.reduce((r, a) => r + a.m, 0);
    const max = loads.reduce((r, a) => r + Math.abs(a.rx) + Math.abs(a.ry) + Math.abs(a.couple), 0);
    return { f: pt(small(f.x, strength), small(f.y, strength)), m: small(total, max), max, strength };
}
//# sourceMappingURL=rig-action.js.map