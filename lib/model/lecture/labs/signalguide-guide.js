import { clamp, lab, pick, stop } from './lab-kit.js';
import { sine } from './signalguide-half.js';
export const principles = [
    ['二极管伏安特性', 'Diode I–V'], ['半波整流', 'Half-wave rectifier'], ['反相比例放大', 'Inverting amplifier'],
    ['负反馈', 'Negative feedback'], ['同相比例放大', 'Non-inverting amplifier'], ['全波桥式整流', 'Bridge rectifier'],
    ['电压跟随器', 'Voltage follower'], ['理想二极管伏安特性', 'Ideal diode I–V'],
];
export const related = [1, 5, 4, 2, 2, 1, 4, 0];
export const guidePhase = (t) => .75 + .75 * clamp(t, 0, 6);
export const guideTime = (phase) => clamp((phase - .75) / .75, 0, 6);
/** The schematic clock points at a lobe, polarity or disturbance. No
 * sample of the illustrative sweep is returned as a measured quantity. */
export function qualitative(mode, t, zh) {
    const at = guidePhase(t), sign = Math.sign(sine(at)), pos = sign > 0, zero = !sign;
    const text = (cn, en) => zh ? cn : en;
    const name = principles[mode][zh ? 0 : 1];
    const neutral = text('过零', 'Zero crossing');
    const side = zero ? neutral : pos ? text('正半周', 'Positive lobe') : text('负半周', 'Negative lobe');
    const state = mode === 0 ? (zero ? text('零偏', 'Unbiased') : pos ? text('正向偏置', 'Forward bias') : text('反向偏置', 'Reverse bias')) :
        mode === 7 ? (zero ? text('原点', 'At origin') : pos ? text('正向导通', 'Forward on') : text('反向截止', 'Reverse off')) :
            mode === 3 ? (zero ? text('无扰动', 'No disturbance') : pos ? text('输出受扰上升', 'Output nudged up') : text('输出受扰下降', 'Output nudged down')) : side;
    const diode = mode === 0 || mode === 1 || mode === 7;
    const on = pos || mode === 5 && sign < 0;
    const pair = mode === 5 ? (zero ? 0 : pos ? 1 : 2) : 0;
    const route = mode === 0 ? zero ? text('无净电流', 'No net current') : pos ? 'A → K' : text('微小反向电流', 'Tiny leakage') :
        mode === 1 ? pos ? 'A → K → R' : text('截止', 'Off') :
            mode === 2 ? zero ? 'uₒ = 0' : pos ? 'Rin → Rf' : 'Rf → Rin' :
                mode === 3 ? zero ? 'Δe = 0' : pos ? 'βuₒ ↑  ·  e ↓' : 'βuₒ ↓  ·  e ↑' :
                    mode === 4 ? zero ? 'uₒ = 0' : pos ? 'Rf → Rg' : 'Rg → Rf' :
                        mode === 6 ? 'uₒ → u−' :
                            mode === 7 ? pos ? 'A → K → R' : text('无电流', 'No current') :
                                pair === 1 ? 'D₁ → R → D₂' : pair === 2 ? 'D₃ → R → D₄' : text('无电流', 'No current');
    const result = mode === 0 ? text('看 A 对 K 的电压', 'Read A relative to K') :
        mode === 1 ? 'uₒ = max(uᵢ, 0)' : mode === 2 ? 'uₒ = −(Rf/Rin)uᵢ' :
            mode === 3 ? 'e = uᵢ − βuₒ' : mode === 4 ? 'uₒ = (1 + Rf/Rg)uᵢ' :
                mode === 6 ? 'uₒ = uᵢ' : mode === 7 ? zero ? 'uD = 0, iD = 0' : pos ? 'uD = 0, iD > 0' : 'uD < 0, iD = 0' : 'uₒ = |uᵢ|';
    return { mode, at, sign, pos, zero, name, state, diode, on, pair, route, result };
}
function note(p, t, zh) {
    const v = qualitative(p.mode, t, zh);
    const text = (cn, en) => zh ? cn : en;
    if (v.mode === 0) {
        if (v.zero)
            return text('阳极和阴极等电位，工作点在原点。', 'Both terminals are at the same potential. The point lies at the origin.');
        return v.pos ? text('横杠是阴极 K。阳极 A 电位更高，正向电流随管电压迅速增加。串联电阻限制电流。', 'The bar marks cathode K. With A above K, forward current rises steeply. The series resistor limits it.') :
            text('把电源反接，阳极电位低于阴极。击穿前只有微小的反向漏电流，图上放大了这段。', 'With A below K, only tiny reverse leakage flows before breakdown. The drawing exaggerates that branch.');
    }
    if (v.mode === 7) {
        if (v.zero)
            return text('两段在原点相接。电源过零，管压降和电流都为零。', 'The branches meet at the origin. Both diode voltage and current are zero.');
        return v.pos ? text('正向驱动时理想管导通。端电压仍为零，电源电压全落在电阻上。沿纵轴读出正向电流。', 'With forward drive, the entire source voltage appears across R. Current rises along the vertical axis at zero diode voltage.') :
            text('反向驱动时理想管开路。电流为零，电阻没有压降，管电压沿横轴向左。', 'Reverse drive opens the ideal diode. With no current the resistor drops no voltage. Move left along the zero-current axis.');
    }
    if (v.mode === 6)
        return text('信号进入同相端。输出用导线直接接回反相端，两个输入端电位相等时，输出就等于输入。反馈线上没有分压电阻。', 'The signal enters +. A wire returns the full output to −. With equal input potentials the output follows the input, without a divider.');
    if (v.mode === 3) {
        if (v.zero)
            return text('输入固定，暂时没有扰动。把输出往上或往下推，追踪回到减号的路径。', 'Hold the input fixed. Nudge the output up or down and trace the return path to the minus sign.');
        return v.pos ? text('输入不变，输出受扰升高。反馈量增大，减去它后误差变小，放大器驱动输出回落。', 'Hold the input fixed. A rise in output increases the amount subtracted. The error falls and the amplifier opposes the rise.') :
            text('输入不变，输出受扰降低。反馈量减小，误差增大，放大器推动输出回升。', 'Hold the input fixed. A drop in output reduces the feedback. The error rises and the amplifier counters the drop.');
    }
    if (v.zero)
        return v.mode === 5 || v.mode === 1 ? text('正弦源过零，负载电流为零。看下一半周有没有闭合的电流通路。', 'At the zero crossing no load current flows. Trace the available path on the next lobe.') :
            text('正弦输入过零，线性输出也同时过零。再往前拖，比较两条波形的正负。', 'Input and linear output cross zero together. Scrub further to compare their signs.');
    if (v.mode === 1)
        return v.pos ? text('上端为正，电流从 A 流到 K，再从上往下通过 R。理想管导通，输出跟随输入。', 'Current goes from A to K and down through R. With an ideal conducting diode, the output follows the source.') :
            text('上端为负，管子反偏截止。负载电流为零，输出贴着零线，不会把负峰翻上来。', 'With a negative input the diode blocks. No load current flows and the output stays on the baseline.');
    if (v.mode === 5)
        return v.pos ? text('左端电位高。电流经 D₁、负载、D₂ 回到右端。注意负载里的方向。', 'The left terminal is higher. Current crosses D₁, the load and D₂ to reach the right terminal. Note the direction through R.') :
            text('右端电位高。改走 D₃、负载、D₄，流过负载的方向仍然向下。', 'The right terminal is higher. D₃ and D₄ take over. Current still flows downward through the load.');
    if (v.mode === 2)
        return v.pos ? text('同相端接地。电流经 Rin 流向虚地点，再经 Rf 流向输出，所以输出为负。', 'The + input is grounded. Current flows through Rin to virtual ground and through Rf to the output. The output must be negative.') :
            text('输入为负，输出为正。电流从输出经 Rf、Rin 流向输入源，运放输入脚不吸电流。', 'A negative input gives a positive output. Current goes from the output through Rf and Rin to the source, bypassing the op-amp input pin.');
    return v.pos ? text('信号直接进入同相端。输出经 Rf、Rg 分压回到反相端。输入为正，输出也为正。', 'The signal enters +. Rf and Rg feed a fraction of the output back to −. Positive input gives positive output.') :
        text('输入变负，反相端也要跟到这个电位。分压支路把负输出反馈回来，波形仍同相。', 'The divider must bring the − input down to match +. The output is negative too, keeping the two signals in phase.');
}
const polarity = (mode, zh, up) => mode === 0 ? (up ? (zh ? '正偏' : 'Forward') : (zh ? '反偏' : 'Reverse')) :
    mode === 7 ? (up ? (zh ? '正向导通' : 'Forward on') : (zh ? '反向截止' : 'Reverse off')) :
        mode === 3 ? (up ? (zh ? '输出上扰' : 'Nudge up') : (zh ? '输出下扰' : 'Nudge down')) :
            up ? (zh ? '正半周' : 'Positive lobe') : (zh ? '负半周' : 'Negative lobe');
