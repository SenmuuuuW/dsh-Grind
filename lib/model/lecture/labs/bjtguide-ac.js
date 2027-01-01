import { domain, niceTop, rulerFor } from '../physics/controls.js';
import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// mA / mV = S。先换成 mS，后面与 kΩ 直接相乘。这里的负载已经计入外接并联电阻。
export function acState(p, follower) {
    const ic = p.ic ?? 1, beta = p.beta ?? 100, vt = p.vt ?? 25, load = (follower ? p.re : p.rc) ?? 2;
    const gm = 1000 * ic / vt, rpi = beta / gm, reflected = follower ? (beta + 1) * load : 0, rin = rpi + reflected;
    const gain = follower ? reflected / rin : -gm * load;
    return { ic, beta, vt, load, gm, rpi, reflected, rin, gain };
}
export const therm = ctl('vt', '热电压 VT', 'Thermal voltage VT', 15, 40, 25, .5, 'mV');
const bias = domain(ctl('ic', '静态 IC', 'Bias IC', .01, 2, 1, .05, 'mA'), .01, 10);
const beta = ctl('beta', '电流增益 β', 'Current gain β', 20, 500, 100, 5);
const loadCE = domain(ctl('rc', '交流负载 RC', 'AC load RC', .05, 5, 2, .05, 'kΩ'), .05, 100);
const loadCC = domain(ctl('re', '交流负载 RE', 'AC load RE', .05, 5, 2, .05, 'kΩ'), .05, 100);
export const biasAxis = (p) => rulerFor(bias, p.ic ?? 1);
// 预测时保留正负两半。只用电流尺的上端和题设负载、热电压估计共射量程。
export function gainLimit(p, follower, icMax = biasAxis(p).max) {
    return follower ? 1 : niceTop(1000 * icMax * (p.rc ?? 2) / (p.vt ?? 25));
}
function gainScale(p, follower) {
    const bound = gainLimit(p, follower);
    return { min: -bound, max: bound, step: follower ? .001 : 10 ** Math.floor(Math.log10(bound)) / 200, start: 0 };
}
const path = [['交流地', 'AC ground'], ['输入端', 'Base port'], ['受控电流', 'Controlled current'], ['负载电压', 'Load voltage'], ['电压增益', 'Voltage gain']];
export const acStep = (t) => Math.floor(clamp(t / 6) * 4);
const marks = () => path.map(([z, e], i) => stop(['start', 'input', 'source', 'load', 'end'][i], z, e, i * 1.5));
const frame = (_, t, zh) => path[acStep(t)][zh ? 0 : 1];
const baseFields = [
    ['gain', '电压增益', 'Voltage gain', 'V/V', 6], ['gm', '跨导 gm', 'Transconductance gm', 'mS', 6],
    ['rpi', '基射电阻 rπ', 'Base-emitter rπ', 'kΩ', 6], ['rin', '基极输入电阻', 'Base input resistance', 'kΩ', 6],
];
function data(p, follower) {
    const a = acState(p, follower);
    return [a.gain, a.gm, a.rpi, a.rin, ...(follower ? [a.reflected] : [])];
}
function given(p, zh, follower) {
    const a = acState(p, follower), r = follower ? 'RE' : 'RC';
    const lead = follower ? (zh ? '共集，C 交流接地。求 ve/vb。' : 'Common collector, C at AC ground. Find ve/vb. ') :
        (zh ? '共射，E 交流接地。求 vo/vb。' : 'Common emitter, E at AC ground. Find vo/vb. ');
    return lead + (zh ? '放大区 NPN 低频小信号，忽略 ro。' : 'Active NPN at low frequency. Neglect ro. ') +
        `IC = ${a.ic} mA, β = ${a.beta}, VT = ${a.vt} mV, ${r} = ${a.load} kΩ` + (zh ? '（交流等效）。' : ' (effective AC load).');
}
function reason(p, zh, follower) {
    const a = acState(p, follower);
    if (follower)
        return zh ? `从基极看，RE 折算为 ${fmt(a.reflected, 5)} kΩ，与 rπ 串联。射极取的是折算电阻上的分压，所以同相且增益小于 1。` :
            `From the base, RE appears as ${fmt(a.reflected, 5)} kΩ in series with rπ. The emitter takes the fraction across this reflected resistance, so the gain is positive and below one.`;
    return zh ? `发射极交流接地，vπ 等于 vb。跨导为 ${fmt(a.gm, 5)} mS。基极电压升高会增大集电极电流，RC 的压降增大，输出电压降低。` :
        `With the emitter at AC ground, vπ equals vb. The transconductance is ${fmt(a.gm, 5)} mS. A rising base voltage increases collector current and the drop across RC, lowering the output.`;
}
function explain(follower) {
    return (p, t, zh) => {
        const a = acState(p, follower), k = acStep(t);
        if (!k)
            return follower ? (zh ? '理想电源的交流增量为零。集电极接交流地，输出取射极相对地的增量。' :
                'An ideal supply has zero incremental voltage. The collector is at AC ground and the emitter is the output.') :
                (zh ? '直流电源在交流图中接地。发射极也接地，所以集电极电阻和受控源并联。' :
                    'The DC supply becomes AC ground. With the emitter grounded too, RC is parallel to the controlled source.');
        if (k === 1)
            return zh ? `rπ 接在 B、E 之间，等于 β 除以 gm。这里是 ${fmt(a.rpi, 5)} kΩ。` +
                (follower ? '射极电位也会动，所以 vπ 要用 vb 减 ve。' : 'E 为交流地，基极看到的输入电阻就是 rπ。') :
                `Between B and E, rπ is β/gm, here ${fmt(a.rpi, 5)} kΩ. ` +
                    (follower ? 'The emitter moves, so vπ is vb minus ve.' : 'The grounded emitter makes rπ the base input resistance.');
        if (k === 2)
            return zh ? `gm = IC / VT = ${fmt(a.gm, 5)} mS。受控电流以 C 到 E 为正。` +
                (follower ? '射极电流还要加上基极电流。' : '该电流从交流地经 RC 流向 C。') :
                `gm = IC / VT = ${fmt(a.gm, 5)} mS. Positive controlled current flows from C to E. ` +
                    (follower ? 'Emitter current includes base current too.' : 'The current is drawn from AC ground through RC.');
        return reason(p, zh, follower);
    };
}
const relations = tex `g_m=\frac{I_C}{V_T},\qquad r_\pi=\frac{\beta}{g_m}`;
const shared = {
    duration: 6, marks, frame,
    hint: ['横拖曲线上的点改变静态 IC，竖拖电阻改变交流负载。', 'Drag the point horizontally for bias IC or drag the resistor vertically for the AC load.'],
    caption: ['横轴是静态集电极电流。每一点都是一个放大区偏置下的低频增益。', 'The horizontal axis is DC collector current. Each point gives low-frequency gain at an active bias point.'],
    assume: ['NPN 保持正向放大，低频小信号，β 恒定。忽略 ro 和结电容。直接给基极电压，负载已合并并联电阻，输入电阻不含偏置网络。', 'Forward-active NPN at low frequency with constant β. Neglect ro and junction capacitances. Drive the base directly. The effective load includes any parallel load. Input resistance excludes bias resistors.'],
};
export const ceequiv = lab({
    ...shared,
    title: ['共射小信号增益', 'Common-emitter small-signal gain'],
    cue: /共(?:射|发射极).{0,16}(?:小信号|微变|低频增益|跨导|混合\s*π)|(?:共射|三极管|BJT).{0,12}(?:rπ|g_?m).{0,8}(?:增益|跨导)|common[ -]emitter.{0,18}(?:small.signal|hybrid.?pi|transconductance)|\bCE small.signal gain/i,
    why: ['共射电路把输入变化传给集电极多少？', 'How much of a base voltage change reaches the collector?'],
    controls: [bias, beta, therm, loadCE], primary: 'ic', compare: ['rc', 1, 2],
    fields: baseFields, data: p => data(p, false), inline: ['gain', 'gm', 'rpi', 'rin'],
    forecast: { direct: true, at: 'end', unit: 'V/V', label: '电压增益 vo/vb', en: 'Voltage gain vo/vb', digits: 6,
        scale: p => gainScale(p, false), read: p => acState(p, false).gain, explain: (p, _, zh) => reason(p, zh, false) },
    given: (p, zh) => given(p, zh, false), note: explain(false), feedback: explain(false),
    math: [relations, tex `v_\pi=v_b,\quad A_v=\frac{v_o}{v_b}=-g_m R_C`],
    source: 'MIT 6.012 Spring 2009 · Recitation 19 · common emitter, hybrid π model',
});
export const emfollower = lab({
    ...shared,
    title: ['共集射极跟随器', 'Common-collector emitter follower'],
    cue: /共(?:集|集电极)(?:电路|小信号|放大|射极跟随|接法)|(?:射极|发射极)跟随(?:器|电路)?|射随器|emitter[ -]follower|common[ -]collector.{0,12}(?:gain|circuit|impedance|amplifier)/i,
    why: ['射极能跟上基极的多少变化？', 'How closely does the emitter follow the base?'],
    controls: [bias, beta, therm, loadCC], primary: 'ic', compare: ['re', .1, 2],
    fields: [...baseFields, ['reflected', '折算负载', 'Reflected load', 'kΩ', 6]], data: p => data(p, true), inline: ['gain', 'gm', 'rpi', 'rin'],
    forecast: { direct: true, at: 'end', unit: 'V/V', label: '电压增益 ve/vb', en: 'Voltage gain ve/vb', digits: 6,
        scale: p => gainScale(p, true), read: p => acState(p, true).gain, explain: (p, _, zh) => reason(p, zh, true) },
    given: (p, zh) => given(p, zh, true), note: explain(true), feedback: explain(true),
    math: [relations, tex `R_{in}=r_\pi+(\beta+1)R_E,\quad A_v=\frac{v_e}{v_b}=\frac{(\beta+1)R_E}{R_{in}}`],
    source: 'MIT 6.012 Spring 2009 · Recitation 20 · common collector, finite current gain',
});
//# sourceMappingURL=bjtguide-ac.js.map