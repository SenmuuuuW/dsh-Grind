import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// 三角形 0 ≤ y ≤ x ≤ 1 内密度为 2。取长度随播放收缩的竖带，允许从左右两侧逼近。
// 水平截线长先恒定再线性下降。先归一化再积分，避免两项近似相等的平方相减。
export function sliceAt(p, t) {
    const a = p.anchor, edge = p.edge, c = p.cut, remaining = 1 - clamp(t / 6);
    const b = remaining === 1 ? edge : a + (edge - a) * remaining;
    const l = Math.min(a, b), r = Math.max(a, b), width = r - l, line = width === 0;
    const height = 2 / (l + r), mass = width * (l + r);
    const density = (y) => y < 0 || y > r ? 0 : y <= l ? height : height * (r - y) / width;
    const prob = clamp(c >= r ? 1 : c <= l ? height * c : (2 * l + (c - l) * (1 + (r - c) / width)) / (l + r));
    return { a, b, c, l, r, width, line, height, density, mass, joint: mass * prob, prob, span: Math.min(c, a), marginal: 2 * a };
}
const percent = (v) => fmt(100 * v, 4) + '%';
function sliceNote(p, t, zh) {
    const s = sliceAt(p, t);
    if (s.line)
        return zh ? `单条线的概率是 0。边缘密度 fₓ(a) = ${fmt(s.marginal, 5)} 大于 0。用联合密度 2 除以它，截面归一化后高为 ${fmt(s.height, 5)}。` :
            `The line has zero probability. The marginal density fₓ(a) = ${fmt(s.marginal, 5)} is positive. Divide the joint density 2 by it to get height ${fmt(s.height, 5)}.`;
    if (s.c >= s.r)
        return zh ? '竖带完全在门槛下，联合概率等于整带概率。归一化后斜线部分占满右图。' :
            'The entire band is below the cutoff. Joint and band probabilities agree. The hatching fills the whole conditional density.';
    return zh ? `竖带概率为 ${percent(s.mass)}，其中斜线部分的概率为 ${percent(s.joint)}。右图把整带放大到总面积 1。` :
        `The band has probability ${percent(s.mass)}, the hatched part ${percent(s.joint)}. The right plot rescales the band to area one.`;
}
export const jointslice = lab({
    title: ['三角形上的联合密度与条件密度', 'Joint and conditional density on a triangle'],
    cue: /联合(?:概率)?密度.{0,15}(?:条件|截面|三角|竖带|归一化)|条件(?:概率)?密度.{0,15}(?:联合|边缘|三角|截面|竖带)|三角形.{0,16}(?:均匀分布|联合密度|条件概率)|连续型?.{0,10}条件密度|joint (?:and |probability )?(?:conditional densit|density.{0,34}(?:conditional|triangle|slice))|conditional (?:pdf|densit\w*).{0,35}(?:continuous|joint|slice|triangle|marginal)|(?:uniform|uniformly distributed) (?:on|over|inside) (?:the |a )?triangle/i,
    why: ['单独一条线的概率是零，怎样读出给定 X = a 时 Y 的分布？',
        'How can we condition on a line of probability zero?'],
    controls: [ctl('anchor', '给定值 a', 'Given value a', .05, 1, .5, .05), ctl('edge', '起初另一边界', 'Other edge at start', 0, 1, .9, .05),
        ctl('cut', '门槛 c', 'Cutoff c', 0, 1, .3, .05)],
    duration: 6, primary: 'anchor', compare: ['anchor', .4, .5],
    marks: () => [stop('start', '整条带', 'Initial band', 0), stop('half', '宽度减半', 'Half-width band', 3),
        stop('end', '只留截面', 'Single slice', 6)],
    frame: (p, t, zh) => {
        const s = sliceAt(p, t);
        return s.line ? 'X = ' + fmt(s.a, 5) :
            (zh ? '带宽 ' : 'Width ') + fmt(s.width, 5);
    },
    inline: ['conditional'],
    fields: [['conditional', '条件概率', 'Conditional probability', '%', 6], ['band', '竖带概率', 'Band probability', '%', 6],
        ['joint', '竖带内且 Y ≤ c', 'In band and Y ≤ c', '%', 6], ['height', '条件密度最大值', 'Peak conditional density', '', 6],
        ['marginal', '边缘密度 fₓ(a)', 'Marginal density fₓ(a)', '', 6], ['width', '竖带宽度', 'Band width', '', 6]],
    data: (p, t) => { const s = sliceAt(p, t); return [100 * s.prob, 100 * s.mass, 100 * s.joint, s.height, s.marginal, s.width]; },
    given: (p, zh) => zh ? `在 0 ≤ y ≤ x ≤ 1 上均匀分布。X 的竖带一边固定在 ${p.anchor}，另一边从 ${p.edge} 移向它。取门槛 c = ${p.cut}。` :
        `Uniform on 0 ≤ y ≤ x ≤ 1. Hold one X edge at ${p.anchor} and move the other from ${p.edge} toward it. Use cutoff c = ${p.cut}.`,
    forecast: { at: 'end', direct: true, label: '给定 X = a 时，Y ≤ c 的概率', en: 'P(Y ≤ c | X = a)', unit: '%', digits: 6,
        scale: () => ({ min: 0, max: 100, step: .1, start: 0 }), read: (p, t) => 100 * sliceAt(p, t).prob,
        explain: (p, t, zh) => {
            const s = sliceAt(p, t);
            return zh ? `在 X = ${fmt(s.a)} 的截面上，Y 均匀分布在 0 到 ${fmt(s.a)}。门槛下的长度 ${fmt(s.span)} 除以全长，得到 ${percent(s.prob)}。` :
                `On X = ${fmt(s.a)}, Y is uniform from 0 to ${fmt(s.a)}. Divide the included length ${fmt(s.span)} by the full length to get ${percent(s.prob)}.`;
        } },
    hint: ['拖紫点收窄竖带，拖蓝点换给定值，拖菱形改门槛。对照两图同一高度的横截线。',
        'Slide the purple handle to shrink the band. Move the blue point for a and the diamond for the cutoff. Compare horizontal cuts at the same height.'],
    note: sliceNote, feedback: sliceNote,
    assume: ['联合密度在三角形内等于 2，外面为 0。给定值 a 限于 0.05 至 1，确保边缘密度为正。两图共用竖直的 y 轴刻度。右图从左向右读条件密度，面积表示条件概率。',
        'The density is 2 inside the triangle and zero outside. Restrict a to [0.05, 1] for a positive marginal density. Both plots use the same vertical y scale. Conditional density extends horizontally. Area gives probability.'],
    math: [tex `P(l\le X\le r)=(r-l)(r+l)`,
        tex `f_X(a)=2a,\quad f_{Y\mid X}(y\mid a)=\frac{2}{2a}\quad(0\le y\le a)`,
        tex `P(Y\le c\mid X=a)=\frac{\min(c,a)}{a}\quad(c\ge0)`],
    source: 'MIT 6.041 · Probabilistic Systems Analysis and Applied Probability · Continuous Random Variables, Joint and Conditional PDFs',
});
//# sourceMappingURL=mathlens-slice.js.map