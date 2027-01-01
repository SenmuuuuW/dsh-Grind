import { isCouple, length, n, text } from './rig-geo.js';
import { canPredict, reading } from './rig-solve.js';
export const unitM = (r) => r.u + '·' + r.l;
export const turn = (m, zh) => m > 0 ? (zh ? '逆时针' : 'counterclockwise') : m < 0 ? (zh ? '顺时针' : 'clockwise') : (zh ? '无转动趋势' : 'no turning effect');
export const forceName = (p, zh) => {
    const names = {
        force: ['集中力', 'force'], load: ['集中力', 'load'], weight: ['重力', 'weight'], distributed: ['分布载荷', 'distributed load'],
        pin: ['铰支座', 'pin'], roller: ['滚动支座', 'roller'], fixed: ['固定端', 'fixed support'], cable: ['拉索', 'cable'],
        spring: ['弹簧', 'spring'], couple: ['力偶', 'couple'], moment: ['力偶', 'couple'], point: ['锚点', 'point'],
    };
    return names[p.kind]?.[zh ? 0 : 1] ?? (zh ? '刚杆' : 'beam');
};
export const asXY = (p) => `(${n(p.x)}, ${n(p.y)})`;
export function label(c, zh) {
    const t = text(zh), id = c.a.id;
    if (c.mode === 'x')
        return id + t(' 水平反力', ' horizontal reaction');
    if (c.mode === 'y')
        return id + t(' 竖直反力', ' vertical reaction');
    if (c.mode === 'couple')
        return id + t(' 支座力矩', ' reaction moment');
    if (c.p.kind === 'cable')
        return c.id + t(' 张力', ' tension');
    if (c.p.kind === 'roller')
        return id + t(' 法向反力', ' normal reaction');
    return c.id + t(' 沿指定方向的力', ' force along the given direction');
}
export function askLabel(r, zh) {
    const t = text(zh), o = r.origin.id, id = r.selected?.id ?? '';
    switch (r.ask) {
        case 'moment': return r.config?.magnitude ? t(`${id} 对 ${o} 的力矩大小`, `Magnitude of moment of ${id} about ${o}`) : t(`${id} 对 ${o} 的力矩`, `Moment of ${id} about ${o}`);
        case 'sum': return t(`已知载荷对 ${o} 的总力矩`, `Moment of applied loads about ${o}`);
        case 'arm': return t(`${id} 对 ${o} 的力臂`, `Moment arm of ${id} about ${o}`);
        case 'reaction': return r.result ? label(r.result.channel, zh) : t('支反力', 'Support reaction');
        case 'extension': return id + t(' 伸长量', ' extension');
        case 'force': return id + (r.selected?.p.kind === 'spring' ? t(' 弹力，拉为正', ' spring force, tension positive') : t(' 力的大小', ' force magnitude'));
        case 'balance': return t('已知载荷能否平衡', 'Do the applied loads balance?');
    }
}
export function predictLabel(r, zh) {
    const t = text(zh), head = askLabel(r, zh);
    if (r.ask === 'arm')
        return head + t('有多长？从矩心向外拖，圈出你的估计。', ' — drag out from the pivot to estimate the length.');
    if (r.ask === 'reaction' && r.result?.channel.mode === 'axial' && r.result.channel.p.kind === 'roller')
        return head + t('是多少？沿支承面法线拖出估计的长度。', '? Drag a guess along the support normal.');
    if (r.ask === 'reaction' && r.result?.channel.mode === 'y')
        return head + t('是多少？向上为正。', '? Upward is positive.');
    if (r.ask === 'reaction' && r.result?.channel.mode === 'x')
        return head + t('是多少？向右为正。', '? Rightward is positive.');
    if (r.ask === 'moment' && !r.config?.magnitude || r.ask === 'sum' || r.result?.channel.c && r.ask === 'reaction')
        return head + t('是多少？逆时针为正。', '? Counterclockwise is positive.');
    return head + (zh ? (r.ask === 'balance' ? '？' : '是多少？') : '?');
}
export function problem(r, zh) {
    const t = text(zh);
    switch (r.solution.status) {
        case 'singular': return t('支反力方向太接近平行或共点，当前精度不能给出可靠解。', 'The geometry is too close to singular for a reliable reaction.');
        case 'inconsistent': return t('没有一组反力能同时抵消合力和合力矩。当前姿态不能静止。', 'No reactions cancel both net force and moment in this pose.');
        case 'lift': return t('平衡需要滚轮向支承面拉。它只能受压，会离开支承面。', 'The roller would have to pull. Contact would be lost.');
        case 'slack': return t('平衡需要拉索向外推。绳子只能拉，当前姿态无法维持。', 'Balance would require the cable to push. A cable can only pull.');
        case 'indeterminate': return t('各个反力不能靠这 3 条平衡式唯一确定，要补充约束条件。', 'The three balance equations cannot determine each reaction uniquely.');
        case 'under': return t('这组力恰好平衡，支承仍允许运动。', 'These loads balance, but the support still permits motion.');
        default: return '';
    }
}
function setupLine(r, a, zh) {
    const t = text(zh), o = r.origin.id;
    if (!a)
        return t('把互相固定的杆看成一个整体。选择受力点，再给力的方向。', 'Treat the joined members as one body. Pick a point, then a force direction.');
    if (a.p.kind === 'distributed')
        return t('载荷沿杆连续分布。箭头越长，每单位长度承担的力越大。', 'The arrow length shows load per unit length along the beam.');
    if (a.p.kind === 'spring')
        return t(`量 ${a.a.id} 到 ${a.b.id} 的距离，再和弹簧原长比较。`, `Compare the distance ${a.a.id}–${a.b.id} with the unloaded length.`);
    if (isCouple(a.p))
        return t('这一对力产生的力偶可以直接计入力矩。变换矩心不改变它。', 'A couple contributes its moment directly, at any reference point.');
    return t(`以 ${o} 为矩心，沿 ${a.id} 的箭头想象一条直线。`, `Use ${o} as the moment centre. Extend ${a.id} along its arrow.`);
}
function armLine(r, a, zh) {
    const t = text(zh), o = r.origin.id;
    if (isCouple(a.p))
        return setupLine(r, a, zh);
    if (a.p.kind === 'distributed')
        return t('分布图的面积给出合力，形心决定它作用在哪里。', 'Area gives the resultant. The centroid gives its line of action.');
    if (a.p.kind === 'spring' && a.delta !== undefined)
        return a.delta >= 0 ?
            t('伸长量是挂点距离减原长。伸长时弹簧把杆拉向外部挂点。', 'The extension is the current span minus the rest length. A stretched spring pulls.') :
            t('两挂点比原长更近，压缩的弹簧把杆推离另一端。', 'The anchors are closer than the rest length. A compressed spring pushes.');
    if (!a.magnitude)
        return t('这个力为 0，没有唯一的作用线，力矩也为 0。', 'A zero force has no unique line of action and produces zero moment.');
    if (!a.offset)
        return t(`作用线穿过 ${o}，垂直距离为 0。力再大，绕这里的力矩也为 0。`, `The line passes through ${o}. Zero perpendicular distance means zero moment, even for a large force.`);
    const d = n(a.offset) + ' ' + r.l;
    return t(`从 ${o} 垂直到作用线，量出的 ${d} 就是力臂。`, `The perpendicular from ${o} to the line of action measures ${d}. This is the moment arm.`);
}
function momentLine(r, a, zh) {
    const t = text(zh), m = n(a.m) + ' ' + unitM(r);
    if (isCouple(a.p) && r.ask !== 'sum')
        return setupLine(r, a, zh);
    if (r.ask === 'force' && a.p.kind === 'weight')
        return t('质量乘重力场强，得到竖直向下的重力。', 'Multiply the mass by gravitational field strength to obtain the downward weight.');
    if (r.ask === 'force')
        return armLine(r, a, zh);
    if (!a.m && r.ask !== 'sum')
        return armLine(r, a, zh);
    if (r.ask === 'moment' && r.config?.magnitude)
        return t('力矩大小只看力的大小与垂距。把方向镜像，大小不变，转向会变。', 'Reflecting a force across the rod changes the sense of its moment, but not the magnitude.');
    if (r.ask === 'arm')
        return armLine(r, a, zh);
    if (r.ask === 'extension')
        return armLine(r, a, zh);
    if (r.ask === 'sum' && r.loads.length > 1) {
        const total = n(r.total.m) + ' ' + unitM(r);
        return t(`绕同一个 ${r.origin.id}，把逆时针记正、顺时针记负，相加得 ${total}。`, `About ${r.origin.id}, add counterclockwise moments and subtract clockwise ones to get ${total}.`);
    }
    return t(`${a.id} 使物体有${turn(a.m, zh)}转动的趋势，力矩是 ${m}。`, `${a.id} tends to turn the body ${turn(a.m, zh)}. Its moment is ${m}.`);
}
export function insight(r, zh, hidden = false) {
    const t = text(zh), a = r.selected;
    if (hidden || r.at === 0)
        return setupLine(r, a, zh);
    if (r.final && r.at === 3 && r.channels.length) {
        const status = problem(r, zh);
        if (status)
            return status;
        if (r.ask === 'balance')
            return t('约束可以同时抵消合力和合力矩，满足静力平衡。', 'The supports balance the applied force and moment.');
        if (r.ask === 'reaction' && r.result) {
            const c = r.result.channel, o = r.origin.id;
            if (c.mode === 'axial' && r.result.value < 0)
                return t('按题设方向列式得负数，实际受力沿箭头的方向，和假定方向相反。', 'The signed result is negative. The force points opposite to the assumed direction.');
            if (c.mode === 'couple')
                return t('固定端还要提供一个力矩，抵消使杆转动的趋势。', 'The fixed support supplies a moment as well as a force.');
            if (c.p.kind === 'cable') {
                const arm = n(Math.abs(c.r)) + ' ' + r.l;
                return t(`绳子只能沿自身方向拉。从 ${o} 到拉索作用线的垂距是 ${arm}，张力要乘这段距离。`, `A cable can only pull along its length. Multiply the tension by its perpendicular distance from ${o}, ${arm}.`);
            }
            const nonzero = r.channels.filter(q => q.r !== 0);
            if (nonzero.length === 1 && nonzero[0] === c && r.channels.some(x => x.a.id === o))
                return t(`其余未知反力的作用线都过 ${o}。取矩后只剩 ${label(c, zh)} 这一个未知量。`, `The other reaction lines pass through ${o}, leaving only ${label(c, zh)} in the moment equation.`);
            return t('反力要同时抵消水平合力、竖直合力和总力矩。', 'Reactions must balance both force components and the total moment.');
        }
    }
    if (!a)
        return setupLine(r, a, zh);
    if (r.at === 1 && r.ask === 'arm')
        return t(`把 ${a.id} 的作用线延长，从 ${r.origin.id} 往线上作垂线。`, `Extend ${a.id} along its line and drop a perpendicular from ${r.origin.id}.`);
    if (r.at === 1)
        return armLine(r, a, zh);
    if (r.at === 2 && r.channels.length && r.loads.length > 1 && r.ask === 'reaction') {
        const total = n(r.total.m) + ' ' + unitM(r);
        return t(`各力都绕 ${r.origin.id} 取矩，已知载荷合起来是 ${total}。`, `About ${r.origin.id}, the applied moments add up to ${total}.`);
    }
    if (r.ask === 'balance') {
        if (length(r.total.f) === 0 && r.total.m !== 0)
            return t('合力是 0，但这对力仍然会使刚体转动。', 'Zero net force can still leave a turning moment.');
        if (r.total.m === 0 && length(r.total.f) !== 0)
            return t('总力矩是 0，但合力还没有消掉。', 'The moment is zero, but the net force remains.');
        return length(r.total.f) === 0 ? t('合力和合力矩都为 0，满足平衡条件。', 'Both force and moment balance.') : t('合力和合力矩都没有抵消。', 'Both a net force and a net moment remain.');
    }
    return momentLine(r, a, zh);
}
export function reactionName(x, zh, r) {
    return label(x.channel, zh) + ' ' + n(x.value) + ' ' + (x.channel.c ? unitM(r) : r.u);
}
export function hint(r, zh) {
    const x = reading(r);
    if (!x || !canPredict(r))
        return;
    const reason = insight({ ...r, at: r.end, final: true }, zh);
    const base = { label: askLabel(r, zh), ...x, prompt: predictLabel(r, zh), reason };
    if (r.ask === 'balance')
        return { ...base, choices: zh ? ['不平衡', '平衡'] : ['Unbalanced', 'Balanced'] };
    return base;
}
export function facts(r, zh) {
    const t = text(zh), hidden = !!r.source.guess;
    const out = [t('矩心 ', 'About ') + r.origin.id + t('，右正、上正、逆时针为正', ' · right, up and CCW positive')];
    for (const a of r.nodes)
        out.push(a.id + ' ' + asXY(a) + ' ' + r.l);
    for (const b of r.beams)
        out.push(`${b.id} ${b.a.id}–${b.b.id} ${n(b.len)} ${r.l}`);
    for (const a of r.loads) {
        const head = forceName(a.p, zh) + ' ' + a.id;
        if (a.start)
            out.push(`${head} ${a.start.id}–${a.b.id} ${n(a.w0)}→${n(a.w1)} ${r.u}/${r.l}`);
        if (a.p.kind === 'spring')
            out.push(`${head} ${a.a.id}–${a.b.id} k=${a.p.k} ${r.u}/${r.l}, L₀=${a.p.rest} ${r.l}`);
        if (a.p.kind === 'weight')
            out.push(`${head} ${a.p.mass} kg, g=${a.p.g} N/kg`);
        if (isCouple(a.p)) {
            out.push(`${head} ${n(a.couple)} ${unitM(r)}`);
            continue;
        }
        if ((a.start || a.p.kind === 'spring' || a.p.kind === 'weight') && (hidden || r.at === 0))
            continue;
        let line = `${head} @ ${a.start ? asXY(a.a) : a.a.id} ${asXY(a.force)} ${r.u}`;
        if (!hidden && r.at >= 1 && a.offset !== undefined)
            line += ` · d=${n(a.offset)} ${r.l}`;
        if (!hidden && r.at >= 2)
            line += ` · M=${n(a.m)} ${unitM(r)}`;
        out.push(line);
    }
    for (const p of new Set(r.channels.map(c => c.p)))
        out.push(`${p.id} ${forceName(p, zh)} @ ${p.at ?? p.from}${p.to ? '–' + p.to : ''}${p.angle !== undefined ? ' ' + p.angle + '°' : ''}`);
    if (!hidden && r.at >= 2)
        out.push(t('已知载荷', 'Applied') + ` ΣF=${asXY(r.total.f)} ${r.u} · ΣM=${n(r.total.m)} ${unitM(r)}`);
    if (!hidden && r.final) {
        if (r.at === 3)
            for (const x of r.solution.answers)
                out.push(reactionName(x, zh, r));
        const reason = problem(r, zh);
        if (r.at === 3 && reason)
            out.push(reason);
    }
    const prediction = r.final ? hint(r, zh) : undefined;
    return { facts: out, end: r.end, caption: insight(r, zh, hidden), prediction };
}
//# sourceMappingURL=rig-teach.js.map