export const signalguide = lab({
    title: ['整流与运放原理图', 'Analog schematics'],
    cue: /整流与运放原理图|电压跟随器|voltage follower|ideal diode i[–-]?v|(?:二极管|整流|反相比例|同相比例|运放|负反馈).{0,8}(?:定性示意|原理图|接法示意)|二极管.{0,6}伏安特性|(?:整流|运放|放大器).{0,6}反馈通路|analog schematics|rectifier and op-amp schematics|(?:diode|rectifier|op[ -]?amp).{0,10}(?:schematic|qualitative)|diode i[–-]?v (?:curve|characteristic)/i,
    why: ['换一种接法，同一个输入会得到什么输出？', 'How does the wiring change the output?'],
    controls: [pick('mode', '原理图', 'Schematic', principles)], duration: 6, primary: 'mode', speed: .75,
    compare: p => ({ mode: related[p.mode] }),
    fields: [['route', '通路', 'Path'], ['state', '当前状态', 'State'], ['rule', '读图依据', 'Relationship']],
    data: (p, t, zh) => { const a = qualitative(p.mode, t, zh); return [a.route, a.state, a.result]; },
    marks: p => [stop('start', '起点', 'Start', 0), stop('positive', polarity(p.mode, true, true), polarity(p.mode, false, true), 1),
        stop('zero', p.mode === 3 ? '无扰动' : p.mode === 0 ? '零偏' : p.mode === 7 ? '原点' : '过零', p.mode === 3 ? 'No nudge' : p.mode === 0 ? 'Unbiased' : p.mode === 7 ? 'Origin' : 'Zero', 3),
        stop('negative', polarity(p.mode, true, false), polarity(p.mode, false, false), 5), stop('end', '终点', 'End', 6)],
    frame: (p, t, zh) => qualitative(p.mode, t, zh).state,
    given: (p, zh) => (zh ? '定性示意 · ' : 'Schematic · ') + principles[p.mode][zh ? 0 : 1],
    hint: ['切换接法，再切换正负。沿电流箭头或反馈路径读图，有波形时可以横拖游标。', 'Switch circuits and polarity. Trace current or feedback arrows. Drag the cursor where waveforms are shown.'],
    assume: ['定性示意，不按幅值比例。普通管取击穿前，反向漏电放大。理想管正向零压降，反向零电流。整流用理想管、纯电阻且无滤波。运放在线性区，负反馈稳定，忽略动态与供电限制。', 'Qualitative only. Real diode before breakdown with exaggerated leakage. Ideal diode with zero forward drop and zero reverse current. Ideal rectifiers, resistive loads and no filters. Linear op-amps with stable negative feedback. Dynamics and supply limits omitted.'],
    inline: ['state', 'route', 'rule'],
    note, feedback: note,
    source: 'Auburn ELEC 2210 sec. 4.4 · UW EE 331 lecture 11 · TI SLAA068B Figs. 1–2, SBOA269B Fig. 1 · HMC E84 ch. 4 ideal diode',
});
//# sourceMappingURL=signalguide-guide.js.map