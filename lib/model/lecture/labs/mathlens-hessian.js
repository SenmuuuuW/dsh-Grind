import { cosRad, sinRad } from '../physics/angles.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// u=(x+y)/√2, v=(x−y)/√2。正交变换保留原点距离，四次项不改变原点的 Hessian。
// 截面从 x 轴顺时针转到 −y 轴，s 是沿截线的有向平面距离。
export function hessianAt(p, t) {
    const c = p.mixed, q = p.fourth, s = p.probe, angle = 90 * clamp(t / 6);
    const phi = (45 - angle) * Math.PI / 180, u = sinRad(phi), v = cosRad(phi);
    const cross = angle === 15 || angle === 75 ? .5 : sinRad(angle * Math.PI / 90);
    // 避免近对角线时 1−sin(2θ) 相消。判别式按 c 与 1 的真实大小分支。
    const quad = Math.abs(angle - 45) < 15 ? (1 - c) + 2 * c * u * u : 1 - c * cross;
    const quartic = q * ((1 + cross) / 2) ** 2;
    const section = (r) => (quad + quartic * r * r) * r * r;
    const surface = (a, b) => (1 + c) * a * a + ((1 - c) + q * b * b) * b * b;
    const D = 4 * (1 - c) * (1 + c);
    const state = c > 1 || c === 1 && q < 0 ? 'saddle' : c === 1 && q === 0 ? 'flat' : 'strict';
    return { c, q, s, angle, u, v, quad, quartic, section, surface, z: section(s), D, state };
}
export const hessianText = (state, zh) => state === 'saddle' ? (zh ? '鞍点' : 'Saddle point') :
    state === 'strict' ? (zh ? '严格极小点' : 'Strict local minimum') : (zh ? '非严格极小点' : 'Non-strict local minimum');
