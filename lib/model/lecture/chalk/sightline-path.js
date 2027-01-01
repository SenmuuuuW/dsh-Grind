import { fmt, rad } from './motion-calc.js';
export const unitScale = { mm: .001, cm: .01, m: 1, D: 1 };
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
export function traceView(s) {
    const parts = s.parts.filter(p => p.kind === 'slab');
    const eye = s.parts.find(p => p.kind === 'eye');
    if (!eye || parts.length > 5 || !parts.length || s.parts.length !== parts.length + 1)
        throw Error('请用 1 到 5 层介质和一名观察者 / Use 1–5 parallel slabs and one eye.');
    for (const p of s.parts) {
        const fields = p === eye ? ['angle', 'unit', 'approx', 'sample', 'pair'] : ['depth'];
        if (!finite(p.n) || p.n < 1 || p.n > 5)
            throw Error('这里只算折射率 1 到 5 的透明介质 / Use transparent media with 1 ≤ n ≤ 5.');
        if (p.label !== undefined && (typeof p.label !== 'string' || !p.label.trim() || p.label.length > 24))
            throw Error('Use a short label.');
        if (Object.keys(p).some(k => !['kind', 'id', 'n', 'label', ...fields].includes(k)))
            throw Error('Check the fields on ' + p.id);
    }
    const angle = eye.angle, observer = Number(eye.n), unit = eye.unit;
    if (!finite(angle) || angle < 0 || angle >= 90)
        throw Error('观察角从法线量起，0° ≤ θ < 90° / Measure viewing angle from the normal.');
    if (typeof unit !== 'string' || !Object.hasOwn(unitScale, unit) ||
        [eye.approx, eye.sample, eye.pair].some(v => v !== undefined && typeof v !== 'boolean'))
        throw Error('Use mm, cm, m or D for relative depth. Mark approximations with true.');
    const sine = Math.sin(angle * rad), cosine = Math.cos(angle * rad);
    let x = 0, y = 0, apparent = 0;
    const slabs = parts.map(part => {
        const n = Number(part.n), depth = part.depth;
        if (!finite(depth) || depth <= 0 || depth > 1e9 || depth < 1e-9)
            throw Error('每层厚度须大于 0，统一单位 / Supply the positive thickness of every layer.');
        const k = observer / n, u = k * sine;
        if (u >= 1 - 1e-12)
            throw Error('该视线不能穿过所有界面回到物体。减小观察角。 / No transmitted path for this viewing angle.');
        const insideCos = Math.sqrt((1 - u) * (1 + u));
        const start = { x, y };
        // tan(theta_i)/tan(theta_eye) after cancelling sin(theta_eye);
        // its normal-incidence limit is n_eye/n_i, not 0/0.
        const projected = observer === n ? depth : depth * k * cosine / insideCos;
        x += depth * u / insideCos;
        y += depth;
        apparent += projected;
        return { part, depth, n, ...start, afterX: x, afterY: y, angle: Math.asin(u) / rad };
    });
    if (x > y * 150 || apparent > y * 150)
        throw Error('太接近掠射极限，无法按同一比例绘制 / Too close to grazing incidence for this scale.');
    const limit = Math.asin(Math.min(1, ...slabs.map(a => a.n / observer))) / rad;
    const path = { eye, slabs, x, angle, observer, unit: unit, depth: y, apparent, limit };
    // Two neighboring rays in the plane of incidence. Their intersection is
    // local to this ray pair, not a claim that all oblique rays meet there.
    if (eye.pair && angle >= .05) {
        const other = angle - Math.min(3, angle / 2, Math.max(.001, limit - angle));
        const second = traceView({ ...s, parts: [...parts, { ...eye, angle: other, pair: false }] });
        const meet = (x - second.x) / (Math.tan(angle * rad) - Math.tan(other * rad));
        if (!Number.isFinite(meet) || meet <= 0 || meet > y * 150)
            throw Error('视线过于倾斜。 / Choose an angle farther from the limit.');
        path.pair = { second, intercept: x - meet * Math.tan(angle * rad) };
        path.apparent = meet;
    }
    return path;
}
export function explanation(t, step, zh) {
    const last = t.slabs.at(-1);
    const single = t.slabs.length === 1;
    if (step === 0)
        return zh ? '从实物出发。光先穿过它上面的介质，再到观察者这一侧。' : 'Start at the object. Light travels through the material towards the observer.';
    if (step === 1) {
        if (t.angle === 0)
            return zh ? '这一束沿法线直行。只靠这一条线分不出深浅，要比较旁边略斜的光。' : 'The normal ray is straight. Compare a neighboring ray to judge the depth.';
        const away = last.n > t.observer, equal = last.n === t.observer;
        return zh ? '在' + (single ? '' : '最后一个') + '界面，光' + (equal ? '不转向' : away ? '偏离法线' : '偏向法线') + '。实线箭头指向眼睛。' :
            'At the last surface the ray ' + (equal ? 'stays straight' : away ? 'bends away from the normal' : 'bends toward the normal') + '. The solid path points towards the eye.';
    }
    const same = Math.abs(t.apparent - t.depth) <= t.depth * 1e-10, above = t.apparent < t.depth;
    if (t.angle === 0)
        return zh ? '取近轴极限。各层的厚度分别乘观察侧与该层折射率的比，再相加。' :
            'Near normal incidence sum the thicknesses multiplied by the ratio of outside to inside index.';
    if (t.pair)
        return zh ? '两条相近的出射光线往回延长，交点' + (same ? '落在实物处。' : above ? '比实物浅。' : '比实物深。') + '换一对视线，交点可能会变。' :
            'The two emerging rays trace back to ' + (same ? 'the object.' : above ? 'a shallower point.' : 'a deeper point.') + ' Another pair can meet elsewhere.';
    return zh ? '虚线是入眼光的反向延长线。它在物体正上方这条竖线上的交点' +
        (same ? '恰好落在实物处。' : above ? '比实物浅。物体本身没上移。' : '比实物深。物体本身没下移。') :
        'Backtrack the incoming ray. It meets the vertical through the object ' + (same ? 'at the object.' : above ? 'above it.' : 'below it.');
}
export function study(s, zh) {
    const t = traceView(s), frame = s.at ?? 2;
    const facts = t.slabs.map(({ part, depth, angle, n }) => part.id + ' · n=' + fmt(n) + ' · ' + fmt(depth) + ' ' + t.unit + (frame ? ' · ' + fmt(angle) + '°' : ''));
    facts.push(t.eye.id + ' · n=' + fmt(t.observer) + ' · ' + fmt(t.angle) + '° measured from the normal' + (t.eye.sample ? ' (illustrative angle)' : '') + (t.eye.approx ? ' (approximate indices)' : ''));
    if (t.pair && frame)
        facts.push('Neighboring ray at ' + fmt(t.pair.second.angle) + '° to normal');
    if (frame === 2)
        facts.push((t.pair ? 'Back-projected depth for this ray pair ' : t.angle ? 'Apparent axial depth for this ray ' : 'Near-normal apparent depth ') + fmt(t.apparent) + ' ' + t.unit);
    return { facts, end: 2, caption: explanation(t, frame, zh), prediction: { value: t.apparent, unit: t.unit,
            label: t.pair ? (zh ? '两条延长线交点的深度' : 'Depth for this pair of rays') : t.angle ? (zh ? '沿视线回推的深度' : 'Back-projected depth') : (zh ? '近轴视深' : 'Near-normal depth'),
            reason: explanation(t, 2, zh) } };
}
//# sourceMappingURL=sightline-path.js.map