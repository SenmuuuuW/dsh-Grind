import { asksArm, asksBalance, asksReaction, asksSum, fixed, given, lever, nominal, qcable, qdist, readAbout, spring, vectors } from './rig-cases.js';
import { axis, mul } from './rig-geo.js';
import { after, beam, before, ccw, cw, dir, distanceScale, down, forceScale, fresh, fromRight, inputError, left, line, mid, near, original, point, right, scan, up } from './rig-words.js';
const beamSpan = /(?:[杆梁]\s*|[Ll]\s*=|跨度|全长|长度|杆长|梁长|长|[A-Z]{2}\s*[=长]|长为|length|long|span)\s*(?:为|是|of|is|=|:)?\s*$/i;
const support = /简支|悬臂|固定|铰|滚[动轮支]|支[承座]|拉索|钢索|钢丝绳|吊索|supported|cantilever|hinge|clamp|roller|pin(?:ned)?/i;
const lengthWord = /^\s*(?:的)?(?:长|杆|梁|简支|均匀|直杆|轻杆|水平|悬臂|刚杆|[杠细]杆|(?:simply supported|long|rod|beam|cantilever))/i;
const nearLocation = /距离?|离|[左中右]侧|以[左右]|处|离开|at |from |along/i;
const anyLoad = /载荷|荷载|集中力|集中[重载]|负载|重物|point load|distributed load|weight/i;
const height = /上方|下方|高(?:度)?|位置高|above|below|taller|height/i;
const tiltWords = /(?:杆身?|梁)(?:倾斜|倾角)|(?:杆身?|梁)与水平(?:面|方向|正向)?(?:的夹角|成)|倾斜角|梁倾角|inclined (?:rod|beam)|beam (?:inclination|angle)|rod inclined/i;
function selectedBeam(s, lengths) {
    return lengths.find(x => (beamSpan.test(before(s, x)) && !nearLocation.test(before(s, x).slice(-4))) || lengthWord.test(after(s, x))) ??
        lengths.find(x => !nearLocation.test(near(s, x)) && !height.test(near(s, x)));
}
function marker(s, item, group) {
    const i = group.indexOf(item), before = group[i - 1], after = group[i + 1];
    const a = before?.end ?? 0, b = after?.start ?? s.length;
    const left = s.slice(a, item.start).split(/[,;]|以及|然后|\sand\s/i).at(-1), right = s.slice(item.end, b).split(/[,;]|以及|然后|\sand\s/i)[0];
    return left + item.raw + right;
}
function hingeAndRoller(s, parts, a, b) {
    const smooth = /(?:水平光滑|光滑(?:的)?水平)(?:支座|支承|台面|支点|支撑)|smooth horizontal support/i;
    const hinge = /(?:左|右|A|B)端[^,;。]{0,8}铰|(?:left|right|at [AB]).{0,20}(?:hinge|pin)|(?:hinge|pin).{0,10}(?:left|right|at [AB])\b/i;
    const reverse = /(?:右|B)端(?:用|由|为|是)?(?:一个)?[铰固]|左端(?:为|是)?滚|(?:right|B)\s*(?:is (?:a )?)?pin|roller at (?:A|the left)\b/i.test(s);
    const pin = reverse ? b : a, roller = reverse ? a : b;
    if (fixed.test(s)) {
        parts.push({ id: 'H', kind: 'fixed', at: pin });
    }
    else if (nominal.test(s) || qcable.test(s)) {
        if (!/简支|simply supported|铰|滚[动轮支]|杆端固定在|hinge|pin|roller/i.test(s))
            return;
        if (!/两(?:端|个)(?:均为|都是|都是用)?滚|two rollers/i.test(s))
            parts.push({ id: 'H', kind: 'pin', at: pin });
        else
            parts.push({ id: 'H', kind: 'roller', at: pin });
        if (/简支|simply supported|滚[轮动支]|roller/i.test(s) || smooth.test(s) && hinge.test(s) &&
            (reverse ? /(?:左|A)端[^,;。]{0,16}光滑|(?:left|at A).{0,15}smooth|smooth horizontal support.{0,10}(?:left|at A)\b/i :
                /(?:右|B)端[^,;。]{0,16}光滑|(?:right|at B).{0,15}smooth|smooth horizontal support.{0,10}(?:right|at B)\b/i).test(s) &&
            !/斜面|斜支座|墙面|竖直(?:支|面)|倾斜|inclined|vertical (?:support|surface)/i.test(s))
            parts.push({ id: 'R', kind: 'roller', at: roller });
        else if (/两端(?:均为|都是)?铰|two pins/i.test(s))
            parts.push({ id: 'R', kind: 'pin', at: roller });
    }
}
export function draft(q) {
    const s = original(q), zh = q.zh;
    const err = (a, b) => inputError(zh, a, b);
    if (/挠度|变形量|横截面|桁架|内力图|弯矩图|剪力图|最大弯矩|弯矩最大|最大剪力|弯矩分布|剪力分布|maximum bending moment|bending stress|摩擦系数|变截面|剪应力|偏微分|弹性模量|连续梁|deflection|deformation|moment diagram|shear (?:diagram|stress)|truss|distributed torque/i.test(s))
        err('这里只算一个平面刚体的外力和反力，未算杆件内力或变形。', 'Only external loads on a planar rigid body are supported.');
    const magnitude = /力矩(?:的)?大小|力矩绝对值|绝对值.*力矩|magnitude of (?:the )?(?:moment|torque)|torque magnitude/i.test(s);
    const all = scan(s);
    const vector = vectors(q, s, all);
    if (vector)
        return vector;
    if (!all.length) {
        if (/\d/.test(s.replace(/(?:初|高|大学)?[一二三四五六七八九0-9]年级|[A-Z]\d\b|(?:2D|二维)/ig, '')) || /已知|如图|上述|给定|有一个|根据|这[条根道]|\bthis (?:problem|rod|beam)\b/i.test(s))
            err('请把原题的长度、力的大小、位置和方向写清楚。', 'Provide the span, force, position and direction with units.');
        return given(q, s);
    }
    const lengths = all.filter(x => x.dim === 'distance'), forces = all.filter(x => x.dim === 'force' || x.dim === 'mass');
    const intensities = all.filter(x => x.dim === 'intensity'), couples = all.filter(x => x.dim === 'moment');
    const angles = all.filter(x => x.dim === 'angle'), g = all.filter(x => x.dim === 'gravity');
    const special = spring(q, s, all, lengths, intensities) ?? lever(q, s, all, lengths, forces);
    if (special)
        return special;
    const extra = all.reduceRight((t, m) => t.slice(0, m.start) + '#' + t.slice(m.end), s);
    if (/(?:\d+\s*\/|\d[\d.]*\s*(?:,|和|、|及|[a-z]*\s+and)\s*#)|\d\s*#|#\s*\/|\d+\s*(?:磅|尺|ft|lb|英寸|吨|g\b|cm²|弧度|rad\b)/i.test(extra))
        err('每个数都要带上可核对的单位。长度用 m、cm 或 mm，力用 N 或 kN。', 'Give each length in m, cm or mm and each force in N or kN.');
    if (!lengths.length && couples.length === 1 && all.length === 1) {
        if (!ccw.test(s) && !cw.test(s) && couples[0].v >= 0)
            err('请说清力偶的转向。', 'Specify the sense of the couple.');
        const c = couples[0], u = c.unit.split('·');
        return line(q, [point('O', 0, 0), { id: 'M', kind: 'couple', at: 'O', value: cw.test(s) && !ccw.test(s) ? -Math.abs(c.v) : c.v }], { length: u[1], force: u[0], ask: 'moment' });
    }
    if (g.length > 1 || forces.some(x => x.dim === 'mass') !== !!g.length)
        err('重物请给质量和对应的 g，或直接给重力。', 'Provide a mass and g, or give the weight as a force.');
    if (!lengths.length)
        err('还缺杆长或力的作用点到矩心的距离。', 'Give the beam length or the position of the force with units.');
    const cable = qcable.test(s), cm = cable ? lengths.find(x => height.test(near(s, x))) : undefined;
    const beamLength = selectedBeam(s, lengths.filter(x => x !== cm)) ?? lengths.find(x => x !== cm);
    if (!beamLength || beamLength.v <= 0)
        err('需要非零的杆长。', 'Specify a positive beam length.');
    const l = beamLength.unit, L = beamLength.v, D = distanceScale(l);
    const first = all.find(x => x.dim === 'force' || x.dim === 'moment' || x.dim === 'intensity');
    const u = first?.unit.startsWith('k') ? 'kN' : 'N', U = forceScale(u);
    const tilt = angles.find(a => tiltWords.test(before(s, a))), angle = tilt?.v ?? 0;
    const lengthsLeft = lengths.filter(x => x !== cm && x !== beamLength);
    const cableAngle = cable ? angles.find(x => qcable.test(near(s, x)) && x !== tilt) : undefined;
    const other = angles.filter(x => x !== tilt && x !== cableAngle);
    const named = s.match(/(?:杆|梁|[Bb]eam|[Rr]od)\s*([A-Z])([A-Z])\b|\b([A-Z])([A-Z])\s*(?:杆|梁|长|=)/);
    const a = named?.[1] ?? named?.[3] ?? (/(?:绕|对|关于|点|支点|矩心|以|左端|距|about\s+)\s*O\b/i.test(s) ? 'O' : 'A');
    const b = named?.[2] ?? named?.[4] ?? (a === 'O' ? 'P' : 'B');
    const B = mul(axis(angle), L), id = a + b;
    const parts = [point(a, 0, 0), point(b, B.x, B.y), beam(a, b, id)];
    hingeAndRoller(s, parts, a, b);
    if (cable && cableAngle) {
        if (cm)
            err('同时给了挂点与角度，需要核对两者是否一致。', 'Check the anchor and its angle together.');
        const desc = near(s, cableAngle);
        const upLeft = /左上|向左上|上方.*墙|墙.*上方|up.*left/i.test(desc);
        const upRight = /右上|向右上|up.*right/i.test(desc);
        const absolute = /[\+正]x|水平正|逆时针|\+x|positive x/i.test(desc);
        if (!upLeft && !upRight && !absolute)
            err('只给夹角无法确定拉索指向。请注明朝左上、右上或给出挂点。', 'Specify the cable sense or both anchors.');
        const a0 = upLeft ? 180 - cableAngle.v : cableAngle.v;
        parts.push({ id: 'T', kind: 'cable', from: b, angle: a0 + (/与杆|to the rod/i.test(desc) ? angle : 0) });
    }
    else if (cable) {
        if (!cm || angle !== 0)
            err('请标明拉索的外部挂点位置，或用两点直接搭图。', 'Supply the fixed cable anchor, or specify both points directly.');
        const above = !/下方|below/i.test(near(s, cm));
        const over = before(s, cm).match(/(左|右|A|B)(?:端|侧|点)?(?:的)?(?:正)?(?:上方|下方|高)/)?.[1];
        const x = over ? (over === 'B' || over === '右' ? B.x : 0) : right.test(near(s, cm)) ? B.x : 0;
        parts.push(point('C', x, (above ? 1 : -1) * cm.si / D), { id: 'T', kind: 'cable', from: b, to: 'C' });
    }
    function place(d, midpoint = false) {
        if (d === 0)
            return a;
        if (d === L)
            return b;
        if (d < 0 || d > L)
            err('施力点超出这根杆。请补出悬伸段或给出完整坐标。', 'The point lies outside the member. Supply the overhang or anchor coordinates.');
        const idP = fresh(parts, 'P');
        const part = { id: idP, kind: 'point', on: id };
        if (midpoint)
            part.t = 0.5;
        else
            part.d = d;
        parts.push(part);
        return idP;
    }
    if (intensities.length) {
        if (!qdist.test(s) && !/满布|全长/.test(s) || intensities.length > 2)
            err('请给出沿同一段从起点到终点的线载荷强度。', 'Give the intensity at the start and end of a single interval.');
        let from = a, to = b;
        const interval = lengthsLeft.find(m => qdist.test(near(s, m)) &&
            !/(?:距|离|[a-z]\s*=|from )/i.test(near(s, m)) &&
            (left.test(near(s, m)) || right.test(near(s, m))));
        if (interval || lengthsLeft.length > forces.length) {
            const chunk = interval ?? lengthsLeft[0], d = chunk.si / D;
            lengthsLeft.splice(lengthsLeft.indexOf(chunk), 1);
            if (!/左|右|left|right/i.test(near(s, chunk)))
                err('请指出分布载荷具体施加在哪一段。', 'Specify the exact loaded interval.');
            if (right.test(near(s, chunk)) && !left.test(near(s, chunk)))
                from = place(L - d);
            else
                to = place(d);
        }
        else if (/半跨|半段|半部|half/i.test(s)) {
            if (/右半|right half/i.test(s))
                from = place(L / 2, true);
            else if (/左半|left half/i.test(s))
                to = place(L / 2, true);
            else
                err('请指明哪半跨有分布载荷。', 'Specify which half of the span carries the load.');
        }
        const i = intensities[0], j = intensities[1];
        let w = i.si * D / U, w2 = j ? j.si * D / U : w;
        if (!j && /三角|triang/i.test(s)) {
            if (/从\s*(?:0|零)\s*(?:到|至)|from 0 to|左(?:端|侧)?为?零|右端(?:最大|强度)|向右[逐渐]*增|从左到右[逐渐]*增|increas|zero at (?:the )?left/i.test(s))
                w = 0;
            else if (/右(?:端|侧)?为?零|左端(?:最大|强度)|向右[逐渐]*减|从左到右[逐渐]*减|decreas|zero at (?:the )?right/i.test(s))
                w2 = 0;
            else
                err('三角形载荷哪一端为零？', 'Specify the zero end of the triangular load.');
        }
        parts.push({ id: 'q', kind: 'distributed', from, to, w, w2, angle: up.test(near(s, i)) ? 90 : -90 });
    }
    if (lengthsLeft.length > forces.length || other.length > forces.length)
        err('题中有额外位置或角度，请逐个对应到载荷。', 'Match every position and angle to a load.');
    const unassigned = new Set(lengthsLeft);
    const unassignedAngles = new Set(other);
    for (const [i, m] of forces.entries()) {
        const region = marker(s, m, forces), one = forces.length === 1;
        let loc = lengthsLeft.length === forces.length ? lengthsLeft[i] : [...unassigned].find(x => region.includes(x.raw));
        if (!loc && one && unassigned.size === 1)
            loc = lengthsLeft[0];
        const placeText = loc ? near(s, loc) : one ? region + ' ' + s : region;
        let at;
        if (loc) {
            const d = loc.si / D;
            at = place(fromRight.test(placeText) ? L - d : d);
            unassigned.delete(loc);
        }
        else if (mid.test(region) || one && mid.test(s))
            at = place(L / 2, true);
        else if (right.test(region) || one && /右端(?:施加|受|挂|有|作用)|左端.{0,4}支点|杆的?(?:末|另|右)端|free end|at (?:the )?right/i.test(s))
            at = b;
        else if (left.test(region) && !support.test(region))
            at = a;
        else if (!support.test(s) && one && lengths.length === 1 && /力臂|距|杆(?:端|长)|力矩|moment|torque|lever arm|end of/i.test(s))
            at = b;
        else
            at = err('请说明每个力作用在杆的哪一点。', 'Specify the point of application for each force.');
        let a0 = other.length === forces.length ? other[i] : [...unassignedAngles].find(x => region.includes(x.raw));
        if (one)
            a0 = other[0];
        if (a0)
            unassignedAngles.delete(a0);
        if (m.dim === 'mass')
            parts.push({ id: fresh(parts, 'W'), kind: 'weight', at, mass: m.v, g: g[0].v });
        else {
            const body = one && !cable && !intensities.length ? s : region;
            const forceAngle = dir(body, a0?.v, zh, anyLoad.test(body) || down.test(region) || !one && /分别/.test(s) && /集中(?:力|荷载|载荷)/.test(s), angle, asksArm.test(s) || magnitude);
            parts.push({ id: fresh(parts, 'F'), kind: 'force', at, value: m.si / U, angle: forceAngle });
        }
    }
    if (unassigned.size || unassignedAngles.size)
        err('各力与位置或方向未能一一对应。', 'Could not match each position and direction.');
    for (const m of couples) {
        const dir = near(s, m);
        if (!ccw.test(dir) && !cw.test(dir) && m.v >= 0)
            err('请说明力偶转向。', 'Give the sense of the couple.');
        parts.push({ id: fresh(parts, 'M'), kind: 'couple', at: b, value: (cw.test(dir) && !ccw.test(dir) ? -1 : 1) * m.si / (D * U) });
    }
    if (!forces.length && !couples.length && !intensities.length)
        err('请给出载荷数值和位置。', 'Supply at least one applied load and position.');
    const about = readAbout(s, a, b) ?? a;
    const supports = parts.some(p => p.kind === 'pin' || p.kind === 'roller' || p.kind === 'fixed' || p.kind === 'cable');
    const reaction = asksReaction.test(s) || supports && !/力矩|合力|力臂|torque|moment of|moment arm/i.test(s) || fixed.test(s) && /固定端(?:的)?(?:反)?[力弯]矩|fixed.end moment/i.test(s);
    if (reaction && !supports)
        err('请说明铰支座、滚动支座或固定端分别在哪里。', 'Specify the support types and locations.');
    const ask = asksArm.test(s) ? 'arm' : asksSum.test(s) ? 'sum' : reaction ? 'reaction' : asksBalance.test(s) ? 'balance' : forces.length + couples.length + intensities.length > 1 ? 'sum' : 'moment';
    let target, component;
    if (ask === 'reaction') {
        const requested = s.split(/计算|求|find|determine/i).at(-1).split(/[,;。?!]/).filter(Boolean).at(-1) ?? '';
        const pos = /左(?:端|侧|支座)|A\s*(?:点|端|处)?\s*(?:的)?(?:支座)?(?:反力|托力|支反力)|\bleft\b|at A\b/i.test(requested) ? a : b;
        const p = parts.find(p => p.at === pos && (p.kind === 'pin' || p.kind === 'roller' || p.kind === 'fixed'));
        target = cable ? 'T' : p?.id;
        if (fixed.test(s) && /固定端(?:的)?(?:反)?[力弯]矩|fixed.end moment/i.test(s)) {
            component = 'couple';
            target = 'H';
        }
        else if (!cable && (p?.kind === 'pin' || p?.kind === 'fixed'))
            component = /水平反力|horizontal reaction/i.test(s) ? 'x' : 'y';
    }
    return line(q, parts, { length: l, force: u, about, ask, ...(magnitude ? { magnitude } : {}), ...(target ? { target } : {}), ...(component ? { component } : {}) });
}
//# sourceMappingURL=rig-input.js.map