import { ctl, fmt, lab, tex } from './lab-kit.js';
import { share, span, stations, sweep } from './biomol-curve.js';
export const mbHalf = 2.8;
/** p 和 P50 同为 Torr。用半饱和分压作尺度，阈值 p=0 单独取极限。 */
export function oxygenShare(p, half, hill) {
    if (p === 0)
        return 0;
    if (hill === 1)
        return p / (half + p);
    if (p === half)
        return .5;
    const ratio = (Math.min(p, half) / Math.max(p, half)) ** hill;
    return p < half ? ratio / (1 + ratio) : 1 / (1 + ratio);
}
export function oxygenAt(p, pressure) {
    const hb = oxygenShare(pressure, p.p50, p.hill), mb = oxygenShare(pressure, mbHalf, 1);
    const independent = oxygenShare(pressure, p.p50, 1);
    return { pressure, hb, mb, independent, mean: 4 * hb, half: p.p50, h: p.hill };
}
const steps = (p) => [
    ['mb', 'Mb 半饱和', 'Mb half-full', mbHalf],
    ['hb', 'Hb 半饱和', 'Hb half-full', p.p50],
];
export function oxygenFrame(p, t) {
    return oxygenAt(p, sweep(p.pressure, t, steps(p)));
}
function feedback(p, t, zh) {
    const a = oxygenFrame(p, t);
    if (!a.pressure)
        return zh ? '零氧分压下两个模型的占有率都是零。数一数两边各有几处血红素。' :
            'At zero oxygen pressure both models have zero occupancy. Count the hemes on each side.';
    if (a.pressure === a.half)
        return zh ? '在 Hb 的半饱和分压处，位点占有率为 50%。每个四聚体平均结合 2 个 O₂，单个四聚体的结合数还不能确定。' :
            'At its P₅₀, Hb has 50% of sites occupied. The mean is two O₂ per tetramer. This does not fix the count on one molecule.';
    if (a.h === 1)
        return zh ? `把 Hb 模型调成独立等价位点后，两条线都呈双曲线。Hb 仍有 4 个位点，平均结合 ${fmt(a.mean, 4)} 个 O₂。` :
            `With independent equivalent Hb sites both curves are hyperbolic. Hb still has four sites, binding ${fmt(a.mean, 4)} O₂ on average.`;
    if (a.pressure === mbHalf)
        return zh ? `Mb 在 ${mbHalf} Torr 恰好半饱和。同一分压下，Hb 的位点占有率为 ${share(a.hb, 3)}。` :
            `Mb is half-saturated at ${mbHalf} Torr. At this same pressure ${share(a.hb, 3)} of Hb sites are occupied.`;
    const less = a.pressure < a.half;
    return zh ? `固定 Hb 的 P₅₀，n = 1 时占有率是 ${share(a.independent, 2)}。当前分压${less ? '低于' : '高于'} P₅₀，正协同把它${less ? '压低到' : '抬高到'} ${share(a.hb, 2)}。` :
        `At the same Hb P₅₀, n = 1 would give ${share(a.independent, 2)}. ${less ? 'Below' : 'Above'} P₅₀, positive cooperativity ${less ? 'lowers' : 'raises'} occupancy to ${share(a.hb, 2)}.`;
}
export const oxybind = lab({
    title: ['血红蛋白和肌红蛋白的氧结合', 'Hemoglobin and myoglobin oxygen binding'],
    cue: /(?:血红蛋白|肌红蛋白|\b[HM]b\b).{0,25}(?:协同|结合氧|氧结合|氧解离|氧分压|氧饱和|饱和度|携氧|半饱和|占有率|亲和力|别构|变构|亚基|血红素|肌红蛋白|血红蛋白|P[_ ]?(?:50|₅₀)|希尔|Hill)|(?:氧分压|氧结合|氧解离|氧饱和|协同|亲和力|半饱和|血红素|希尔).{0,18}(?:血红蛋白|肌红蛋白|\b[HM]b\b)|\b(?:ha?emoglobin|myoglobin|Hb)\b.{0,32}(?:oxygen|saturat|binding|affinity|cooperativ|Hill|alloster|P50|subunits?|myoglobin)|\bMb\b.{0,28}(?:oxygen|heme|haem|half.saturat|P50|P₅₀)|(?:oxy(?:gen)? binding|cooperativity|Hill (?:plot|coefficient)|saturation).{0,28}\b(?:ha?emoglobin|myoglobin|Hb|Mb)\b/i,
    why: ['血红蛋白半饱和时，每个分子都正好带两个氧分子吗？', 'At 50% saturation, does each Hb carry two O₂?'],
    controls: [
        { ...ctl('pressure', '氧分压 pO₂', 'Oxygen pressure pO₂', 0, 100, 26, 1, 'Torr'), crossing: p => p.p50 },
        ctl('p50', 'Hb 的半饱和分压', 'Hb half-saturation P₅₀', 1, 60, 26, 1, 'Torr'),
        ctl('hill', 'Hb 模型的 Hill 系数', 'Hb Hill exponent', 1, 4, 2.8, .1),
    ],
    duration: span, compare: ['hill', 2.8, 1],
    fields: [['hb', 'Hb 位点占有率', 'Hb saturation', '%', 5], ['mb', 'Mb 位点占有率', 'Mb saturation', '%', 5],
        ['mean', '每个 Hb 平均结合 O₂', 'Mean O₂ per Hb', '', 6], ['single', '每个 Mb 平均结合 O₂', 'Mean O₂ per Mb', '', 6],
        ['pressure', '当前氧分压', 'Oxygen pressure', 'Torr', 5], ['independent', '同一 Hb P₅₀ 下的独立位点', 'Independent sites at this Hb P₅₀', '%', 5],
        ['slope', 'Hb 中点斜率 dY/dp', 'Hb slope at P₅₀', 'Torr⁻¹', 6]],
    inline: ['hb', 'mb', 'pressure', 'mean', 'single'],
    data: (p, t) => { const a = oxygenFrame(p, t); return [100 * a.hb, 100 * a.mb, a.mean, a.mb, a.pressure, 100 * a.independent, a.h / (4 * a.half)]; },
    marks: p => stations(p.pressure, steps(p), ['无氧端', 'Zero pressure']),
    frame: (p, t) => 'pO₂ = ' + fmt(oxygenFrame(p, t).pressure, 4) + ' Torr',
    given: (p, zh) => zh ? `Hb 有 4 个位点，P₅₀ = ${p.p50} Torr，Hill 系数 ${p.hill}。Mb 单位点，P₅₀ = 2.8 Torr。目标氧分压 ${p.pressure} Torr。` :
        `Hb has four sites, P₅₀ = ${p.p50} Torr and Hill exponent ${p.hill}. Single-site Mb has P₅₀ = 2.8 Torr. Target oxygen pressure ${p.pressure} Torr.`,
    hint: ['拖金点同时读两条线。点 Hb 或 Mb 的 P₅₀，比较达到半饱和要多大的分压。', 'Drag the gold point through both curves. Select either P₅₀ to compare the pressures needed for half-saturation.'],
    note: feedback, feedback,
    still: p => p.pressure === 0 ? 'At zero oxygen pressure no site is occupied.' : undefined,
    caption: ['组装示意不按比例。菱形标血红素。外环和曲线表示群体的位点占有率。Hb 用 Hill 近似，Mb 用单位点模型。', 'Schematics are not to scale. Diamonds mark hemes. Rings and curves give site occupancy across a population. Hill approximation for Hb, one site for Mb.'],
    math: [tex `Y=\frac{(p/P_{50})^{n}}{1+(p/P_{50})^{n}},\quad Y(P_{50})=\frac12`,
        tex `\langle N_{\mathrm{O}_2}\rangle_{\mathrm{Hb}}=4Y_{\mathrm{Hb}},\quad \langle N_{\mathrm{O}_2}\rangle_{\mathrm{Mb}}=Y_{\mathrm{Mb}}`,
        tex `\left.\frac{dY}{dp}\right|_{P_{50}}=\frac{n}{4P_{50}}`],
    assume: ['固定环境下的一组平衡态。Hb 用恒定指数的 Hill 经验曲线描述中段，低高压端是外推。n=1 是假想的独立位点对照。Mb 用 P₅₀=2.8 Torr 的单点双曲线。组装示意不表示原子坐标，曲线不决定每个分子的结合数。', 'Equilibria under fixed conditions. The constant-exponent Hill fit models the middle of the Hb curve and extrapolates at the ends. n=1 is a hypothetical independent-site control. Single-site Mb uses P₅₀=2.8 Torr. The assembly is schematic. Mean occupancy cannot determine molecular counts.'],
    forecast: { at: 'end', direct: true, label: 'Hb 位点占有率', en: 'Hb saturation', unit: '%', digits: 4,
        scale: () => ({ min: 0, max: 100, start: 25, step: 1 }), read: (p, t) => 100 * oxygenFrame(p, t).hb, explain: feedback },
    source: 'RCSB PDB-101 · Molecules 41 and 1. UW–Eau Claire Chem 352, lecture 4, slide 31. Jakubowski & Flatt, 5.3, Hill fit.',
});
//# sourceMappingURL=biomol-oxygen.js.map