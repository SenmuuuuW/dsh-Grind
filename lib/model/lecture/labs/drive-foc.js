import { ctl, fmt, lab, pick, stop, tex } from './lab-kit.js';
import { cosD, sinD } from './drive-angles.js';
import { phaseNames, phases, projection } from './drive-phase.js';
export const focPeriod = .02;
export function rotateDQ(d, q, angle) {
    const c = cosD(angle), s = sinD(angle);
    return [projection(d * c, -q * s), projection(d * s, q * c)];
}
// 给定电流在估计的同步坐标系中实现。先转误差得到真实 dq，再按实际转子电角转到静止 αβ。
// Ld=Lq=10 mH，ψm=100 mWb。式中 iq 是实际转子坐标内的分量，不能直接用指令替代。
export function focAt(p, t) {
    const theta = 360 * (t / focPeriod), shaft = theta / p.pairs, estimate = theta + p.error;
    const [d, q] = rotateDQ(p.idref, p.iqref, p.error);
    const [alpha, beta] = rotateDQ(d, q, theta), abc = phases(alpha, beta);
    const psiD = 100 + 10 * d, psiQ = 10 * q, torque = .15 * p.pairs * q;
    return { theta, shaft, estimate, d, q, alpha, beta, abc, current: abc[p.probe], magnitude: Math.hypot(d, q),
        psiD, psiQ, flux: Math.hypot(psiD, psiQ), torque };
}
function project(p, t, zh) {
    const a = focAt(p, t), name = phaseNames[p.probe], i = fmt(a.current), angle = fmt(a.theta);
    return zh ? `转子电角 ${angle}°，把绿箭头投到 ${name} 相正轴上，带符号的投影为 ${i} A。转矩要看它在真实 q 轴上的投影。` :
        `At ${angle} electrical degrees, project the green arrow onto phase ${name}. Its signed projection is ${i} A. The projection on the true q axis determines torque.`;
}
function explain(p, t, zh) {
    const a = focAt(p, t), d = fmt(a.d), q = fmt(a.q), y = fmt(a.torque, 4), link = fmt(a.psiD);
    if (!a.magnitude)
        return zh ? '给定电流为零，三个相电流和转矩都为零。永磁体仍提供 100 mWb 的 d 轴磁链。' :
            'Zero current gives zero phase currents and zero torque. The magnet still contributes 100 mWb of d-axis flux linkage.';
    if (p.error)
        return zh ? `估计轴相对真实 d 轴偏了 ${fmt(p.error)}° 电角。实际 d、q 电流为 ${d} 和 ${q} A。实际 q 分量给出 ${y} N·m。` :
            `The estimated axis is offset by ${fmt(p.error)} electrical degrees. Actual d and q currents are ${d} and ${q} A. The true q component gives ${y} N·m.`;
    if (a.d !== 0)
        return zh ? `d 轴电流 ${d} A 使 d 轴磁链变为 ${link} mWb。两轴电感相等，保持 q 轴 ${q} A，转矩仍为 ${y} N·m。` :
            `With ${d} A on d, d linkage is ${link} mWb. Equal axis inductances leave torque at ${y} N·m as long as q stays at ${q} A.`;
    return project(p, t, zh);
}
export const vectorfoc = lab({
    title: ['FOC 磁场定向与电流投影', 'Field-oriented control and current projection'],
    cue: /^(?:d\s*轴(?:和|与|、|\s+)\s*q\s*轴(?:电流|的区别)?|[dq].axis current|FOC\s*(?:控制|原理|电机控制))$|\bFOC\b|磁场定向(?:控制)?|场定向控制|矢量控制|派克变换|克拉克变换|[dq]\s*轴电流|dq.{0,14}(?:变换|电流|解耦|磁链|转矩|abc|αβ)|(?:永磁同步|PMSM).{0,10}(?:电角误差|电流投影|投影解耦)|field[- ]oriented control|(?:Clarke|Park)\s*(?:transform|变换)|abc\s*(?:转|到|→|to)\s*dq|dq.{0,12}(?:currents?|projection|torque)/i,
    why: ['给定 q 轴电流，转矩为什么还可能消失？', 'Can a q-axis command produce zero torque?'],
    controls: [ctl('error', '估计电角减真实电角', 'Estimated minus true electrical angle', -180, 180, 0, 5, '°'),
        ctl('idref', 'd 轴电流给定', 'd-axis current command', -5, 5, 0, .1, 'A'),
        ctl('iqref', 'q 轴电流给定', 'q-axis current command', -5, 5, 4, .1, 'A'),
        pick('probe', '投影到相轴', 'Project onto phase', [['A 相', 'Phase A'], ['B 相', 'Phase B'], ['C 相', 'Phase C']]),
        ctl('pairs', '极对数 p', 'Pole pairs', 1, 4, 2, 1, '', true)],
    compare: ['error', 0, 90], duration: focPeriod, speed: .0028,
    fields: [['current', '所选相瞬时电流', 'Selected phase current', 'A', 5],
        ['d', '实际 d 轴电流', 'Actual d current', 'A', 5], ['q', '实际 q 轴电流', 'Actual q current', 'A', 5],
        ['torque', '电磁转矩', 'Torque', 'N·m', 6], ['psiD', 'd 轴磁链', 'd-axis flux linkage', 'mWb', 5], ['psiQ', 'q 轴磁链', 'q-axis flux linkage', 'mWb', 5],
        ['flux', '定子合成磁链幅值', 'Stator linkage magnitude', 'mWb', 5], ['magnitude', '电流矢量幅值', 'Current magnitude', 'A', 5],
        ['theta', '真实转子电角', 'True electrical angle', '°', 5], ['shaft', '转子机械角', 'Mechanical angle', '°', 5],
        ['estimate', '估计电角', 'Estimated electrical angle', '°', 5], ['alpha', 'α 轴电流', 'Alpha current', 'A', 5], ['beta', 'β 轴电流', 'Beta current', 'A', 5],
        ['ia', 'A 相电流', 'Phase A current', 'A', 5], ['ib', 'B 相电流', 'Phase B current', 'A', 5], ['ic', 'C 相电流', 'Phase C current', 'A', 5]],
    inline: ['current', 'd', 'q', 'torque', 'psiD', 'theta', 'shaft', 'ia', 'ib', 'ic'],
    data: (p, t) => {
        const a = focAt(p, t);
        return [a.current, a.d, a.q, a.torque, a.psiD, a.psiQ, a.flux, a.magnitude, a.theta, a.shaft, a.estimate, a.alpha, a.beta, ...a.abc];
    },
    frame: (_, t) => fmt(1000 * t, 3) + ' ms',
    marks: (_, end) => [stop('start', 'd 轴朝右', 'd axis right', 0), stop('quarter', 'd 轴朝上', 'd axis up', end / 4),
        stop('half', 'd 轴朝左', 'd axis left', end / 2), stop('three', 'd 轴朝下', 'd axis down', end * .75), stop('cycle', '整电周期', 'Electrical cycle', end)],
    given: (p, zh) => zh ? `表贴永磁机，${p.pairs} 对极，50 Hz 电角。d 轴从 A 相正轴逆时针转，q 轴超前 90°。给定 d、q 电流 ${fmt(p.idref)}、${fmt(p.iqref)} A，估计角偏差 ${fmt(p.error)}°。选 ${phaseNames[p.probe]} 相。` :
        `Surface PM, ${p.pairs} pole pair${p.pairs === 1 ? '' : 's'}, 50 Hz electrical. Axis d starts along A and turns CCW. Axis q leads by 90°. Commands d, q = ${fmt(p.idref)}, ${fmt(p.iqref)} A, angle error ${fmt(p.error)}°. Probe ${phaseNames[p.probe]}.`,
    hint: ['拖左图空心点分配 d、q 电流，拖金点让估计角偏离真实角。再点选相名，沿相电流曲线拖时间。', 'Drag the hollow command point to split d and q currents. Slide gold for angle error. Choose a phase and scrub its current trace.'],
    note: explain, feedback: explain,
    assume: ['表贴永磁同步机，Ld = Lq = 10 mH，永磁磁链 100 mWb。固定转速，三相平衡，幅值不变变换，A、B、C 相轴为 0°、120°、240°。理想跟踪估计坐标系的电流指令；忽略饱和、限流、电压上限与控制环暂态。', 'Surface PM machine, Ld = Lq = 10 mH and magnet linkage 100 mWb. Prescribed speed. Balanced phases at 0°, 120°, 240°, amplitude-invariant transforms. Ideal tracking in the estimated frame. Ignore saturation, current and voltage limits, and control-loop transients.'],
    caption: ['空心点是给定，实箭头是实际电流。右图金线为真实 d 轴，虚线为投影。模型取电频 50 Hz、永磁磁链 100 mWb、两轴电感各 10 mH。', 'Hollow dot = command, solid arrow = actual. Gold tracks d. Dashes show the phase projection. Model assumes 50 Hz electrical, 100 mWb PM flux, 10 mH per axis.'],
    math: [tex `\theta_e=p\theta_m,\quad i_d+j i_q=(i_d^*+j i_q^*)e^{j\varepsilon}`,
        tex `i_\alpha+j i_\beta=(i_d+j i_q)e^{j\theta_e}`, tex `i_A=i_\alpha,\quad i_{B,C}=\frac{-i_\alpha\pm\sqrt3\,i_\beta}{2}`,
        tex `\psi_d=\psi_m+Li_d,\quad \psi_q=Li_q,\quad T_e=\tfrac32 p\,\psi_m i_q`],
    forecast: { at: 'quarter', direct: true, label: '所选相瞬时电流', en: 'Selected phase current', unit: 'A',
        scale: () => ({ min: -8, max: 8, start: 0, step: .1 }), read: (p, t) => focAt(p, t).current, explain: project },
    source: 'Microchip AN2590, Park transform and surface PM machines · Microchip FOC, Clarke transform · MathWorks PMSM Torque Estimator.',
});
//# sourceMappingURL=drive-foc.js.map