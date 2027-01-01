import { domain } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
/** One cycle occupies six playback seconds. The clock on the drawing is phase
 * unless a frequency was actually given. Missing R is never a short circuit. */
export const cycle = 6;
const pi = Math.PI;
export function sine(t) {
    if (t === 0 || t === 3 || t === 6)
        return 0;
    if (t === 1.5 || t === 4.5)
        return t === 1.5 ? 1 : -1;
    const u = t > 3 ? 6 - t : t;
    return (t > 3 ? -1 : 1) * Math.sin(pi / 3 * Math.min(u, 3 - u));
}
// Integral of Vp (cos u − cos h) and its square, |u| ≤ h, over the full
// cycle. Use series near grazing contact where the direct differences lose
// their first three/five powers of h. The peak itself is always Vp − Vγ.
export function halfCycle(p) {
    const vp = p.vp, drop = p.drop, rl = p.rl ?? 0, hz = p.hz ?? 0;
    const peak = Math.max(0, vp - drop), run = Math.sqrt(peak * (vp + drop));
    const h = Math.atan2(run, drop);
    // sin(π/6) = 1/2. Keep this common exact classroom frame at 0.5.
    const on = vp === 2 * drop ? .5 : 3 * Math.atan2(drop, run) / pi, off = 3 - on;
    const q = h * h, c = Math.cos(h), s = Math.sin(h);
    const m = h < .1 ? h * q * (1 / 3 + q * (-1 / 30 + q * (1 / 840 + q * (-1 / 45360 + q / 3991680)))) : s - h * c;
    const ms = h < .1 ? h * q * q * (4 / 15 + q * (-16 / 315 + q * (4 / 945 - q * 32 / 155925))) : h * (1 + 2 * c * c) - 3 * s * c;
    const avg = drop === 0 ? vp / pi : vp * m / pi, rms = drop === 0 ? vp / 2 : vp * Math.sqrt(ms / (2 * pi));
    function at(time) {
        const t = clamp(time, 0, cycle);
        const edge = vp >= drop && (t === on || t === off || (drop === 0 && t === cycle));
        const live = peak > 0 && t > on && t < off;
        const vin = edge ? drop : vp * sine(t);
        // Difference of sines as a product keeps a positive opening just inside
        // the two boundaries, even when sin rounds to one near the peak.
        const v = !live ? 0 : t === 1.5 ? peak :
            2 * vp * Math.sin((t - on) * pi / 6) * Math.sin((off - t) * pi / 6);
        return { vin, v, vd: live ? drop : vin, live, edge, phase: t * 60, ms: hz ? 1000 * t / (cycle * hz) : null,
            current: rl ? v / rl : null };
    }
    return { vp, drop, rl, hz, peak, avg, rms, on, off, angle: 360 * h / pi, at };
}
export const diodeState = (s, zh) => s.live ? (zh ? '导通' : 'Conducting') : s.edge ? (zh ? '门槛 · 零电流' : 'Threshold · no current') :
    s.vin < 0 ? (zh ? '反偏截止' : 'Reverse blocked') : (zh ? '截止' : 'Off');