function hessianNote(p, t, zh) {
    const a = hessianAt(p, t);
    if (a.c === 1) {
        if (!a.q)
            return zh ? '判别式为 0。沿 y = −x 整条线高度都为 0。其余地方是正值，谷底并非一个孤立点。' :
                'The determinant is zero. Every point on y = −x has height zero. Heights elsewhere are positive. The minimum is not isolated.';
        return a.q > 0 ? (zh ? '判别式仍为 0。沿 y = −x 剩下正的四次项，只有原点同时让两项为零。' :
            'The determinant is still zero. A positive fourth power lifts the diagonal. Only the origin makes both terms zero.') :
            (zh ? '判别式仍为 0。沿 y = −x 剩下负的四次项，沿 y = x 却上升。原点是鞍点。' :
                'The determinant is still zero. The negative fourth power dips on y = −x. Along y = x the surface rises. This is a saddle.');
    }
    if (a.state === 'saddle')
        return zh ? '坐标轴附近向上弯，沿 y = −x 却从原点向下弯。看原点附近，远处的四次项可能又把曲线抬起。' :
            'The axes bend up, but y = −x bends down near zero. Farther away the fourth power can lift the curve again.';
    return zh ? '原点的两个主方向都向上弯。即使负四次项让远处降低，原点附近仍是严格极小。' :
        'Both principal directions bend upward at zero. A negative fourth power can lower distant points while leaving a strict local minimum.';
}
export const hessiancut = lab({
    title: ['二元函数的二阶判别法与鞍点', 'Hessian test and saddle points'],
    cue: /二元函数.{0,14}(?:二阶判别|极值判别|二阶导数法|鞍点)|(?:海森|黑塞|海塞|黑森|Hessian)(?:矩阵)?.{0,12}(?:极值|鞍点|判别|行列式|正定|退化)|(?:鞍点|驻点).{0,14}(?:二阶|混合偏导|截面|海森|Hessian)|混合偏导.{0,12}(?:极值|鞍点)|hessian (?:test|determinant|matrix.{0,15}(?:extrema|saddle|minimum|critical))|second (?:partial )?derivative test.{0,30}(?:two variables|saddle|multivariable|hessian)|saddle point.{0,20}(?:cross[ -]section|hessian|critical)/i,
    why: ['沿两条坐标轴都向上弯，就能断定原点是极小点吗？', 'If both axes bend up, is the origin a minimum?'],
    controls: [ctl('mixed', '混合项系数 c（乘 2xy）', 'Coefficient c of 2xy', 0, 2, 1.5, .1),
        ctl('fourth', '四次项系数 q', 'Quartic coefficient q', -1, 1, 0, 1, '', true),
        ctl('probe', '取样距离 s', 'Probe distance s', .1, 1, 1, .05)],
    duration: 6, primary: 'mixed', compare: ['mixed', .5, 1.5],
    marks: () => [stop('start', '沿 x 轴', 'Along the x-axis', 0), stop('diagonal', '沿 y = −x', 'Along y = −x', 3),
        stop('end', '沿 y 轴', 'Along the y-axis', 6)],
    frame: (p, t) => 'θ = ' + fmt(hessianAt(p, t).angle, 3) + '°',
    inline: ['height', 'angle', 'det', 'kind'],
    fields: [['height', '截面上取样点的高度', 'Height at the probe', '', 7], ['quad', '截面的二次项系数', 'Quadratic coefficient', '', 7],
        ['det', '原点的 Hessian 行列式 D', 'Hessian determinant at zero', '', 7], ['kind', '原点类型', 'Type of critical point'],
        ['angle', '顺时针转角', 'Clockwise turn', '°', 4]],
    data: (p, t, zh) => { const a = hessianAt(p, t); return [a.z, a.quad, a.D, hessianText(a.state, zh), a.angle]; },
    given: (p, zh) => zh ? `取 v = (x − y)/√2，f = x² + y² + 2cxy + qv⁴。c = ${p.mixed}，q = ${p.fourth}。沿 y = −x 离原点 s = ${p.probe}。` :
        `Set v = (x − y)/√2 and f = x² + y² + 2cxy + qv⁴. Use c = ${p.mixed}, q = ${p.fourth}. Move distance s = ${p.probe} on y = −x.`,
    forecast: { at: 'diagonal', direct: true, label: '沿 y = −x 的取样高度', en: 'Probe height along y = −x', unit: '', digits: 7,
        scale: p => { const bound = 2 * p.probe ** 2; return { min: -bound, max: bound, step: bound / 2000, start: 0 }; },
        read: (p, t) => hessianAt(p, t).z,
        explain: (p, t, zh) => {
            const a = hessianAt(p, t);
            return zh ? `沿 y = −x，截面化为 (1 − c)s² + qs⁴。在 s = ${fmt(a.s)} 处，高度为 ${fmt(a.z, 6)}。` :
                `On y = −x the section becomes (1 − c)s² + qs⁴. At s = ${fmt(a.s)}, the height is ${fmt(a.z, 6)}.`;
        } },
    hint: ['拖左图菱形转动截面，右图同步摊平。拖圆点换距离。令 c = 1，再换 q 试试。',
        'Drag the diamond to rotate the cut. Read the section on the right and drag the dot to change the distance. Set c to 1, then vary q.'],
    note: hessianNote, feedback: hessianNote,
    assume: ['原点始终是驻点。左图在单位圆盘上按函数值投影，前半部只留网格以看清截面。θ 从 x 正半轴顺时针量起。原点类型由局部性质决定。',
        'The origin is stationary. The left view projects the surface over the unit disk. The front is wireframe to reveal the cut. Measure θ clockwise from positive x. The test describes local behaviour.'],
    math: [tex `D=f_{xx}f_{yy}-f_{xy}^2=4(1-c^2)`,
        tex `u=\frac{x+y}{\sqrt2},\quad v=\frac{x-y}{\sqrt2}`,
        tex `f=(1+c)u^2+(1-c)v^2+qv^4`],
    source: 'MIT 18.02SC · Multivariable Calculus · Second Derivative Test, Mattuck course notes',
});
//# sourceMappingURL=mathlens-hessian.js.map