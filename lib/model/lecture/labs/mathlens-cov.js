import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// X 均匀取 −1、0、1。B ~ Bernoulli(2/3)，开关 S ~ Bernoulli(λ)，三者独立。
// Y = S X² + (1−S) B。两边的列等宽，交叉乘积的正负贡献成对抵消。
export function covarianceAt(p, t) {
    const percent = p.mix * clamp(t / 6), lambda = percent / 100, x = p.column;
    const middle = (100 - percent) / 150, outer = (200 + percent) / 300, part = outer / 3;
    const given = x === 0 ? middle : outer, mean = middle / 3 + 2 * part;
    const negative = -part, positive = part, exy = negative + positive;
    return { percent, lambda, x, middle, outer, given, mean, part, negative, positive, exy, covariance: exy, independent: percent === 0 };
}
function covNote(p, t, zh) {
    const a = covarianceAt(p, t);
    if (a.independent)
        return zh ? '每列中 Y = 1 都占三分之二，和总体相同。给出 X 不改变 Y 的分布，此时独立。' :
            'In every column two thirds have Y = 1, just like the whole. Knowing X leaves the distribution of Y unchanged. Here X and Y are independent.';
    if (a.percent === 100)
        return zh ? '现在 Y 完全由 X² 决定。左右两列对 XY 的贡献一负一正，刚好抵消。中列里 Y 永远是 0。' :
            'Now X² determines Y. The two outer contributions to XY are equal and opposite. In the middle column Y is always zero.';
    return zh ? `中列少的部分均分到两侧，Y 的总体分布没变。给出 X = ${a.x} 后，Y = 1 的概率变成 ${fmt(a.given * 100, 4)}%。` :
        `The decrease in the middle balances the two outer gains. The overall distribution of Y stays fixed. For X = ${a.x}, Y = 1 has probability ${fmt(a.given * 100, 4)}%.`;
}
export const zerocov = lab({
    title: ['零协方差与独立性', 'Zero covariance and independence'],
    cue: /(?:零协方差|协方差(?:等于|是|为|=)\s*[零0]|不相关).{0,16}(?:独立|依赖|相关性|反例)|独立性?.{0,16}(?:不相关|协方差|相关系数)|相关系数为[零0].{0,16}(?:独立|反例)|零相关.{0,12}独立|(?:uncorrelated|zero (?:covariance|correlation)|covariance (?:is |of )?zero).{0,32}(?:dependen|counterexample)|independen.{0,24}(?:uncorrelated|covariance|correlation)/i,
    why: ['协方差始终为 0，为什么知道 X 还会改变对 Y 的判断？',
        'Can X determine Y when their covariance is zero?'],
    controls: [ctl('mix', '改用 X² 的概率上限', 'Final chance of using X²', 0, 100, 100, 5, '%'),
        ctl('column', '选中列 X', 'Selected X', -1, 1, 0, 1, '', true)],
    primary: 'mix', compare: ['mix', 0, 100], duration: 6,
    marks: () => [stop('start', '独立起点', 'Independent start', 0), stop('half', '混合到一半', 'Halfway through the mix', 3),
        stop('end', '指定比例', 'Final proportion', 6)],
    frame: (p, t) => 'λ = ' + fmt(covarianceAt(p, t).percent, 4) + '%',
    inline: ['conditional', 'marginal', 'covariance', 'relation', 'mixing'],
    fields: [['conditional', '选中列里 Y = 1', 'Y = 1 in selected column', '%', 6], ['marginal', '总体中 Y = 1', 'Y = 1 overall', '%', 6],
        ['negative', '左列对 E[XY] 的贡献', 'Left contribution to E[XY]', '', 6], ['positive', '右列对 E[XY] 的贡献', 'Right contribution to E[XY]', '', 6],
        ['covariance', '协方差', 'Covariance', '', 6], ['relation', '独立性', 'Independence'], ['mixing', '当前改用 X² 的概率', 'Current chance of using X²', '%', 6]],
    data: (p, t, zh) => {
        const a = covarianceAt(p, t);
        return [100 * a.given, 100 * a.mean, a.negative, a.positive, a.covariance,
            a.independent ? (zh ? '独立' : 'Independent') : (zh ? '不独立' : 'Dependent'), a.percent];
    },
    given: (p, zh) => zh ? `X 等可能取 −1、0、1。另取独立的 B，B 以 2/3 的概率取 1，否则取 0。起初 Y = B，逐渐把改用 X² 的概率调到 ${p.mix}%。观察 X = ${p.column} 这一列。` :
        `X is uniform on −1, 0, 1. An independent B is 1 with probability 2/3 and 0 otherwise. Start with Y = B and raise the chance of using X² to ${p.mix}%. Watch X = ${p.column}.`,
    forecast: { at: 'end', direct: true, label: '选中列里 Y = 1 的比例', en: 'Share with Y = 1 in selected column', unit: '%', digits: 6,
        scale: () => ({ min: 0, max: 100, start: 50, step: .1 }), read: (p, t) => 100 * covarianceAt(p, t).given,
        explain: (p, t, zh) => {
            const a = covarianceAt(p, t);
            return zh ? `X = ${a.x} 时，X² = ${a.x ** 2}。按 ${fmt(a.percent)}% 用这个值，其余按 2/3 的概率取 1，合起来是 ${fmt(100 * a.given, 4)}%。` :
                `At X = ${a.x}, X² is ${a.x ** 2}. Use that value ${fmt(a.percent)}% of the time. Otherwise the chance of 1 is 2/3. This gives ${fmt(100 * a.given, 4)}%.`;
        } },
    hint: ['点选 X 的一列，与右侧总体比较。上下拖中列圆点，观察两侧对协方差的贡献。',
        'Pick an X column and compare it with the overall bar. Drag the middle handle up or down to change the mix.'],
    note: covNote, feedback: covNote,
    assume: ['这里画的是准确概率。X、B 和选择是否改用 X² 的开关相互独立。三列等宽，各占 1/3。列内蓝色高度为给定 X 后 Y = 1 的概率。右侧单列是总体参照。',
        'Exact probabilities. X, B and the switch are mutually independent. Each X column has mass 1/3. Blue height gives P(Y = 1 | X). The separate bar shows the marginal distribution.'],
    math: [tex `P(Y=1\mid X=x)=(1-\lambda)\frac23+\lambda x^2`,
        tex `E[X]=0,\quad P(Y=1)=\frac23`, tex `\operatorname{Cov}(X,Y)=E[XY]-E[X]E[Y]=0`],
    source: 'MIT 18.05 · Practice Exam 1, Problem 64 · Independence and zero covariance',
});
//# sourceMappingURL=mathlens-cov.js.map