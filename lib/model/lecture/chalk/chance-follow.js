import { askedCounts } from './chance-count.js';
import { evaluate } from './chance-model.js';
import { askFrom, change, formulas, matchName, normalize, number, regex } from './chance-read.js';
import { membership, patchScene, prior, rates, replaceProbability, resolved, select, single, swap, valueOf } from './chance-change.js';
import { complement, fail, literal, mass, mul, read } from './chance-mass.js';
const unsure = '还不能确定要改哪一项。请说清事件或对应的行、列与新值。Name the exact event or cell to change.';
const shorten = (name) => name.replace(/(车间|生产线|产线|工厂|分组|仓库|袋|盒|箱|仓|厂|球|组|色|件)$/, '');
function matches(s, items) {
    const pos = (n) => s.toLowerCase().indexOf(n.toLowerCase());
    const all = items.map(r => ({ ...r, at: pos(r.name) })).filter(r => r.at >= 0).sort((a, b) => a.at - b.at);
    if (all.length)
        return all.filter(r => !all.some(x => x.name.length > r.name.length && x.at <= r.at && x.at + x.name.length >= r.at + r.name.length));
    return items.filter(r => shorten(r.name) && pos(shorten(r.name)) >= 0);
}
function one(s, items) {
    const found = matches(s, items);
    if (found.length === 1)
        return found[0];
}
function conditional(a, s, row, col, q) {
    const p = s.parts.find(t => t.id === row), j = a.cols.findIndex(t => t.id === col);
    if (j === -1)
        fail(unsure);
    if (p.hit !== undefined)
        return [single(p, 'hit', j === 0 ? q : complement(q))];
    return [rates(p, j, q)];
}
function formula(a, s, f) {
    if (!f.supply) {
        const ask = askFrom(f, a.events, a.askId);
        return [select(a, f.op, String(ask.target), ask.given, ask.not === true, ask.notGiven === true)];
    }
    const x = matchName(f.x, a.events), y = f.y ? matchName(f.y, a.events) : undefined;
    const value = x.not ? complement(f.supply) : f.supply;
    if (f.op === 'event') {
        if (a.mode === 'tree' && a.rows.some(r => r.id === x.id))
            return prior(a, s, x.id, value);
        if (a.pair)
            return [{ id: x.id, prob: literal(value) }];
        if (a.mode === 'joint' && !a.rows.length)
            return replaceProbability(s, a, x.id, value);
    }
    if (f.op === 'conditional' && y && !y.not) {
        if (a.mode === 'tree' && a.rows.some(r => r.id === y.id))
            return conditional(a, s, y.id, x.id, value);
        if (a.pair && a.pair.kind === (x.id === a.pair.a.id ? 'aGivenB' : 'bGivenA') && x.id !== y.id)
            return [{ id: a.pair.id, [a.pair.kind]: literal(value) }];
    }
    if (f.op === 'joint' && y && !y.not && !x.not && x.id !== y.id && a.pair?.kind === 'both')
        return [{ id: a.pair.id, both: literal(value) }];
    fail(unsure);
}
function numbers(a, s, raw) {
    const n = [...raw.matchAll(regex(number))];
    const scale = /翻倍|加倍|减半|double|halve/i.test(raw);
    if (n.length !== (scale ? 0 : 1))
        fail(unsure);
    function updated(old, prob = true) {
        if (!scale)
            return read(n[0][0], '新值', prob ? 'probability' : 'count');
        return mul(old, /减半|halve/i.test(raw) ? mass(1n, 2n) : mass(2n));
    }
    const row = one(raw, a.rows), col = one(raw, a.cols);
    const p = row ? s.parts.find(t => t.id === row.id) : undefined;
    if (a.draw) {
        const index = a.rows.map(r => r.name.replace(/^(?:第 1 次|First) · /, '')).findIndex(name => raw.includes(name));
        if (index < 0)
            fail(unsure);
        return [{ id: a.rows[index].id, stock: literal(updated(a.draw.stock[index], false)) }];
    }
    if (a.mode === 'tree') {
        if (/误报|漏报|漏检|检出率|命中率|true positive|false alarm|false positive|recall/i.test(raw)) {
            if (!/报警|Alarm/i.test(a.cols[0].name) || a.rows.length !== 2)
                fail(unsure);
            const i = /误报|false alarm|false positive/i.test(raw) ? 1 : 0;
            const miss = /漏检|漏报/i.test(raw), old = a.branches[i].rates[0];
            return conditional(a, s, a.rows[i].id, a.cols[0].id, miss ? complement(updated(complement(old))) : updated(old));
        }
        if (/基率|先验|基础概率|先验概率|基准率|总占比|供货占比|来源占比|base rate|prior/i.test(raw)
            || row && !col && /占比|份额|供应|产量|占|share/i.test(raw) && !/次品|瑕疵|报警|加急|通过|合格/.test(raw)) {
            const src = row ?? (a.rows.length === 2 && s.parts.some(p => p.rest) ? a.rows[0] : undefined);
            if (!src)
                fail(unsure);
            const x = a.branches.find(r => r.id === src.id);
            return prior(a, s, src.id, updated(x.prior));
        }
        if (row && col && p) {
            if (p.units !== undefined) {
                const j = a.cols.findIndex(c => c.id === col.id);
                if (/占比|比例|率|%|fraction|share/i.test(raw))
                    fail(unsure);
                return [single(p, 'units', updated(valueOf(p, 'units', j), false), j)];
            }
            const old = a.branches.find(r => r.id === row.id).rates[a.cols.findIndex(c => c.id === col.id)];
            return conditional(a, s, row.id, col.id, updated(old));
        }
    }
    if (a.mode === 'count' && row && col && p) {
        const j = a.cols.findIndex(c => c.id === col.id);
        return [single(p, 'counts', updated(valueOf(p, 'counts', j), false), j)];
    }
    if (a.mode === 'count' && !a.rows.length) {
        const point = one(raw, a.atoms);
        if (point)
            return [{ id: point.id, count: literal(updated(a.atoms.find(t => t.id === point.id).mass, false)) }];
    }
    if (a.mode === 'uniform' && a.rows.length && a.target.kind === 'event' && /点数和|和[改为变]|sum/i.test(raw) && n[0]) {
        const event = s.parts.find(p => p.kind === 'event' && p.axis === 'sum' && p.test === 'eq');
        const next = Number(n[0][0]);
        if (event && Number.isSafeInteger(next) && next >= 0 && next < 100) {
            return [{ id: event.id, cut: next }];
        }
    }
    fail(unsure);
}
export function follow(q) {
    const raw = q.previous;
    if (raw?.domain !== 'chance')
        return;
    const text = normalize(q.text).replace(/(\bP(?:r)?\s*\([^()]+\))\s*(?:改为|改成|调成|调到|改到|变为|设为|变成|to)\s*/gi, '$1='), fs = formulas(text);
    const swapping = /反过来|反一下|反着|倒过来|互换|对调|调换|反向|reverse|other way|swap/i.test(text);
    const changeValue = change.test(text) || /减半|翻倍|加倍|改成|改为|改到|调为|变为|改[到为至]?[\d.%]|double|halve/i.test(text);
    // A fresh supplied sample must not be answered from the previous picture just
    // because its question repeats a colour, a class name, or the word “given”.
    if (!fs.length && /\d/.test(text)) {
        const quantities = [...text.matchAll(regex(number))];
        const editMember = /加入|去掉|移除|删掉|remove|add .+ to/i.test(text);
        if (quantities.length > 1 || !changeValue && !editMember)
            return;
    }
    if (fs.length >= 2 || fs.length === 1 && fs[0].supply && !changeValue && text.length - fs[0].end + fs[0].at > 8)
        return;
    const s = resolved(raw), a = evaluate(s);
    const countAsk = a.mode === 'count' && a.rows.length === 2 && a.cols.length === 2 && !/\d|%/.test(text) && !fs.length ? askedCounts(text, a.rows, a.cols) : undefined;
    let edits = [];
    if (a.draw && /放回|replacement|put it back/i.test(text) && !fs.length && !/\d/.test(text) && text.length < 32) {
        const replace = !/不放回|无放回|without replacement/.test(text);
        edits = [{ id: a.draw.id, replace }];
    }
    else if (fs[0]) {
        const rest = text.slice(0, fs[0].at) + text.slice(fs[0].end);
        if (/\d/.test(rest))
            return;
        edits = formula(a, s, fs[0]);
    }
    else if (/加入|加上|去掉|移除|增加|删掉|remove|add .+ to/i.test(text) && !a.rows.length && !a.pair) {
        const event = one(text, a.events.filter(r => r.kind === 'event'));
        const point = one(text, a.atoms);
        if (!event || !point)
            fail(unsure);
        edits = [membership(a, event.id, a.atoms.findIndex(r => r.id === point.id), !/去掉|移除|删掉|remove/i.test(text))];
    }
    else if (changeValue && (/\d/.test(text) || /翻倍|减半|加倍|double|halve/i.test(text))) {
        edits = numbers(a, s, text);
    }
    else if (countAsk)
        edits = [select(a, 'conditional', countAsk.target, countAsk.given)];
    else if (swapping)
        edits = [swap(a)];
    else if (/召回率|精确率|准确率|recall|precision|accuracy/i.test(text) && a.rows.some(r => /实际为正|Actual \+/.test(r.name))) {
        if (/准确率|accuracy/i.test(text)) {
            const correct = a.events.find(e => /预测正确|Correct/.test(e.name));
            if (!correct)
                fail(unsure);
            edits = [select(a, 'event', correct.id)];
        }
        else {
            const recall = /召回率|recall/i.test(text);
            edits = [select(a, 'conditional', a[recall ? 'cols' : 'rows'][0].id, a[recall ? 'rows' : 'cols'][0].id)];
        }
    }
    else if (changeValue || /已知|给定|补集|交集|并集|独立吗|呢[？?]?$|how about|given\b|instead/i.test(text)) {
        const op = /独立|independent/i.test(text) ? 'independent' : /并集|union/i.test(text) ? 'union' : /交集|intersection/i.test(text) ? 'joint' : undefined;
        const items = matches(text, a.events);
        if (op && a.given)
            edits = [select(a, op, a.target.id, a.given.id, a.negate, a.negateGiven)];
        else if (/补集|complement/i.test(text))
            edits = [select(a, a.op, a.target.id, a.given?.id, !a.negate, a.negateGiven)];
        else if (items.length === 1 || items.length === 2) {
            const t = items.at(-1), e = a.events.find(r => r.id === t.id);
            const wantsGiven = /已知|只看|给定|把条件|条件改|now given|given\b/i.test(text);
            const isGiven = wantsGiven && !/已知.+[,;].+/.test(text) || e.kind === a.given?.kind && a.target.kind !== e.kind && a.op === 'conditional';
            if (items.length === 2 && /已知.+[,;].+/.test(text))
                edits = [select(a, 'conditional', t.id, items[0].id)];
            else if (isGiven)
                edits = [select(a, 'conditional', a.target.id, t.id, a.negate)];
            else
                edits = [select(a, a.op, t.id, a.given?.id, false, a.negateGiven)];
        }
        else
            fail(unsure);
    }
    else
        return;
    const next = patchScene(raw, edits);
    return { scene: next.scene, first: { type: 'revise', target: raw.id, ...next.patch, at: 0 } };
}
//# sourceMappingURL=chance-follow.js.map