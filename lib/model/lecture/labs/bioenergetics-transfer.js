/** 反应进度只用来分开读图。自由能可相加，沿途的图标不表示反应机理或能垒。 */
import { decimalSum } from './digital-float.js';
import { clamp, ctl, lab, pick, stop, tex, trend } from './lab-kit.js';
const units = 'kJ/mol';
// 输入按题面的十进制解释。即使比拖尺的一格还小，也不能把差异抹成平衡。
export function signed(x) {
    const abs = Math.abs(x);
    return (x > 0 ? '+' : x < 0 ? '−' : '') + (abs > 0 && abs < 1e-5 ? abs.toExponential() : String(abs));
}
export function coupling(p, time) {
    const cost = p.cost, hydrolysis = p.hydrolysis, linked = p.linked === 1;
    const t = clamp(time, 0, 6);
    const net = linked ? Number(decimalSum(cost, hydrolysis)) : cost;
    const glucose = cost === 13.8 && hydrolysis === -30.5;
    return { cost, hydrolysis, linked, net, glucose, t, done: t >= 5, slope: Math.sign(net) };
}
export function direction(value, zh) {
    return value === 0 ? (zh ? '平衡，无净驱动力' : 'Equilibrium · no net drive')
        : value < 0 ? (zh ? '正向有利' : 'Forward favored') : (zh ? '逆向有利' : 'Reverse favored');
}
function explainChange(p, _, zh) {
    const a = coupling(p, 6);
    const both = signed(a.cost) + ' + (' + signed(a.hydrolysis) + ') = ' + signed(a.net) + ' ' + units;
    return a.linked
        ? (zh ? '两个反应按一比一偶联。' : 'The two reactions are coupled one to one. ') + both + (zh ? '。' : '. ') + direction(a.net, zh) + (zh ? '。' : '.')
        : zh ? '两反应各自进行，目标反应仍为 ' + signed(a.cost) + ' kJ/mol。' : 'The target reaction is separate. Its change stays at ' + signed(a.cost) + ' kJ/mol.';
}
export const atpcoupling = lab({
    cue: /ATP\s*(?:的?\s*水解|偶联|耦联|耦合|与.{0,6}自由能|驱动)|(?:反应|能量|自由能)(?:偶联|耦联)|葡萄糖的?磷酸化|(?:ATP|energetic|energy|reaction)[ -]coupl(?:ing|ed)|ATP hydrolysis|phosphorylation of glucose|glucose phosphorylation|coupl(?:e|ed|ing).{0,22}\bATP\b/i,
    title: ['ATP 偶联与反应自由能', 'ATP coupling and free energy'],
    why: ['单独不利的磷酸化，怎样借 ATP 改变方向？', 'How can ATP favor an uphill phosphorylation?'],
    controls: [
        { ...ctl('cost', '目标反应 ΔG', 'Target ΔG', 0, 80, 13.8, .1, units), crossing: p => -p.hydrolysis },
        { ...ctl('hydrolysis', 'ATP 水解 ΔG', 'Hydrolysis ΔG', -80, 0, -30.5, .1, units), crossing: p => -p.cost },
        pick('linked', '反应关系', 'Reactions', [['各自进行', 'Separate'], ['一比一偶联', 'Coupled 1∶1']], 1),
    ],
    inline: ['cost', 'hydrolysis', 'net', 'direction'],
    primary: 'cost', compare: ['linked', 1, 0], duration: 6, pairHeight: 304,
    fields: [['net', '所考察反应 ΔG', 'Resulting ΔG', units, 15], ['cost', '磷酸化本身', 'Phosphorylation alone', units, 15],
        ['hydrolysis', 'ATP 水解', 'ATP hydrolysis', units, 15], ['direction', '有利方向', 'Favored direction']],
    data(p, t, zh) {
        const a = coupling(p, t);
        return [a.done ? a.net : '—', a.cost, a.hydrolysis, a.done ? direction(a.net, zh) : '—'];
    },
    marks: (_, end) => [stop('target', '磷酸化', 'Target', 1), stop('donor', '水解', 'Hydrolysis', 2.5),
        stop('align', '对齐', 'Align', 4), stop('net', '判方向', 'Direction', end)],
    frame(p, t, zh) {
        return t < 1.5 ? (zh ? '先看磷酸化' : 'Phosphorylation') : t < 3 ? (zh ? '再看 ATP 水解' : 'ATP hydrolysis')
            : t < 5 ? (p.linked ? zh ? '首尾相接' : 'Add end to end' : zh ? '分开比较' : 'Separate reactions') : (zh ? '比较起点和终点' : 'Compare endpoints');
    },
    given(p, zh) {
        const a = coupling(p, 0);
        return (zh ? '磷酸化 ' : 'Phosphorylation ') + signed(a.cost) + ' ' + units + (zh ? '，ATP 水解 ' : ', ATP hydrolysis ') + signed(a.hydrolysis) + ' ' + units +
            (a.linked ? zh ? '，一比一偶联。' : ', coupled one to one.' : zh ? '，各自进行。' : ', separate reactions.');
    },
    hint: ['拖磷酸化箭头上的圆点。让两支箭头等长，合起来还剩多长？', 'Drag the tip of the phosphorylation arrow. What remains when the arrows are equally long?'],
    note: (p, t, zh) => t < 5 ? zh ? '箭头表示两端的自由能差。向右为正，向左为负。' : 'Each arrow is a free-energy difference. Right is positive, left negative.' : explainChange(p, t, zh),
    feedback: (p, t, zh) => t >= 5 ? explainChange(p, t, zh) : zh ? '先看箭头方向，再决定能不能首尾相接。' : 'Check the arrows and whether the reactions are coupled.',
    caption: ['按每摩尔反应计 · 箭头不表示速率或能垒', 'Per mole of reaction · arrows show neither rate nor barrier'],
    math: [tex `\Delta G_{\rm coupled}=\Delta G_{\rm target}+\Delta G_{\rm hyd}`],
    assume: ['两项取同一条件。葡萄糖例为生化标准态 ΔG°′，改数后用假设底物 X。偶联时 ATP 直接转移磷酸基，水解式只用于加和。断键耗能，净变化取决于整个反应。分开时只判断目标反应。',
        'Both values refer to the same conditions. Glucose uses biochemical standard values. Edited values describe a hypothetical substrate X. Coupling transfers a phosphoryl group directly. Hydrolysis is a bookkeeping term. Breaking a bond costs energy. For separate reactions judge the target alone.'],
    source: 'MIT 7.05 · Lecture 20 · Lehninger Fig. 13-5 · OpenStax Biology 2e 6.4',
    forecast: {
        at: 'net', direct: true, label: '目标路径的 ΔG', en: 'ΔG for the target pathway', unit: units,
        scale: () => ({ min: -80, max: 80, step: .1, start: 0 }),
        read: p => coupling(p, 6).net, explain: explainChange,
    },
});
const names = [
    ['葡萄糖', 'Glucose'], ['葡萄糖 6-磷酸', 'Glucose 6-phosphate'], ['果糖 1,6-二磷酸', 'Fructose 1,6-bisphosphate'],
    ['两条三碳支路', 'Two triose branches'], ['1,3-二磷酸甘油酸', '1,3-Bisphosphoglycerate'],
    ['3-磷酸甘油酸', '3-Phosphoglycerate'], ['丙酮酸', 'Pyruvate'],
];
/** 次序 1、3、4–5、6、7、10。两个三碳中间体在第 5 步后都以 GAP 继续。 */
export function glycolysisAt(p, time) {
    const t = clamp(time, 0, 6), stage = Math.floor(t), n = p.glucose;
    const used = n * Math.min(stage, 2);
    const branches = n * (stage >= 3 ? 2 : 1);
    const nadh = stage >= 4 ? 2 * n : 0;
    const made = Math.max(stage - 4, 0) * 2 * n;
    return { t, stage, n, branches, used, nadh, made, net: made - used, pyruvate: stage >= 6 ? 2 * n : 0,
        carbons: 6 * n, phosphate: used + nadh - made, label: names[stage] };
}
function balance(p, t, zh) {
    const a = glycolysisAt(p, t);
    const math = a.made + ' − ' + a.used + ' = ' + a.net;
    if (a.stage < 2)
        return zh ? '每消耗一个 ATP，糖上多一个磷酸基。' : 'Each ATP spent adds a phosphoryl group to the sugar.';
    if (a.stage < 4)
        return zh ? '碳数仍是 ' + a.carbons + '。两种三碳糖最终都转为甘油醛 3-磷酸。'
            : 'All ' + a.carbons + ' carbons remain. Both trioses continue as glyceraldehyde 3-phosphate.';
    if (a.stage === 4)
        return zh ? '每条支路用无机磷酸并生成一个 NADH。这一步不消耗 ATP。'
            : 'Each branch uses inorganic phosphate and generates one NADH. No ATP is spent here.';
    return (zh ? '新生成减去先投入，净 ATP 为 ' : 'ATP made minus ATP spent gives ') + math + (zh ? '。' : '.');
}
export const glycolysis = lab({
    cue: /糖酵解|糖解途径|葡萄糖.{0,12}丙酮酸|glycoly(?:sis|tic)|glucose.{0,20}pyruvate/i,
    title: ['糖酵解的碳与 ATP 收支', 'Glycolysis · carbons and ATP'],
    why: ['糖酵解后半段生成的 ATP，为什么不能全部算成净收益？', 'Why does glycolysis make more ATP than it nets?'],
    controls: [ctl('glucose', '葡萄糖分子数', 'Glucose molecules', 1, 3, 1, 1, '', true)],
    inline: ['spent', 'made', 'net', 'nadh'],
    compare: ['glucose', 1, 2], duration: 6, speed: .8, pairHeight: 298,
    fields: [['net', '净得 ATP', 'Net ATP', '', 0], ['spent', '投入 ATP', 'ATP spent', '', 0], ['made', '生成 ATP', 'ATP made', '', 0],
        ['nadh', '生成 NADH', 'NADH made', '', 0], ['pyruvate', '丙酮酸', 'Pyruvate', '', 0], ['carbons', '糖和产物中的碳', 'Carbon count', '', 0]],
    data(p, t) { const a = glycolysisAt(p, t); return [a.net, a.used, a.made, a.nadh, a.pyruvate, a.carbons]; },
    marks: (_, end) => [stop('invest', '投入', 'Invest', 2), stop('split', '分两路', 'Split', 3), stop('oxidize', '氧化', 'Oxidize', 4),
        stop('first', '首次产 ATP', 'First ATP', 5), stop('finish', '丙酮酸', 'Pyruvate', end)],
    frame: (p, t, zh) => glycolysisAt(p, t).label[zh ? 0 : 1],
    given: (p, zh) => zh ? p.glucose + ' 个葡萄糖，经完整糖酵解到丙酮酸。' : 'Complete glycolysis of ' + p.glucose + ' glucose molecule' + (p.glucose === 1 ? '' : 's') + ' to pyruvate.',
    hint: ['拖顶部圆点改变葡萄糖数。停在首次产 ATP 时，收回了多少？', 'Drag the top dot to change the glucose count. How much has been recovered at the first ATP step?'],
    feedback: balance, note: balance,
    caption: ['圆点表示碳 · P 表示磷酸基 · 只计糖酵解', 'Dots represent carbons · P marks phosphate · glycolysis only'],
    math: [tex `N_{\rm net}=N_{\rm made}-N_{\rm spent}`, tex `6C\longrightarrow 2\times 3C`],
    assume: ['从游离葡萄糖到丙酮酸，简并中间步骤，保留两次 ATP 投入和两次底物水平磷酸化。NADH 单列，未换算为线粒体 ATP。图只记基团数，不标具体碳位和反应时间。',
        'Free glucose to pyruvate. Intermediates are grouped around two ATP costs and two substrate-level payouts. NADH stays separate. Dots show counts, not carbon positions or reaction times.'],
    source: 'MIT 7.05 · Lectures 20–21 · OpenStax Biology 2e 7.2',
    trace: [trend('spent', '投入 ATP', 'ATP spent', '', 'warm', (p, t) => glycolysisAt(p, t).used, true),
        trend('made', '生成 ATP', 'ATP made', '', 'green', (p, t) => glycolysisAt(p, t).made, true),
        trend('net', '净得 ATP', 'Net ATP', '', 'blue', (p, t) => glycolysisAt(p, t).net, true)],
    forecast: { at: 'finish', label: '净得数量', en: 'Net gain', unit: 'ATP', digits: 0,
        scale: p => ({ min: -2 * p.glucose, max: 6 * p.glucose, step: 1, start: 0 }), read: (p, t) => glycolysisAt(p, t).net, explain: balance },
});
//# sourceMappingURL=bioenergetics-transfer.js.map