import { domain, niceTop } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
import { trussDomain } from './mechanisms-ranges.js';
// The three bars are two-force members. Only the peak C is loaded.
// Coordinates and vectors use +y up. A positive member force means tension.
export function truss(p) {
    const L = p.span, x = p.apex, h = p.height, W = p.load, y = L - x;
    if (x < 0 || y < 0 || L <= 0 || h <= 0)
        return null;
    const ra = W * (y / L), rb = W * (x / L), ab = ra * (x / h);
    const ac = -ra * (Math.hypot(x, h) / h) || 0, bc = -rb * (Math.hypot(y, h) / h) || 0;
    return { L, x, h, W, ra, rb, ab, ac, bc };
}
// Free bodies are the pins, not the bars. The force at the other end of
// each bar is reversed, while the sign of its internal force is unchanged.
export function onPin(s, node) {
    const { W, ra, rb, ab, ac, bc } = s;
    const member = (key, x, y, value) => ({ key, x: x || 0, y: y || 0, value, member: true });
    const vertical = (key, y) => ({ key, x: 0, y: y || 0, value: y || 0, member: false });
    if (node === 'C')
        return [vertical('P', -W), member('AC', ab, ra, ac), member('BC', -ab, rb, bc)];
    if (node === 'A')
        return [member('AB', ab, 0, ab), member('AC', -ab, -ra, ac), vertical('RA', ra)];
    return [member('AB', -ab, 0, ab), member('BC', ab, -rb, bc), vertical('RB', rb)];
}
// The clock draws force polygons. It never changes the applied force.
export const endTruss = 9;
export function jointAt(t) {
    const u = clamp(t, 0, endTruss), node = u <= 3 ? 'C' : u <= 6 ? 'A' : 'B';
    const part = u - (node === 'C' ? 0 : node === 'A' ? 3 : 6);
    return { node, part, count: Math.ceil(part) };
}
export const trussScale = (p) => {
    const max = niceTop((p.load || 1) * (1 + p.span / (4 * p.height)));
    return { min: -max, max, step: max / 200, start: 0 };
};
const invalid = (zh) => zh ? '顶点 C 必须投影在 A 和 B 之间或支座正上方。把 x 调回跨度内。' :
    'C must project between A and B or directly above a support. Bring x back within the span.';
