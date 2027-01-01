/** 一张直流电路图。字母 A–E 从左到右，行号 1–6 从上到下。引脚 a 是电源或电表的正端。
 * 只有题设，绝不存颜色、读数、说明文字或 SVG。图中的命名节点与接线坐标分开。
 */
import { drawnOnly, legs, wideRE } from './drawn.js';
export const pointRE = /^[A-E][1-6]$/;
export const wireRE = /^[A-E][1-6]-[A-E][1-6]$/;
export const idRE = /^[A-Z][0-9]{0,2}$/;
export const xOf = (at) => at.charCodeAt(0) - 65;
export const yOf = (at) => Number(at[1]) - 1;
export const pin = (x, y) => String.fromCharCode(65 + x) + (y + 1);
export const resistive = (p) => p.kind === 'resistor' || p.kind === 'lamp';
export const meter = (p) => p.kind === 'ammeter' || p.kind === 'voltmeter';
export const conducting = (p) => p.kind === 'ammeter' || (p.kind === 'switch' && !!p.closed);
export const zero = (x) => Math.abs(x) < 1e-13 ? 0 : x;
export const num = (x, digits = 6) => String(Number(x.toPrecision(digits)));
export const units = { current: 'A', voltage: 'V', power: 'W' };
export const partName = (p, zh) => ({
    source: ['直流电源', 'DC source'], resistor: ['电阻', 'resistor'], lamp: ['定阻灯泡', 'lamp (fixed resistance)'],
    switch: ['开关', 'switch'], ammeter: ['电流表', 'ammeter'], voltmeter: ['电压表', 'voltmeter'],
    capacitor: ['电容', 'capacitor'], inductor: ['电感', 'inductor'], diode: ['二极管', 'diode'], zener: ['稳压管', 'Zener diode'], led: ['发光二极管', 'LED'],
    ac: ['交流信号源', 'AC source'], current: ['电流源', 'current source'], controlled: ['受控电流源', 'controlled current source'], opamp: ['运放', 'op amp'],
    npn: ['NPN 三极管', 'NPN transistor'], pnp: ['PNP 三极管', 'PNP transistor'], nmos: ['NMOS 管', 'NMOS transistor'], pmos: ['PMOS 管', 'PMOS transistor'],
})[p.kind][zh ? 0 : 1];
/** 小测、回顾和讲课各拿自己的图。即使改某个端点，原题也不会跟着变。 */
export function copyCircuit(d, unanswered = false) {
    const parts = d.parts.map(p => {
        const line = { ...p };
        if (unanswered && p.id === d.hide) {
            delete line.value;
            delete line.closed;
        }
        return line;
    });
    return { parts, ...(d.wires ? { wires: [...d.wires] } : {}), ...(d.nodes ? { nodes: d.nodes.map(n => ({ ...n })) } : {}),
        ...(d.find ? { find: { ...d.find } } : {}), ...(d.hide ? { hide: d.hide } : {}), ...(d.ends ? { ends: d.ends.map(e => ({ ...e })) } : {}) };
}
export const fault = (zh, en) => ({ ok: false, issue: [zh, en] });
export function between(q, a, b) {
    if (a === q || b === q)
        return false;
    const same = (v, i) => v[i] === a[i] && v[i] === b[i];
    return (same(q, 0) || same(q, 1)) && ((a < q && q < b) || (b < q && q < a));
}
/** 不让绘图和求解器各自猜交点。物件的两端都是接线柱；若仅两条线的内部相交，横线跳过竖线。 */
export function layout(d) {
    const rows = [...d.parts.map(p => { const { pair: [a, b] } = legs(p); return { a, b, id: p.id, wire: -1 }; }),
        ...(d.wires ?? []).map((s, wire) => ({ a: s.slice(0, 2), b: s.slice(3), id: s, wire }))];
    const lone = d.parts.flatMap(p => legs(p).lone ?? []), spot = drawnOnly(d) ? wideRE : pointRE;
    const points = [...new Set([...rows.flatMap(r => [r.a, r.b]), ...lone])];
    const leads = [], bridges = [];
    const count = new Map();
    const end = (c) => count.set(c, (count.get(c) ?? 0) + 1);
    for (const at of [...lone, ...(d.ends ?? []).map(e => e.at)])
        end(at);
    for (const [i, row] of rows.entries()) {
        const { a, b, wire, id } = row;
        if (!spot.test(a) || !spot.test(b) || a === b || (a[0] !== b[0] && a[1] !== b[1]))
            return fault(`${id} 要接在同一行或同一列的两个不同端点。`, `${id}: connect two distinct grid points on one row or column`);
        const inner = points.filter(p => between(p, a, b)).sort();
        if (wire < 0 && inner.length)
            return fault(`${inner[0]} 落在 ${id} 中间，先留出接线端。`, `${inner[0]} lies inside ${id}; move the junction to a terminal`);
        const run = [a, ...(a < b ? inner : inner.reverse()), b];
        for (let k = 1; k < run.length; k++) {
            const l = run[k - 1], r = run[k];
            end(l);
            end(r);
            if (wire >= 0)
                leads.push({ a: l, b: r, wire });
        }
        for (const other of rows.slice(0, i)) {
            const h = a[1] === b[1];
            if (h === (other.a[1] === other.b[1])) {
                if (between(a, other.a, other.b) || between(b, other.a, other.b) || between(other.a, a, b) || between(other.b, a, b) ||
                    ((other.a === a && other.b === b) || (other.a === b && other.b === a)))
                    return fault(`${id} 与 ${other.id} 重叠，请分开接。`, `${id} overlaps ${other.id}; give each its own path`);
                continue;
            }
            const u = h ? row : other, v = h ? other : row, at = v.a[0] + u.a[1];
            if (!between(at, a, b) || !between(at, other.a, other.b))
                continue;
            if (wire < 0 || other.wire < 0)
                return fault(`${id} 和 ${other.id} 穿过器件，请给导线拐个弯。`, `${id} crosses ${other.id} inside a component; route around it`);
            if (!points.includes(at))
                bridges.push({ at, wire: u.wire });
        }
    }
    return { ok: true, points, leads, bridges, dots: points.filter(p => (count.get(p) ?? 0) > 2) };
}
/** 给导师和导出的纯文字笔记保留原图所需的条件。只含输入，不含电流、节点电位或求解步骤。 */
/** 存成文件的笔记里画不了图，用话写清题图里有什么。接线回课里看原图。 */
export function inWords(d, zh) {
    const parts = d.parts.map(p => [partName(p, zh), p.id, ...(p.note !== undefined ? [p.note] : p.value !== undefined ? [num(p.value) + ' ' + (resistive(p) ? 'Ω' : 'V')] :
            p.closed === undefined ? [] : [p.closed ? (zh ? '闭合' : 'closed') : (zh ? '断开' : 'open')])].join(' '));
    return zh ? `题图里有：${parts.join('、')}。怎么接的，看课里小测的原图。` : `In the diagram: ${parts.join(', ')}. Open the quiz in the course to see the wiring.`;
}
export function netlist(d) {
    return [
        ...d.parts.map(p => `${p.id} ${p.kind} ${p.a}-${p.b}${p.c ? '-' + p.c : ''}${p.note ? ` "${p.note}"` : ''}${p.value !== undefined ? ' ' + p.value + (resistive(p) ? 'Ω' : 'V') : p.closed === undefined ? '' : p.closed ? ' closed' : ' open'}`),
        ...(d.wires?.length ? ['wires ' + d.wires.join(',')] : []), ...(d.nodes ?? []).map(n => n.name + '=' + n.at),
        ...(d.ends ?? []).map(e => `${e.is}${e.name ? ' ' + e.name : ''}=${e.at}`),
    ].join(' / ');
}
/** 模电与数电题只保存白板模型和题设。作答后再按同一预测时刻重放，绝不存输出帧、提示或代码。 */
export const quizModels = [
    'netfold', 'nodewalk', 'sourceport', 'rcswitch', 'acphasor',
    'diodeload', 'rectcap', 'bjtload', 'cescope', 'opamp',
    'cmosgate', 'logiccmos', 'kmap', 'gatehazard', 'latchclock', 'shiftchain', 'ripplecount', 'clockslack',
];
export const copyLab = ({ model, params }) => ({
    model, ...(params && { params: params.map(({ key, value }) => ({ key, value })) }),
});
export const labLine = (lab) => [lab.model, ...(lab.params ?? []).map(({ key, value }) => `${key}=${value}`).sort()].join(' ');
//# sourceMappingURL=plan.js.map