import { domain } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex, trend } from './lab-kit.js';
export const cycle = 8;
export const crankAngle = (t) => clamp(t, 0, cycle) * 45;
// Right assembly branch, rail through the origin. Use the exact cardinal
// configurations, not a tolerance that would create a finite dead zone.
export function crankPoint(r, l, t) {
    const deg = crankAngle(t), a = deg * Math.PI / 180;
    const ax = deg === 90 || deg === 270 ? 0 : r * Math.cos(a);
    const ay = deg % 180 === 0 ? 0 : r * Math.sin(a);
    const diff = (l - r) * (l + r), run = Math.sqrt(diff + ax * ax);
    const x = ax < 0 ? diff / (run - ax) : ax + run;
    return { deg, ax, ay, x, run };
}
export function crank(p, t) {
    const r = p.radius, l = p.rod, push = p.push, rpm = p.rpm;
    if (l <= r)
        return null;
    const a = crankPoint(r, l, t);
    const { deg, ay, x, run } = a;
    // dx/dθ is in mm/rad. The leftward force at B does work −P dx.
    // With massless links its torque equals the rod thrust times the arm OH.
    const dx = -ay * x / run || 0, arm = x * ay / l, thrust = push * l / run;
    const velocity = dx * rpm * Math.PI / 30, torque = -push * dx / 1000 || 0;
    return { ...a, r, l, rpm, push, velocity, torque, thrust, arm, hx: arm * ay / l, hy: arm * run / l,
        dead: ay === 0, seconds: deg / (6 * rpm) };
}
// Inverting x(θ) has two branches. Sliding B keeps the selected half-turn.
export function crankTime(r, l, distance, returning) {
    const x = clamp(distance, l - r, l + r);
    if (x === l - r)
        return cycle / 2;
    if (x === l + r)
        return returning ? cycle : 0;
    const angle = Math.acos(clamp((x * x - (l - r) * (l + r)) / (2 * x * r), -1, 1));
    return (returning ? 2 * Math.PI - angle : angle) * cycle / (2 * Math.PI);
}
export function crankScale(p) {
    const r = p.radius, l = p.rod;
    return { min: Math.max(0, l - 1.2 * r), max: l + 1.2 * r, step: r / 125, start: l };
}
const invalid = (zh) => zh ? '要沿同一支路转完一圈，连杆须长于曲柄。等长时在 90° 出现退化位置。' :
    'Use a rod longer than the crank for a regular full turn. Equal lengths give a singular configuration at 90°.';
