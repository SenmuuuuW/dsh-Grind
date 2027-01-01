import { deg, dot, machine, norm, perp, pretty, sub, tau } from './linkage-machine.js';
import { driveExtent, path } from './linkage-path.js';
import { labelOf, pose, readingUnit } from './linkage-solve.js';
export const pair = (zh) => (cn, en) => zh ? cn : en;
const pos = (p) => `(${pretty(p.x)}, ${pretty(p.y)})`;
export const gearSize = (g, u, zh) => g.z === undefined ?
    (zh ? '节圆半径 ' : 'pitch r ') + pretty(g.r) + u : `${g.z}${zh ? ' 齿' : ' teeth'}`;
export function direction(x, zh) {
    const t = pair(zh);
    return x === 0 ? t('静止', 'at rest') : x > 0 ? t('逆时针', 'CCW') : t('顺时针', 'CW');
}
export function quantity(m, zh) {
    const t = pair(zh);
    const q = { rate: t('位移变化率', 'Travel per radian'), rpm: t('转速', 'Speed'), turns: t('累计圈数', 'Turns'), speed: m.output.kind === 'slider' ? t('沿轨速度', 'Rail velocity') : t('速率', 'Speed'),
        position: t('沿轨位置', 'Rail position'), angle: m.output.kind === 'joint' ? t('从动杆角', 'Output angle') : t('转角', 'Angle'), x: 'x', y: 'y' };
    return q[m.quantity];
}
export function readout(m, p, zh) {
    const key = labelOf(m.output) + ' · ' + quantity(m, zh);
    if (p.reading === undefined)
        return key + ' · ' + (p.output ? pair(zh)('速度不唯一', 'singular') : pair(zh)('不可达', 'unreachable'));
    return `${key} ${pretty(p.reading)} ${readingUnit(m, zh)}`.trim();
}
export function reason(s, u, zh) {
    const t = pair(zh), n = s.node, d = pretty(s.distance) + u, id = labelOf(n);
    if (s.reason === 'rail' && n.kind === 'slider') {
        const r = pretty(n.r) + u;
        return t(`${id} 到不了导轨。销到导轨的垂距 ${d} 已经超过杆长 ${r}。`, `${id} cannot reach the rail. The perpendicular gap ${d} exceeds the link length ${r}.`);
    }
    if (n.kind === 'joint') {
        if (s.reason === 'far')
            return t(`两铰相距 ${d}，比两杆合长 ${pretty(n.ra + n.rb)}${u} 还长。${id} 无法闭合。`, `The pivots are ${d} apart, beyond the combined reach ${pretty(n.ra + n.rb)}${u}. ${id} cannot close.`);
        if (s.reason === 'near' || s.reason === 'coincident')
            return t(`两铰相距 ${d}，小于杆长之差 ${pretty(Math.abs(n.ra - n.rb))}${u}。两圆没有交点。`, `The ${d} gap is smaller than the length difference ${pretty(Math.abs(n.ra - n.rb))}${u}. The circles do not meet.`);
        if (s.reason === 'underdetermined')
            return t('两个圆完全重合，不能唯一确定接点。', 'The two circles coincide. The joint position is undetermined.');
    }
    return s.reason === 'upstream' ? t(`${id} 的上游接点未闭合。`, `A preceding joint for ${id} cannot close.`) :
        t('两端重合，无法定出杆的方向。', 'Coincident endpoints leave the link direction undefined.');
}
export function insight(m, p, course, zh) {
    const t = pair(zh), o = m.output;
    if (p.stops[0])
        return reason(p.stops[0], m.length, zh);
    if ([...p.states.values()].some(s => s.singular))
        return t('两个装配位置在这里合成一个。几何约束没法唯一给出速度，不能把它当成 0。', 'The branches meet here. The constraints do not determine a unique velocity. Do not assume zero.');
    if (m.rpm === 0)
        return t('输入轴停着，改变齿数也不会让它自己转起来。', 'The input is at rest. The mechanism cannot drive itself.');
    if (course.blocked)
        return t('有些角度合不上。分段试角看空缺处，不能按这个装法连续转过去。', 'Some angles cannot close. The separated poses are independent trials, not a continuous turn.');
    if (course.fast)
        return t('增速后从动曲柄在这段里转得太多，只标离散位置。缩短输入转角就能看清路径。', 'The driven crank turns too quickly here for a continuous trace. Shorten the input sweep to see the path.');
    const dead = m.links.find(n => p.states.get(n.id)?.dead);
    if (dead)
        return dead.kind === 'slider' ?
            t('连杆的作用线穿过曲柄轴。滑块速度为 0，靠它反推没有力矩，主动轴仍可带过这个死点。', 'The rod acts through the crank axis. Slider velocity and reverse torque are zero. A driven crank can carry it through.') :
            t('曲柄与连杆共线，摇杆在此刻停一下。反推摇杆，传到曲柄轴的力矩为 0。', 'The crank and coupler line up. The rocker pauses here and cannot transmit reverse torque to the crank.');
    if (o.kind === 'gear') {
        const coax = m.gears.find(g => g.link === 'coax' && g.parent);
        if (coax?.parent && m.gears.every(g => g.z))
            return t(`${coax.parent.id} 和 ${coax.id} 固定在同一根轴上，每分钟转的圈数相同。啮合处才换方向、按齿数换转速。`, `${coax.parent.id} and ${coax.id} share one shaft and one angular speed. Each external mesh reverses rotation and scales the speed.`);
        if (m.gears.length > 2 && o.parent?.parent && m.gears.every(g => g.z))
            return t('中间轮先被带动，再带动下一轮。算首尾转速比时，它的齿数约掉了，转向仍取决于啮合次数。', 'An idler is driven, then drives the next gear. Its tooth count cancels. Each external contact still reverses the direction.');
        if (!o.parent)
            return t('沿着轮缘上的标记看，每回到起点一次就是 1 圈。', 'Watch the rim mark. One return to its starting point makes one revolution.');
        return o.z ? t('两轮在节圆接触点的线速度相同。相同时间通过一样多的齿，齿数多的轮转得慢。', 'The pitch point has one tangential speed. Both pass the same number of teeth per second, so the larger wheel turns more slowly.') :
            t('节圆在接触处线速度相同。半径越大，走过相同弧长所转的角度越小。', 'Equal pitch-line speed means a larger radius covers the same arc in a smaller angle.');
    }
    if (o.kind === 'slider' && m.quantity === 'rate' && m.rpm === undefined)
        return t('还没给输入转速。这里画的是输入角每变化 1 弧度时，沿轨位置的瞬时变化率。乘以角速度才是滑块速度。', 'Input speed is unknown. Multiply the plotted travel per radian by angular velocity to get rail velocity.');
    if (o.kind === 'slider' && o.a.kind === 'crank') {
        const e = Math.abs(dot(sub(o.a.p, o.rail), perp(o.u))), ext = driveExtent(m, o);
        if (ext && e > 1e-10 * o.r)
            return t(`导轨偏开了。两端要找曲柄和连杆共线的位置，整圈行程约 ${pretty(ext.stroke)}${m.length}。`, `The rail is offset. Find each end by aligning crank and rod. Full stroke is about ${pretty(ext.stroke)}${m.length}.`);
        return t('连杆长度固定。它越斜，沿导轨的投影越短，所以曲柄等角转动，滑块也会忽快忽慢。', 'A tilted rod has a shorter projection on the rail. Equal crank angles give unequal slider travel.');
    }
    if (o.kind === 'joint')
        return t('两根杆长固定，活动铰要同时落在两个圆上。换另一个交点，就是另一种装法。', 'Both lengths stay fixed, so the joint must lie on both circles. The other intersection is the second assembly.');
    if (o.kind === 'point')
        return t('跟住杆上的标记。两端都在动，标记的轨迹由两端的位置一起决定。', 'Follow the mark on the link. Its path depends on both moving endpoints.');
    return t('固定轴心到销的距离保持不变，销沿圆弧走。', 'The distance to the pivot stays fixed, so the crank pin follows a circle.');
}
export function spec(n, u, zh) {
    const t = pair(zh), p = pretty;
    if (n.kind === 'pivot')
        return t('定铰 ', 'Fixed pivot ') + pos(n.p) + u;
    if (n.kind === 'gear') {
        const connection = n.link === 'coax' ? t('同轴', 'coaxial with') : t('外啮合', 'meshes with');
        return gearSize(n, u, zh) + (n.parent ? ` · ${connection} ${n.parent.id}` : '') +
            (n.m !== undefined ? ` · m = ${p(n.m)}${u}` : '');
    }
    if (n.kind === 'crank')
        return `${t('曲柄', 'Crank')} r = ${p(n.r)}${u} · ${t('轴心', 'pivot')} ${pos(n.p)}${u}`;
    if (n.kind === 'slider')
        return `${t('滑块', 'Slider')} · ${n.a.id}–${n.id} ${p(n.r)}${u} · ${t('导轨', 'Rail')} ${pos(n.rail)}${u} ${p(Math.atan2(n.u.y, n.u.x) / deg)}°`;
    if (n.kind === 'joint')
        return `${n.a.id}–${n.id} ${p(n.ra)}${u} · ${n.b.id}–${n.id} ${p(n.rb)}${u}`;
    return `${n.a.id}→${n.b.id} × ${p(n.fraction)} · ${t('偏移', 'offset')} ${p(n.offset)}${u}`;
}
export function study(scene, zh) {
    const m = machine(scene), p = pose(m), route = path(m), t = pair(zh);
    const facts = [`${t('输入角', 'Input')} ${pretty(p.input / deg)}° · ${t('逆时针为正', 'CCW positive')}`];
    if (m.rpm !== undefined) {
        facts.push(`${t('输入转速', 'Drive')} ${pretty(m.rpm)} rpm`);
        if (m.rpm && !route.blocked && !route.singular)
            facts.push(`${t('经过', 'Elapsed')} ${pretty(Math.abs(p.delta / tau * 60 / m.rpm))} s`);
    }
    for (const n of m.ordered) {
        const s = p.states.get(n.id), st = p.stops.find(z => z.node.id === n.id);
        const title = `${n.id} · ${spec(n, m.length, zh)}`;
        if (!s) {
            facts.push(title + (st ? ' · ' + reason(st, m.length, zh) : ''));
            continue;
        }
        const parts = [title];
        if (n.kind === 'gear') {
            if (n.m || !n.z) {
                parts.push(`${t('轴心', 'Axis')} ${pos(n.p)}${m.length}`);
                if (n.m)
                    parts.push(`m = ${pretty(n.m)}${m.length} · r = ${pretty(n.r)}${m.length}`);
                if (n.link === 'mesh' && n.parent)
                    parts.push(n.parent.id + '–' + n.id + ' ' + t('中心距 ', 'centre distance ') + pretty(n.parent.r + n.r) + m.length);
            }
            parts.push(`ω/ω₁ = ${pretty(n.gain)}`, `Δθ = ${pretty(n.gain * p.delta / deg)}°`);
            if (m.rpm !== undefined)
                parts.push(`${pretty(m.rpm * n.gain)} rpm`);
        }
        else if (n.kind !== 'pivot') {
            parts.push(pos(s.p) + m.length);
            if (s.travel !== undefined)
                parts.push(`s = ${pretty(s.travel)}${m.length}`);
            if (s.v && m.rpm !== undefined) {
                const speed = (s.rate ?? norm(s.v)) * (s.rate === undefined ? Math.abs(m.rpm) : m.rpm) * tau / 60;
                parts.push(`v = ${pretty(speed)} ${m.length || t('长度单位', 'units')}/s`);
            }
            if (s.angle !== undefined)
                parts.push(`${pretty(s.angle / deg)}°`);
            if (s.dead)
                parts.push(t('反推死点', 'Reverse dead centre'));
            if (s.singular)
                parts.push(t('相切，速度不唯一', 'Tangent, velocity undetermined'));
            if (n.kind === 'slider') {
                const range = driveExtent(m, n);
                if (range)
                    parts.push(`${t('整圈行程', 'Full stroke')} ${pretty(range.stroke)}${m.length}`);
            }
        }
        facts.push(parts.join(' · '));
    }
    if (m.gears.length > 1) {
        const last = m.output.kind === 'gear' ? m.output : m.gears.at(-1);
        facts.push(`${t('输入/该轮角速度比', 'Input / gear speed ratio')} i(${m.source.id},${last.id}) = ${pretty(1 / last.gain)}`);
    }
    if (route.marks.length)
        facts.push(route.marks.slice(0, 12).map(v => `${v.id} ${v.what === 'dead' ? t('死点', 'dead centre') : t('相切', 'tangency')} θ = ${pretty((m.start + m.sweep * v.fraction) / deg)}°`).join(' · '));
    facts.push(readout(m, p, zh));
    const prediction = p.reading === undefined || p.stops.length ? undefined : {
        label: `${labelOf(m.output)} · ${quantity(m, zh)}`, value: p.reading, unit: readingUnit(m, zh)
    };
    return { facts, prediction, end: m.end, caption: insight(m, p, route, zh) };
}
//# sourceMappingURL=linkage-teach.js.map