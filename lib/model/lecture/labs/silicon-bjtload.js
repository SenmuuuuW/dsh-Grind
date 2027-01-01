import { domain } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
import { niceTop } from '../physics/controls.js';
// 共射极直流分段模型。IB 用 μA，IC 与 IE 用 mA，RC 用 kΩ。
export const vSat = .2;
export function npn(p, t) {
    const rc = p.rc, vcc = p.vcc, beta = p.beta, base = p.ib * clamp(t / 6);
    const cap = (vcc - vSat) / rc, knee = cap * 1000 / beta;
    // 讲稿的边界时刻和十进制题设可能经两条算式抵达同一点。
    const ib = Math.abs(base - knee) <= 8 * Number.EPSILON * knee ? knee : base;
    const demand = ib === knee ? cap : beta * ib / 1000;
    const region = !ib ? 'off' : ib < knee ? 'active' : ib === knee ? 'edge' : 'sat';
    const ic = Math.min(cap, demand), vce = ib >= knee ? vSat : vcc - ic * rc;
    return { ib, rc, vcc, beta, cap, knee, demand, region, ic, vce, ie: ic + ib / 1000,
        drop: ic * rc, forced: ib ? 1000 * ic / ib : null };
}
export function yLimit(p) {
    const a = npn(p, 6);
    return niceTop(1.06 * Math.max(a.demand, a.vcc / a.rc));
}
export function npnName(region, zh) {
    return region === 'off' ? (zh ? '截止' : 'Cutoff') : region === 'active' ? (zh ? '放大区' : 'Active') :
        region === 'edge' ? (zh ? '刚到饱和边界' : 'At saturation') : (zh ? '饱和区' : 'Saturation');
}
function note(p, t, zh) {
    const a = npn(p, t);
    if (!a.ib)
        return zh ? '基极没有驱动，集电极支路没有电流。电阻不分压，集电极电压等于电源电压。' :
            'With no base drive, collector current is zero. The resistor drops no voltage and the collector is at the supply voltage.';
    if (a.region === 'active')
        return zh ? `电阻压降为 ${fmt(a.drop)} V，管子两端还剩 ${fmt(a.vce)} V。此时可以用 βIB 求集电极电流。` :
            `The resistor takes ${fmt(a.drop)} V, leaving ${fmt(a.vce)} V across the transistor. Here βIB predicts collector current.`;
    if (a.region === 'edge')
        return zh ? '放大公式正好碰到负载上限。此时 VCE 达到模型设定的最低值 0.2 V。' :
            'The active-region estimate just reaches the load limit. VCE reaches the 0.2 V floor assumed in this model.';
    return zh ? `若仍用 βIB，就需要电阻分去 ${fmt(a.demand * a.rc)} V。它最多只能分去 ${fmt(a.vcc - vSat)} V，所以再加基极电流也推不高 IC。` :
        `Using βIB would require ${fmt(a.demand * a.rc)} V across the resistor. Only ${fmt(a.vcc - vSat)} V is available, so more base drive cannot raise IC.`;
}
export const bjtload = lab({
    title: ['NPN 三极管与直流负载线', 'NPN transistor and DC load line'],
    cue: /^(?:BJT|NPN|(?:NPN\s*|双极(?:结|型)?|共射极)?三极管|(?:NPN\s*|双极(?:结|型)?)晶体管|NPN transistor|bipolar junction transistor)$|(?:三极管|双极(?:型|结)?晶体管|共射(?:极)?|NPN|BJT).{0,25}(?:负载线|工作点|工作区|工作原理|截止|放大|饱和|基极|集电极|增益|开关|load.line|gain|saturat|cutoff|base.current|operating.point|switch)|(?:基极|集电极)电流|(?:load.line|saturat\w*|bias\w*|common.emitter).{0,14}(?:NPN|BJT|transistor)|(?:base|collector) current|transistor.{0,20}(?:load.line|saturat|operating.point)/i,
    why: ['增大基极电流，总能让集电极电流更大吗？', 'Does more base drive always raise collector current?'],
    controls: [ctl('ib', '基极电流终值 IB', 'Final base current IB', 0, 100, 80, 1, 'μA'),
        domain(ctl('rc', '集电极电阻 RC', 'Collector resistor RC', .5, 3, 1, .05, 'kΩ'), .5, 10),
        domain(ctl('vcc', '电源 VCC', 'Supply VCC', 3, 9, 5, .1, 'V'), 3, 24), ctl('beta', '放大区 β', 'Active gain β', 20, 200, 100, 2)],
    primary: 'ib', duration: 6, compare: ['rc', 2, 1],
    fields: [['ic', '集电极电流 IC', 'Collector current IC', 'mA', 5], ['vce', '管压降 VCE', 'VCE', 'V', 5],
        ['region', '工作区', 'Region'], ['ib', '基极电流 IB', 'Base current IB', 'μA', 4],
        ['demand', '放大区估算 βIB', 'Active estimate βIB', 'mA', 5], ['cap', '负载电流上限', 'Load limit', 'mA', 5],
        ['drop', '电阻压降', 'Resistor drop', 'V', 5], ['knee', '临界基极电流', 'Base current at the limit', 'μA', 5],
        ['ie', '发射极电流 IE', 'Emitter current IE', 'mA', 5], ['forced', '实际电流比 IC/IB', 'Actual ratio IC/IB', '', 4]],
    inline: ['ic', 'vce', 'region', 'ib', 'demand', 'cap'],
    data: (p, t, zh) => {
        const a = npn(p, t);
        return [a.ic, a.vce, npnName(a.region, zh), a.ib, a.demand, a.cap, a.drop, a.knee, a.ie, a.forced ?? (zh ? 'IB 为零' : 'Zero IB')];
    },
    marks: (p, end) => {
        const a = npn(p, end), at = (ib) => end * ib / a.ib;
        return [stop('start', '截止', 'Cutoff', 0),
            ...(a.ib ? [stop('active', '放大区', 'Active', at(Math.min(a.knee, a.ib) / 2))] : []),
            ...(a.ib > a.knee ? [stop('edge', '饱和边界', 'Saturation edge', at(a.knee))] : []),
            stop('end', '终点', 'End', end)];
    },
    frame: (p, t) => `IB = ${fmt(npn(p, t).ib)} μA`,
    forecast: { direct: true, at: 'end', label: '集电极电流 IC', en: 'Collector current IC', unit: 'mA', digits: 4,
        scale: p => ({ min: 0, max: yLimit(p), step: .01, start: 0 }), read: (p, t) => npn(p, t).ic, explain: note },
    given: (p, zh) => (zh ? 'NPN 发射极接地，集电极经 RC 接电源。' : 'NPN with grounded emitter and collector fed through RC. ') +
        `VCC = ${p.vcc} V, RC = ${p.rc} kΩ, β = ${p.beta}, IB = ${p.ib} μA, VCE(sat) = 0.2 V.`,
    hint: ['横拖基极电流点或电阻上的箭头，点 β 换放大倍数。', 'Drag the base marker or the resistor arrow sideways. Tap β to change gain.'],
    caption: ['橙线为 βIB，青线为负载线，蓝点为工作点。剖面箭头表示电流方向。模型取饱和压降 0.2 V。', 'Orange shows the active estimate βIB. Teal is the load line. Blue marks the operating point. Arrows show conventional current. Saturation floor assumed at 0.2 V.'],
    assume: ['直流分段近似，发射极接地，理想基极电流驱动，放大区 β 恒定，饱和时 VCE 固定为 0.2 V。忽略漏电、厄利效应和开关延迟。剖面不按比例。', 'Piecewise DC model with grounded emitter, ideal base drive, constant active β and fixed 0.2 V saturated VCE. Ignore leakage, Early effect and switching delays. Section not to scale.'],
    math: [tex `V_{CE}=V_{CC}-I_C R_C`, tex `I_{\rm lim}=\frac{V_{CC}-V_{CE(\rm sat)}}{R_C}`,
        tex `I_C=\min(\beta I_B, I_{\rm lim}),\quad I_E=I_C+I_B`],
    note, feedback: note,
    still: p => !p.ib ? 'Base current stays at zero. Raise its final value to sweep.' : undefined,
    source: 'MIT 6.012 Lecture 7 · HMC E84 ch. 4, DC operating point · UCSD Physics 124 Lecture 5, switching',
});
//# sourceMappingURL=silicon-bjtload.js.map