function explain(p, t, zh) {
    const b = halfCycle(p), s = b.at(t);
    if (s.edge)
        return zh ? '电源电压恰好到达门槛。电阻上还没有压降，电流为零。' :
            'At the threshold the resistor has no voltage drop. Current is still zero.';
    if (s.vin < 0)
        return zh ? '阴极接负载。负半周阳极电位更低，二极管截止。电阻电流为零，输出沿零线走。' :
            'The anode is below the cathode on the negative half-cycle. No current crosses the load, so its voltage stays on the baseline.';
    if (!s.live)
        return zh ? `输入 ${fmt(s.vin)} V 没有超过 ${fmt(b.drop)} V。二极管截止，电阻两端等电位。` :
            `The source (${fmt(s.vin)} V) has not exceeded ${fmt(b.drop)} V. The diode is off and both load terminals have the same potential.`;
    return zh ? `正向电流从阳极流到阴极。电阻分到 ${fmt(s.vin)} − ${fmt(b.drop)} = ${fmt(s.v)} V。` :
        `Current flows from anode to cathode. The load gets ${fmt(s.vin)} − ${fmt(b.drop)} = ${fmt(s.v)} V.`;
}
function given(p, zh) {
    const { vp, drop, rl, hz } = halfCycle(p);
    const source = zh ? `正弦输入峰值 ${vp} V，单管正向半波整流，纯电阻负载，无滤波。` :
        `A positive half-wave rectifier has a ${vp} V peak sine source, a resistive load and no filter. `;
    const law = drop ? (zh ? `导通压降 ${drop} V。` : `Fixed forward drop ${drop} V.`) : (zh ? '理想二极管。' : 'Ideal diode.');
    return source + law + (rl ? `  R = ${rl} kΩ.` : '') + (hz ? `  f = ${hz} Hz.` : '');
}
export const halfrect = lab({
    title: ['半波整流与导通角', 'Half-wave rectifier'],
    cue: /^(?![\s\S]*(?:(?:负向?|反向)半波整流|(?<!无|不带|未带|没有)电容滤波|(?<!不|未)(?:加|带|接)滤波|整流滤波|negative half[ -]?wave|\bfiltered\b|with (?:a |an )?(?:capacitor|filter)))[\s\S]*(?:半波整流|单管整流|半波.{0,8}(?:导通角|负载电压)|half[ -]?wave rectifi|single[ -]diode rectifi)/i,
    why: ['半波整流时，整个正半周都有电流吗？', 'Does current flow for the whole positive half-cycle?'],
    controls: [
        { ...domain(ctl('vp', '正弦峰值', 'Sine peak', .1, 20, 6, .1, 'V'), .001, 400), crossing: p => p.drop },
        { ...ctl('drop', '导通压降', 'Forward drop', 0, 5, .7, .05, 'V'), crossing: p => p.vp },
        domain(ctl('rl', '负载 R，0 表示未给', 'Load R, 0 if unknown', 0, 10, 0, .1, 'kΩ'), 0, 1000),
        domain(ctl('hz', '频率，0 只看相位', 'Frequency, 0 for phase only', 0, 100, 0, 1, 'Hz'), 0, 1e6),
    ],
    duration: cycle, speed: .9, primary: 'drop', compare: p => ({ ...p, drop: p.drop === 0 ? Math.min(5, p.vp / 2) : 0 }),
    fields: [['v', '负载电压', 'Load voltage', 'V', 5], ['vin', '输入电压', 'Source voltage', 'V', 5],
        ['vd', '阳极对阴极', 'Anode to cathode', 'V', 5], ['state', '二极管', 'Diode'],
        ['current', '负载电流', 'Load current', 'mA', 5], ['peak', '输出峰值', 'Peak output', 'V', 5],
        ['avg', '整周期平均值', 'Whole-cycle mean', 'V', 5], ['rms', '整周期有效值', 'Whole-cycle RMS', 'V', 5],
        ['angle', '导通角', 'Conduction angle', '°', 4], ['phase', '输入相位', 'Phase', '°', 4], ['time', '实际时间', 'Elapsed time', 'ms', 5]],
    data: (p, t, zh) => {
        const b = halfCycle(p), a = b.at(t);
        return [a.v, a.vin, a.vd, diodeState(a, zh), a.current ?? (zh ? '未给 R' : 'R unknown'), b.peak, b.avg, b.rms, b.angle, a.phase,
            a.ms ?? (zh ? '未给频率' : 'f unknown')];
    },
    inline: ['v', 'vin', 'state', 'angle', 'avg', 'rms', 'current', 'vd'],
    marks: p => {
        const b = halfCycle(p), changes = b.drop > 0 && b.peak > 0;
        return [stop('start', '正向过零', 'Rising zero', 0),
            ...(changes ? [stop('on', '将导通', 'Turn-on boundary', b.on)] : []), stop('peak', '正峰', 'Positive peak', 1.5),
            ...(changes ? [stop('off', '转入截止', 'Turn-off boundary', b.off)] : []),
            stop('zero', '反向过零', 'Falling zero', 3), stop('negative', '负峰', 'Negative peak', 4.5), stop('end', '整周期', 'Full cycle', 6)];
    },
    frame: (p, t) => p.hz ? `${fmt(1000 * t / (6 * p.hz), 4)} ms` : `θ = ${fmt(60 * t, 2)}°`,
    forecast: { direct: true, at: 'peak', label: '正峰处负载电压', en: 'Load voltage at the positive peak', unit: 'V',
        scale: p => ({ min: 0, max: p.vp, step: p.vp / 200, start: 0 }), read: (p, t) => halfCycle(p).at(t).v, explain },
    given, note: explain, feedback: explain,
    hint: ['横拖两条波形共用的游标。上下拖二极管调门槛，试着让它恰好等于正峰。', 'Scrub both traces with one cursor. Drag the diode vertically until its threshold reaches the positive peak.'],
    caption: ['两条波形共用相位和伏特刻度。橙色虚线标导通门槛，阴影标有电流的区间。', 'Common phase and voltage scales. The dashed line is the threshold. Shading marks nonzero current.'],
    assume: ['正弦源内阻为零。单管正向半波，纯电阻，恒压降或理想管。无滤波、无击穿与漏电。负载或频率栏填 0 表示未给，只按电压或相位读图。', 'Ideal sine source, positive half-wave, resistive load, constant-drop or ideal diode. No filter, leakage or breakdown. Zero in R or f means unspecified. Read voltage or phase only.'],
    math: [tex `u_o=\max(0,V_p\sin\theta-V_\gamma)`, tex `\bar u_o=\frac{1}{2\pi}\int_0^{2\pi}u_o\,d\theta`],
    source: 'University of Washington EE 331 Lecture 11, pp. 8–10 · Resistive half-wave rectifier, ideal and constant-drop models',
});
//# sourceMappingURL=signalguide-half.js.map