import { domain } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
import { npn, npnName, vSat } from './silicon-bjtload.js';
// 一周 1 ms 映到 6 个演示时间单位。逐点复用直流共射模型，含饱和边界相等的判定。
export function scope(p, t) {
    const { bias = 24, amp = 32, vcc = 5, rc = 1, beta = 100 } = p, ms = clamp(t / 6);
    const wave = ms === 0 || ms === .5 || ms === 1 ? 0 : Math.sin(ms * 2 * Math.PI);
    const drive = bias + amp * wave;
    const request = Math.abs(drive) <= 8 * Number.EPSILON * Math.max(bias, amp) ? 0 : drive;
    return { ...npn({ vcc, rc, beta, ib: Math.max(0, request) }, 6), ms, bias, amp, request };
}
export function scopeMoments(p) {
    const a = scope(p, 0);
    const m = [stop('start', '静态点', 'Bias point', 0), stop('crest', '输入峰', 'Drive crest', 1.5),
        stop('middle', '回到偏置', 'Back to bias', 3), stop('trough', '输入谷', 'Drive trough', 4.5), stop('end', '一周期', 'One period', 6)];
    if (a.amp > 0) {
        // 只标首次到达。若恰好落在极值或零交叉，沿用已有关键帧。
        for (const [n, k, z, e] of [[a.knee, 'knee', '饱和边界', 'Sat. edge'], [0, 'cut', '零驱动', 'Zero drive']]) {
            const x = (n - a.bias) / a.amp;
            if (Math.abs(x) >= 1 || !x)
                continue;
            const dt = Math.asin(x) * 3 / Math.PI, t = x > 0 ? dt : 3 - dt;
            if (!m.some(v => Math.abs(v.t - t) < 1e-10))
                m.push(stop(k, z, e, t));
        }
    }
    return m.sort((a, b) => a.t - b.t);
}
function note(p, t, zh) {
    const a = scope(p, t);
    if (!a.ib)
        return zh ? '基极驱动降到零就截止。集电极电流为零，电阻没有压降，输出回到电源电压。' :
            'Base current stops at zero. The transistor cuts off, the resistor drops no voltage, and the collector returns to the supply.';
    if (a.region === 'active')
        return zh ? `集电极电流为 ${fmt(a.ic, 4)} mA。电阻分去 ${fmt(a.drop, 4)} V。输入电流增加时，管压降反而减小。` :
            `With ${fmt(a.ic, 4)} mA through the collector, the resistor drops ${fmt(a.drop, 4)} V. Increasing base current pulls the collector voltage down.`;
    if (a.region === 'edge')
        return zh ? '刚好到达饱和边界，βIB 等于负载允许的最大电流。继续加大输入才会出现一段平底。' :
            'At the saturation boundary, βIB equals the maximum current allowed by the load. A larger drive produces a flat bottom.';
    return zh ? `按 βIB 会算出 ${fmt(a.demand, 4)} mA。电源和电阻只允许 ${fmt(a.cap, 4)} mA，输出被钳在 ${vSat} V。` :
        `βIB would give ${fmt(a.demand, 4)} mA. The supply and resistor limit this to ${fmt(a.cap, 4)} mA, holding the output at ${vSat} V.`;
}
export const cescope = lab({
    title: ['共射放大器的动态工作点', 'Common-emitter amplifier on a scope'],
    cue: /共(?:射|发射极).{0,13}(放大|削顶|动态|波形|反相)|(?:三极管|BJT).{0,13}(?:削顶|动态工作点|交流放大|示波器)|放大(?:器|电路).{0,10}(?:截止|饱和)失真|common[ -]emitter.{0,15}(?:amplif|scope|clipp)|(?:npn|bjt).{0,20}(?:clipp|signal swing|ac gain)/i,
    why: ['输入电流到达峰顶时，输出为什么走向谷底？', 'Why does output fall as the input rises?'],
    controls: [ctl('bias', '基极偏置', 'Base bias', 0, 64, 24, 1, 'µA'), ctl('amp', '正弦幅值', 'Sine amplitude', 0, 48, 32, 1, 'µA'),
        domain(ctl('vcc', '电源 VCC', 'Supply VCC', 3, 9, 5, .5, 'V'), 3, 24), domain(ctl('rc', '集电极 RC', 'Collector RC', .5, 3, 1, .1, 'kΩ'), .5, 10),
        domain(ctl('beta', '放大系数 β', 'Current gain β', 60, 200, 100, 5), 20, 200)],
    primary: 'amp', duration: 6, compare: ['amp', 12, 32],
    fields: [['vce', '管压降 VCE', 'Collector voltage VCE', 'V', 4], ['ib', '基极电流', 'Base current', 'µA', 5],
        ['ic', '集电极电流', 'Collector current', 'mA', 5], ['drop', '电阻压降', 'Resistor drop', 'V', 5],
        ['phase', '工作区', 'Region'], ['vq', '静态 VCE', 'DC value of VCE', 'V', 5],
        ['knee', '饱和边界 IB', 'Saturation boundary IB', 'µA', 5], ['cap', '负载电流上限', 'Collector current limit', 'mA', 5],
        ['raw', '给定驱动', 'Requested drive', 'µA', 5], ['time', '实际时间', 'Physical time', 'ms', 5]],
    inline: ['vce', 'ib', 'phase', 'time'],
    data: (p, t, zh) => { const a = scope(p, t); return [a.vce, a.ib, a.ic, a.drop, npnName(a.region, zh), scope(p, 0).vce, a.knee, a.cap, a.request, a.ms]; },
    marks: scopeMoments, frame: (_, t) => `${fmt(clamp(t / 6), 4)} ms`,
    forecast: { direct: true, at: 'crest', label: '输入峰值时的 VCE', en: 'VCE at drive crest', unit: 'V', digits: 4,
        scale: p => ({ min: 0, max: p.vcc, step: .01, start: 0 }), read: p => scope(p, 1.5).vce, explain: note },
    given: (p, zh) => (zh ? '发射极接地，基极电流为偏置加 1 kHz 正弦，最低取 0。求正峰时 VCE，饱和压降 0.2 V。' :
        'Grounded emitter. Add a 1 kHz sine to the base bias, clipping current at zero. Find VCE at the positive crest. Saturation floor 0.2 V. ') +
        (zh ? `偏置 ${p.bias} µA，幅值 ${p.amp} µA。` : `Bias ${p.bias} µA, amplitude ${p.amp} µA. `) +
        `β = ${p.beta}, VCC = ${p.vcc} V, RC = ${p.rc} kΩ.`,
    hint: ['拖蓝线波峰改幅值，拖左端改偏置。横拖下方游标，观察工作点在直线上移动。', 'Drag the blue crest for amplitude or the left end for bias. Slide the lower cursor and watch the dot move on the load line.'],
    caption: ['上轨是基极电流，下轨是集电极电压。空心圈为 Q 点，实心点是当前值。模型取正弦频率 1 kHz、饱和压降 0.2 V。', 'Top trace shows base current, bottom shows collector voltage. Open ring = Q. Solid dots follow the cursor. Model assumes a 1 kHz sine and a 0.2 V saturation floor.'],
    assume: ['理想基极电流驱动，负值截为零。NPN 发射极接地，β 恒定，饱和 VCE 取 0.2 V。忽略储存时间、结电容和示波器负载。', 'Ideal base current drive clipped at zero. Grounded NPN emitter, fixed β and 0.2 V saturation. Ignore storage, capacitance and scope loading.'],
    math: [tex `I_B=\max(0,I_{B0}+\hat I\sin(2\pi ft))`,
        tex `I_C=\min\left(\beta I_B,\frac{V_{CC}-0.2\,\mathrm V}{R_C}\right),\quad V_{CE}=V_{CC}-I_C R_C`],
    note, feedback: note, source: 'University of Colorado Boulder PHYS 3330, Lab 8 · MIT 6.101, L03, bipolar junction transistor',
});
//# sourceMappingURL=benchwork-cescope.js.map