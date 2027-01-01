import { initialPatch, pointPatch, remove, resolve, reverse, revise, transfer, update, vectorPatch } from './exchange-change.js';
import { key } from './exchange-input.js';
import { compute, frame } from './exchange-model.js';
import { eq, fail, fraction, mul, show } from './exchange-number.js';
import { direction, matrix, normal, number, periods, scalar, starting } from './exchange-read.js';
import { pointMass, targetName } from './exchange-names.js';
import { account, caption, eventual, period } from './exchange-report.js';
import { changing, seeking } from './exchange-topic.js';
import { longQuestion } from './exchange-bind.js';
const erase = /删除|断开|去掉|取消|删掉|清零|remove|drop |delete/i;
const flip = /反向|反过来|对调|交换方向|reverse|swap/i;
const origin = /初始|初值|期初|开始|最初|起始|initial|start/i;
const escape = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
const atTime = /再过|再走|再算|下一步|下1步|下一期|下1期|再往后|next step|more steps/i;
const plainShift = /改成|改为|调到|变成|设为|改到|换成|替换|change|instead|set |replace/i;
function pairs(a, text) {
    const names = a.states.map(s => s.name).toSorted((x, y) => y.length - x.length).map(escape).join('|');
    const re = new RegExp(String.raw `(?<![a-zA-Z\d_])(${names})\s*${direction}\s*(${names})(?![a-zA-Z\d_])`, 'g');
    return [...text.matchAll(re)].map(m => ({ i: a.states.findIndex(s => s.name === m[1]), j: a.states.findIndex(s => s.name === m[2]), m }));
}
function lastValue(s, previous) {
    const numbers = [...s.matchAll(new RegExp(number, 'gi'))].map(m => scalar(m[0]));
    if (numbers.length === 1)
        return numbers[0];
    if (numbers.length === 2 && previous && eq(previous, numbers[0]) && plainShift.test(s))
        return numbers[1];
    if (!numbers.length && previous && /翻倍|加倍|double/i.test(s))
        return mul(previous, fraction(2n));
    if (!numbers.length && previous && /减半|halve/i.test(s))
        return mul(previous, fraction(1n, 2n));
    fail('请一次指定一个新值。Give one new value at a time.');
}
function edgeChange(a, text, p) {
    const { i, j, m } = p[0], e = a.byPair.get(key(i, j));
    if (p.length > 1) {
        if (p.length !== 2 || !e || !plainShift.test(text))
            fail('请一次指定一个方向。Give one transfer at a time.');
        const next = p[1];
        if (next.i === next.j || a.byPair.has(key(next.i, next.j)))
            fail('新方向已有转移，或目标和起点相同。Choose a different unused direction.');
        return update(e.id, { from: a.states[next.i].id, to: a.states[next.j].id });
    }
    if (erase.test(text))
        return remove(a, i, j);
    if (flip.test(text))
        return reverse(a, i, j);
    const rhs = text.slice(m.index + m[0].length);
    if (/增加(?!到|至)|减少(?!到|至)|个百分点|increase by|decrease by/i.test(text) && e)
        fail('请明确改完后的比例。Give the resulting share.');
    return transfer(a, i, j, lastValue(rhs, e?.rate));
}
function choice(a, text) {
    const states = a.states.filter(s => text.includes(s.name));
    if (states.length !== 1)
        fail('请指明一个状态名。Name one state.');
    return states[0];
}
function edit(a, text, p, t, b) {
    const m = matrix(text), v = starting(text), point = pointMass(text);
    if (m)
        fail('请按方向逐条改动，或把新矩阵与初值一起给出。Change individual directions or supply the new matrix with its start.');
    if (p.length)
        return edgeChange(a, text, p);
    if (v)
        return vectorPatch(a, v.values);
    if (point) {
        const selected = a.states.find(s => s.name === point.name);
        if (!selected)
            fail('没有这个起始状态。Unknown starting state.');
        return pointPatch(a, selected.id);
    }
    if (origin.test(text) && changing.test(text)) {
        const state = choice(a, text);
        return initialPatch(a, state.index, lastValue(text.replace(state.name, ''), state.amount));
    }
    if (t.count !== undefined && !a.onlySteady) {
        if (t.unit && a.unit && t.unit !== a.unit && !['step', 'turn', 'period'].includes(t.unit))
            fail('请沿用原来的周期单位。Keep the original period unit.');
        const now = Math.floor((b.at ?? a.end) / 2), steps = t.count + (atTime.test(text) ? now : 0);
        if (steps <= a.steps && !plainShift.test(text))
            return { at: 2 * steps };
        return update(a.runId, { steps });
    }
    if (longQuestion.test(text))
        return update(a.runId, { ask: 'limit' });
    fail('请写明要改的方向和比例，或指定第几期。Name a transfer and its new rate or choose a step.');
}
export function follow(q) {
    const b = q.previous;
    if (b?.domain !== 'exchange')
        return;
    const text = normal(q.text);
    const a = compute(resolve(b));
    const p = pairs(a, text);
    if (matrix(text) && starting(text) || starting(text) && p.length > 0 || p.length > 1 && !changing.test(text))
        return;
    const t = periods(text);
    if (!changing.test(text) && !seeking.test(text) && !longQuestion.test(text) && !p.length && t.count === undefined)
        return;
    if (p.length && t.count !== undefined)
        fail('先改方向或比例，再选期数。Change the rate and the horizon separately.');
    const patch = edit(a, text, p, t, b);
    const { next, op } = revise(b, patch);
    const result = compute(next);
    const zh = q.zh;
    const wanted = targetName(text, a.states.map(s => s.name));
    const i = wanted ? a.states.findIndex(s => s.name === wanted) : a.target;
    op.at = patch.at ?? result.end;
    const f = frame(result, op.at);
    let say = caption(result, f, zh);
    if (longQuestion.test(text) && f.phase !== 'inputs')
        say = eventual(result, zh);
    else if (f.phase === 'arrive') {
        const old = a.finish[i], after = f.dst[i], n = result.states[i].name;
        if (result.steps === a.steps && op.at === a.end && !eq(old, after)) {
            say = zh ? period(result, f.after, zh) + ' 的 ' + n + '，原来是 ' + show(old) + '，现在是 ' + show(after) + '。' + account(result, f, i, true)
                : 'At ' + period(result, f.after, false) + ', ' + n + ' changes from ' + show(old) + ' to ' + show(after) + '. ' + account(result, f, i, false);
        }
        else
            say = account(result, f, i, zh);
    }
    if (!op.focus?.length)
        op.focus = [a.states[i].id];
    return { steps: [{ say, do: op }] };
}
//# sourceMappingURL=exchange-follow.js.map