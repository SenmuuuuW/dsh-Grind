import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
const pi = Math.PI, half = pi / 2;
function zero(lo, hi, positive) {
    for (let i = 0; i < 55; i++) {
        const mid = (lo + hi) / 2;
        if (positive(mid))
            hi = mid;
        else
            lo = mid;
    }
    return (lo + hi) / 2;
}
// 每个半周用 θ ∈ [0,π)。U 用 V，R 用 kΩ，C 用 µF，τ 用 ms，电流用 mA。
// 截止由 I桥 = U/R + C dU/dt = 0 决定。下一次导通时，源经双管后的电压追上上一半周留下的电压。
export function bridge(p) {
    const { vp = 10, hz = 50, drop = .7, rl = 1, c = 47 } = p;
    const omega = 2 * pi * hz / 1000, tau = rl * c, k = omega * tau, max = vp - 2 * drop;
    const pass = (theta) => vp * Math.sin(theta) - 2 * drop, threshold = Math.asin(2 * drop / vp);
    const off = c ? zero(half, pi - threshold, x => pass(x) + vp * k * Math.cos(x) <= 0) : pi - threshold;
    const uOff = c ? Math.max(0, pass(off)) : 0;
    const hold = (x) => k ? uOff * Math.exp(-x / k) : 0;
    const on = c ? zero(threshold, half, x => pass(x) >= hold(pi + x - off)) : threshold;
    const min = hold(pi + on - off), ripple = max - min;
    const at = (t) => {
        const f = clamp(t / 6), neg = f >= .5 && f < 1, angle = 2 * pi * (f % .5);
        // 相邻半周的同一个关键帧会经过不同的乘除顺序。只在舍入误差内对齐。
        const same = (v) => Math.abs(angle - v) <= 8 * Number.EPSILON * pi;
        const x = same(on) ? on : same(off) ? off : same(half) ? half : angle;
        const active = x >= on && x < off, source = (neg ? -1 : 1) * vp * Math.sin(x);
        const raw = Math.max(0, Math.abs(source) - 2 * drop);
        const v = x === on ? min : active ? raw : hold(x + (x < on ? pi : 0) - off);
        const i = v / rl, ic = active ? (x === half ? 0 : vp * omega * c * Math.cos(x)) : -i;
        const supply = active ? Math.max(0, i + ic) : 0;
        const pair = supply === 0 ? 0 : neg ? 2 : 1;
        return { v, raw, i, ic, supply, pair, source, ms: 1000 * f / hz, angle: x };
    };
    return { vp, hz, drop, rl, c, tau, max, min, ripple, off, on, uOff, period: 1000 / hz, at };
}
export function bridgeMoments(p) {
    const a = bridge(p), start = 3 * a.on / pi, stopTime = 3 * a.off / pi;
    const beats = [stop('start', '正向过零', 'Rising zero', 0), stop('charge', '接通边界', 'Turn-on', start),
        stop('peak', '正峰', 'Positive peak', 1.5), stop('release', '关断', 'Turn-off', stopTime),
        stop('zero', '反向过零', 'Falling zero', 3), stop('negative', '负峰', 'Negative peak', 4.5), stop('end', '一周期', 'Full period', 6)];
    if (a.c && stopTime > 1.5 + 1e-9)
        beats.splice(3, 0, stop('share', '共同供电', 'Shared load', (1.5 + stopTime) / 2));
    return beats.filter((m, j, b) => !j || m.t > b[j - 1].t);
}
function note(p, t, zh) {
    const b = bridge(p), s = b.at(t);
    if (s.pair) {
        const route = s.pair === 1 ? 'D₁ · D₂' : 'D₃ · D₄';
        if (s.ic < 0)
            return zh ? '峰值刚过，电容开始放电。桥电流还大于零，电容和整流桥一起给电阻供电。' :
                'Just past the peak the capacitor starts discharging. Bridge current is still positive, so both the bridge and capacitor supply the resistor.';
        const next = s.ic > 0 ? (zh ? '桥电流一部分流过电阻，一部分给电容充电。' : 'Current splits between the resistor and the charging capacitor.') :
            (zh ? '桥电流全部流向负载。' : 'All bridge current goes into the load.');
        return zh ? `${route} 导通。输入绝对值减去两个 ${fmt(b.drop)} V 的压降，得到 ${fmt(s.v, 4)} V。${next}` :
            `${route} conduct. Subtract two ${fmt(b.drop)} V drops from the input magnitude to get ${fmt(s.v, 4)} V. ${next}`;
    }
    if (!b.c)
        return zh ? '桥内没有电流，也没有储能元件接续供电，输出为零。' :
            'With no bridge current and no capacitor to supply the load, the output is zero.';
    return zh ? `桥电流为零。电容沿负载电阻放电，时间常数为 ${fmt(b.tau)} ms。等下次整流电压追上电容电压，桥才重新导通。` :
        `Bridge current is zero. The capacitor discharges through the resistor with time constant ${fmt(b.tau)} ms. The bridge resumes when the rectified source catches up.`;
}
export const rectcap = lab({
    title: ['桥式整流与电容滤波', 'Bridge rectifier with capacitor filter'],
    cue: /桥(?:式|堆)?.{0,6}整流|整流桥|全波整流|整流.{0,8}(?:滤波|纹波)|滤波电容.{0,8}纹波|bridge (?:rectifie|rectifica)|full[ -]wave rectifi|rectifi(?:ed|er|cation).{0,20}(?:ripple|filter|capacitor)/i,
    why: ['交流过零时，谁还在给负载供电？', 'What supplies the load when the input crosses zero?'],
    controls: [ctl('vp', '输入峰值', 'AC peak', 5, 15, 10, .5, 'V'), ctl('hz', '交流频率', 'AC frequency', 40, 80, 50, 1, 'Hz'),
        ctl('drop', '每管压降', 'Drop per diode', .2, 1, .7, .05, 'V'), ctl('rl', '负载电阻', 'Load resistance', .5, 4, 1, .1, 'kΩ'),
        ctl('c', '并联电容', 'Filter capacitor', 0, 100, 47, 1, 'µF')],
    primary: 'c', duration: 6, compare: ['c', 0, 47],
    fields: [['v', '负载电压', 'Load voltage', 'V', 4], ['vin', '交流输入', 'AC input', 'V', 5],
        ['ripple', '纹波峰峰值', 'Peak-to-peak ripple', 'V', 5], ['ib', '桥电流', 'Bridge current', 'mA', 5],
        ['ic', '流入电容', 'Into capacitor', 'mA', 5], ['il', '负载电流', 'Load current', 'mA', 5],
        ['route', '导通支路', 'Conducting pair'], ['lo', '最低电压', 'Minimum voltage', 'V', 5],
        ['tau', '放电时间常数', 'Discharge time constant', 'ms', 5], ['time', '实际时间', 'Physical time', 'ms', 5]],
    inline: ['v', 'vin', 'time'],
    data: (p, t, zh) => {
        const b = bridge(p), s = b.at(t);
        return [s.v, s.source, b.ripple, s.supply, s.ic, s.i, s.pair === 1 ? 'D₁ · D₂' : s.pair === 2 ? 'D₃ · D₄' : zh ? '无' : 'None', b.min, b.tau, s.ms];
    },
    marks: bridgeMoments, frame: (p, t) => `${fmt(1000 * clamp(t / 6) / p.hz, 4)} ms`,
    forecast: { direct: true, at: 'negative', label: '输入到负峰值时的负载电压', en: 'Load voltage at negative peak', unit: 'V', digits: 4,
        scale: p => ({ min: 0, max: p.vp, step: .01, start: 0 }), read: p => bridge(p).at(4.5).v, explain: note },
    given: (p, zh) => (zh ? '正弦源驱动全波桥，负载和电容并联，波形已经稳定。求输入到负峰值时，负载上端对下端的电压。' :
        'A sine source drives a full bridge with a parallel load and capacitor in periodic steady state. Find top minus bottom at the negative peak. ') +
        (zh ? `峰值 ${p.vp} V，${p.hz} Hz，每管压降 ${p.drop} V。` : `Peak ${p.vp} V, ${p.hz} Hz, ${p.drop} V per diode. `) +
        `R = ${p.rl} kΩ, C = ${p.c} µF.`,
    hint: ['上下拖电容极板或负载，横拖游标看导通支路。把电容调到零，比较两次过零时的输出。', 'Drag a capacitor plate or the load vertically. Slide the cursor to trace the conducting pair. Set C to zero and compare crossings.'],
    caption: ['虚线是去掉电容时的输出，实线是当前负载电压。亮起的二极管成对通电。电容电流以流入上极板为正。', 'The dashed trace shows the output without a capacitor. The solid trace shows the present load. Diodes light in pairs. Positive capacitor current enters the upper plate.'],
    assume: ['理想正弦电压源、每管正向压降固定，其余损耗忽略。按周期稳态计算，电容为零表示移除。', 'Ideal sine voltage source and fixed forward drops. Ignore other losses. Periodic steady state. Zero capacitance removes the capacitor.'],
    math: [tex `u_b=\max(0,|u_s|-2V_D),\quad i_b=u_b/R+C\,du_b/dt\quad(\mathrm{on})`,
        tex `u_o=u_{\rm off}e^{-\Delta t/(RC)}\quad(\mathrm{off},\,C>0)`,
        tex `\Delta U_{pp}=U_{\max}-U_{\min},\quad i_b=i_R+i_C`],
    note, feedback: note, source: 'UPRM INEL 4201 lectures 10–11, rectifier filter · Purdue PHYS 536 Lab 5 · switched RC model with periodic charge balance',
});
//# sourceMappingURL=benchwork-rectcap.js.map