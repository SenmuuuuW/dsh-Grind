import { evaluate, end } from './chance-model.js';
import { exact, hundred, mul, numeric, pct, ratio, show, sub } from './chance-mass.js';
export const label = (e, negative) => (negative ? '¬' : '') + e.name;
export const left = (a) => label(a.target, a.negate);
export const right = (a) => a.given ? label(a.given, a.negateGiven) : 'Ω';
export function notation(a) {
    const x = left(a), y = right(a);
    return 'P(' + x + (a.op === 'event' ? '' : (a.op === 'conditional' ? ' | ' : a.op === 'union' ? ' ∪ ' : ' ∩ ') + y) + ')';
}
export const compact = (q) => exact(q).length <= 9 ? exact(q) : show(q);
export function readable(q) {
    const s = pct(q);
    return /[≈<]/.test(s) && exact(q).length <= 8 ? exact(q) : s;
}
export const count = (a, q) => a.asProbability && !a.expected ? readable(q) : a.weight(q).d === 1n ? exact(a.weight(q)) : show(a.weight(q));
const spoken = (s) => s.replace(/^≈/, '约 ').replace(/^</, '小于 ');
const drawName = (s) => s.replace(' · ', '抽到');
export function independentText(a, zh) {
    const p = a.product, r = a.answer, actual = readable(r), expected = readable(p);
    if (a.independent)
        return zh ? '交集和两条边缘概率的乘积都是 ' + actual + '，两个事件独立。'
            : 'The overlap and the product of the two probabilities both equal ' + actual + '. The events are independent.';
    if (actual.replace('≈', '') === expected.replace('≈', '')) {
        const gap = sub(r, p);
        const delta = readable(gap.n < 0n ? { n: -gap.n, d: gap.d } : gap);
        return zh ? '显示值四舍五入后接近，精确比较却相差 ' + delta + '，所以不独立。'
            : 'The rounded values look alike, but the exact probabilities differ by ' + delta + '. The events are dependent.';
    }
    return zh ? '交集占 ' + actual + '，如果独立应是 ' + expected + '。两者不同。'
        : 'The overlap is ' + actual + '. Independence would require ' + expected + '. The events are dependent.';
}
export function sourceNote(a, zh) {
    if (a.expected)
        return zh ? '按 ' + show(a.expected) + (a.unit ?? '') + ' 折算的期望数，实际抽取会有波动。'
            : 'Expected counts out of ' + show(a.expected) + (a.unit ? ' ' + a.unit : '') + '. Actual draws can differ.';
    if (a.draw)
        return zh ? '每格是按先后顺序区分的搭配数。同色的球也逐个区分。' : 'Cells count ordered pairs. Objects of the same colour still have distinct identities.';
    if (a.mode === 'tree' && a.branches.some(r => r.units))
        return zh ? '先选来源，再在选中的那一组里等可能地取 1 个。' : 'Choose the source first. Then draw uniformly within it.';
    if (a.mode === 'weight')
        return zh ? '按每个点的权重求和。' : 'Sum the given weights of the outcomes.';
    if (a.mode === 'count' && a.rows.length === 2 && a.cols.length === 2 && a.op === 'conditional')
        return zh ? '一共 ' + count(a, a.total) + (a.unit ?? '') + '，每个只数 1 次。' : 'Each of the ' + count(a, a.total) + ' items is counted once.';
    if (a.mode === 'count')
        return zh ? '格内是给出的频数，按数量比较。' : 'Cells contain the observed frequencies.';
    if (a.mode === 'uniform')
        return zh ? '每个样本点等可能。' : 'All outcomes are equally likely.';
    return zh ? '这里计算概率，没有进行随机抽取。' : 'These are probabilities. No random draws were taken.';
}
export function why(a, zh) {
    if (a.issue === 'unknown')
        return zh ? '题里没给出这部分，不能把未知当成 0。' : 'Part of this event is unspecified. An unknown amount cannot be treated as zero.';
    if (a.issue === 'zero')
        return zh ? '作为条件的 ' + right(a) + ' 概率是 0，没有可用的分母，条件概率未定义。'
            : 'The conditioning event ' + right(a) + ' has probability zero. The conditional probability is undefined.';
    if (a.op === 'conditional') {
        const x = left(a), y = right(a);
        if (!a.left)
            return zh ? '只给了 ' + y + ' 和交集的概率。反过来问时，' + x + ' 的概率还不知道。' : 'The probability of ' + x + ' is missing. The reverse conditional is not determined.';
        if (!a.left.n)
            return zh ? '只在 ' + y + ' 里找，其中没有 ' + x + '。' : 'Look within ' + y + '. There is no ' + x + ' there.';
        const reverse = ratio(a.numer, mul(a.left, a.total));
        if (a.mode === 'count' && a.rows.length === 2 && a.cols.length === 2) {
            const size = count(a, mul(a.left, a.total)), top = count(a, a.numer);
            return zh ? '换成已知“' + x + '”，分母就换成 ' + size + '。其中仍有 ' + top + ' 符合“' + y + '”，占 ' + readable(reverse) + '。'
                : 'Given ' + x + ', the denominator is ' + size + '. The same ' + top + ' also meet ' + y + ', now ' + readable(reverse) + '.';
        }
        if (a.draw)
            return zh ? '交换条件后，改在“' + drawName(x) + '”的搭配里找“' + drawName(y) + '”，结果是 ' + readable(reverse) + '。'
                : 'Swap the condition to ' + x + '. The same overlap now accounts for ' + readable(reverse) + '.';
        return zh ? '对调后交集没变，分母换成了“' + x + '”的全部，结果是 ' + readable(reverse) + '。'
            : 'Use all ' + y + ' as the denominator. Reversing the condition gives ' + pct(reverse) + '.';
    }
    if (a.op === 'union')
        return zh ? '同时满足两个条件的结果只算一次。' : 'An outcome in both events counts once.';
    if (a.op === 'joint')
        return zh ? '同时满足两件事的部分要和整个样本空间比。' : 'Compare the overlap with the full sample space.';
    if (a.op === 'independent')
        return zh ? '把交集的概率和两事件概率的乘积直接比较。' : 'Compare the intersection with the product of the marginal probabilities.';
    return zh ? '把所有满足条件的结果合起来，和整体比。' : 'Compare the combined weight of all matching outcomes with the whole.';
}
export function askLabel(a, zh) {
    if (a.op === 'independent')
        return zh ? left(a) + ' 和 ' + right(a) + ' 独立吗？' : 'Are ' + left(a) + ' and ' + right(a) + ' independent?';
    if (a.op === 'conditional' && zh && a.draw)
        return '已知' + drawName(right(a)) + '，' + drawName(left(a)) + '的概率是多少？';
    if (a.op === 'conditional' && zh && a.target.kind === 'row' && /袋|盒|仓|厂|箱|车间/.test(left(a)))
        return '已知是' + right(a) + '，来自' + left(a) + '的概率是多少？';
    if (a.op === 'conditional')
        return zh ? '已知“' + right(a) + '”，其中“' + left(a) + '”占多少？' : 'Given ' + right(a) + ', what share is ' + left(a) + '?';
    if (a.op === 'joint')
        return zh ? '同时满足 ' + left(a) + ' 和 ' + right(a) + ' 的概率是多少？' : 'What is the probability of both ' + left(a) + ' and ' + right(a) + '?';
    if (a.op === 'union')
        return zh ? '满足 ' + left(a) + ' 或 ' + right(a) + ' 至少一个的概率是多少？' : 'What is the probability of ' + left(a) + ' or ' + right(a) + ' or both?';
    if (zh && a.mode === 'count' && !a.rows.length)
        return '随机取 1 个，取到“' + left(a) + '”的概率是多少？';
    return zh ? '“' + left(a) + '”出现的概率是多少？' : 'What is the probability of ' + left(a) + '?';
}
export function prediction(a, zh) {
    if (!a.answer)
        return;
    const reason = why(a, zh), topic = askLabel(a, zh);
    if (a.op === 'independent')
        return { label: topic, prompt: topic, choices: zh ? ['独立', '不独立'] : ['Independent', 'Dependent'], value: a.independent ? 0 : 1, reason };
    const fraction = numeric(mul(a.answer, hundred));
    if (fraction !== 0 && fraction < 1e-7 || fraction !== 100 && fraction > 99.99999)
        return;
    const rounded = Number(fraction.toPrecision(6));
    return { prompt: topic, label: topic + (rounded === fraction ? '' : zh ? '（百分数取 6 位有效数字）' : ' (6 significant figures in %)'),
        value: rounded, unit: '%', reason };
}
function first(a, zh) {
    if (a.draw)
        return a.draw.replace ? zh ? '每次拿完都放回，第 2 次可选的数量不变。' : 'With replacement the second draw has all objects available.'
            : zh ? '第 1 次拿走哪一类，第 2 次就只有这一类少 1 个。' : 'Without replacement only the chosen category loses one object on the next draw.';
    if (a.mode === 'tree')
        return zh ? '先看来源占多大，再看每个来源内部怎么分。分支上的百分比各有自己的分母。'
            : 'First compare the sources. A percentage on a branch applies only within its source.';
    if (a.pair)
        return zh ? '先把两个事件共用的部分找出来，其他部分要分开算。'
            : 'Locate the overlap first. Keep the remaining parts separate.';
    if (a.mode === 'uniform')
        return zh ? '把每个可能的结果单独列出来。同一个点可以同时属于两个事件。'
            : 'List each possible outcome once. A point can belong to both events.';
    if (a.rows.length)
        return zh ? '先把两种分类对起来。每一格同时带着行名和列名。'
            : 'Read both classifications together. Each cell belongs to one row and one column.';
    return zh ? '先核对每种结果占多少。可能性不一定一样大。' : 'Check the weight of each outcome. The outcomes need not be equally likely.';
}
export function contribution(a, zh) {
    const k = a.hit.findIndex((v, i) => v && a.atoms[i].mass.n !== 0n);
    const t = a.atoms[k >= 0 ? k : 0];
    if (a.draw && t.row !== undefined && t.col !== undefined) {
        const stock = a.draw.stock[t.row], second = a.draw.indices[t.col];
        const rest = a.draw.stock[second].n - (!a.draw.replace && t.row === second && stock.n ? 1n : 0n);
        const pieces = show(stock) + ' × ' + rest + ' = ' + show(t.mass);
        return zh ? t.name + '，按顺序有 ' + pieces + ' 种搭配。' : t.name + ' gives ' + pieces + ' ordered pairs.';
    }
    if (a.mode === 'tree' && t.row !== undefined && t.col !== undefined) {
        const r = a.branches[t.row], c = a.cols[t.col];
        const terms = readable(r.prior) + ' × ' + readable(r.rates[t.col]) + ' = ' + readable(t.mass);
        return zh ? '顺着' + r.name + '这一支走，属于“' + c.name + '”的部分占全部的 ' + terms + '。' : r.name + ' contributes ' + terms + ' of the whole through ' + c.name + '.';
    }
    if (a.pair)
        return zh ? '交集占整体的 ' + pct(a.pair.both) + '。同一份交集只画一次。' : 'The overlap makes up ' + pct(a.pair.both) + ' of the whole. Draw it only once.';
    if (a.op === 'event')
        return zh ? '蓝色斜纹标出了“' + left(a) + '”对应的结果。' : 'Highlight the outcomes in ' + left(a) + ' and compare their sizes.';
    return zh ? '把“' + left(a) + '”和“' + right(a) + '”放在同一张图里。看看哪些格子同时满足两项。' : 'Find ' + left(a) + ' and ' + right(a) + ' on the same sample space.';
}
export function denominator(a, zh) {
    if (a.issue)
        return why(a, zh);
    if (a.op === 'conditional') {
        const label = count(a, a.denom);
        return zh ? '现在只留 ' + right(a) + '。这部分合起来是 ' + label + '，要把它当成新的整体。'
            : 'Keep only ' + right(a) + '. Its ' + label + ' becomes the new whole.';
    }
    if (a.op === 'independent')
        return zh ? '如果独立，交集应当占 ' + pct(a.left) + ' × ' + pct(a.right) + ' → ' + pct(a.product) + '。'
            : 'Under independence the overlap would be ' + pct(a.left) + ' × ' + pct(a.right) + ' → ' + pct(a.product) + '.';
    return zh ? '分母仍然是整体 ' + count(a, a.total) + '。' + why(a, true) : 'The denominator remains the full ' + count(a, a.total) + '. ' + why(a, false);
}
export function answer(a, zh) {
    if (!a.answer)
        return why(a, zh);
    if (a.op === 'independent')
        return independentText(a, zh);
    const top = count(a, a.numer), bottom = count(a, a.denom), result = pct(a.answer);
    if (!zh)
        return notation(a) + ' compares ' + top + ' with ' + bottom + '. The result is ' + result + '.';
    if (a.op === 'conditional') {
        if (a.draw)
            return '“' + drawName(right(a)) + '”有 ' + bottom + ' 种搭配，其中 ' + top + ' 种满足“' + drawName(left(a)) + '”，占' + spoken(result) + '。';
        if (a.asProbability && !a.expected)
            return '交集占全部的 ' + top + '，把它放到 ' + bottom + ' 这部分里看，就占' + spoken(result) + '。';
        return '只数“' + right(a) + '”这一组。总共 ' + bottom + '，其中 ' + top + ' 符合“' + left(a) + '”，占' + spoken(result) + '。';
    }
    return a.asProbability && !a.expected ? '把符合条件的各部分加起来，占整体的 ' + spoken(result) + '。'
        : '整个样本空间合计 ' + bottom + '，符合条件的有 ' + top + '，占' + spoken(result) + '。';
}
export function describe(a, at, zh) {
    return at < 1 ? first(a, zh) : at === 1 ? contribution(a, zh) : at === 2 ? denominator(a, zh) : answer(a, zh);
}
export function study(scene, zh) {
    const a = evaluate(scene), at = scene.at ?? end, caption = describe(a, at, zh);
    const facts = [caption, sourceNote(a, zh), askLabel(a, zh)];
    if (a.draw)
        facts.push((a.draw.replace ? zh ? '放回' : 'With replacement' : zh ? '不放回' : 'Without replacement') + ' · ' + a.rows.map((r, i) => r.name + ' ' + show(a.draw.stock[i])).join(', '));
    if (a.mode === 'tree')
        for (const r of a.branches)
            facts.push(r.name + ' ' + pct(r.prior) + ' → ' + r.rates.map((q, i) => a.cols[i].name + ' ' + (r.units ? show(r.units[i]) + ' · ' : '') + pct(q)).join(', '));
    if (a.pair) {
        const pair = a.pair;
        if (pair.pa)
            facts.push('P(' + pair.a.name + ') ' + pct(pair.pa));
        if (pair.pb)
            facts.push('P(' + pair.b.name + ') ' + pct(pair.pb));
        facts.push(pair.kind + (pair.supplied ? ' ' + pct(pair.supplied) : ''));
    }
    if (at > 0 || !a.pair && !a.draw && a.mode !== 'tree')
        facts.push(a.atoms.map(t => t.name + ' ' + count(a, t.mass)).join(' · '));
    if (at >= 2 && !a.issue)
        facts.push((zh ? '分母 ' : 'Denominator ') + count(a, a.denom));
    if (at === end)
        facts.push(why(a, zh));
    return { end, caption, prediction: prediction(a, zh), facts };
}
//# sourceMappingURL=chance-report.js.map