import { clamp, lab, pick, stop } from './lab-kit.js';
import { hybridPage, hybridPages } from './bjtguide-hybrid.js';
// 示意图没有器件参数。时间轴只控制读图进度、示意波相位或偏置方向。
export const guideNames = [
    ['共射 · 固定偏置', 'CE · Fixed bias'], ['负载线与静态 Q 点', 'DC load line and Q'],
    ['共射 · 反相与削顶', 'CE · Inversion and clipping'], ['共射 · 小信号等效', 'CE · Small-signal model'],
    ['共集 · 射极跟随', 'CC · Emitter follower'], ['差分对 · 尾电流分配', 'Differential pair'],
    ['共射 · 分压偏置', 'CE · Divider bias'], ['共射 · 独立基极电源', 'CE · Separate base supply'],
    ['共射 · 线性反相', 'CE · Linear inversion'], ['共射 · 上侧截止', 'CE · Cutoff at the top'],
    ['共射 · 下侧饱和', 'CE · Bottom saturation'],
    ...hybridPages.map(page => page.title),
];
export const guideMode = (p) => Math.trunc(clamp(p.mode ?? 0, 0, guideNames.length - 1));
const topics = [
    ['同一电源经 RB 给基极供电，另一路经 RC 接集电极。发射极接地。', 'One supply feeds the base through RB and the collector through RC. The emitter is grounded.'],
    ['发射极接地。保持 VCC 和 RC 不变，改变基极偏置，沿负载线找交点。', 'Grounded emitter. Keep VCC and RC fixed and vary the base bias to locate the operating point.'],
    ['共射电路以集电极为输出。看输入一周内输出怎样受两端的电压余量限制。', 'Take the output at the collector. Compare input and output over one cycle with limited voltage swing.'],
    ['在放大区静态点附近看交流增量。发射极交流接地，基极端口直接给定电压。', 'Study small changes about an active-region bias point. The emitter is at AC ground. Drive the base directly.'],
    ['从基极输入，在射极取输出。集电极接理想电源，对交流信号是公共端。', 'Drive the base and read the emitter. The collector at a fixed supply is the common AC terminal.'],
    ['匹配 NPN 共用理想尾电流源，集电极电阻相等。观察两支路怎么分电流。', 'Matched NPNs share an ideal tail sink and equal collector resistors. Follow the branch currents.'],
    ['上下两只电阻的中点接基极，射极串 RE 到地。考虑基极取走的电流。', 'The divider midpoint feeds the base. RE joins the emitter to ground. Account for base loading.'],
    ['VBB 经 RB 给基极供电，VCC 经 RC 给集电极供电。两路共地。', 'VBB feeds the base through RB. VCC feeds the collector through RC. Both supplies share ground.'],
    ['共射放大区，发射极交流接地。只加小信号，沿同一时刻比较输入和集电极电压。', 'The emitter is at AC ground. Compare the small input and collector voltage at the same instant in the active region.'],
    ['发射极接地，静态集电极电压靠近 VCC。看负向输入把集电极电压推到哪一端。', 'Grounded emitter, collector biased near VCC. Follow the collector voltage as the input swings negative.'],
    ['发射极接地，静态集电极电压靠近饱和端。看正向输入把集电极电压推到哪一端。', 'Grounded emitter, collector biased near saturation. Follow the collector voltage as the input swings positive.'],
    ...hybridPages.map(page => page.given),
];
const rules = [
    'IB = (VCC − VBE) / RB', 'VCE = VCC − IC RC', 'ΔvC = −RC ΔiC', 'ic = gm vπ',
    'vπ = vb − ve', 'IC₁ + IC₂ ≈ IT', 'I₁ = I₂ + IB', 'IB = (VBB − VBE) / RB',
];
const marks = [
    [['偏置支路', 'Bias path'], ['基极电流', 'Base current'], ['集电极', 'Collector'], ['射极回路', 'Emitter path'], ['完整接线', 'Wiring']],
    [['基流小', 'Low bias'], ['提高偏置', 'Raise bias'], ['中间偏置', 'Mid bias'], ['向左上移', 'Up and left'], ['基流大', 'High bias']],
    [['静态线', 'Baseline'], ['输入正峰', 'Input crest'], ['回到偏置', 'Back to bias'], ['输入负谷', 'Input trough'], ['对齐波形', 'Both traces']],
    [['交流地', 'AC ground'], ['输入端', 'Input'], ['受控源', 'Controlled source'], ['交流负载', 'AC load'], ['完整等效', 'Whole circuit']],
    [['静态线', 'Baseline'], ['输入上升', 'Positive peak'], ['增量过零', 'Zero crossing'], ['输入下降', 'Negative peak'], ['同相跟随', 'In phase']],
    [['右管偏强', 'Right stronger'], ['右管分流', 'Right favored'], ['平衡', 'Balanced'], ['左管分流', 'Left favored'], ['左管偏强', 'Left stronger']],
];
// 仅用于原理图的归一化摆幅。输出向上为正，绘制时再翻转到 SVG 坐标。
// 2 两端受限，8 全程放大，9 仅截止，10 仅饱和。判读、游标与曲线共用同一采样。
export const swingLimit = .68;
export function collectorWave(m, f) {
    const input = f === 0 || f === .5 || f === 1 ? 0 : Math.sin(2 * Math.PI * f);
    const high = m === 2 || m === 9, low = m === 2 || m === 10;
    const limit = low && input > swingLimit ? 'sat' : high && input < -swingLimit ? 'cut' : undefined;
    const output = limit === 'sat' ? -swingLimit : limit === 'cut' ? swingLimit : -input;
    return { input, output, high, low, limit };
}
const wavePage = (m) => m >= 8 && m <= 10 ? 2 : m;
function phases(m) {
    const page = hybridPage(m), layout = wavePage(m);
    return page ? page.steps.map(step => step.name) : marks[layout > 5 ? 0 : layout];
}
// 关键帧的名称只用于那个时刻。拖离平衡点、峰顶或过零点后按实际方向读。
function phaseAt(m, f, k, zh) {
    if (f * 4 === k || m === 0 || m === 3 || m > 5)
        return phases(m)[k][zh ? 0 : 1];
    if (m === 1)
        return zh ? '提高基极偏置' : 'Raising the bias';
    if (m === 5)
        return phases(m)[f < .5 ? 1 : 3][zh ? 0 : 1];
    return f < .25 || f > .75 ? (zh ? '输入上升' : 'Rising input') : (zh ? '输入下降' : 'Falling input');
}
export const guideKeys = ['start', 'drive', 'middle', 'reverse', 'end'];
export function guideState(p, t, zh) {
    const m = guideMode(p), raw = clamp(t / 6), lang = zh ? 0 : 1;
    const f = Math.abs(raw * 4 - Math.round(raw * 4)) < 1e-7 ? Math.round(raw * 4) / 4 : raw, k = Math.floor(f * 4);
    const circuit = hybridPage(m), detail = circuit?.steps[k], layout = wavePage(m);
    const title = guideNames[m][lang], phase = phaseAt(layout, f, k, zh), rule = detail?.rule ?? rules[layout];
    const wave = collectorWave(m, f), { input, limit } = wave;
    const side = f < .5 ? -1 : f === .5 ? 0 : 1;
    const effect = detail?.effect[lang] ?? [
        zh ? 'E 接地，VB = VBE' : 'E grounded, VB = VBE',
        side < 0 ? (zh ? 'ICQ 小，VCEQ 大' : 'ICQ low, VCEQ high') : side > 0 ? (zh ? 'ICQ 大，VCEQ 小' : 'ICQ high, VCEQ low') : (zh ? '两线相交处为 Q' : 'Q at the intersection'),
        limit === 'sat' ? (zh ? '饱和，低侧削平' : 'Low side, saturation') :
            limit === 'cut' ? (zh ? '截止，高侧削平' : 'High side, cutoff') : (zh ? '放大区内反相' : 'Inversion in active region'),
        'vo = −gm vπ RC',
        zh ? '射极增量跟随基极' : 'Emitter follows the base',
        side < 0 ? 'IC₁ < IC₂' : side > 0 ? 'IC₁ > IC₂' : 'IC₁ = IC₂',
        zh ? '基极会分走电流' : 'Base loads the divider',
        zh ? '两路共用射极地' : 'Shared emitter ground',
    ][layout];
    return { m, f, k, input, wave, side, title, phase, effect, rule, zh, topic: topics[m][lang], wiring: circuit?.wiring, detail, layout };
}
function note(p, t, zh) {
    const { m, input, wave, side, k, detail } = guideState(p, t, zh);
    if (detail)
        return detail.note[zh ? 0 : 1];
    if (m === 1)
        return zh ? 'RC 和 VCC 固定时，负载线不动。改变 IB 会换一条输出特性曲线，交点 Q 随之移动。纵轴截距是理想外推。' :
            'Fixed RC and VCC set the line. A change in IB selects another output characteristic and moves Q. The vertical intercept is an extrapolation.';
    if (wavePage(m) === 2) {
        if (wave.limit === 'sat')
            return zh ? '基极驱动增强，集电极电流增加，RC 分去更多电压。进入饱和，输出低谷压平。' :
                'Stronger drive increases collector current and the drop across RC. Saturation flattens the low side of the output.';
        if (wave.limit === 'cut')
            return zh ? '基极驱动减小到截止，集电极电流趋近零，RC 不再降压，输出高侧停在 VCC。' :
                'At cutoff collector current approaches zero. RC drops almost no voltage, so the high side stops at VCC.';
        if (m === 8)
            return input > 0 ? (zh ? '基极电压在静态值上方，集电极电流比静态值大。RC 上的压降增大，集电极电压低于静态值。' :
                'With the base above bias, collector current exceeds its quiescent value. The extra drop across RC puts the collector below bias.') :
                input < 0 ? (zh ? '基极电压低于静态值，集电极电流变小。RC 上的压降随之减小，集电极电压高于静态值。' :
                    'Below the base bias, collector current is smaller. The drop across RC shrinks and the collector sits above bias.') :
                    (zh ? '两条虚线分别是各自的静态基准。沿同一条竖线看，输入的正峰正对集电极电压的低谷，负谷正对高峰。' :
                        'Each dashed baseline marks its own bias. Read vertically. The input crest lines up with the collector trough and the input trough with the collector crest.');
        if (m === 9)
            return zh ? '静态集电极电压靠近 VCC。输入负向摆得够大，电流降到近零，只有输出高侧受限。输入正峰对应的低谷仍是圆的。' :
                'The collector is biased near VCC. A sufficiently negative input brings current near zero and clips only the upper swing. The trough remains rounded.';
        if (m === 10)
            return zh ? '静态集电极电压靠近饱和端。输入正向摆得够大，管子饱和，只有输出低侧受限。输入负谷对应的高峰仍是圆的。' :
                'The collector is biased near saturation. A sufficiently positive input saturates the transistor and clips only the bottom. The crest remains rounded.';
        return zh ? '蓝线表示输入增量，绿线表示集电极电压。虚线延长放大区的趋势，橙色标出实际摆幅受限的位置。' :
            'Blue shows the input change and green shows collector voltage. The dashed extension assumes linear gain. Orange marks the swing limits.';
    }
    if (m === 3)
        return k < 2 ? (zh ? '直流电源没有交流增量，等效为交流地。rπ 两端的电压按 B 减 E 取正。' :
            'The DC supply has no incremental voltage, so it becomes AC ground. Measure vπ across rπ from B relative to E.') :
            (zh ? '受控源的参考箭头从 C 到 E。vπ 增加时，从地经 RC 流向 C 的电流增大，C 的电位下降。' :
                'The controlled source points from C to E. Increasing vπ draws more current from AC ground through RC, pulling C down.');
    if (m === 4)
        return zh ? '输入升高会增大射极电流，RE 上的电压跟着上升，抵消部分 vπ 的变化。比较的是交流增量。' :
            'A rising input raises emitter current. The extra drop across RE lifts the emitter and opposes part of the vπ change. The traces show increments.';
    if (m === 5) {
        if (!side)
            return zh ? '两基极同电位时，匹配的两管平分尾电流。保持输入差为零并一起移动基极电位，理想电流分配不变。' :
                'Equal base voltages split the tail current equally. Moving both base voltages together leaves the ideal split unchanged.';
        const stronger = side > 0 ? 'Q₁' : 'Q₂';
        return zh ? `${stronger} 的基极电位更高，分到更多尾电流，集电极电阻压降更大，集电极电位更低。` :
            `${stronger} has the higher base potential and draws more of the tail current. Its larger resistor drop lowers its collector voltage.`;
    }
    if (m === 6)
        return zh ? 'R₁ 的电流在 B 点分流。基流不可忽略时，实际基极电位比空载分压值低。射极电流增大还会抬高 VE。' :
            'Current through R₁ splits at B. Base current lowers the loaded divider voltage. Increasing emitter current also raises VE.';
    return m === 7 ? (zh ? '基极回路用 VBB 列式。改变 VCC 会改变集电极回路的余量，两路电源仍以同一地为参考。' :
        'Use VBB for the base loop. VCC sets the collector headroom. Both voltages are measured from the same ground.') :
        (zh ? 'RB 和 RC 的上端同接 VCC。看直流时输入电容开路，基极电流经过 RB 和发射结回到地。' :
            'Both RB and RC start at VCC. The input capacitor is open for DC. Base current returns to ground through the base-emitter junction.');
}
export const bjtguide = lab({
    title: ['三极管放大电路示意', 'BJT amplifier diagrams'],
    cue: /三极管放大电路示意|共(?:射|发射极).{0,10}(?:接线|接法|偏置|等效图|示意图)|(?:三极管|BJT).{0,12}(?:原理图|接线|固定偏置|分压偏置|定性)|BJT amplifier diagrams?|(?:common.emitter|BJT).{0,12}(?:wiring|bias circuit|schematic)/i,
    why: ['三极管的接法怎样影响输出？', 'How does BJT wiring affect the output?'],
    controls: [pick('mode', '原理图', 'Diagram', guideNames)],
    duration: 6, primary: 'mode', compare: p => ({ ...p, mode: [6, 0, 1, 0, 3, 4, 0, 0, 2, 8, 8, 3, 3, 12][guideMode(p)] }),
    fields: [['view', '原理图', 'Diagram'], ['stage', '正在看', 'Inspect'], ['rule', '关系', 'Relation'], ['effect', '现象', 'Effect']],
    data: (p, t, zh) => { const a = guideState(p, t, zh); return [a.title, a.phase, a.rule, a.effect]; },
    inline: ['view', 'rule', 'effect'],
    marks: p => phases(guideMode(p)).map(([z, e], i) => stop(guideKeys[i], z, e, i * 1.5)),
    frame: (p, t, zh) => guideState(p, t, zh).phase,
    given: (p, zh) => guideState(p, 0, zh).topic,
    hint: ['用标题旁的箭头换图。点电阻追踪回路，点电容看两端。可以拖动 Q 点、波形游标或差分对下方的指针。', 'Use the title arrows to switch. Tap a resistor to trace a loop or a capacitor to check both terminals. Drag Q, a waveform cursor or the differential pointer.'],
    caption: ['原理示意，按标注的方向和极性读图。', 'Qualitative diagram. Follow the indicated directions and polarities.'],
    assume: ['NPN 教学示意。滑动只改变观察位置或示意状态，图形不按数值比例。仅高频图保留 Cπ、Cμ，仅高频带负载图计入 ro。小信号等效图直接驱动 B 口，忽略基区扩展电阻，交流耦合电容视为短路。', 'Qualitative NPN diagrams. The cursor changes the view or illustrated state. Shapes are not to scale. Only the HF models include Cπ and Cμ. Only loaded HF includes ro. For small signals, drive B directly, neglect base spreading resistance and short the coupling capacitors.'],
    note, feedback: note, source: 'UCSD ECE 65 BJT bias · MIT 6.012 Recitations 19–20 and differential amplifiers · UH ECE 3355 · Purdue ECE 255 Lecture 25 Fig. 5 · MIT 6.101 Lecture 4',
});
//# sourceMappingURL=bjtguide-principles.js.map