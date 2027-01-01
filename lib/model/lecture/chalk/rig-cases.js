import { add, pt } from './rig-geo.js';
import { beam, dir, distanceScale, forceScale, inputError, lengthUnit, line, near, number, point } from './rig-words.js';
export const asksArm = /力臂|垂距|垂直距离|moment arm|lever arm|perpendicular distance/i;
export const asksSum = /合力矩|总(?:的)?力矩|力矩(?:之和|和)|total moment|net torque/i;
export const asksReaction = /反力|张力|绳(?:子|索)?的拉力|求拉力|平衡.*力|支[座点]受力|reaction|tension|normal force/i;
export const asksBalance = /是否平衡|能(?:否|不能)平衡|会平衡吗|静止吗|in equilibrium|balance\?/i;
export const fixed = /悬臂|固定端|(?:左|右|A|B|一)端\s*(?:[OAB]\s*)?(?:与墙)?(?:固结|固定)|固支|cantilever|clamped|fixed (?:support|end)/i;
export const nominal = /简支|铰[接支]|滚[动轮支]|支[承座]反力|支座|simply supported|pinned|roller|support reaction/i;
export const qdist = /均布|三角形?(?:[荷载]载|分布)|分布[荷载]|线性分布|梯形[荷载]|distributed load|UDL\b/i;
export const qcable = /拉索|绳|缆|斜拉|钢索|吊索|tension|guy wire|cable|rope/i;
export const qspring = /弹簧|spring/i;
export function readAbout(s, a, b, other = []) {
    const match = s.match(/(?:关于|绕|以|相对(?:于)?|对|取|around\s*|about\s*)\s*([A-Za-z]\d?)(?=\s*(?:点|端|为|取矩|的|处|求|计|[，,;? ]|$))/i)?.[1]?.toUpperCase();
    if (match && [a, b, ...other].includes(match))
        return match;
    if (/(?:绕|关于|以|相对于|对|取)\s*右(?:端|边)|about (?:the )?right/i.test(s))
        return b;
    if (/(?:绕|关于|以|相对于|对|取)\s*左(?:端|边)|about (?:the )?left/i.test(s))
        return a;
}
export function given(q, s) {
    const pin = { id: 'H', kind: 'pin', at: 'A' }, roller = { id: 'R', kind: 'roller', at: 'B' };
    const common = [point('A', 0, 0), point('B', 6, 0), beam('A', 'B')];
    const hinge = { id: 'P', kind: 'point', on: 'AB', d: 2 };
    if (qspring.test(s))
        return line(q, [...common, point('C', 2, 3), { id: 'K', kind: 'spring', from: 'B', to: 'C', rest: 4, k: 12 }], { ask: 'force' }, true);
    if (qcable.test(s))
        return line(q, [...common, point('C', 0, 4), pin, { id: 'T', kind: 'cable', from: 'B', to: 'C' },
            hinge, { id: 'W', kind: 'load', at: 'P', value: 24 }], { ask: 'reaction', target: 'T' }, true);
    if (/力偶|couple/i.test(s))
        return line(q, [...common, { id: 'F1', kind: 'force', at: 'A', value: 8, angle: 90 },
            { id: 'F2', kind: 'force', at: 'B', value: 8, angle: -90 }], { ask: 'balance' }, true);
    if (fixed.test(s))
        return line(q, [...common, { id: 'H', kind: 'fixed', at: 'A' },
            { id: 'F', kind: 'load', at: 'B', value: 20 }], { ask: 'reaction', target: 'H', component: 'couple' }, true);
    if (qdist.test(s)) {
        const triangle = /三角|triangle|triangular/i.test(s);
        return line(q, [...common, pin, roller, { id: 'q', kind: 'distributed', from: 'A', to: 'B', w: triangle ? 0 : 4, w2: triangle ? 6 : 4 }], { ask: 'reaction', target: 'R' }, true);
    }
    if (/杠杆|lever(?! arm)/i.test(s))
        return line(q, [...common, hinge, { ...pin, at: 'P' },
            { id: 'W', kind: 'load', at: 'A', value: 30 }, { id: 'F', kind: 'load', at: 'B', unknown: true }], { ask: 'reaction', target: 'F', about: 'P' }, true);
    if (nominal.test(s) || asksReaction.test(s) || /刚体|静力学|statics|equilibrium/i.test(s))
        return line(q, [...common, pin, roller, hinge, { id: 'F', kind: 'load', at: 'P', value: 90 }], { ask: 'reaction', target: 'R' }, true);
    if (asksSum.test(s))
        return line(q, [...common, hinge, { id: 'F1', kind: 'load', at: 'P', value: 15 },
            { id: 'F2', kind: 'force', at: 'B', value: 4, angle: 90 }], { ask: 'sum' }, true);
    return line(q, [point('O', 0, 0), point('P', 4, 0), beam('O', 'P', 'OP'),
        { id: 'F', kind: 'force', at: 'P', value: 10, angle: 30 }], { ask: asksArm.test(s) ? 'arm' : 'moment', about: 'O' }, true);
}
const pair = new RegExp(String.raw `(?:([A-Za-z][0-9]?)\s*(?:点)?(?:坐标)?\s*(?:[=为:]|在)?\s*)?[(\[]\s*(${number})\s*[, ]\s*(${number})\s*[\])]\s*(k?n|mm|cm|m|米|厘米|毫米|千牛|牛)?(?![a-z])`, 'ig');
export function vectors(q, s, all) {
    const pairs = [...s.matchAll(pair)];
    if (!pairs.length)
        return;
    const forces = pairs.filter(m => /^(?:k?n|千牛|牛)$/i.test(m[4] ?? '') || /^[Ff]$/.test(m[1] ?? ''));
    const places = pairs.filter(m => !forces.includes(m));
    const std = all.filter(x => x.dim === 'force');
    const fx = std.find(x => /F_?x\s*[=:为]?\s*$/i.test(s.slice(0, x.start)));
    const fy = std.find(x => /F_?y\s*[=:为]?\s*$/i.test(s.slice(0, x.start)));
    const components = !!fx && !!fy && std.length === 2;
    if (places.length > 2 || !places.length || forces.length + std.length !== (components ? 2 : 1) || all.some(m => !['angle', 'force'].includes(m.dim)) ||
        (forces.length || components) && all.some(m => m.dim === 'angle') || all.filter(m => m.dim === 'angle').length > 1 || nominal.test(s) || fixed.test(s))
        inputError(q.zh, '请按锚点、杆和力逐项给出这些条件。', 'Supply the anchors, members and forces as individual parts.');
    const application = places.at(-1), start = places.length === 2 ? places[0] : undefined;
    const l = lengthUnit(application[4] ?? start?.[4] ?? 'm');
    const other = readAbout(s, 'O', 'A', ['P', 'B', 'C']);
    const a = start?.[1]?.toUpperCase() ?? other ?? 'O';
    const name = application[1]?.toUpperCase();
    const b = name && name !== 'R' ? name : 'P';
    const origin = start ? pt(Number(start[2]), Number(start[3])) : pt();
    const v = pt(Number(application[2]), Number(application[3]));
    const relative = /^r$/i.test(application[1] ?? '');
    const end = relative ? add(origin, v) : v;
    const f = forces[0];
    const u = f ? /^(?:k|千)/i.test(f[4] ?? '') ? 'kN' : 'N' : std[0].unit;
    if (start?.[4] && application[4] && lengthUnit(start[4]) !== l || a === b)
        inputError(q.zh, '请给出单位一致且名称不同的锚点。', 'Name each point separately and use a common length unit.');
    const force = components ? { id: 'F', kind: 'force', at: b, fx: fx.si / forceScale(u), fy: fy.si / forceScale(u) } : f ? { id: 'F', kind: 'force', at: b, fx: Number(f[2]), fy: Number(f[3]) } :
        { id: 'F', kind: 'force', at: b, value: std[0].v, angle: dir(s, all.find(m => m.dim === 'angle')?.v, q.zh) };
    return line(q, [point(a, origin.x, origin.y), point(b, end.x, end.y), force], { length: l, force: u, ask: asksArm.test(s) ? 'arm' : 'moment', about: a });
}
export function lever(q, s, all, lengths, forces) {
    if (!/杠杆|支点|lever|fulcrum/i.test(s) || lengths.length !== 2 || !forces.length || forces.length > 2)
        return;
    if (!/左|left/i.test(s) || !/右|right/i.test(s))
        return;
    if (all.some(m => m.dim !== 'force' && m.dim !== 'distance'))
        inputError(q.zh, '请补充各力与支点的关系。', 'Specify each force relative to the pivot.');
    const mirror = /右|right/i.test(s.slice(0, lengths[0].end));
    const L = lengths[mirror ? 1 : 0], R = lengths[mirror ? 0 : 1], u = forces[0].unit;
    const pts = [point('O', 0, 0), point('A', -L.v, 0), point('B', R.si / distanceScale(L.unit), 0),
        beam('A', 'B'), { id: 'H', kind: 'pin', at: 'O' }];
    for (let i = 0; i < 2; i++) {
        const item = forces[i], at = mirror === !!i ? 'A' : 'B';
        if (item)
            pts.push({ id: 'F' + (i + 1), kind: 'force', at, value: item.si / forceScale(u), angle: dir(near(s, item), undefined, q.zh, true) });
        else
            pts.push({ id: 'F2', kind: 'load', at, unknown: true });
    }
    return line(q, pts, { length: L.unit, force: u, about: 'O', ask: forces.length === 1 ? 'reaction' : 'sum', target: 'F2' });
}
export function spring(q, s, all, lengths, intensities) {
    if (!qspring.test(s))
        return;
    const rest = lengths.find(x => /原长|自然长|自由长|unstretched|natural|rest length/i.test(s.slice(Math.max(0, x.start - 15), x.start)));
    if (!rest || lengths.length !== 2 || intensities.length !== 1 || all.length !== 3 || nominal.test(s))
        inputError(q.zh, '需要原长、当前两挂点的间距和劲度系数。', 'Supply rest length, current span and spring constant.');
    const current = lengths.find(x => x !== rest);
    const len = distanceScale(rest.unit);
    const k = intensities[0], u = k.unit.split('/')[0];
    const distance = current.si / len + (/(?:伸长|elongated|extended by)\s*$/i.test(s.slice(0, current.start)) ? rest.v :
        /(?:缩短|压缩|compressed by)\s*$/i.test(s.slice(0, current.start)) ? rest.v * -1 : 0);
    return line(q, [point('A', 0, 0), point('H', distance, 0), { id: 'K', kind: 'spring', from: 'A', to: 'H', rest: rest.v, k: k.si * len / forceScale(u) }], { length: rest.unit, force: u, ask: /求伸长|extension\?/i.test(s) ? 'extension' : 'force' });
}
//# sourceMappingURL=rig-cases.js.map