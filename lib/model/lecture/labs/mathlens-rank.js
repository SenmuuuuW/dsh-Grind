import { clamp, ctl, fmt, lab, stop, tex } from './lab-kit.js';
// x₁+x₂=b₁ 先固定一个平面。沿 (-1,1,0) 走，或离开第二式规定的高度。
// 当 k=0 时水平面根本不存在，不能把 0·x₃=b₂ 解成 x₃=0。
export function fiberAt(p, t) {
    const b = p.first, c = p.second, k = p.k, delta = p.lift;
    const s = 2 * clamp(t / 6) - 1;
    const rank = k === 0 ? 1 : 2, nullity = 3 - rank;
    const possible = k !== 0 || c === 0, height = k === 0 ? undefined : c / k;
    const z = (height ?? 0) + delta, out = k === 0 ? 0 : k * z, gap = k === 0 ? Math.abs(c) : Math.abs(delta);
    const shape = !possible ? 'empty' : k === 0 ? 'plane' : 'line';
    return { b, c, k, delta, s, rank, nullity, possible, height, z, out, gap, shape, x: b - s, y: s, hit: gap === 0 };
}
const shapeText = (kind, zh) => kind === 'empty' ? (zh ? '无解' : 'No solution') :
    kind === 'line' ? (zh ? '直线' : 'Line') : (zh ? '平面' : 'Plane');
function rankNote(p, t, zh) {
    const a = fiberAt(p, t);
    if (!a.possible)
        return zh ? `第二个输出永远是 0，够不到目标 ${fmt(a.c)}。零空间有两维，这个目标却没有原像。` :
            `The second output is always zero. It cannot reach ${fmt(a.c)}. The kernel has dimension two, yet this target has no preimage.`;
    if (!a.k)
        return zh ? '第二式变成 0 = 0。横着走或上下移都命中目标，整张蓝色平面都是解。' :
            'The second equation reads 0 = 0. Slide across or move vertically and the output stays on target. The whole blue plane solves the system.';
    if (!a.hit)
        return zh ? `试点离开交线，第二个输出偏了 ${fmt(a.gap)}。把竖直偏移调回 0 才能同时满足两式。` :
            `The probe is off the line. The second output misses by ${fmt(a.gap)}. Set the vertical shift to zero to satisfy both equations.`;
    if (a.b === 0 && a.c === 0)
        return zh ? '目标是原点。交线经过原点，线上的向量全被送到零，这条线就是零空间。' :
            'The target is the origin. Every vector on this line through the origin maps to zero. This line is the kernel.';
    return zh ? '沿交线移动时，第一项减少多少，第二项就增加多少。第三项固定，两个输出都不变。' :
        'Moving along the intersection trades the first coordinate for the second. The third is fixed. Neither output changes.';
}
export const rankfiber = lab({
    title: ['秩、零空间与线性方程组的解集', 'Rank, null space and solutions of Ax = b'],
    cue: /秩.{0,12}(?:零空间|零度|核空间|解空间|解集|自由变量|自由度)|(?:核空间|零空间|解集|自由变量).{0,12}(?:秩|线性方程组|列空间|Ax\s*=\s*b)|列空间.{0,12}(?:有解|无解|相容|解集)|线性方程组.{0,8}(?:解的几何|解集|解空间)|rank[\s–—,-]*(?:and )?null(?:ity|[ -]?space)|(?:kernel|null[ -]?space|column space).{0,36}(?:solutions?|rank|Ax\s*=\s*b|consisten)|solution set of (?:a linear system|Ax\s*=\s*b)/i,
    why: ['零空间变大了，方程就一定有更多解吗？', 'Does a larger null space always mean more solutions?'],
    controls: [ctl('k', '第二式系数 k', 'Coefficient k', -1, 1, 1, 1, '', true),
        ctl('first', '目标 b₁', 'Target b₁', -1, 1, 1, .1), ctl('second', '目标 b₂', 'Target b₂', -1, 1, 1, .1),
        ctl('lift', '试点竖直偏移', 'Vertical shift of probe', -1, 1, 0, .1)],
    primary: 'k', compare: ['k', 0, 1], duration: 6,
    marks: () => [stop('start', '取 x₂ = −1', 'Set x₂ = −1', 0), stop('mid', '取 x₂ = 0', 'Set x₂ = 0', 3),
        stop('end', '取 x₂ = 1', 'Set x₂ = 1', 6)],
    frame: (p, t) => 'x₂ = ' + fmt(fiberAt(p, t).s, 4),
    inline: ['nullity', 'rank', 'shape'],
    fields: [['nullity', '零空间维数', 'Nullity', '', 0], ['rank', '矩阵的秩', 'Rank', '', 0], ['shape', '解集', 'Solution set'],
        ['output', '第二个输出', 'Second output', '', 5], ['gap', '试点输出到目标的距离', 'Distance to target', '', 5],
        ['free', '自由坐标 x₂', 'Free coordinate x₂', '', 5]],
    data: (p, t, zh) => { const a = fiberAt(p, t); return [a.nullity, a.rank, shapeText(a.shape, zh), a.out, a.gap, a.s]; },
    given: (p, zh) => zh ? `A 把 (x₁, x₂, x₃) 送到 (x₁ + x₂, kx₃)。取 k = ${p.k}，目标 b = (${p.first}, ${p.second})。` :
        `A maps (x₁, x₂, x₃) to (x₁ + x₂, kx₃). Take k = ${p.k} and target b = (${p.first}, ${p.second}).`,
    forecast: { at: 'end', direct: true, label: '零空间维数', en: 'Dimension of the null space', unit: '', digits: 0,
        scale: () => ({ min: 0, max: 3, start: 0, step: 1 }), read: (p, t) => fiberAt(p, t).nullity,
        explain: (p, t, zh) => {
            const a = fiberAt(p, t);
            return zh ? `三个未知量，${a.rank} 个独立约束。所以零空间维数是 3 − ${a.rank} = ${a.nullity}。` :
                `Three inputs, ${a.rank === 1 ? 'one independent constraint' : 'two independent constraints'}. Nullity is 3 − ${a.rank} = ${a.nullity}.`;
        } },
    hint: ['左右拖输入点，盯住输出圆点。拖右图菱形换目标，试把 k 调到 0。',
        'Slide the input point and watch its output. Drag the diamond to change the target. Try k = 0.'],
    note: rankNote, feedback: rankNote,
    assume: ['实数空间。只画出平面和直线的一部分。左图试点始终满足第一式。竖直偏移从交线所在高度量起，k = 0 时从高度 0 量起。右图网点标出所有可能的输出。',
        'Real vectors. Only patches of planes and lines are drawn. The probe satisfies the first row. Its shift is measured from the intersection height, or from zero if k = 0. Stippling marks attainable outputs.'],
    math: [tex `A=\begin{pmatrix}1&1&0\\0&0&k\end{pmatrix}`,
        tex `\dim\ker A=3-\operatorname{rank}A`,
        tex `Ax=b\iff x\in x_0+\ker A\quad(Ax_0=b)`],
    source: 'MIT 18.06SC · Ax = b and the Four Subspaces · Solving Ax = b and Row Reduced Form, The Four Fundamental Subspaces',
});
//# sourceMappingURL=mathlens-rank.js.map