function explainTruss(p, t, zh) {
    const s = truss(p), { node } = jointAt(t);
    if (!s)
        return invalid(zh);
    const { x, ab, ra, W } = s;
    if (!W)
        return zh ? '没有外载，也不计自重。两个支反力和三根杆的轴力均为零。' :
            'No load and no self-weight. Both reactions and all three member forces are zero.';
    if (!ab) {
        const at = x === 0 ? 'A' : 'B', other = x === 0 ? 'BC' : 'AC';
        return zh ? `荷载直接沿 C${at} 传给 ${at}，${other} 和 AB 的轴力都为零。零杆只针对这组荷载。` :
            `The load goes straight down C${at} to ${at}. ${other} and AB carry zero force for this loading only.`;
    }
    if (node === 'C')
        return zh ? '两根斜杆都把 C 向上推。它们的水平分量相互抵消，竖直分量之和等于荷载。' :
            'Both diagonals push up on C. Their horizontal components cancel and their vertical components add up to the load.';
    if (node === 'A')
        return zh ? `A 托起 ${fmt(ra, 5)} kN。斜杆 AC 把 A 向左推，底杆 AB 须向右拉。按相似三角形，轴力为 ${fmt(ra, 5)} × ${fmt(x, 5)} ÷ ${fmt(s.h, 5)} ≈ ${fmt(ab, 5)} kN。` :
            `A supports ${fmt(ra, 5)} kN. AC pushes A left so AB must pull right. Similar triangles give ${fmt(ra, 5)} × ${fmt(x, 5)} / ${fmt(s.h, 5)} ≈ ${fmt(ab, 5)} kN in tension.`;
    return zh ? `在 B 端，AB 转为向左拉节点，拉力大小仍是 ${fmt(ab, 5)} kN。两端方向相反，同一根杆的拉压性质不变。` :
        `At B, AB pulls left with the same ${fmt(ab, 5)} kN. Opposite end forces belong to one member in tension.`;
}
export const jointtruss = lab({
    title: ['三杆桁架与节点法', 'Three-bar truss by the method of joints'],
    cue: /^(?![\s\S]*(?:空间桁架|超静定|温度应力|刚架|多跨|空间杆系|space truss|indeterminate truss|continuous truss))[\s\S]*(?:三(?:角形?|杆|根杆)(?:静定|平面|铰接)?桁架|桁架.{0,15}(?:节点法|结点法|零[力杆]|拉压|杆件轴力|内力|轴力)|(?:结点法|节点法).{0,10}桁架|^(?:平面)?桁架$|(?:triangular|three[ -]bar|3[ -]bar) (?:pin.jointed )?truss|method of joints.{0,18}truss|truss.{0,20}method of joints)/i,
    why: ['顶点向下受力，水平底杆会受压吗？', 'Does a downward load compress the bottom bar?'],
    controls: [
        domain(ctl('height', '顶点高度 h', 'Height h', .5, 7, 3, .1, 'm'), ...trussDomain.height),
        { ...domain(ctl('apex', '顶点距 A 的水平距离 x', 'Horizontal distance x from A', 0, 8, 4, .1, 'm'), ...trussDomain.apex), crossing: p => p.span },
        { ...domain(ctl('span', '跨度 L', 'Span L', 2, 12, 8, .2, 'm'), ...trussDomain.span), crossing: p => p.apex },
        domain(ctl('load', 'C 点向下荷载', 'Downward load at C', 0, 30, 12, .5, 'kN'), ...trussDomain.load),
    ],
    constraints: (p, zh) => truss(p) ? [] : [invalid(zh)],
    primary: 'height', compare: p => ({ ...p, height: p.height >= .02 ? p.height / 2 : p.height * 2 }), duration: endTruss,
    fields: [['ab', '底杆 AB 轴力', 'Axial force AB', 'kN', 6], ['ac', '斜杆 AC 轴力', 'Axial force AC', 'kN', 6],
        ['bc', '斜杆 BC 轴力', 'Axial force BC', 'kN', 6], ['ra', 'A 竖向反力', 'Vertical reaction A', 'kN', 6],
        ['rb', 'B 竖向反力', 'Vertical reaction B', 'kN', 6], ['node', '当前节点', 'Joint']],
    inline: ['ra', 'rb', 'node'],
    data: (p, t) => { const a = truss(p); return [a.ab, a.ac, a.bc, a.ra, a.rb, jointAt(t).node]; },
    marks: () => [stop('start', '从 C 开始', 'Start at C', 0), stop('load', '竖向荷载', 'Vertical load', 1),
        stop('c', '节点 C 闭合', 'Close C', 3), stop('a', '节点 A 闭合', 'Close A', 6), stop('end', '节点 B 闭合', 'Close B', 9)],
    frame: (_, t, zh) => { const a = jointAt(t); return (zh ? '节点 ' : 'Joint ') + a.node + ' · ' + a.count + '/3'; },
    given: (p, zh) => zh ? `三杆桁架，A 铰支，B 滚支。跨度 ${p.span} m，C 在 A 右侧 ${p.apex} m、高 ${p.height} m，受向下荷载 ${p.load} kN。不计自重。` :
        `Three bars, A pinned and B on rollers. Span ${p.span} m. C is ${p.apex} m right of A at height ${p.height} m. Downward load ${p.load} kN at C. Ignore self-weight.`,
    hint: ['拖 C 调高度和水平位置。点 C、A、B 逐个看作用在节点上的力，沿箭头检查能否回到起点。', 'Drag C to change height and position. Pick C, A or B. Follow the force arrows back to the starting point.'],
    caption: ['杆上箭头标明杆对节点的施力方向。力图等比，轴力拉正压负。', 'Bar arrows show the direction on the pin. Each force polygon is to scale. Tension is positive.'],
    assume: ['平面三杆，A 铰支、B 水平面滚支，连接无摩擦。仅在顶点 C 施加竖直向下的集中力。忽略自重、变形和失稳。力多边形内各边共用力的比例尺。',
        'Three pin-jointed plane bars. A pinned, B a roller on level ground. One vertical downward force at C. Ignore weight, deflection and buckling. Each force polygon uses a single scale.'],
    forecast: { at: 'a', label: 'AB 轴力，拉正压负', en: 'Force in AB, tension positive', unit: 'kN', scale: trussScale,
        read: p => truss(p)?.ab ?? 0, explain: explainTruss },
    note: explainTruss, feedback: explainTruss,
    math: [tex `R_A=P\frac{L-x}{L},\quad R_B=P\frac{x}{L}`, tex `N_{AB}=\frac{x}{h}R_A,\quad N_{AC}=-\frac{\sqrt{x^2+h^2}}{h}R_A`],
    source: 'Baker & Haynes, Engineering Statics: Open and Interactive, Chapter 6, Method of Joints · pin and roller, vertical load at C',
});
//# sourceMappingURL=mechanisms-truss.js.map