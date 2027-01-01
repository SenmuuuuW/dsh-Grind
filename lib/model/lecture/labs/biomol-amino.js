import { ctl, fmt, lab, pick, tex } from './lab-kit.js';
import { signed, span, stations, sweep } from './biomol-curve.js';
// 自由氨基酸，按宏观逐步 pKa 从小到大排列。losses 只用于代表结构，不用它反推微观位点常数。
const acids = [
    { name: ['甘氨酸', 'Glycine'], symbol: 'Gly', pk: [2.34, 9.60], initial: 1, losses: ['carboxyl', 'amino'] },
    { name: ['天冬氨酸', 'Aspartic acid'], symbol: 'Asp', pk: [1.88, 3.65, 9.60], initial: 1, losses: ['carboxyl', 'acidSide', 'amino'] },
    { name: ['赖氨酸', 'Lysine'], symbol: 'Lys', pk: [2.18, 8.95, 10.53], initial: 2, losses: ['carboxyl', 'amino', 'baseSide'] },
];
/** 按净电荷分组。每失去一个质子，相邻两组的比值为 10^(pH−pKa)。 */
function weights(acid, ph) {
    const w = [1];
    for (const pk of acid.pk)
        w.push(w[w.length - 1] * 10 ** (ph - pk));
    const total = w.reduce((a, b) => a + b, 0);
    const fractions = w.map(v => v / total);
    const net = w.reduce((s, v, i) => s + (acid.initial - i) * v, 0) / total;
    return { fractions, net };
}
function isoelectric(acid) {
    if (acid.pk.length === 2)
        return (acid.pk[0] + acid.pk[1]) / 2;
    // 第四种电荷态的占比虽低，仍会令零点略偏离两 pKa 的算术平均。
    let low = 0, high = 14;
    for (let i = 0; i < 58; i++) {
        const mid = (low + high) / 2;
        if (weights(acid, mid).net > 0)
            low = mid;
        else
            high = mid;
    }
    return (low + high) / 2;
}
export const aminoTypes = acids.map(a => ({ ...a, pi: isoelectric(a) }));
export function aminoAt(amino, ph) {
    const acid = aminoTypes[amino];
    const { fractions, net } = weights(acid, ph);
    const main = acid.pk.filter(k => ph > k).length;
    const codes = acid.losses.slice(0, main);
    const forms = fractions.map((part, i) => ({ charge: acid.initial - i, part }));
    return { acid, forms, ph, main, tie: acid.pk.includes(ph), net: ph === acid.pi ? 0 : net, charge: acid.initial - main,
        amino: !codes.includes('amino'), carboxyl: !codes.includes('carboxyl'),
        side: amino === 0 ? 'H' : amino === 1 ? (codes.includes('acidSide') ? 'CH₂–COO⁻' : 'CH₂–COOH') :
            codes.includes('baseSide') ? '(CH₂)₄–NH₂' : '(CH₂)₄–NH₃⁺' };
}
const pkNames = ['pK₁', 'pK₂', 'pK₃'];
export function ionStops(p) {
    const acid = aminoTypes[p.amino];
    return [...acid.pk.map((pk, i) => ['pk' + (i + 1), pkNames[i], pkNames[i], pk]), ['pi', '等电点', 'Isoelectric point', acid.pi]];
}
export function aminoFrame(p, t) {
    return aminoAt(p.amino, sweep(p.ph, t, ionStops(p)));
}
export function chargeAt(amino, ph) {
    const acid = aminoTypes[amino];
    return ph === acid.pi ? 0 : weights(acid, ph).net;
}
function explain(p, t, zh) {
    const a = aminoFrame(p, t), name = a.acid.symbol;
    if (a.net === 0)
        return zh ? `${name} 的平均电荷为零。看主形态的两个电荷标记，正负电荷仍然存在。` :
            `The mean charge of ${name} is zero. The two local charges drawn on its main form are still there.`;
    if (a.tie)
        return zh ? `pH 等于这一步的 pKa，相邻的 ${signed(a.charge)} 和 ${signed(a.charge - 1)} 两态等量。所有电荷态加权后，平均电荷数约为 ${signed(a.net, 5)}。` :
            `At this pKa, states ${signed(a.charge)} and ${signed(a.charge - 1)} are equally abundant. Weighting every state gives a mean charge of about ${signed(a.net, 5)}.`;
    return zh ? `pH ${a.net > 0 ? '低于' : '高于'} ${name} 的等电点。把每个整数电荷乘以对应的比例再相加，得到 ${signed(a.net, 5)}。` :
        `The pH is ${a.net > 0 ? 'below' : 'above'} the pI of ${name}. Weight each integer charge by its share and add to obtain ${signed(a.net, 5)}.`;
}
export const aminocharge = lab({
    title: ['氨基酸的电荷与等电点', 'Amino acid charge and isoelectric point'],
    cue: /(?:氨基酸|甘氨酸|天冬氨酸|赖氨酸).{0,30}(?:净?电荷|等电点|两性离子|酸碱|质子化|解离|电离|pH|pK[aₐ]|\bpI\b)|(?:等电点|质子化|两性离子|电荷|pH).{0,24}(?:氨基酸|甘氨酸|天冬氨酸|赖氨酸)|\b(?:amino acid[s]?|glycine|lysine|aspartic acid|aspartate|Gly|Asp|Lys)\b.{0,32}\b(?:charges?|pH|pI|pKa|protonation|zwitterion\w*|isoelectric)\b|\b(?:isoelectric point|pH|net charge|protonation)\b.{0,32}\b(?:amino acids?|glycine|lysine|aspartic acid)\b/i,
    why: ['等电点上，分子里的正负电荷都消失了吗？', 'Do all charged groups disappear at the isoelectric point?'],
    controls: [pick('amino', '自由氨基酸', 'Free amino acid', acids.map(a => a.name)),
        { ...ctl('ph', '目标 pH', 'Target pH', 0, 14, 9.6, .2), crossing: p => aminoTypes[p.amino].pi }],
    duration: span, compare: ['amino', 0, 2],
    fields: [['charge', '平均电荷数', 'Mean charge number', '', 6], ['ph', '当前 pH', 'Current pH', '', 6],
        ['neutral', '净电荷为零的比例', 'Net-neutral fraction', '%', 5], ['pi', '等电点 pI', 'Isoelectric pI', '', 5],
        ['positive', '带正电的比例', 'Positively charged', '%', 5], ['negative', '带负电的比例', 'Negatively charged', '%', 5]],
    inline: ['charge', 'ph', 'neutral', 'pi'],
    data: (p, t) => {
        const a = aminoFrame(p, t);
        const pct = (sign) => 100 * a.forms.reduce((n, f) => n + (Math.sign(f.charge) === sign ? f.part : 0), 0);
        return [a.net, a.ph, pct(0), a.acid.pi, pct(1), pct(-1)];
    },
    given: (p, zh) => {
        const a = aminoTypes[p.amino];
        return (zh ? '游离的' + a.name[0] + '，逐级 pKa 为 ' : 'Free ' + a.name[1] + ', successive pKa values ') + a.pk.map(k => k.toFixed(2)).join(' / ') + (zh ? '，目标 pH = ' : '. Target pH = ') + p.ph;
    },
    marks: p => stations(p.ph, ionStops(p), ['强酸端', 'pH 0']),
    frame: (p, t) => 'pH ' + fmt(aminoFrame(p, t).ph, 6),
    hint: ['拖曲线上的金点改变 pH。点下方的 pK 或 pI，核对各电荷态的比例。', 'Drag the gold point to change pH. Select a pK or pI below and compare the charge states.'],
    note: explain, feedback: explain,
    still: p => p.ph === 0 ? 'The target pH is already zero. Show the initial mixture.' : undefined,
    caption: ['结构图为占比最高的电荷态之一。条形图给出同一 pH 下的平衡组成。', 'One representative structure of a most abundant charge state. Bars show equilibrium fractions at this pH.'],
    math: [tex `\frac{w_{j+1}}{w_j}=10^{\mathrm{pH}-\mathrm{p}K_{a,j+1}},\qquad f_j=\frac{w_j}{\sum_i w_i}`,
        tex `\bar z=\sum_j(z_0-j)f_j,\qquad \bar z(\mathrm{pI})=0`],
    assume: ['自由氨基酸的逐级解离平衡，用教材的宏观 pKa，忽略活度修正。各电荷态用典型质子分布示意，无立体构型含义。曲线按 pH 扫描。', 'Free amino acids at equilibrium with textbook stepwise pKa values. Ideal activities. Representative proton assignments with no stereochemical claim. Playback scans pH.'],
    forecast: { at: 'end', direct: true, label: '平均电荷数', en: 'Mean charge number', unit: '', digits: 5,
        scale: p => { const a = aminoTypes[p.amino]; return { min: a.initial - a.pk.length, max: a.initial, start: 0, step: .025 }; },
        read: (p, t) => aminoFrame(p, t).net, explain },
    source: 'OpenStax Organic Chemistry, table 26.1 and sec. 26.2 · MIT 7.05, lectures 1–2.',
});
//# sourceMappingURL=biomol-amino.js.map