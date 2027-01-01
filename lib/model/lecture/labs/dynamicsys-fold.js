import { clamp, ctl, lab, stop, tex } from './lab-kit.js';
export const indices = [0, 1, 2], outputs = [0, 1, 2, 3, 4];
const samples = (p, letter) => indices.map(i => p[letter + i]);
const total = (a) => a.reduce((r, v) => r + v, 0);
const squares = (a) => total(a.map(v => v * v));
const endAt = (n) => 3 + 2 * n;
export function convolution(p) {
    const x = samples(p, 'x'), h = samples(p, 'h');
    const products = outputs.map(n => x.map((a, k) => a * (h[n - k] ?? 0) || 0));
    // Cauchy–Schwarz 对任何移位都成立。预测时只用两列原始数据定刻度。
    const bound = Math.max(4, Math.ceil(Math.sqrt(squares(x) * squares(h))));
    return { x, h, products, y: products.map(total), bound };
}
// 动画时钟只决定当前在哪个整数列、已经加了几项。移位时没有小数序号的样本。
export function folding(p, t) {
    const seq = convolution(p), goal = p.n, time = clamp(t, 0, endAt(goal));
    const n = clamp(Math.ceil((time - 3) / 2), 0, goal);
    const end = endAt(n);
    const flip = clamp((time - .25) / 1.25);
    const slide = n > 0 ? clamp((time - end + 2) * 2) : 1;
    const stage = flip === 0 ? 'source' : flip < 1 ? 'flip' : slide < 1 ? 'slide' : 'align';
    const count = stage !== 'align' || time < end - 1.1 ? 0 : time < end - .75 ? 1 : time < end - .4 ? 2 : 3;
    const terms = seq.products[n], done = count === 3;
    const sum = total(terms.slice(0, count));
    return { ...seq, goal, n, flip, slide, stage, count, terms, sum, done };
}
export const indexed = (s, zh) => {
    if (s.stage === 'source')
        return zh ? '原序列 h[k]' : 'Original h[k]';
    if (s.stage === 'flip')
        return zh ? '绕 k = 0 反折' : 'Flip about k = 0';
    if (s.stage === 'slide')
        return zh ? `右移至 n = ${s.n}` : `Shift to n = ${s.n}`;
    return s.n === 0 ? 'n = 0 → h[−k]' : `n = ${s.n} → h[${s.n}−k]`;
};
export const signed = (v) => String(v).replace('-', '−');
export const sumOf = (a) => a.map((v, i) => i ? (v < 0 ? ' − ' : ' + ') + Math.abs(v) : signed(v)).join('');
function reason(p, t, zh) {
    const s = folding(p, t);
    if (s.stage === 'source' || s.stage === 'flip')
        return zh ? '让 h[0] 留在原点，h[1] 和 h[2] 换到负下标。反折只改位置，不改数值的正负。' :
            'Keep h[0] at zero. Move h[1] and h[2] to negative indices. A flip changes positions, not the signs of the values.';
    if (s.stage === 'slide')
        return zh ? '这一刻在移位。等两排样本按整数列对齐，再上下相乘。' :
            'The row is moving. Wait for integer columns to line up before multiplying vertically.';
    if (!s.count)
        return zh ? `在 k=0、1、2 三列中依次找 h[${s.n}−k]，下标越界的列补零。` :
            `For k=0, 1, 2, find h[${s.n}−k]. Use zero when the index is outside the sequence.`;
    if (!s.done)
        return zh ? `现在只加了前 ${s.count} 列，部分和为 ${s.sum}。还要检查 k = ${s.count}。` :
            `The running sum is ${s.sum} after ${s.count} of 3 products. Check k = ${s.count} next.`;
    const h = indices.map(k => signed(s.h[s.n - k] ?? 0)).join(', ');
    return zh ? `按 k 从 0 到 2 读，h 这一排是 [${h}]。各列相乘后，y[${s.n}] = ${sumOf(s.terms)} = ${s.sum}。` :
        `From k=0 to 2, the aligned h row is [${h}]. Multiply down each column. y[${s.n}] = ${sumOf(s.terms)} = ${s.sum}.`;
}
const sample = (letter, i, v) => ctl(letter + i, `${letter}[${i}]`, `${letter}[${i}]`, -4, 4, v, 1, '', true);
export const foldsum = lab({
    cue: /离散(?:时间|信号|序列|线性){0,2}卷积|序列(?:的)?(?:线性)?卷积|卷积和|h\s*\[\s*n\s*[-−]\s*k\s*\]|(?:反折|翻转).{0,10}序列.{0,8}(?:移位|求和)|discrete[- ](?:time |linear )?convolution|convolution sum|convol(?:ve|ution).{0,15}sequences/i,
    title: ['离散卷积和的反折与移位', 'Discrete convolution by flipping and shifting'],
    why: ['算 y[n] 时，为什么要倒着读 h？', 'Why read h backwards for a convolution sum?'],
    controls: [ctl('n', '算到下标 n', 'Last index n', 0, 4, 2, 1, '', true),
        sample('x', 0, 1), sample('x', 1, 2), sample('x', 2, 3),
        sample('h', 0, 2), sample('h', 1, -1), sample('h', 2, 1)],
    fields: [['y', '当前 y[n]', 'Current y[n]', '', 0], ['phase', '对齐方式', 'Alignment'], ['partial', '部分和', 'Running sum', '', 0],
        ['column', '已乘列数', 'Products taken', '', 0], ['first', '第 0 列', 'Column 0', '', 0], ['middle', '第 1 列', 'Column 1', '', 0], ['last', '第 2 列', 'Column 2', '', 0]],
    data: (p, t, zh) => {
        const s = folding(p, t);
        return [s.done ? s.sum : '—', indexed(s, zh), s.count ? s.sum : '—', s.count, ...s.terms.map((v, i) => i < s.count ? v : '—')];
    },
    inline: ['y', 'phase', 'partial', 'first', 'middle', 'last'],
    duration: p => endAt(p.n), compare: ['h1', -1, 1], primary: 'n',
    frame: (p, t, zh) => {
        const s = folding(p, t);
        return s.stage === 'align' ? `n = ${s.n} · ${s.count}/3` : indexed(s, zh);
    },
    marks: (p, end) => [stop('start', '原样本', 'Original samples', 0), stop('flip', '反折完成', 'Flipped', 1.5),
        ...outputs.slice(0, p.n).map(n => stop('at' + n, `y[${n}]`, `y[${n}]`, endAt(n))),
        stop('align', '对齐目标列', 'Align at target', end - 1.4), stop('first', '乘第 0 列', 'Column 0', end - 1),
        stop('pair', '前两列之和', 'First two products', end - .6), stop('end', '三列求和', 'Sum all columns', end)],
    forecast: { at: 'end', direct: true, unit: '', digits: 0, label: '指定下标的卷积和', en: 'Convolution at the target index',
        scale: p => { const { bound } = convolution(p); return { min: -bound, max: bound, step: 1, start: 0 }; },
        read: p => convolution(p).y[p.n], explain: reason },
    given: (p, zh) => {
        const s = convolution(p), a = `x = [${s.x.join(', ')}], h = [${s.h.join(', ')}]`;
        return zh ? `${a}。两列都从下标 0 开始，其余补零。做线性卷积，求 y[${p.n}]。` :
            `${a}. Both start at index 0 and are zero elsewhere. Find y[${p.n}] by linear convolution.`;
    },
    hint: ['点下方下标，看 h 反折后移到哪一列。上下拖样本，重算受影响的乘积。', 'Tap an output index to shift the flipped h. Drag a sample vertically to recompute its contributions.'],
    assume: ['两列实数序列，从 0 开始，各给三个无量纲整数，范围外取 0。演示时钟控制反折、移位和求和进度，只有整数列参加线性卷积。', 'Two real sequences of three dimensionless integers, indexed from 0 and zero elsewhere. The animation clock stages the flip, shifts and sums. Only integer indices enter the linear convolution.'],
    math: [tex `y[n]=\sum_{k=0}^{2}x[k]\,h[n-k]`, tex `h[j]=0\quad(j<0\;\text{or}\;j>2)`],
    source: 'MIT OpenCourseWare, Alan V. Oppenheim, RES.6-007 Signals and Systems, Lecture 4, Convolution',
    note: reason, feedback: reason,
});
//# sourceMappingURL=dynamicsys-fold.js.map