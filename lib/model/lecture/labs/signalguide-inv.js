import { domain, niceTop } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
export const sweep = 6;
// Compare |Vi| Rf against L Rin using the supplied decimal values when the
// binary products are indistinguishable. No tolerance band around clipping.
function excess(v, rf, limit, rin) {
    const a = v * rf, b = limit * rin;
    if (Math.abs(a - b) > 4 * Number.EPSILON * Math.max(a, b))
        return a - b;
    if (v === 0)
        return -b;
    const parts = [v, rf, limit, rin].map(n => {
        const [digits = '', exp = '0'] = String(n).split('e'), [whole = '', dec = ''] = digits.split('.');
        return { n: BigInt(whole + dec), e: Number(exp) - dec.length };
    });
    const product = (i, j) => ({ n: parts[i].n * parts[j].n, e: parts[i].e + parts[j].e });
    const x = product(0, 1), y = product(2, 3), e = Math.min(x.e, y.e);
    const diff = x.n * 10n ** BigInt(x.e - e) - y.n * 10n ** BigInt(y.e - e);
    return Number(String(diff) + 'e' + e);
}
// A decimal knee such as 0.1 × 3 belongs on the same tick as a typed 0.3.
// Only accept a shorter decimal when both products agree exactly.
function ratio(a, b, c) {
    const raw = a * b / c;
    for (const digits of [15, 16]) {
        const v = Number(raw.toPrecision(digits));
        if (excess(v, c, a, b) === 0)
            return v;
    }
    return raw;
}
// neg is a magnitude. Its zero setting copies the upper bound, never a 0 V clamp.
export const needsUpper = (p) => !!p.neg && !p.limit;
function bounds(p) {
    const limit = p.limit ?? 0, neg = limit ? (p.neg || limit) : 0;
    return { limit, neg };
}
function corners(p) {
    const { limit, neg } = bounds(p);
    const left = limit ? -ratio(limit, p.rin, p.rf) : null;
    const right = neg ? ratio(neg, p.rin, p.rf) : null;
    return { limit, neg, left, right };
}
/** Static sweep. No current enters either op-amp terminal. In overload KCL
 * still holds at the summing node, while V− = V+ no longer holds. */
export function inverter(p, t) {
    const rin = p.rin, rf = p.rf, end = p.vin, gain = -rf / rin;
    const { limit, neg, left, right } = corners(p);
    // A positive input sweeps down toward −neg. A negative input sweeps up to +limit.
    const bound = end < 0 ? limit : neg, knee = left !== null && end < 0 ? -left : right;
    const target = bound ? excess(Math.abs(end), rf, bound, rin) : -1;
    // A strict overdrive can round the crossing up to the final sample.
    // Separate those two instants by at least one representable playback step.
    const beforeEnd = sweep - 4 * Number.EPSILON;
    const stopAt = target === 0 ? sweep : target > 0 ? Math.min(beforeEnd, ratio(knee, sweep, Math.abs(end))) : null;
    const u = clamp(t, 0, sweep);
    const edge = stopAt !== null && u === stopAt, clipped = stopAt !== null && u > stopAt;
    const vin = edge && u !== sweep ? Math.sign(end) * knee : end * (u / sweep) || 0;
    const linear = (edge ? -Math.sign(vin) * bound : gain * vin) || 0;
    const output = clipped ? -Math.sign(vin) * bound : linear;
    const delta = clipped ? (u === sweep ? target : excess(Math.abs(vin), rf, bound, rin)) : 0;
    const minus = clipped ? Math.sign(vin) * Math.max(0, delta) / (rin + rf) : 0;
    const current = (vin - output) / (rin + rf) || 0;
    return { vin, rin, rf, limit, neg, left, right, gain, knee, stopAt, linear, output, edge, clipped, minus, current };
}
export const ampState = (s, zh) => s.edge ? (zh ? '刚到限值' : 'At limit') : !s.clipped ? (zh ? '线性区' : 'Linear') :
    s.output > 0 ? (zh ? '上限幅' : 'Upper clip') : (zh ? '下限幅' : 'Lower clip');
