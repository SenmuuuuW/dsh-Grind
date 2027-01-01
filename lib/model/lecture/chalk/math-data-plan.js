import { build, contextOf, decimal, exampleOk, incomplete, numbers, pickId, plain, revise } from './math-lesson.js';
import { numberStr as n } from './math-expression.js';
export const dataCue = /均值|平均数|中位数|极差|方差(?!阵)|标准差|离群值|异常值|散点|线性回归|回归直线|最小二乘|相关系数|统计数据|(?:这|一)组数据|\b(?:median|outlier|mean value|arithmetic mean|variance|standard deviation|scatter ?plot|least squares|correlation coefficient|linear regression|dataset)\b/i;
const statsList = (s) => {
    const out = [];
    const sample = /样本|sample/i.test(s);
    if (/平均|均值|\bmean\b|average/i.test(s))
        out.push('mean');
    if (/中位|median/i.test(s))
        out.push('median');
    if (/极差|\brange\b/i.test(s))
        out.push('range');
    if (/(?<!协)方差|\bvariance\b/i.test(s))
        out.push(sample ? 'sample' : 'variance');
    if (/标准差|standard deviation/i.test(s))
        out.push(sample ? 'sampleSD' : 'sd');
    if (/回归|拟合|最小二乘|best[- ]fit|regression|least squares/i.test(s))
        out.push('fit');
    if (/相关|pearson|correlation/i.test(s))
        out.push('correlation');
    if (/离群|异常值|outlier/i.test(s)) {
        if (!out.includes('mean'))
            out.push('mean');
        if (!out.includes('median'))
            out.push('median');
    }
    return out;
};
const pair = () => new RegExp(String.raw `\(\s*(${decimal})\s*[,、]\s*(${decimal})\s*\)`, 'g');
const list = () => new RegExp(String.raw `${decimal}(?:(?:\s*[,、;]\s*|\s+(?:and\s+)?|\s*[和与]\s*)${decimal})+`, 'g');
export function sample(s) {
    const ps = [...s.matchAll(pair())];
    if (ps.length > 1)
        return { id: 'D', kind: 'scatter', x: ps.map(m => Number(m[1])), values: ps.map(m => Number(m[2])) };
    const groups = s.match(list()) ?? [];
    if (groups.length === 2 && /\bx\s*[:=]|横坐标/i.test(s) && /\by\s*[:=]|纵坐标/i.test(s)) {
        const [x, y] = groups.map(numbers);
        if (x && y)
            return { id: 'D', kind: 'scatter', x: /\bx\s*[:=]|横坐标/i.test(s.slice(0, s.indexOf(groups[0]))) ? x : y,
                values: /\bx\s*[:=]|横坐标/i.test(s.slice(0, s.indexOf(groups[0]))) ? y : x };
    }
    if (groups.length === 1) {
        const values = numbers(groups[0]);
        const unit = /(?:单位(?:为|是)?\s*[:/]?\s*|(?<=[\d\]])\s*)(元|秒|米|分(?!别)|分钟|kg|cm|mm|g|ms|°C|℃|%|km|人次|岁|人|m|s)(?![a-z])/i.exec(s)?.[1];
        return { id: 'D', kind: 'series', values, ...(unit ? { unit } : {}) };
    }
    return;
}
const addStats = (ds, show, other = []) => show.map(kind => ({ id: pickId(other, kind), kind: 'summary', of: ds.id, show: kind }));
const notEnough = (q) => incomplete(q, '请给出逐个观测值。散点要有成对的横纵坐标。', 'List the observations, paired as (x,y) for a scatter plot.');
export function followData(q) {
    const prev = q.previous;
    if (!prev)
        return;
    const ds = prev.parts.find(p => p.kind === 'series' || p.kind === 'scatter');
    if (!ds)
        return;
    const s = plain(q), zh = q.zh, raw = ds.values;
    const vals = numbers(s);
    const newer = sample(s);
    const wanted = statsList(s);
    const add = addStats(ds, wanted.filter(show => !prev.parts.some(p => p.kind === 'summary' && p.of === ds.id && p.show === show)), prev.parts);
    let values = raw.slice(), changed = false;
    const x = ds.x?.slice();
    if (x && newer?.kind === 'scatter') {
        if (!/换成|改为|replace|instead/i.test(s))
            return;
        return revise(q, { set: [{ id: ds.id, x: newer.x, values: newer.values }], add, compare: true }, zh ? '换成这组坐标，再看每个点离拟合直线有多远。' : 'Use the new pairs and compare their residuals.');
    }
    if (/加上|补上|新增|再加|加入|append|add|insert/i.test(s) && vals.length === (x ? 2 : 1)) {
        if (x)
            x.push(vals[0]);
        values.push(vals.at(-1));
        changed = true;
    }
    else if (!x && /去掉|移除|删|剔除|omit|remove|drop/i.test(s)) {
        const idx = /最大|largest|max/i.test(s) ? values.indexOf(Math.max(...values)) :
            /最小|smallest|min/i.test(s) ? values.indexOf(Math.min(...values)) : vals.length === 1 ? values.indexOf(vals[0]) : -1;
        if (idx < 0)
            return incomplete(q, '请指出要删的那个数。', 'Which observation should be removed?');
        values.splice(idx, 1);
        changed = true;
    }
    else if (!x && /换成|改成|改为|变为|调成|替换|replace|change|instead/i.test(s)) {
        if (newer?.kind === 'series')
            values = newer.values;
        else {
            const index = /最后|last/i.test(s) ? values.length - 1 : /最大|largest|max/i.test(s) ? values.indexOf(Math.max(...values)) :
                /最小|smallest|min/i.test(s) ? values.indexOf(Math.min(...values)) : /第\s*\d|\bitem\s*\d/i.test(s) ? (vals[0] ?? 0) - 1 : vals.length === 2 ? values.indexOf(vals[0]) : -1;
            if (!Number.isInteger(index) || index < 0 || index >= values.length || !vals.length)
                return notEnough(q);
            values[index] = vals.at(-1);
        }
        changed = true;
    }
    if (!changed && (!add.length || vals.length))
        return;
    const last = add.at(-1)?.id ?? prev.parts.filter(p => p.kind === 'summary').at(-1)?.id ?? ds.id;
    return revise(q, { ...(changed ? { set: [{ id: ds.id, values, ...(x ? { x } : {}) }], compare: true } : {}), add, focus: [last] }, zh ? '按这组观测值重新计算。' : 'Recompute with the revised observations.', true);
}
export function planData(q) {
    const s = plain(q), zh = q.zh;
    if (/协方差|方差分析|条件方差|贝叶斯|covariance|ANOVA|Bayes/i.test(s))
        return;
    let ds = sample(s), stats = statsList(s);
    const ctx = contextOf(q);
    if (!ds && dataCue.test(ctx))
        ds = sample(ctx);
    const example = !ds;
    const scatter = /回归|最小二乘|散点|相关系数|scatter|regression|least squares|correlation/i.test(s) || ds?.kind === 'scatter';
    if (!ds) {
        if (!exampleOk(q))
            return notEnough(q);
        ds = scatter ? { id: 'D', kind: 'scatter', x: [1, 2, 4, 5, 6], values: [2, 4, 3, 7, 6] } :
            { id: 'D', kind: 'series', values: [2, 3, 4, 5, 6] };
    }
    if (scatter && ds.kind !== 'scatter')
        return notEnough(q);
    if (!stats.length)
        stats = scatter ? ['fit'] : ['mean', 'median'];
    if (/同|区别|比较|对比|compare/i.test(s) && /总体|population/i.test(s) && /样本|sample/i.test(s)) {
        if (stats.includes('sample'))
            stats.push('variance');
        if (stats.includes('sampleSD'))
            stats.push('sd');
    }
    const measures = addStats(ds, stats), first = measures[0], last = measures.at(-1);
    const values = ds.values;
    const intro = zh ? '每个点对应 1 次观测。' : 'Each point is one observation. ';
    const next = [];
    if (example && !scatter && stats.includes('median') && stats.includes('mean')) {
        const copy = values.slice(), old = copy.pop(), end = old + 3 * (old - values[0]);
        copy.push(end);
        next.push({ say: zh ? '只把 ' + n(old) + ' 换成 ' + n(end) + '。中间那个数没动，平衡点却向右移了。' :
                'Replace ' + n(old) + ' with ' + n(end) + '. The middle value stays put, but the balance point shifts right.',
            patch: { set: [{ id: ds.id, values: copy }], focus: ['mean', 'median'], compare: true } });
    }
    else if (stats.includes('fit'))
        next.push({ say: zh ? '竖线量的是纵向误差。回归直线使这些误差的平方和最小。' : 'The vertical gaps are residuals. The line minimizes the sum of their squares.', patch: { focus: ['fit'] } });
    else if (stats.includes('mean') && stats.includes('median'))
        next.push({ say: zh ? '求均值时，每一个数都参与求和。求中位数时，先排序，只看居中的位置。' : 'The mean uses the whole sum. The median uses only the middle position after sorting.', patch: { focus: ['mean', 'median'] } });
    else if (measures.length > 1)
        next.push({ say: zh ? '把指标放回同一批观测值里比较。' : 'Compare both measures on the same observations.', patch: { focus: [first.id, last.id] } });
    const guess = example && !scatter && stats[0] === 'mean' ? (zh ? '把这组数摊平，平均值在哪里？' : 'Where would these values balance?') : undefined;
    return build(q, { title: scatter ? (zh ? '散点与拟合' : 'Scatter & fit') : (zh ? '原始数据与统计量' : 'Data & statistics'), parts: [ds, ...measures], example,
        say: intro + (scatter ? (zh ? '先找横坐标相近、纵坐标却不同的点。' : 'Compare the vertical spread at similar x values.') :
            (zh ? '同一个值重复出现，就在这个位置往上叠。' : 'Equal values stack at the same position.')), focus: [first.id], next, guess });
}
//# sourceMappingURL=math-data-plan.js.map