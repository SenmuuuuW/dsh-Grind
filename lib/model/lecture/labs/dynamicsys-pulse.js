import { ctl, fmt, lab, stop, tex } from './lab-kit.js';
import { decimalGrid } from './dynamicsys-decimal.js';
// 先算左右交点及有符号面积，再转为坐标，避免 0.7 + 0.6 这样的交界处留下假面积。
export function pulseAt(p, time) {
    const t = Math.max(0, time), { get, unit, real } = decimalGrid(p.width, p.span, p.beta, t);
    const a = get(0), d = get(1), b = get(2), now = get(3);
    const edge = (x) => x < 0n ? 0n : x > a ? a : x;
    const interval = (l, r, gain) => {
        const start = edge(l), end = gain === 0n ? start : edge(r);
        return { from: real(l), to: real(r), start: real(start), end: real(end), length: real(end - start), raw: (end - start) * gain };
    };
    const { raw: pos, ...positive } = interval(now - d, now, unit);
    const { raw: neg, ...negative } = interval(now - 2n * d, now - d, -b);
    return { t, positive, negative, plus: real(pos, 2), minus: real(neg, 2), y: real(pos + neg, 2) };
}
// 矩形交长只在边相遇时改变斜率。按这些拐点画折线，连续变化时无需网格采样。
export function corners(p) {
    const { real, get } = decimalGrid(p.width, p.span);
    const a = get(0), d = get(1);
    return { start: 0, join: real(d), right: real(a), back: real(d * 2n), leave: real(a + d), clear: real(a + 2n * d) };
}
export function pulseEnd(p) {
    const c = corners(p);
    return Math.max(p.probe, p.beta ? c.clear : c.leave);
}
export function pulseGraph(p, t) {
    const { start, join, right, back, leave, clear } = corners(p);
    const points = [start, join, right, leave, ...(p.beta ? [back, clear] : []), t];
    return [...new Set(points.filter(x => x <= t))].sort((a, b) => a - b).map(x => ({ t: x, y: pulseAt(p, x).y }));
}
export function pulseBound(p) {
    // 不根据待猜时刻的交长缩放。
    return Math.ceil(p.span * Math.max(1, p.beta) * 2) / 2;
}
function remark(p, t, zh) {
    const s = pulseAt(p, t), a = fmt(s.positive.length, 5), b = fmt(s.negative.length, 5);
    if (s.y === 0 && s.plus > 0)
        return zh ? '两块都与蓝色窗口重叠。正负贡献大小相等，刚好抵消。' :
            'Both lobes overlap the blue window. Their signed areas are equal and opposite, so they cancel.';
    if (!s.plus && !s.minus)
        return zh ? '此时没有宽度大于零的交集。只碰到一个端点，面积也是零。' :
            'No interval of positive length overlaps. Touching at just one endpoint also gives zero area.';
    if (!p.beta)
        return zh ? `拿掉负瓣，只剩高 1 的正瓣。重叠 ${a} 秒，输出就是 ${a} 伏。` :
            `With the negative lobe removed, the unit positive lobe overlaps for ${a} s. The output is ${a} V.`;
    return zh ? `沿 τ 增大的方向，先负后正。正瓣重叠 ${a} 秒，负瓣重叠 ${b} 秒。把交长乘上各自的带符号高度，再相加。` :
        `From left to right in τ the negative lobe comes first. Positive overlap lasts ${a} s, negative overlap ${b} s. Multiply each length by its signed height, then add.`;
}
export const pulseconv = lab({
    cue: /连续(?:时间|信号|线性){0,2}卷积|卷积积分|矩形(?:波|脉冲|信号|窗).{0,15}卷积|卷积.{0,12}(?:重叠面积|正负面积|交长|矩形脉冲)|continuous[- ](?:time )?convolution|convolution integral|convol(?:ve|ution).{0,20}(?:rectang|pulse)|rectangular pulses?.{0,10}convol/i,
    title: ['连续卷积积分与正负面积', 'Continuous convolution of rectangular pulses'],
    why: ['两个信号有重叠，卷积就一定不为零吗？', 'Can two pulses overlap and still give zero convolution?'],
    controls: [
        ctl('beta', '负瓣系数 β', 'Negative lobe factor β', 0, 1.5, 1, .1),
        ctl('width', '输入宽度 a', 'Input width a', .5, 4, 3, .1, 's'),
        ctl('span', '每瓣宽度 d', 'Lobe width d', .5, 2, 1.5, .1, 's'),
        ctl('probe', '观察时刻', 'Probe time', .1, 8, 3.5, .1, 's'),
    ],
    fields: [['y', '卷积输出 y', 'Convolution y', 'V', 6], ['plus', '正贡献', 'Positive area', 'V', 6], ['minus', '负贡献', 'Negative area', 'V', 6],
        ['poslen', '正瓣交长', 'Positive overlap', 's', 6], ['neglen', '负瓣交长', 'Negative overlap', 's', 6]],
    data: (p, t) => {
        const s = pulseAt(p, t);
        return [s.y, s.plus, s.minus, s.positive.length, s.negative.length];
    },
    duration: pulseEnd, sharedEnd: true, compare: ['beta', 1, 0], inline: ['y', 'plus', 'minus'],
    marks: p => {
        const { join, right, back, leave, clear } = corners(p);
        const list = [stop('probe', '观察时刻', 'Probe', p.probe), stop('start', '刚接触', 'First contact', 0),
            stop('join', '正瓣左端到 0', 'Left edge of + reaches 0', join), stop('right', '右端到 a', 'Front reaches a', right),
            stop('leave', '正瓣离开', 'Positive lobe leaves', leave)];
        if (p.beta)
            list.push(stop('back', '负瓣左端到 0', 'Left edge of − reaches 0', back), stop('clear', '负瓣离开', 'Negative lobe leaves', clear));
        return list.filter((m, i) => list.findIndex(r => r.t === m.t) === i).sort((a, b) => a.t - b.t);
    },
    frame: (_p, t) => `${fmt(t, 4)} s`,
    forecast: { at: 'probe', direct: true, unit: 'V', label: '观察时刻的输出', en: 'Output at the probe time',
        scale: p => { const r = pulseBound(p); return { min: -r, max: r, start: 0, step: r / 30 }; },
        read: (p, t) => pulseAt(p, t).y, explain: remark },
    given: (p, zh) => {
        const d = p.span, b = p.beta, back = corners(p).back;
        return zh ? `x 在 [0, ${p.width}) s 为 1 V。h 在 [0, ${d}) s 为 1 s⁻¹${b ? `，在 [${d}, ${back}) s 为 −${b} s⁻¹` : ''}。其余为零。求 ${p.probe} s 的线性卷积。` :
            `x is 1 V on [0, ${p.width}) s. h is 1 s⁻¹ on [0, ${d}) s${b ? ` and −${b} s⁻¹ on [${d}, ${back}) s` : ''}. Both are zero elsewhere. Find the convolution at ${p.probe} s.`;
    },
    hint: ['拖动中间的把手改变 t。拖蓝色窗口的右边缘改 a，拖上图 h 的分界线改 d。', 'Drag the centre handle to change t. Drag the right edge of the blue window for a or the break in h for d.'],
    assume: ['零状态线性时不变系统。输入是宽 a、高 1 V 的矩形。冲激响应从零时刻起，先 +1 再 −β，每瓣宽 d，单位 s⁻¹。其余为 0。所有区间左闭右开，端点不影响积分。', 'Zero-state linear time-invariant system. A 1 V rectangular input lasts a. The impulse response starts at zero time, with heights +1 then −β in s⁻¹ for d each. Both vanish outside their stated intervals. Endpoint values do not affect the integral.'],
    math: [tex `y(t)=\int_{-\infty}^{\infty}x(\tau)\,h(t-\tau)\,d\tau`,
        tex `L_+=\max(0,\min(a,t)-\max(0,t-d))`,
        tex `L_-=\max(0,\min(a,t-d)-\max(0,t-2d))\quad(\beta>0)`,
        tex `y(t)=(L_+-\beta L_-)\cdot 1\,\mathrm{V/s}`],
    source: 'MIT OpenCourseWare, Alan V. Oppenheim, RES.6-007 Signals and Systems, Lecture 4, Convolution integral',
    note: remark, feedback: remark,
});
//# sourceMappingURL=dynamicsys-pulse.js.map