function describe(p, t, zh) {
    const a = inverter(p, t);
    const vo = fmt(a.output, 5), v = fmt(a.vin, 5), m = fmt(a.minus, 5);
    if (a.edge)
        return zh ? `输出刚到 ${vo} V，反相端仍为零。输入幅度再大一点，就不能再把反相端当虚地。` :
            `The output just reaches ${vo} V. The − node is still at zero. Any more input magnitude breaks the virtual ground.`;
    if (a.clipped)
        return zh ? `线性外推为 ${fmt(a.linear)} V，输出只能到 ${vo} V。用两只电阻的电流相等求得反相端为 ${m} V。` :
            `The linear estimate is ${fmt(a.linear)} V. Clipping holds the output at ${vo} V. Equal resistor currents put the − node at ${m} V.`;
    if (a.vin === 0)
        return zh ? '输入为零，两个电阻都没有电流。反相端电位等于接地的同相端，输出为零。' :
            'Zero input leaves both resistors at zero current. The − input matches the grounded + input. The output is zero.';
    return zh ? `反相端为虚地，电流不流入运放输入脚。两电阻电流相等，输出为 −(${a.rf}/${a.rin}) × (${v}) = ${vo} V。` :
        `No current enters the virtual-ground input. Equal resistor currents give −(${a.rf}/${a.rin}) × (${v}) = ${vo} V.`;
}
function given(p, zh) {
    const pins = zh ? '反相放大，同相端接地。' : 'Inverting stage, + input grounded.';
    const { limit, neg } = bounds(p);
    const interval = limit === neg ? `±${limit} V` : `−${neg} V ${zh ? '至' : 'to'} +${limit} V`;
    const swing = needsUpper(p) ? (zh ? ` 输出下限 −${p.neg} V，缺正限幅。` : ` Lower bound −${p.neg} V. Upper limit missing.`) :
        limit ? (zh ? ` 输出限幅 ${interval}。` : ` Output limited to ${interval}.`) :
            (zh ? ' 理想线性运放。' : ' Ideal linear op-amp.');
    return `${pins}  Vin = ${p.vin} V, Rin = ${p.rin} kΩ, Rf = ${p.rf} kΩ.` + swing;
}
export function invScale(p) {
    const { limit, neg } = bounds(p);
    const span = Math.max(limit, neg) || Math.max(.001, Math.abs(p.vin) * (1 + p.rf / p.rin));
    const max = niceTop(span * 1.2);
    return { min: -max, max, step: max / 200, start: 0 };
}
export const invamp = lab({
    title: ['反相比例放大器', 'Inverting amplifier'],
    cue: /^(?![\s\S]*(?:非\s*反相|non[\s‑–-]*inverting))[\s\S]*(?:反相(?:(?:输入|比例|运算|比例运算)?(?:运放|放大|运算器)|比例(?:运算)?电路)|(?:运放|运算放大器).{0,8}(?:反相接法|反相比例|反相增益)|\binverting (?:amplifier|op[ -]?amp|gain stage)|op[ -]?amp.{0,12}\binverting (?:stage|gain))/i,
    why: ['反相端接近零伏，电流流向哪里？', 'Where does the current go at virtual ground?'],
    controls: [
        { ...domain(ctl('vin', '输入终值', 'Final input', -5, 5, 1, .1, 'V'), -100, 100),
            crossing: p => (p.vin < 0 ? corners(p).left : corners(p).right) ?? 0 },
        domain(ctl('rin', '输入电阻 Rin', 'Input resistor Rin', .1, 40, 10, .5, 'kΩ'), .001, 1000),
        domain(ctl('rf', '反馈电阻 Rf', 'Feedback resistor Rf', .1, 100, 30, .5, 'kΩ'), .001, 1000),
        domain(ctl('limit', '正限幅，0 不限', 'Upper limit, 0 if none', 0, 15, 0, .5, 'V'), 0, 100),
        // The ruler's zero is a setting. Keep the unit in its label so it never reads “0 V”.
        domain(ctl('neg', '负侧幅值 (V)，0 对称', 'Lower magnitude (V), 0 mirrors', 0, 15, 0, .5), 0, 100),
    ],
    constraints: (p, zh) => needsUpper(p) ? [zh ? '请同时给出正限幅，或将负侧幅值调回 0 以取消限幅。' :
            'Set an upper limit too, or reset the lower magnitude to 0 for unlimited swing.'] : [],
    duration: sweep, primary: 'vin', compare: p => ({ ...p, vin: p.vin ? -p.vin : 1 }),
    fields: [['output', '输出电压', 'Output', 'V', 5], ['vin', '输入电压', 'Input', 'V', 5], ['minus', '反相端电位', '− input', 'V', 5],
        ['plus', '同相端电位', '+ input', 'V', 5], ['current', '由输入流向输出', 'Input to output', 'mA', 6],
        ['gain', '线性电压增益', 'Linear gain', '', 5], ['target', '线性外推', 'Linear estimate', 'V', 5],
        ['knee', '临界输入幅度', 'Input knee', 'V', 5], ['region', '工作状态', 'Region']],
    inline: ['output', 'vin', 'minus', 'gain', 'current', 'region'],
    data: (p, t, zh) => {
        const a = inverter(p, t);
        return [a.output, a.vin, a.minus, 0, a.current, a.gain, a.linear, a.knee ?? (zh ? '不设限' : 'No limit'), ampState(a, zh)];
    },
    marks: p => {
        const a = inverter(p, sweep), k = a.stopAt;
        return [stop('start', '输入为零', 'Zero input', 0), stop('linear', '线性段', 'Linear', (k ?? sweep) / 2),
            ...(k !== null && k < sweep ? [stop('knee', '刚到限幅', 'At limit', k)] : []),
            stop('end', a.edge ? '终点 · 临界' : '输入终值', a.edge ? 'End · knee' : 'Final input', sweep)];
    },
    frame: (p, t) => `Vin = ${fmt(inverter(p, t).vin, 5)} V`,
    forecast: { direct: true, at: 'end', label: '输出电压', en: 'Output voltage', unit: 'V', scale: invScale,
        read: (p, t) => inverter(p, t).output, explain: describe },
    given, note: describe, feedback: describe,
    hint: ['横拖工作点改变输入，拖动电阻改变斜率。设好输出限幅，把输入反向，比较两侧拐点。', 'Slide the point to change the input or drag a resistor to change the slope. Set output limits and reverse the input to compare the two knees.'],
    caption: ['横轴为输入电压，红线为限幅段。电流以从输入流向输出为正。', 'Horizontal axis shows input voltage. Red marks clipping. Positive current flows from input to output.'],
    assume: ['同相端接地，开环增益无限大，输入电流为零。只用给定的输出限幅，不从供电推算。负侧填幅值，填 0 时与正侧对称。两项均为 0 时不限幅。静态扫描，不计带宽、共模与驱动电流限制。', 'Grounded + input. Infinite open-loop gain and zero input current. Use stated output limits only, never infer them from supply rails. Enter both magnitudes in V. A zero lower setting mirrors the upper limit. Two zeros mean unlimited swing. Static sweep ignoring bandwidth, common-mode and drive limits.'],
    math: [tex `G=-\frac{R_f}{R_{in}},\quad u_o=G u_i\ (\text{linear})`,
        tex `\frac{u_i-u_-}{R_{in}}=\frac{u_- - u_o}{R_f}`],
    source: 'TI SLAA068B, The Inverting Op Amp, Fig. 2 · KCL with optional upper and lower output clamps',
    still: p => p.vin === 0 ? 'Input remains at zero. Change vin for a sweep.' : undefined,
});
//# sourceMappingURL=signalguide-inv.js.map