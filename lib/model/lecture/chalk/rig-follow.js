import { readAbout } from './rig-cases.js';
import { addForce, components, moveAlong, newPoint, removeLoad, retarget, stepFor, update } from './rig-edit.js';
import { angle, isCouple, isForce, text } from './rig-geo.js';
import { solve } from './rig-solve.js';
import { ccw, clean, cw, dir, down, fromRight, inputError, left, mid, right, scan, toLeft, toRight, up } from './rig-words.js';
function selected(r, s, zh) {
    const named = r.loads.find(a => new RegExp('(?<![a-z0-9])' + a.id + '(?![a-z0-9])', 'i').test(s));
    if (named)
        return named;
    const index = s.match(/第\s*([一二三四五六七八九十]|[0-9]+)\s*(?:个|项|处|支|根|道)?\s*(?:力|载荷|集中力|荷载|重物|物体|点)/)?.[1];
    if (index) {
        const k = Number(index) || '零一二三四五六七八九十'.indexOf(index);
        const a = r.loads[k - 1];
        if (!a)
            return inputError(zh, '没有这个编号的力。', 'No such load number.');
        return a;
    }
    if (/(?:左|右)(?:侧|面|边|边的)(?:的)?(?:力|重物|载荷)/.test(s) && r.loads.length > 1) {
        return r.loads.slice().sort((a, b) => s.includes('左') ? a.a.x - b.a.x : b.a.x - a.a.x)[0];
    }
    if (r.loads.length > 1 && !r.source.focus?.includes(r.selected?.id ?? '') && !/这个力|它|this force/i.test(s))
        return inputError(zh, '请用名字或序号指定要改的力。', 'Name the force to change.');
    return r.selected;
}
function unique(items, zh, s) {
    if (items.length === 2 && /(?:把|从|原来|replace|from).*(?:改[为成]|换[为成]|变[为成]|with|to)/i.test(s))
        return items[1];
    if (items.length > 1)
        inputError(zh, '这一步请只改一个力。', 'Change one force at a time.');
    return items[0];
}
export function followEdit(q) {
    const old = q.previous;
    if (!old || old.domain !== 'rig')
        return;
    const s = clean(q.text), r = solve(old), zh = q.zh;
    const t = text(zh);
    const measurements = scan(s), b = r.beams[0];
    const dest = readAbout(s, b?.a.id ?? r.nodes[0].id, b?.b.id ?? '', r.nodes.map(x => x.id));
    const direct = s.match(/(?:矩心|转轴|取矩点)\s*(?:换|改|移)?(?:成|为|到|至)?\s*([a-zA-Z][0-9]?)(?![a-zA-Z])/i)?.[1];
    if ((dest || direct) && !measurements.length && !/施加|添加|再[挂加]|加上/.test(s)) {
        const point = dest ?? r.nodes.find(x => x.id.toUpperCase() === direct?.toUpperCase())?.id;
        if (!point)
            throw Error(t('找不到这个矩心。', 'Choose a named point.'));
        return stepFor(r, retarget(r, { about: point }, { focus: [point] }));
    }
    if (/(?:梁|杆)(?:的)?(?:总)?长|全长|跨度|span|beam length/i.test(s) && b && measurements.length === 1 && measurements[0].dim === 'distance') {
        const L = measurements[0].si / r.lm;
        if (b.b.on || L <= 0)
            throw Error(t('这个端点由另一根杆约束，或杆长无效。', 'This endpoint is constrained, or the length is invalid.'));
        return update(old, { set: [{ id: b.b.id, x: b.a.x + L * b.axis.x, y: b.a.y + L * b.axis.y }], focus: [b.id], at: r.end });
    }
    const d = unique(measurements.filter(x => x.dim === 'distance'), zh, s);
    const f = unique(measurements.filter(x => x.dim === 'force'), zh, s);
    const m = unique(measurements.filter(x => x.dim === 'moment'), zh, s);
    const w = unique(measurements.filter(x => x.dim === 'intensity'), zh, s);
    const mass = unique(measurements.filter(x => x.dim === 'mass'), zh, s);
    const g = unique(measurements.filter(x => x.dim === 'gravity'), zh, s);
    const deg = unique(measurements.filter(x => x.dim === 'angle'), zh, s);
    const orientation = up.test(s) || down.test(s) || toLeft.test(s) || toRight.test(s);
    const newLoad = /(?:再|另|添|增)加|加[上个一]|再挂|再施加|add(?: an?| another)?\b/i.test(s);
    const dist = !b ? undefined : d ? fromRight.test(s) ? b.len - d.si / r.lm : d.si / r.lm :
        mid.test(s) ? b.len / 2 : right.test(s) ? b.len : left.test(s) ? 0 : undefined;
    if (newLoad) {
        if (!b || dist === undefined || !f || m || w || mass || g)
            return inputError(zh, '新载荷需要力的大小、位置和方向。', 'A new force needs a magnitude, location and direction.');
        return addForce(r, b, dist, f.si / r.un, dir(s, deg?.v, zh, /挂|载荷|荷载|weight/.test(s), angle(b.axis)));
    }
    const a = selected(r, s, zh);
    if (!a)
        return;
    const p = a.p;
    if (/删|去掉|移除|撤去|remove|delete/i.test(s))
        return stepFor(r, removeLoad(r, p, zh));
    if (mass && p.kind !== 'weight' || g && p.kind !== 'weight' || w && !['distributed', 'spring'].includes(p.kind) ||
        m && !isCouple(p) || f && !isForce(p) && p.kind !== 'cable' || deg && !isForce(p))
        return inputError(zh, '给定的单位和所选载荷不匹配。', 'The units do not match the selected load.');
    const edits = [], patch = { focus: [p.id], at: r.end };
    let change = { id: p.id };
    if (p.kind === 'weight') {
        if (mass)
            change.mass = mass.v;
        if (g)
            change.g = g.v;
    }
    if (p.kind === 'spring') {
        if (d && /原长|rest|natural length/i.test(s))
            change.rest = d.si / r.lm;
        else if (d)
            throw Error(t('请用原长，或直接拖动挂点。', 'Change rest length, or drag an anchor.'));
        if (w)
            change.k = w.si * r.lm / r.un;
    }
    if (p.kind === 'cable' && f)
        change.tension = f.si / r.un;
    if (p.kind === 'distributed' && w) {
        change.w = w.si * r.lm / r.un;
        if (p.w2 === p.w)
            change.w2 = change.w;
        else if (p.w2 !== undefined)
            throw Error(t('请分别修改非均布载荷的两端。', 'Set the two end intensities separately.'));
    }
    if (isCouple(p) && m)
        change.value = (cw.test(s) && !ccw.test(s) ? -1 : ccw.test(s) ? 1 : Math.sign(a.m) || 1) * Math.abs(m.si) / (r.lm * r.un);
    if (isForce(p)) {
        const flip = /反向|反过来|方向相反|reverse/i.test(s);
        const twice = /翻倍|加倍|两倍|double/i.test(s);
        const v = f ? f.si / r.un : a.magnitude * (twice ? 2 : 1);
        const prior = typeof p.angle === 'number' ? p.angle : angle(a.force);
        const slope = b ? angle(b.axis) : 0;
        let theta = prior;
        if (flip)
            theta += 180;
        else if (/平行于?杆|沿杆|parallel to/i.test(s))
            theta = slope + (toLeft.test(s) ? 180 : 0);
        else if (/垂直[于与]?杆|perpendicular to/i.test(s))
            theta = slope + (down.test(s) ? -90 : 90);
        else if (deg || orientation)
            theta = dir(s, deg?.v, q.zh, false, slope, true);
        if (theta !== prior || f || twice) {
            if (p.to && f && theta === prior)
                change.value = v;
            else
                change = components(p, v, theta);
        }
    }
    if ((d || /移到|改到|挪到|move|shift/i.test(s)) && p.kind !== 'spring') {
        if (!b || dist === undefined || r.beams.length !== 1 || p.at === undefined || isCouple(p))
            return inputError(zh, '请明确要移动的沿杆作用点。', 'Specify the application point on one beam.');
        if (a.a.on === b.id && r.parts.filter(t => t.at === a.a.id || t.from === a.a.id || t.to === a.a.id).length === 1)
            edits.push(moveAlong(a.a, b, dist));
        else {
            const position = newPoint(r, b, dist);
            patch.add = [position];
            change.at = position.id;
        }
    }
    if (Object.keys(change).length > 1)
        edits.push(change);
    if (!edits.length) {
        if (/分量|component/i.test(s))
            return patch;
        if (/力臂|垂距|力矩|取矩|moment|arm/i.test(s))
            return { ...patch, at: /力臂|垂距|arm/i.test(s) ? 1 : 2 };
        if (measurements.length)
            throw Error(t('没有确认修改对象，原图保留。', 'Could not identify the change. The original board is unchanged.'));
        return;
    }
    return update(old, { ...patch, set: edits });
}
//# sourceMappingURL=rig-follow.js.map