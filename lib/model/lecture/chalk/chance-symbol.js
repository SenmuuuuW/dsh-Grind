import { complement, eq, fail, literal, one, sub } from './chance-mass.js';
import { askFrom, escape, namedCols, negated, positive, regex, requests, withoutFormulas } from './chance-read.js';
const missing = '不能只从两个边缘概率推出交集。需要交集、条件概率或明确的独立条件。Give the overlap, a conditional probability or stated independence.';
const ambiguous = '这几条概率还不能唯一确定所问的部分。请核对给定事件与条件。Check event order and supplied probabilities.';
const unique = (l) => [...new Set(l)];
export function binarySources(source, evidence, p, yes, no, zh) {
    const not = zh ? '非' : 'Not ';
    return [...namedCols([evidence, not + evidence]),
        { kind: 'row', id: 'r1', name: source, prior: literal(p), hit: literal(yes) },
        { kind: 'row', id: 'r2', name: not + source, rest: true, hit: literal(no) }];
}
function infer(priors, rels, zh) {
    if (rels.length !== 2 || rels.some(r => r.op !== 'conditional'))
        return;
    const [f, g] = rels;
    const given = positive(f.y), target = positive(f.x);
    if (positive(g.y) !== given || negated(f.y) === negated(g.y) || positive(g.x) !== target || given === target)
        return;
    const base = priors.get(given);
    if (!base || priors.size !== 1)
        fail('还需给出来源的基率，并只给一组可信数据。Supply the base rate and just the two branch rates.');
    if (base.n === 0n || base.n === base.d)
        fail('给定条件之一的概率为 0，不能用该条件概率作分支。A supplied conditional has zero conditioning probability.');
    const rate = (not) => {
        const r = rels.find(t => negated(t.y) === not);
        return negated(r.x) ? complement(r.supply) : r.supply;
    };
    return binarySources(given, target, base, rate(false), rate(true), zh);
}
/** Infer the order from the question clause only. Never use the order of the supplied equations. */
function proseQuestion(text, names) {
    if (!/求|问|(?:发生)?的?概率|条件下|给定|若|如果|发生时|given|\bfind\b|chance|probability/i.test(text))
        return;
    const labels = [...new Set(names)].sort((a, b) => b.length - a.length);
    const re = regex('(?<![a-zA-Z])(?:非|¬|not\\s+)?(?:' + labels.map(escape).join('|') + ')(?![a-zA-Z])', 'g');
    const hits = [...text.matchAll(re)];
    if (!hits.length) {
        if (names.length !== 2)
            return;
        const [x, y] = names;
        if (/至少[1一]个|并集|either event|at least one|union/i.test(text))
            return { op: 'union', x, y };
        if (/都不发生|均不发生|全不发生|neither event/i.test(text))
            return { op: 'joint', x: '¬' + x, y: '¬' + y };
        if (/同时发生|都发生|交集|both events|intersection/i.test(text))
            return { op: 'joint', x, y };
        if (/只有[1一]个|恰好[1一]个|exactly one/i.test(text))
            fail(ambiguous);
        return;
    }
    if (/不发生|不出现|未出现|未发生|does not|doesn’t/i.test(text))
        fail(ambiguous);
    if (hits.length === 1)
        return { op: 'event', x: hits[0][0] };
    if (hits.length > 2)
        fail(ambiguous);
    const [a, b] = hits;
    const bridge = text.slice(a.index + a[0].length, b.index);
    if (/同时|交集|并且|同时发生|两者都|both|intersection/i.test(text) || /且|∩/.test(bridge))
        return { op: 'joint', x: a[0], y: b[0] };
    if (/至少1个|至少一个|并集|union/i.test(text) || /或|∪|\bor\b/.test(bridge))
        return { op: 'union', x: a[0], y: b[0] };
    if (/独立|independent/i.test(text))
        return { op: 'independent', x: a[0], y: b[0] };
    const reverse = /在|已知|若|给定|假设|条件是|given|when|if\b/i.test(bridge);
    if (!reverse && !/已知|条件下|时|若|假设|给定|观察到|如果|given|when|if\b/i.test(text))
        fail(ambiguous);
    return { op: 'conditional', x: reverse ? a[0] : b[0], y: reverse ? b[0] : a[0] };
}
export function symbolic(raw, forms, zh) {
    const given = forms.filter(f => f.supply), qs = forms.filter(f => !f.supply);
    if (!given.length)
        return;
    const rest = withoutFormulas(raw, forms)
        .replace(/2个事件|1个事件|第\d+问|1次|2事件|至少1个/g, '');
    if (/[\d%]/.test(rest))
        fail('还有条件没有对应上。请用概率等式逐条写明。Some supplied numbers are unaccounted for.');
    const prior = new Map(), rels = [];
    for (const f of given) {
        if (f.supply.n < 0n || f.supply.n > f.supply.d)
            fail('概率必须在 0 与 1 之间。A probability must lie between 0 and 1.');
        if (f.op === 'event') {
            const name = positive(f.x), p = negated(f.x) ? complement(f.supply) : f.supply;
            if (prior.has(name) && !eq(prior.get(name), p))
                fail('同一事件的概率矛盾。Inconsistent marginal probabilities.');
            prior.set(name, p);
        }
        else
            rels.push(f);
    }
    const all = unique(given.flatMap(f => f.y ? [positive(f.x), positive(f.y)] : [positive(f.x)]));
    const independent = /是否(?:相互)?独立|判断(?:.{0,16})?独立|独立吗|独立么|独立性|独立[?？]|are .+ independent|test for independence/i.test(rest);
    const assume = !independent && !/不独立|非独立|未必|若独立|if independent|not independent/i.test(rest) && /相互独立|彼此独立|独立事件|[A-Z甲乙]\s*独立(?:[，,。; ]|$)|(?:are|assume|assuming) independent/i.test(rest);
    const root = rels.find(r => r.op === 'conditional');
    const query = qs.at(-1);
    let parts = infer(prior, rels, zh);
    let fallback;
    if (parts && root) {
        fallback = /全概率|total probability/i.test(raw) ? { op: 'event', x: positive(root.x) } : { op: 'conditional', x: positive(root.y), y: positive(root.x) };
    }
    else if (all.length === 2) {
        const [a, b] = all;
        const first = prior.get(a), second = prior.get(b);
        const r = rels[0];
        if (rels.length > 1)
            fail(ambiguous);
        if (!r && !assume)
            fail(missing);
        const pair = { id: 'joint', kind: 'pair', left: 'a', right: 'b' };
        if (r) {
            if (negated(r.x) || negated(r.y))
                fail('请给出正向的交集或条件概率，再选择补集。Give an uncomplemented pair relationship.');
            if (r.op === 'joint')
                pair.both = literal(r.supply);
            else if (r.op === 'union' && first && second) {
                const joint = sub(first, sub(r.supply, second));
                if (joint.n < 0n)
                    fail('并集不能大于两个事件概率之和。Union exceeds the sum of the marginals.');
                pair.both = literal(joint);
            }
            else if (r.op === 'conditional')
                pair[r.x === a ? 'aGivenB' : 'bGivenA'] = literal(r.supply);
            else
                fail(ambiguous);
            if (assume)
                fail('同时给出了独立和另一条关系，请先核对条件是否重复。Check the redundant independence assumption.');
        }
        else
            pair.independent = true;
        parts = [{ id: 'a', kind: 'event', name: a, ...first ? { prob: literal(first) } : {} },
            { id: 'b', kind: 'event', name: b, ...second ? { prob: literal(second) } : {} }, pair];
        fallback = independent ? { op: 'independent', x: a, y: b } : assume || r?.op === 'conditional' ? { op: 'joint', x: a, y: b }
            : second ? { op: 'conditional', x: a, y: b } : { op: 'conditional', x: b, y: a };
    }
    else if (all.length === 1 && prior.size === 1 && !rels.length && !independent) {
        const x = all[0], p = prior.get(x);
        parts = [{ kind: 'point', id: 'a', name: x, prob: literal(p) }, { kind: 'point', id: 'b', name: (zh ? '非' : 'Not ') + x, prob: literal(sub(one, p)) }];
        fallback = { op: 'event', x: '¬' + x };
    }
    else
        fail(ambiguous);
    if (qs.length > 1 && !(qs.length === 2 && qs[0].op === 'conditional' && qs[1].op === 'conditional' && qs[0].x === qs[1].y && qs[1].x === qs[0].y))
        fail('先选一个所求事件，再切换条件。Choose a single event or compare the two opposite conditionals.');
    const natural = query || independent ? undefined : proseQuestion(raw.slice(given.at(-1).end), all);
    const question = askFrom(query ?? natural ?? fallback, requests(parts));
    return { parts: [...parts, question] };
}
//# sourceMappingURL=chance-symbol.js.map