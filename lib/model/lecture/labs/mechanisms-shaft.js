import { domain, niceTop } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
export const scanEnd = 8;
// A scan moves across a fixed end face, never through a load history.
// Keep the two wall crossings as explicit stops, including decimal radii.
export function wallTimes(R, r) {
    const left = scanEnd / 2 * ((R - r) / R);
    return [left, scanEnd - left];
}
export function shaft(p, t) {
    const R = p.outer, r = p.inner, T = p.torque, L = p.length, G = p.shear;
    if (!(R > r && r >= 0 && L > 0 && G > 0))
        return null;
    const [left, right] = wallTimes(R, r), u = clamp(t, 0, scanEnd);
    const x = u === 0 ? -R : u === scanEnd ? R : u === scanEnd / 2 ? 0 : u === left ? -r : u === right ? r : R * (2 * u / scanEnd - 1);
    // Factor both differences before multiplying. Near r = R the wall
    // thickness carries information lost by subtracting two fourth powers.
    const area = (R - r) * (R + r), J = Math.PI / 2 * area * (R * R + r * r);
    const areaRatio = area / (R * R), polarRatio = areaRatio * (1 + (r / R) ** 2);
    const slope = T * 1000 / J, peak = Math.abs(slope) * R;
    const local = Math.abs(x) < r ? null : slope * x || 0;
    const phi = slope * L / (G * 1000), deg = phi * 180 / Math.PI;
    return { R, r, T, L, G, left, right, x, areaRatio, polarRatio, J, slope, local, peak, phi, deg, strain: peak / (G * 1000) };
}
const invalid = (zh) => zh ? '内半径必须小于外半径。调小孔径，给轴留出材料。' :
    'The bore radius must be smaller than the outer radius. Leave a wall of material.';
