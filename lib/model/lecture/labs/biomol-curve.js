import { clamp, fmt, stop } from './lab-kit.js';
/** 播放进度沿自变量扫过一组独立的条件，不把横轴解释成反应时间。 */
export const span = 6;
export function sweep(target, t, points = []) {
    if (t >= span)
        return target;
    if (t <= 0 || target === 0)
        return 0;
    for (const [, , , v] of points)
        if (t === span * (v / target))
            return v;
    return target * clamp(t / span);
}
export function stations(target, points = [], initial = ['起点', 'Start']) {
    const list = [stop('start', initial[0], initial[1], 0)];
    const sorted = (target === 0 ? [] : points).map(([key, zh, en, v]) => stop(key, zh, en, span * (v / target))).sort((a, b) => a.t - b.t);
    for (const mark of sorted) {
        if (mark.t > list[list.length - 1].t && mark.t < span)
            list.push(mark);
    }
    list.push(stop('end', '题给条件', 'Target', span));
    return list;
}
export const signed = (n, d = 3) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), d);
/** 在小量和饱和端保留非零尾项的含义。 */
export function share(fraction, d = 1) {
    if (fraction === 0 || fraction === 1)
        return fraction * 100 + '%';
    const percent = 100 * fraction;
    if (percent < 10 ** -d)
        return '<' + 10 ** -d + '%';
    if (percent > 100 - 10 ** -d)
        return '>' + (100 - 10 ** -d) + '%';
    return fmt(percent, d) + '%';
}
//# sourceMappingURL=biomol-curve.js.map