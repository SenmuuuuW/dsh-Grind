import { domain } from '../physics/controls.js';
import { ctl, fmt, lab, tex } from './lab-kit.js';
import { share, span, stations, sweep } from './biomol-curve.js';
export const inhibition = [
    { name: ['无抑制', 'No inhibition'], key: ['无抑制', 'None'], alpha: 1, prime: 1 },
    { name: ['竞争性抑制', 'Competitive'], key: ['竞争', 'Comp.'], alpha: 2, prime: 1 },
    { name: ['反竞争性抑制', 'Uncompetitive'], key: ['反竞争', 'Uncomp.'], alpha: 1, prime: 2 },
    { name: ['纯非竞争性抑制', 'Pure noncompetitive'], key: ['纯非竞争', 'Pure noncomp.'], alpha: 2, prime: 2 },
    { name: ['混合型抑制', 'Mixed inhibition'], key: ['混合', 'Mixed'], alpha: 3, prime: 2 },
];
export function apparent(p) {
    const a = p.alpha, b = p.prime;
    const mode = a === 1 ? (b === 1 ? 0 : 2) : b === 1 ? 1 : a === b ? 3 : 4;
    return { km: p.km * (a / b), vmax: p.vmax / b, mode };
}
/** 单底物稳态、抑制剂快速可逆结合，EI 和 ESI 均不生成产物。权重同除一个分母，四态之和为 1。 */
export function rateAt(p, s) {
    const km = p.km, vmax = p.vmax, a = p.alpha, b = p.prime, d = a * km + b * s;
    const e = km / d, es = s / d, ei = (a - 1) * km / d, esi = (b - 1) * s / d;
    return { s, e, es, ei, esi, v: vmax * es, free: vmax * s / (km + s), ...apparent(p) };
}
const steps = (p) => [
    ['normal', '无抑制半速', 'Control half-rate', p.km],
    ['half', '当前半速', 'Current half-rate', apparent(p).km],
];
export function rateFrame(p, t) {
    return rateAt(p, sweep(p.s, t, steps(p)));
}
function explain(p, t, zh) {
    const a = rateFrame(p, t);
    if (a.s === 0)
        return zh ? '没有底物就没有 ES。即使有部分酶形成 EI，初速也为零。' :
            'No substrate means no ES. The initial rate is zero even if some enzyme is in EI.';
    const first = zh ? `只有 ES 产生产物。它占总酶的 ${share(a.es, 3)}，初速约为 ${fmt(a.v, 5)} μM/s。` :
        `Only ES yields product. It accounts for ${share(a.es, 3)} of enzyme, giving about ${fmt(a.v, 5)} μM/s. `;
    return first + (zh ? [
        '在 [S] = Km 时达到极限初速的一半。Km 是动力学常数，一般不能当成解离常数。',
        '只有游离酶能结合抑制剂，半速点右移，极限初速不变。',
        '只有 ES 能结合抑制剂，半速浓度和极限初速按同一比例降低。',
        '两种结合因子相同，半速浓度保持原值，极限初速降低。',
        `两种结合因子不等。α/α′ ${p.alpha > p.prime ? '大于' : '小于'} 1，半速点向${p.alpha > p.prime ? '右' : '左'}移。`,
    ] : [
        'At [S] = Km the rate reaches half its limit. Km is a kinetic constant and need not equal a dissociation constant.',
        'Only free E binds inhibitor. Half-rate shifts right with the same limiting rate.',
        'Only ES binds inhibitor. Both half-rate concentration and limiting rate fall by the same factor.',
        'The two factors match. The half-rate concentration stays fixed while the limiting rate falls.',
        `The factors differ. With α/α′ ${p.alpha > p.prime ? 'above' : 'below'} one, the half-rate point shifts ${p.alpha > p.prime ? 'right' : 'left'}.`,
    ])[a.mode];
}
export const enzrate = lab({
    title: ['酶促动力学与可逆抑制', 'Enzyme kinetics and reversible inhibition'],
    cue: /酶(?:促反应|促|反应|催化)?动力学|酶(?:促(?:反应)?)?的?(?:初速|速率|速度)|酶的?可逆抑制|(?:米氏|米曼|米氏?[－–—-]曼氏?)(?:方程|常数|动力学|曲线|模型)|米哈[伊依]利斯.{0,12}(?:方程|常数|动力学)|竞争性?抑制(?:剂|作用|曲线|动力学)?|(?:反竞争|非竞争|混合型?).{0,4}酶抑制|底物浓度.{0,20}(?:初速|酶促|反应速率|Km)|enzyme (?:kinetics|inhibition|initial rate)|michaelis[\s–—-]*menten|(?:non[- ]?|un)?competitive inhibition|substrate concentration.{0,25}(?:rate|velocity|Km)/i,
    why: ['初速降低时，半速浓度和速率上限一定都变了吗？', 'Must a slower enzyme have a lower limiting rate?'],
    controls: [
        { ...domain(ctl('s', '底物浓度 [S]', 'Substrate [S]', 0, 10, 2, .1, 'mM'), 0, 20), crossing: p => apparent(p).km },
        ctl('km', '原米氏常数 Km', 'Original Km', .1, 5, 2, .1, 'mM'),
        domain(ctl('vmax', '原极限初速 Vmax', 'Original Vmax', 2, 200, 120, 2, 'μM/s'), .001, 100000, 'positive initial-rate limit in μM/s'),
        ctl('alpha', '游离酶结合因子 α', 'Free E factor α', 1, 4, 2, .1),
        ctl('prime', 'ES 结合因子 α′', 'ES factor α′', 1, 4, 1, .1),
    ],
    duration: span, compare: ['prime', 1, 2],
    fields: [['rate', '初速 v₀', 'Initial rate', 'μM/s', 6], ['limit', '表观极限初速', 'Apparent Vmax', 'μM/s', 6],
        ['half', '表观半速浓度', 'Apparent Km', 'mM', 6], ['substrate', '当前 [S]', 'Current [S]', 'mM', 6],
        ['free', '无抑制初速', 'Uninhibited rate', 'μM/s', 6], ['es', '活性复合物 ES', 'Active ES', '%', 5],
        ['e', '游离酶 E', 'Free E', '%', 5], ['ei', '受抑制的 EI', 'Inactive EI', '%', 5], ['esi', '受抑制的 ESI', 'Inactive ESI', '%', 5]],
    inline: ['rate', 'limit', 'half', 'substrate', 'es', 'e', 'ei', 'esi'],
    data: (p, t) => { const a = rateFrame(p, t); return [a.v, a.vmax, a.km, a.s, a.free, 100 * a.es, 100 * a.e, 100 * a.ei, 100 * a.esi]; },
    marks: p => stations(p.s, steps(p), ['无底物', 'No substrate']),
    frame: (p, t) => '[S] = ' + fmt(rateFrame(p, t).s, 5) + ' mM',
    given: (p, zh) => `Km = ${p.km} mM, Vmax = ${p.vmax} μM/s, [S] = ${p.s} mM. α = ${p.alpha}, α′ = ${p.prime}. ` +
        (zh ? 'α 和 α′ 分别对应游离酶和 ES，因子为 1 表示这一路不结合抑制剂。' :
            'α applies to free E and α′ to ES. A factor of one excludes inhibitor binding on that route.'),
    hint: ['拖金点改 [S]，盯住 ES 的比例。点下方抑制类型，比较半速点和新的速率上限。', 'Drag the gold point to change [S] and watch the ES share. Select an inhibition type below to compare the half-rate point and the rate limit.'],
    note: explain, feedback: explain,
    still: p => p.s === 0 ? 'No ES can form at zero substrate. The initial rate stays zero.' : undefined,
    caption: ['百分比按总酶计。虚线为无抑制参照，空圈标当前半速点。每个横坐标是一组独立的初速条件。', 'Percentages refer to total enzyme. Dashes show the uninhibited reference. The open circle marks half-rate. Each [S] gives a separate initial rate.'],
    math: [tex `v_0=V_{\max}\frac{[S]}{\alpha K_m+\alpha'[S]}=V_{\max}\frac{[ES]}{[E]_{\mathrm{tot}}}`,
        tex `K_{m,\rm app}=\frac{\alpha}{\alpha'}K_m,\qquad V_{\max,\rm app}=\frac{V_{\max}}{\alpha'}`,
        tex `[E]:[ES]:[EI]:[ESI]=K_m:[S]:(\alpha-1)K_m:(\alpha'-1)[S]`],
    assume: ['单底物稳态初速模型，忽略逆向产物反应。抑制剂快速可逆结合，EI 和 ESI 不催化。α = 1 + [I]/Ki，α′ = 1 + [I]/Ki′，每条曲线内两因子固定。图标只标复合物组成。', 'Single-substrate steady-state initial rates with negligible reverse product reaction. Rapid reversible inhibition with inactive EI and ESI. α = 1 + [I]/Ki and α′ = 1 + [I]/Ki′ stay fixed along each curve. Icons indicate composition only.'],
    forecast: { at: 'end', direct: true, label: '初速 v₀', en: 'Initial rate', unit: 'μM/s', digits: 6,
        scale: p => ({ min: 0, max: p.vmax, start: p.vmax / 2, step: p.vmax / 100 }), read: (p, t) => rateFrame(p, t).v, explain },
    source: 'Jakubowski & Flatt, Fundamentals of Biochemistry, sec. 6.4, reversible inhibition. MIT 7.05 lecture 11.',
});
//# sourceMappingURL=biomol-enzyme.js.map