export const boreLabel = (zh) => zh ? '孔内无材料' : 'No material';
export function shaftNote(p, t, zh) {
    const s = shaft(p, t);
    if (!s)
        return invalid(zh);
    const { x, local, T, r, R, polarRatio } = s;
    if (local === null)
        return zh ? '取样点在孔中，这里没有材料。曲线要留空。把内半径调到 0，再看轴心处的读数。' :
            'The probe is in the bore. Leave a gap in the stress plot. Set the inner radius to zero and check the center again.';
    if (!T)
        return zh ? '没有扭矩，整个材料截面的切应力和两端相对转角都为零。' :
            'With no torque, shear stress in the material and twist between the ends both vanish.';
    if (!x)
        return zh ? '实心轴的中心有材料。中心到转轴的距离为零，所以这里的切应力恰好为零。' :
            'The center of the solid shaft contains material. Its distance from the axis is zero, so its shear stress is exactly zero.';
    if (T < 0 && x === R)
        return zh ? '从自由端看，负扭矩沿顺时针方向。右外缘的切应力向下，换到左外缘则向上。扭矩反向不改变应力大小。' :
            'Negative torque is clockwise from the free end. Shear points down on the right and up on the left. Reversing torque preserves its magnitude.';
    if (x === R && r > 0)
        return zh ? `这根轴的极惯性矩是同外径实心轴的 ${fmt(polarRatio * 100, 5)}%。同一扭矩下，外缘切应力大小变为实心轴的 ${fmt(1 / polarRatio, 5)} 倍。` :
            `The section retains ${fmt(polarRatio * 100, 5)}% of the solid shaft’s polar moment. At the same torque the rim stress is ${fmt(1 / polarRatio, 5)} times as large.`;
    const side = local > 0 ? (zh ? '向上' : 'up') : (zh ? '向下' : 'down');
    return zh ? `这里的切应力${side}。同一截面转过相同的角度，到轴线的距离越大，剪应变和切应力的大小就越大。` :
        `Shear acts ${side} here. The section turns through one angle, but shear strain and stress magnitude grow with distance from the axis.`;
}
export const shafttwist = lab({
    title: ['圆轴扭转与切应力', 'Torsion of a circular shaft'],
    cue: /^(?![\s\S]*(?:非圆|矩形轴|键槽|阶梯轴|塑性扭转|non.?circular|stepped shaft|keyway|plastic torsion))[\s\S]*(?:(?:圆(?:截面|形)?轴|空心轴|实心轴|圆管).{0,16}(?:扭转|扭矩|剪应力|切应力|极惯性矩)|(?:扭转|扭矩|剪应力|切应力|极惯性矩).{0,16}(?:圆轴|实心轴|空心轴|圆管)|(?:torsion|twist|shear stress).{0,24}(?:circular|hollow|solid) (?:shaft|tube)|(?:solid|circular|hollow) (?:shaft|tube).{0,26}(?:torsion|torque|twist|shear stress)|shaft torsion)/i,
    why: ['外缘切应力只由剩余面积决定吗？', 'Does area alone determine rim stress?'],
    controls: [
        { ...domain(ctl('inner', '内半径 r', 'Bore radius r', 0, 25, 10, .5, 'mm'), 0, 200), crossing: p => p.outer },
        { ...domain(ctl('outer', '外半径 R', 'Outer radius R', 5, 45, 20, .5, 'mm'), 1, 250), crossing: p => p.inner },
        domain(ctl('torque', '外加扭矩 T', 'Torque T', -200, 200, 100, 5, 'N·m'), -1e4, 1e4),
        domain(ctl('length', '轴长 L', 'Length L', 100, 2000, 800, 20, 'mm'), 1, 10000),
        domain(ctl('shear', '剪切模量 G', 'Shear modulus G', 10, 160, 80, 1, 'GPa'), .1, 300),
    ],
    constraints: (p, zh) => shaft(p, 0) ? [] : [invalid(zh)],
    duration: scanEnd, primary: 'inner', compare: p => ({ ...p, inner: p.inner ? 0 : p.outer / 2 }),
    fields: [['peak', '外缘切应力大小', 'Rim shear magnitude', 'MPa', 6], ['local', '切应力的竖直分量', 'Vertical shear component', 'MPa', 6],
        ['x', '取样位置 x', 'Probe x', 'mm', 6], ['twist', '扭转角 φ', 'Twist φ', '°', 7],
        ['polar', '极惯性矩 J', 'Polar moment J', 'mm⁴', 7], ['area', '面积占实心比例', 'Area retained', '%', 6],
        ['kept', 'J 占实心比例', 'Polar moment retained', '%', 6], ['strain', '外缘剪应变大小', 'Rim shear strain magnitude', '', 8]],
    inline: ['peak', 'local', 'twist', 'kept'],
    data: (p, t, zh) => { const s = shaft(p, t); return [s.peak, s.local ?? boreLabel(zh), s.x, s.deg, s.J, s.areaRatio * 100, s.polarRatio * 100, s.strain]; },
    marks: p => {
        const [a, b] = wallTimes(p.outer, p.inner), wall = p.inner > 0 && p.inner < p.outer;
        return [stop('start', '左外缘', 'Left rim', 0), ...(wall ? [stop('left', '左孔壁', 'Left bore wall', a)] : []),
            stop('center', '轴心', 'Center', 4), ...(wall ? [stop('right', '右孔壁', 'Right bore wall', b)] : []), stop('end', '右外缘', 'Right rim', 8)];
    },
    frame: (p, t, zh) => { const s = shaft(p, t); return s ? `x = ${fmt(s.x, 5)} mm` : invalid(zh); },
    given: (p, zh) => zh ? `等截面圆轴，外半径 ${p.outer} mm、内半径 ${p.inner} mm，长 ${p.length} mm。G = ${p.shear} GPa，T = ${p.torque} N·m。从自由端看，逆时针为正。` :
        `Uniform circular shaft. Outer radius ${p.outer} mm, bore radius ${p.inner} mm, length ${p.length} mm. G = ${p.shear} GPa, T = ${p.torque} N·m. CCW positive from the free end.`,
    hint: ['拖蓝点沿直径取样。上下拖孔壁调内半径，再反转扭矩，留意箭头和曲线的方向。', 'Drag the blue point along the diameter. Resize the bore vertically, then reverse the torque and watch the arrows and plot.'],
    caption: ['向上为正。播放沿直径取样。金线示意扭转，下标 0 指同外径实心轴。', 'Up is positive. Gold shows twist. Subscript 0 refers to a solid shaft of the same outer radius.'],
    assume: ['均质各向同性等截面圆轴，一端固定，另一端受纯扭矩。小应变线弹性，忽略端部效应。代式用 N、mm、MPa，φ 用 rad。不作强度判定。轴长示意，剖面按内外半径比绘制。',
        'Uniform isotropic circular shaft, fixed at one end under pure torque. Linear elasticity, small strain, no end effects. Use N, mm, MPa and radians. No strength check. Length schematic, section to radius ratio.'],
    forecast: { at: 'end', label: '外缘切应力大小', en: 'Rim shear magnitude', unit: 'MPa',
        scale: p => { const max = niceTop((shaft(p, 0)?.peak || 1) * 1.8); return { min: 0, max, step: max / 200, start: 0 }; },
        read: p => shaft(p, 0)?.peak ?? 0, explain: shaftNote },
    note: shaftNote, feedback: shaftNote,
    math: [tex `J=\frac{\pi}{2}(R^4-r^4),\quad |\tau|_{\max}=\frac{|T|R}{J}`,
        tex `\tau_y=\frac{Tx}{J}\quad(r\le |x|\le R),\qquad\varphi=\frac{TL}{GJ}`],
    source: 'Purdue ME 323, Torsion — shear stress, strain and twist angle · University of Washington ME 354, Salient equations, p. 26',
});
//# sourceMappingURL=mechanisms-shaft.js.map