function explanation(p, t, zh) {
    const a = crank(p, t);
    if (!a)
        return invalid(zh);
    const { deg, x, l, push, dead, torque, velocity } = a;
    if (dead)
        return zh ? '两根杆共线，连杆作用线穿过 O，力臂和滑块瞬时速度都为零。单靠滑块推力不能从这里起转，外部驱动仍能带曲柄转过。' :
            'Both links line up through O. The arm and slider velocity vanish. A slider push alone cannot start rotation here. An external drive can carry the crank through.';
    if (deg === 90 || deg === 270)
        return zh ? `连杆长 ${l} mm，竖直分量是 ${a.r} mm。水平投影为 ${fmt(x, 5)} mm，比行程中点 ${l} mm 更靠左。` :
            `The ${l} mm rod has a vertical component of ${a.r} mm. Its horizontal projection is ${fmt(x, 5)} mm, left of midstroke at ${l} mm.`;
    if (!push)
        return zh ? '滑块不受轴向推力。外部驱动仍使它沿导轨往复。' : 'No push acts on the slider. The external drive still moves it back and forth.';
    return zh ? `滑块向${velocity < 0 ? '左' : '右'}，推力与运动方向${velocity < 0 ? '相同' : '相反'}。推力对曲柄的力矩为 ${fmt(torque, 5)} N·m。` :
        `The slider moves ${velocity < 0 ? 'left with' : 'right against'} the push. Torque from the push is ${fmt(torque, 5)} N·m.`;
}
export const slidercrank = lab({
    title: ['曲柄滑块与死点', 'Slider-crank dead centers'],
    cue: /^(?![\s\S]*(?:偏置|偏心滑块|offset[ -](?:slider|crank)))[\s\S]*(?:曲柄[·—\- ]*滑块|滑块[·—\- ]*曲柄|曲柄连杆机构|曲柄.{0,8}(?:止点|死点)|(?:死点|止点).{0,8}曲柄|(?:slider[ –‑-]*crank|crank[ –‑-]*slider)(?: mechanism)?|piston.{0,14}dead cent(?:er|re))/i,
    why: ['曲柄竖直时，滑块在行程中点吗？', 'Is the slider at midstroke after a quarter turn?'],
    controls: [
        { ...domain(ctl('rod', '连杆长 L', 'Rod length L', 25, 140, 65, 1, 'mm'), 1, 2000), crossing: p => p.radius },
        { ...domain(ctl('radius', '曲柄长 r', 'Crank radius r', 5, 50, 25, 1, 'mm'), .1, 1000), crossing: p => p.rod },
        domain(ctl('rpm', '曲柄转速', 'Crank speed', 10, 180, 60, 5, 'rpm'), .01, 20000),
        domain(ctl('push', '滑块向左推力', 'Leftward push', 0, 300, 120, 5, 'N'), 0, 1e5),
    ],
    constraints: (p, zh) => p.rod > p.radius ? [] : [invalid(zh)],
    duration: cycle, primary: 'rod', compare: p => ({ ...p, rod: p.rod <= 1300 ? 1.5 * p.rod : (p.rod + p.radius) / 2 }),
    fields: [['x', '滑块销距 O', 'Slider pin from O', 'mm', 6], ['angle', '曲柄角', 'Crank angle', '°', 4],
        ['velocity', '滑块速度', 'Slider velocity', 'mm/s', 6], ['torque', '推力产生的力矩', 'Torque from push', 'N·m', 6],
        ['arm', '垂直力臂 OH', 'Perpendicular arm OH', 'mm', 6], ['thrust', '连杆压力', 'Rod compression', 'N', 6],
        ['stroke', '行程', 'Stroke', 'mm', 6], ['seconds', '实际经过时间', 'Physical time', 's', 7]],
    data: (p, t) => {
        const a = crank(p, t);
        return [a.x, a.deg, a.velocity, a.torque, Math.abs(a.arm), a.thrust, 2 * a.r, a.seconds];
    },
    inline: ['x', 'angle', 'velocity', 'torque', 'arm', 'thrust'],
    marks: () => [stop('start', '右止点', 'Right stop', 0), stop('quarter', '竖直向上', 'Upward', 2),
        stop('before', '到左端前', 'Approach', 3.5), stop('inner', '左止点', 'Left stop', 4),
        stop('after', '过左端后', 'Depart', 4.5), stop('return', '竖直向下', 'Downward', 6), stop('end', '转满一圈', 'Full turn', 8)],
    frame: (p, t) => `θ = ${fmt(crankAngle(t), 4)}° · ${fmt(crankAngle(t) / (6 * p.rpm), 6)} s`,
    given: (p, zh) => zh ? `对心曲柄滑块。曲柄 r = ${p.radius} mm，连杆 L = ${p.rod} mm。曲柄从向右起以 ${p.rpm} rpm 逆时针转，滑块受向左推力 ${p.push} N。` :
        `In-line slider-crank. Radius ${p.radius} mm, rod ${p.rod} mm. Start pointing right, turn counterclockwise at ${p.rpm} rpm. Push the slider left with ${p.push} N.`,
    hint: ['拖曲柄销绕 O 转，或沿导轨推滑块。把曲柄转过左止点，看力臂和推力矩怎样变。', 'Turn the crank pin around O or slide the block. Watch the arm and torque as you pass the left stop.'],
    caption: ['金线量连杆压力对 O 的力臂。虚线标行程中点。向右、逆时针为正。', 'Gold shows the arm of the rod force about O. Dashed level marks midstroke. Positive is right or counterclockwise.'],
    assume: ['对心机构，滑块在右侧支路，连杆长于曲柄。外部驱动使曲柄匀速逆时针转动。只算滑块向左恒力传给曲柄的准静态力矩，忽略惯性、摩擦、重力和构件间干涉。',
        'In-line, right branch, L > r. An external drive holds constant CCW speed. Quasi-static torque from the leftward slider push only. Ignore inertia, friction, gravity and link interference.'],
    forecast: { at: 'quarter', label: '滑块销距 O', en: 'Slider pin from O', unit: 'mm', direct: true, scale: crankScale,
        read: (p, t) => crank(p, t)?.x ?? 0, explain: explanation },
    note: explanation, feedback: explanation,
    trace: [trend('velocity', '滑块速度', 'Slider velocity', 'mm/s', 'blue', (p, t) => crank(p, t)?.velocity ?? 0),
        trend('torque', '推力矩', 'Torque from push', 'N·m', 'warm', (p, t) => crank(p, t)?.torque ?? 0)],
    math: [tex `x=r\cos\theta+\sqrt{L^2-r^2\sin^2\theta}`,
        tex `v=\omega\,\frac{dx}{d\theta},\quad M_O=-P\,\frac{dx}{d\theta}\quad (x\ \mathrm{in\ m})`],
    source: 'Ohio University, R. L. Williams II, ME 3011, NotesBook3011 pp. 42–46, 52, 66–68 · right branch with zero offset and virtual work',
});
//# sourceMappingURL=mechanisms-crank.js.map