import { field, numberStr as n } from './math-expression.js';
export const dataKinds = ['series', 'scatter', 'summary'];
function list(raw, name) {
    if (!Array.isArray(raw) || !raw.length || raw.length > 120)
        throw Error('Use 1–120 numbers for ' + name);
    return raw.map(v => field(v, name));
}
export function average(values) {
    // Compensated sum. For repeated values use the value itself.
    const origin = values[0];
    let sum = 0, c = 0;
    for (const x of values) {
        const d = x - origin, t = sum + d;
        c += Math.abs(sum) >= Math.abs(d) ? (sum - t) + d : (d - t) + sum;
        sum = t;
    }
    return origin + (sum + c) / values.length;
}
export function dataFor(scene, zh) {
    const data = scene.parts.filter(p => p.kind === 'series' || p.kind === 'scatter').map(part => {
        const values = list(part.values, part.id + '.values');
        const x = part.kind === 'scatter' ? list(part.x, part.id + '.x') : undefined;
        if (x && x.length !== values.length)
            throw Error('Each data point needs both coordinates');
        const sort = values.slice().sort((a, b) => a - b);
        const median = (sort[Math.floor((sort.length - 1) / 2)] + sort[Math.floor(sort.length / 2)]) / 2;
        return { part, values, x, median, mean: average(values), stats: [] };
    });
    if (data.length > 3)
        throw Error('Compare at most three sets at a time');
    for (const p of scene.parts.filter(p => p.kind === 'summary')) {
        const s = data.find(x => x.part.id === p.of);
        if (!s)
            throw Error('Missing data series ' + String(p.of));
        const { values, mean, median, x } = s, N = values.length;
        const yy = values.reduce((sum, v) => sum + (v - mean) ** 2, 0);
        const add = (cn, en, v, detail = '') => {
            const label = zh ? cn : en;
            if (!Number.isFinite(v))
                throw Error('Statistic out of range');
            s.stats.push({ part: p, value: v, label, note: detail || label + ' ≈ ' + n(v) });
        };
        if (s.stats.length >= 5)
            throw Error('Show up to five statistics per data series');
        if (p.show === 'mean')
            add('均值', 'Mean', mean);
        else if (p.show === 'median')
            add('中位数', 'Median', median);
        else if (p.show === 'range')
            add('极差', 'Range', Math.max(...values) - Math.min(...values));
        else if (p.show === 'variance')
            add('总体方差', 'Population variance', yy / N);
        else if (p.show === 'sd')
            add('总体标准差', 'Population SD', Math.sqrt(yy / N));
        else if (p.show === 'sample' || p.show === 'sampleSD') {
            if (N < 2)
                throw Error('Sample variance needs at least two observations');
            if (p.show === 'sample')
                add('样本方差', 'Sample variance', yy / (N - 1));
            else
                add('样本标准差', 'Sample SD', Math.sqrt(yy / (N - 1)));
        }
        else if (p.show === 'fit' || p.show === 'correlation') {
            if (!x)
                throw Error('Specify a scatter series with x and values');
            const mx = average(x), xx = x.reduce((sum, v) => sum + (v - mx) ** 2, 0);
            const xy = x.reduce((sum, v, i) => sum + (v - mx) * (values[i] - mean), 0);
            if (xx === 0)
                throw Error('All x values coincide. A unique regression slope is undefined');
            if (p.show === 'fit') {
                const slope = xy / xx, offset = mean - slope * mx;
                if (!Number.isFinite(offset))
                    throw Error('Rescale x before fitting');
                s.fit = { slope, offset };
                add('回归斜率', 'Regression slope', slope, 'ŷ ≈ ' + n(slope) + 'x ' + (offset < 0 ? '− ' : '+ ') + n(Math.abs(offset)));
            }
            else {
                if (yy === 0)
                    throw Error('All y values coincide. Pearson correlation is undefined');
                add('相关系数 r', 'Pearson r', Math.max(-1, Math.min(1, xy / Math.sqrt(xx * yy))));
            }
        }
        else
            throw Error('Unknown statistic ' + String(p.show));
    }
    return data;
}
//# sourceMappingURL=math-data.js.map