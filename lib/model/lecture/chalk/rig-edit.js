import { axis, isCouple, isForce, length, mul, n, sub, text } from './rig-geo.js';
import { label } from './rig-teach.js';
import { solve } from './rig-solve.js';
import { fresh } from './rig-words.js';
export function preview(scene, patch) {
    const parts = scene.parts.filter(p => !patch.drop?.includes(p.id))
        .map(p => ({ ...p, ...patch.set?.find(x => x.id === p.id) }));
    const next = { ...scene, parts: [...parts, ...patch.add ?? []], vars: patch.vars ?? scene.vars,
        focus: patch.focus ?? scene.focus, at: patch.at ?? scene.at };
    delete next.guess;
    return next;
}
export function update(scene, patch) {
    if (!patch.set?.length)
        return patch;
    const revised = new Map(), set = [];
    for (const change of patch.set) {
        const p = scene.parts.find(x => x.id === change.id), one = { id: change.id };
        if (!p)
            throw Error('找不到修改的部件 / unknown part ' + change.id);
        for (const [k, v] of Object.entries(change)) {
            if (v === undefined || k === 'id')
                continue;
            const raw = p[k];
            if (typeof v === 'number' && typeof raw === 'string' && raw.startsWith('$')) {
                const name = raw.slice(1), b = scene.vars?.find(x => x.name === name);
                if (!b || v > b.max || v < b.min || revised.has(name) && revised.get(name) !== v)
                    throw Error('共享变量超出范围或冲突 / conflicting or out-of-range variable ' + name);
                revised.set(name, v);
            }
            else
                one[k] = v;
        }
        if (Object.keys(one).length > 1)
            set.push(one);
    }
    const changes = { ...patch };
    if (set.length)
        changes.set = set;
    else
        delete changes.set;
    if (revised.size)
        changes.vars = (scene.vars ?? []).map(b => revised.has(b.name) ? { ...b, value: revised.get(b.name) } : b);
    return changes;
}
export function retarget(r, config, other = {}) {
    if (!r.config)
        return { ...other, add: [...other.add ?? [], { id: fresh(r.parts, 'ref'), kind: 'setup', ...config }] };
    return { ...other, set: [...other.set ?? [], { id: r.config.id, ...config }] };
}
export function stepFor(r, patch) {
    if (patch.at !== undefined)
        return patch;
    const future = solve({ ...preview(r.source, patch), at: 0 });
    return { ...patch, at: future.end };
}
export function changePoint(r, p, u) {
    if (!p.on)
        return { id: p.id, x: u.x, y: u.y };
    const b = r.beams.find(b => b.id === p.on);
    const d = sub(u, b.a);
    const h = Math.max(0, Math.min(b.len, d.x * b.axis.x + d.y * b.axis.y));
    return p.p.d === undefined ? { id: p.id, t: h / b.len } : { id: p.id, d: h };
}
export function moveAlong(p, b, d) {
    if (p.id === b.a.id || p.id === b.b.id)
        throw Error('端点上移载要另放一个作用点 / give a new point for the moved load');
    if (p.on && p.on !== b.id || d < 0 || d > b.len)
        throw Error('作用点不在这根杆上 / point outside member');
    if (p.p.t !== undefined)
        return { id: p.id, t: d / b.len };
    if (p.p.d !== undefined)
        return { id: p.id, d };
    return { id: p.id, x: b.a.x + d * b.axis.x, y: b.a.y + d * b.axis.y };
}
export function components(p, F, deg) {
    if (!isForce(p) || p.unknown || p.to)
        throw Error('这个力由挂点或约束决定 / adjust the attachments instead');
    if (F < 0)
        throw Error('大小不能为负 / magnitude must be nonnegative');
    if (p.fx === undefined)
        return { id: p.id, value: F, angle: deg };
    const { x: fx, y: fy } = mul(axis(deg), F);
    return { id: p.id, fx, fy };
}
export function newPoint(r, b, d) {
    if (d < 0 || d > b.len)
        throw Error('要把作用点放在杆上 / point outside member');
    return { id: fresh(r.parts, 'P'), kind: 'point', on: b.id, d };
}
export function addForce(r, b, d, value, degree) {
    const p = newPoint(r, b, d);
    const f = { id: fresh([...r.parts, p], 'F'), kind: 'force', at: p.id, angle: degree, value };
    return { add: [p, f], focus: [f.id], at: r.end || 2 };
}
export function removeLoad(r, p, zh) {
    const i = r.loads.find(x => x.id === p.id), other = r.loads.find(x => x.id !== p.id);
    if (!i || !other)
        throw Error(text(zh)('请保留一个已知外力，或让导师重搭空杆。', 'Keep one applied load, or ask for an unloaded beam.'));
    const patch = { drop: [p.id], focus: [other.id] };
    if (r.config?.target === p.id)
        return retarget(r, { target: other.id, ask: 'moment' }, patch);
    return patch;
}
export function editableValues(p, r, zh) {
    const t = text(zh), c = r.channels.find(x => x.id === p.id), a = r.loads.find(x => x.id === p.id);
    const unit = r.u + '/' + r.l;
    const fields = {
        x: ['x', r.l], y: ['y', r.l], t: [t('位置比例', 'Position ratio'), ''], d: [t('距杆起点', 'From start'), r.l],
        k: [t('劲度系数', 'Stiffness'), unit], rest: [t('原长', 'Rest length'), r.l],
        mass: [t('质量', 'Mass'), 'kg'], g: ['g', 'N/kg'], fx: ['Fx', r.u], fy: ['Fy', r.u], tension: [t('张力', 'Tension'), r.u],
        value: [isCouple(p) ? t('力偶矩', 'Couple') : t('力的大小', 'Magnitude'), isCouple(p) ? r.u + '·' + r.l : r.u],
        angle: [p.kind === 'roller' ? t('法线角', 'Normal angle') : t('方向角', 'Angle'), '°'],
        w: [t('起点强度', 'Start intensity'), unit], w2: [t('终点强度', 'End intensity'), unit],
    };
    const keys = Object.keys(fields).filter(k => typeof p[k] === 'number');
    if (p.angle === undefined && p.to === undefined && (p.kind === 'roller' || p.kind === 'load' && p.fx === undefined || p.kind === 'distributed'))
        keys.push('angle');
    return {
        keys: keys.map(k => ({ k, name: fields[k][0], unit: fields[k][1], v: (p[k] ?? (p.kind === 'roller' ? 90 : -90)) })),
        tip: c ? label(c, zh) : a?.b ? t('挂点距离 ', 'Span ') + n(length(sub(a.a, a.b))) + ' ' + r.l : '',
    };
}
//# sourceMappingURL=rig-edit.js.map