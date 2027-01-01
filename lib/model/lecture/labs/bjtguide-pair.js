import { domain } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
import { therm } from './bjtguide-ac.js';
// 从对称偏置准静态扫到题设 vd。时间表示读图进度，不假定频率、响应延时或输入幅值。
export function currentSplit(it, vd, vt) {
    const u = vd / vt;
    // 直接求小支路，避免在大差分时用两个相近的数相减。小信号的差同样直接用 tanh。
    const s = Math.exp(-Math.abs(u)), major = it / (1 + s), minor = major * s;
    const i1 = vd < 0 ? minor : major, i2 = vd < 0 ? major : minor;
    const delta = it * Math.tanh(u / 2);
    return { i1, i2, delta };
}
export function differential(p, t) {
    const it = p.it ?? 2, vt = p.vt ?? 25, target = p.vd ?? 25;
    const vd = target && t > 0 ? target * clamp(t / 6) : 0;
    const g0 = 1000 * it / (2 * vt);
    return { it, vt, target, vd, g0, ratio: Math.exp(vd / vt), ...currentSplit(it, vd, vt) };
}
function splitName(v, zh) {
    if (!v)
        return zh ? '两集电极等电位' : 'Equal collector voltages';
    return v > 0 ? 'vC₁ < vC₂' : 'vC₁ > vC₂';
}
function note(p, t, zh) {
    const a = differential(p, t);
    if (!a.vd)
        return zh ? `两基极电位相等，匹配管平分尾流，各为 ${fmt(a.i1, 6)} mA。原点处电流差对差分电压的斜率为 ${fmt(a.g0, 5)} mS。` :
            `Equal base voltages split the tail current into ${fmt(a.i1, 6)} mA per branch. The slope of current difference versus input at the origin is ${fmt(a.g0, 5)} mS.`;
    const k = a.vd > 0 ? '₁' : '₂';
    if (Math.abs(a.vd) >= 2 * a.vt)
        return zh ? `Q${k} 分到较多电流。差值的绝对值不能超过尾流，即使曲线趋平，另一支路仍有电流。原点的切线只适合很小的输入差。` :
            `Q${k} draws more current. The magnitude of the difference is bounded by the tail current. The weaker branch still conducts. The tangent is only local.`;
    return zh ? `两管的射极相连，基极较高的 Q${k} 获得较大的发射结电压。它分到更多尾流，RC 的压降增大，集电极电位更低。` :
        `The emitters are tied. Q${k} has a higher base potential and a larger base-emitter voltage. Its higher current increases the drop across RC and lowers its collector voltage.`;
}
export const diffpair = lab({
    title: ['三极管差分对的电流分配', 'BJT differential pair currents'],
    cue: /(?:三极管|双极型?晶体管|BJT|NPN).{0,12}差分(?:对|级|放大)|差分(?:对|级|放大器?).{0,16}(?:尾电流|尾流|基极|集电极|三极管|双极型|BJT)|(?:BJT|bipolar|NPN).{0,15}differential (?:pair|stage|amplifier)|differential pair.{0,18}(?:collector|base|BJT)/i,
    why: ['两管怎样分尾电流？', 'How do the two currents split?'],
    controls: [domain(ctl('it', '尾电流 IT', 'Tail current IT', .01, 5, 2, .05, 'mA'), .01, 20),
        ctl('vd', '差分输入终值 vd', 'Final input vd', -200, 200, 25, 5, 'mV'), therm],
    duration: 6, primary: 'vd', compare: p => ({ ...p, vd: p.vd ? -p.vd : 25 }),
    fields: [['delta', '电流差 IC₁−IC₂', 'Difference IC₁−IC₂', 'mA', 8],
        ['i1', '左管 IC₁', 'Left IC₁', 'mA', 8], ['i2', '右管 IC₂', 'Right IC₂', 'mA', 8],
        ['input', '当前差分输入 vd', 'Present input vd', 'mV', 6], ['polarity', '集电极电位', 'Collector potentials'],
        ['slope', '原点斜率', 'Slope at zero', 'mS', 6], ['ratio', '电流比 IC₁ / IC₂', 'Ratio IC₁ / IC₂', '', 6]],
    data: (p, t, zh) => { const a = differential(p, t); return [a.delta, a.i1, a.i2, a.vd, splitName(a.vd, zh), a.g0, a.ratio]; },
    inline: ['delta', 'i1', 'i2', 'input', 'polarity'],
    marks: () => [stop('start', '等电位', 'Equal bases', 0), stop('half', '输入到一半', 'Half input', 3), stop('end', '给定输入', 'Given input', 6)],
    frame: (p, t, zh) => t >= 6 ? (zh ? '给定输入' : 'Given input') : `vd = ${fmt(differential(p, t).vd, 6)} mV`,
    forecast: { at: 'end', direct: true, label: '集电极电流差 IC₁−IC₂', en: 'Collector difference IC₁−IC₂', unit: 'mA', digits: 8,
        scale: p => ({ min: -p.it, max: p.it, step: 10 ** Math.floor(Math.log10(p.it)) / 1000, start: 0 }),
        read: (p, t) => differential(p, t).delta, explain: note },
    given: (p, zh) => (zh ? '匹配 NPN 在放大区，忽略基流和 Early 效应，RC 相等。求 IC₁−IC₂。' :
        'Matched active NPNs, equal RC. Ignore base currents and Early effect. Find IC₁−IC₂. ') +
        `IT = ${p.it} mA, VT = ${p.vt} mV, vd = vB₁−vB₂ = ${p.vd} mV.`,
    hint: ['横拖曲线上的点改变输入电压差。竖拖尾电流源，观察两支路和曲线一起变化。', 'Drag the point sideways to set the input difference. Drag the tail sink vertically and compare both branch currents with the curve.'],
    caption: ['vd = vB₁ − vB₂。绿线是两管电流之差，橙色虚线为原点切线。', 'vd = vB₁ − vB₂. Green shows the collector current difference. The orange dashed line is the tangent at zero.'],
    assume: ['匹配 NPN，正向放大区，理想恒流尾源，同值集电极电阻。忽略基流与 Early 效应，默认电源余量充足。准静态变化，只比较集电极电压高低。', 'Matched forward-active NPNs, equal collector resistors, ideal tail sink and sufficient headroom. Neglect base currents and Early effect. Quasi-static sweep. Only collector voltage ordering is modeled.'],
    math: [tex `I_{C1}+I_{C2}=I_T,\quad\frac{I_{C1}}{I_{C2}}=e^{v_d/V_T}`,
        tex `\Delta I=I_T\tanh\!\left(\frac{v_d}{2V_T}\right),\quad \Delta v_C=-R_C\Delta I`],
    note, feedback: note,
    source: 'MIT 6.012 Fall 2009 · Lecture 19 · differential stages. UC Berkeley EE 142 · Example 4, BJT current steering',
});
//# sourceMappingURL=bjtguide-pair.js.map