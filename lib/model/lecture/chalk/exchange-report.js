import { compute, frame, moved } from './exchange-model.js';
import { eq, rational, show, value } from './exchange-number.js';
export const noun = (name, zh) => /^\d+$/.test(name) ? (zh ? '状态 ' : 'State ') + name : name;
export const equilibriumValue = (a, q, i) => 'P(' + a.states[i].name + ') = ' + exactShort(q);
const labels = {
    day: ['天', 'day'], week: ['周', 'week'], month: ['月', 'month'], year: ['年', 'year'],
    turn: ['轮', 'round'], step: ['步', 'step'], period: ['期', 'period'],
};
export function period(a, n, zh) {
    const unit = a.unit ?? (a.probability ? 'step' : 'period');
    const u = Object.hasOwn(labels, unit) ? labels[unit][zh ? 0 : 1] : unit;
    return zh ? '第 ' + n + ' ' + u : u + ' ' + n;
}
export const amounts = (a, row) => row.map((q, i) => a.states[i].name + ' ' + show(q)).join(' · ');
export function exactShort(f) {
    const txt = show(f);
    if (!txt.startsWith('≈') || f.d.toString().length > 80)
        return txt;
    const pair = rational(f);
    return pair.length <= 12 ? pair : txt;
}
export const distributionNote = (a, zh) => a.probability ?
    zh ? '这里画的是概率。单次只会处在一个状态。' : 'These are probabilities. One trial occupies one state.'
    : zh ? '按比例分配。若分的是人或车等个体，小数表示期望数量。' : 'Proportional amounts. Fractional headcounts are expectations.';
export function forecast(a, zh) {
    if (a.onlySteady)
        return { label: zh ? '这样的平稳分布只有一个吗？' : 'Is the stationary distribution unique?',
            value: a.result.groups.length === 1 ? 0 : 1, choices: zh ? ['唯一', '有多个'] : ['Unique', 'Several'] };
    if (!a.steps)
        return;
    if (a.ask === 'limit')
        return { label: zh ? '照这些比例一直转下去，会怎样？' : 'What happens to this distribution in the long run?',
            value: a.result.fixed ? 2 : a.result.period === 1 ? 0 : 1,
            choices: zh ? ['趋近一组固定值', '一直来回变', '从开始就不变'] : ['Approaches a fixed set of values', 'Keeps cycling', 'Starts and stays fixed'] };
    const t = period(a, a.steps, zh);
    if (a.ask === 'largest') {
        const choices = a.states.map(s => s.name);
        choices.push(zh ? '并列' : 'Tie');
        return { label: zh ? t + ' 哪一处最多？' : 'Which state has the largest share at ' + t + '?',
            value: a.leaders.length === 1 ? a.leaders[0].index : a.states.length, choices };
    }
    const f = a.finish[a.target], v = value(f), name = a.states[a.target].name;
    if (f.n !== 0n && Math.abs(v) < 1e-9)
        return;
    const rounded = Number(v.toPrecision(6));
    const label = zh ? t + '，' + noun(name, true) + (a.probability ? ' 的概率是多少？' : ' 有多少？')
        : 'What is the ' + (a.probability ? 'probability' : 'amount') + ' at ' + noun(name, false) + ' in ' + t + '?';
    return { label: label + (rounded === v ? '' : zh ? '（取 6 位有效数字）' : ' (6 significant figures)'), value: rounded, unit: a.measure };
}
export function firstRule(a, zh) {
    if (a.onlySteady)
        return zh ? '从每一行读出发状态。要找的是转一次以后各处的比例都不变的分布。'
            : 'Each row is a starting state. Find shares that remain unchanged after one step.';
    const m = a.moves.find(x => x.from === a.target && x.rate.n > 0n && a.initial[x.from].n !== 0n) ??
        a.moves.find(x => x.to === a.target && x.rate.n > 0n && a.initial[x.from].n !== 0n) ??
        a.moves.find(x => x.rate.n > 0n && a.initial[x.from].n !== 0n);
    const src = a.states[m?.from ?? a.target];
    if (!m)
        return zh ? src.name + ' 期初有 ' + show(src.amount) + '，没有转出去的部分就留在原处。'
            : src.name + ' starts at ' + show(src.amount) + '. Anything not transferred stays there.';
    const percentage = show(m.rate, true), name = a.states[m.to].name;
    return zh ? '从 ' + src.name + ' 这一行读。期初的 ' + show(src.amount) + ' 里，有 ' + percentage + ' 转到 ' + name + '。'
        : 'Read the row for ' + src.name + '. Of its starting ' + show(src.amount) + ', ' + percentage + ' goes to ' + name + '.';
}
export function firstTransfer(a, f, zh) {
    const chosen = a.moves.filter(m => m.rate.n > 0n);
    const m = chosen.find(x => x.from === a.target && f.src[x.from].n > 0n) ??
        chosen.find(x => x.to === a.target && f.src[x.from].n > 0n) ?? chosen.find(x => f.src[x.from].n > 0n) ?? chosen[0];
    if (!m)
        return zh ? '没有转出，各处都保留原来的量。' : 'No transfers. Each state keeps its starting amount.';
    const reverse = chosen.find(x => x.from === m.to && x.to === m.from);
    const other = reverse ?? chosen.find(x => x.from !== m.from);
    const name = a.states[m.from].name + ' → ' + a.states[m.to].name;
    const data = show(f.src[m.from]) + ' × ' + show(m.rate, true) + ' → ' + show(f.cells[m.from][m.to]);
    const suffix = other ? (zh ? '。' + a.states[other.from].name + ' 也按原来的 ' + show(f.src[other.from]) + ' 算，转给 ' + a.states[other.to].name + ' ' + show(f.cells[other.from][other.to]) + '。'
        : '. ' + a.states[other.from].name + ' also uses its original ' + show(f.src[other.from]) + ' and sends ' + show(f.cells[other.from][other.to]) + ' to ' + a.states[other.to].name + '.')
        : (zh ? '。刚转来的要等到下一期才能再转。' : '. New arrivals can move only next period.');
    return name + (zh ? ' 用期初值 ' : ' uses its starting amount ') + data + suffix;
}
export function account(a, f, i, zh) {
    const row = moved(a, f, i), name = noun(a.states[i].name, zh);
    return zh ? name + ' 留下 ' + show(row.kept) + '，从别处转来 ' + show(row.received) + '，合计 ' + show(f.dst[i]) + '。'
        : name + ' keeps ' + show(row.kept) + ' and receives ' + show(row.received) + ', giving ' + show(f.dst[i]) + '.';
}
export function eventual(a, zh) {
    const result = a.result;
    const outcome = result.mean.map((x, i) => a.probability ? equilibriumValue(a, x, i) : noun(a.states[i].name, zh) + ' = ' + exactShort(x)).join(zh ? '、' : ', ');
    const unique = result.groups.length === 1;
    if (a.onlySteady) {
        if (!unique)
            return zh ? '有 ' + result.groups.length + ' 组独立的平稳分布。任选一组，或按比例混合，转一次都不变。'
                : 'There are ' + result.groups.length + ' separate stationary distributions. Any mixture also remains stationary.';
        const cycles = result.groups[0].period > 1;
        return (zh ? '唯一的平稳分布为 ' : 'The unique stationary distribution is ') + outcome +
            (cycles ? (zh ? '。换个初值仍可能来回变。' : '. Other starts can keep cycling.') : (zh ? '。' : '.'));
    }
    if (result.fixed)
        return zh ? '这组初值已经平衡。每处转入和转出相等。' : 'This start is stationary. Each state receives as much as it sends.';
    if (result.period > 1)
        return zh ? '长期仍按 ' + result.period + ' 期循环。' + outcome + ' 是长期平均，逐期看不会停在那里。'
            : 'The limiting cycle has ' + result.period + ' phases. ' + outcome + ' gives the time average. Individual periods do not settle there.';
    const exact = a.finish.every((q, i) => eq(q, result.mean[i]));
    return zh ? '从这组初值出发，' + (exact ? '已达到 ' : '长期趋向 ') + outcome + '。' + (unique ? '' : '换起点可能会变。')
        : 'From this start, the distribution ' + (exact ? 'has reached ' : 'approaches ') + outcome + '.' + (unique ? '' : ' A different start can change the result.');
}
export function caption(a, f, zh) {
    if (f.phase === 'inputs')
        return firstRule(a, zh);
    if (f.phase === 'depart')
        return firstTransfer(a, f, zh);
    if (f.at === a.end && a.ask === 'limit')
        return eventual(a, zh);
    if (f.at === a.end && a.ask === 'largest') {
        const best = a.leaders.map(s => s.name).join(zh ? '、' : ', ');
        return zh ? best + (a.leaders.length > 1 ? ' 并列最多，都是 ' : ' 最多，达到 ') + show(a.finish[a.leaders[0].index]) + '。'
            : best + ' has the largest share at ' + show(a.finish[a.leaders[0].index]) + '.';
    }
    return account(a, f, a.target, zh);
}
export function inspect(scene, zh) {
    const a = compute(scene), f = frame(a, scene.at);
    const cue = caption(a, f, zh);
    const facts = [cue, (zh ? '总量 ' : 'Total ') + show(a.total) + (a.measure ? ' ' + a.measure : ''), distributionNote(a, zh)];
    if (!a.onlySteady || f.at > 0)
        facts.push((a.onlySteady ? (zh ? '平稳解 1' : 'Stationary 1') : period(a, f.before, zh)) + ' · ' + amounts(a, f.src));
    for (const s of a.states) {
        const i = s.index;
        facts.push(s.name + ' → ' + a.matrix[i].map((r, j) => r.n === 0n ? '' : a.states[j].name + ' ' + show(r, true) +
            (f.phase === 'inputs' ? '' : ' (' + show(f.cells[i][j]) + ')')).filter(Boolean).join(' · '));
    }
    if (f.phase === 'arrive')
        facts.push(period(a, f.after, zh) + ' · ' + amounts(a, f.dst));
    if (f.at === a.end && a.ask === 'limit' && f.phase !== 'inputs') {
        facts.push(...a.result.groups.map((g, i) => (zh ? '平稳分布 ' : 'Stationary distribution ') + (i + 1) + ' · ' + amounts(a, g.stationary)));
    }
    return { facts, end: a.end, caption: cue, prediction: forecast(a, zh) };
}
//# sourceMappingURL=exchange-report.js.map