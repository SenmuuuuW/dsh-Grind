import { change } from './algebra-change.js';
import { move, preview } from './algebra-edit.js';
import { calculation, pair, r, opText } from './algebra-format.js';
import { follow, hasInput, original, powerConflict, question, score } from './algebra-input.js';
import { eq, zero } from './algebra-q.js';
import { read, resolve } from './algebra-read.js';
import { lesson } from './algebra-solve.js';
import { explain, quizLabel, study } from './algebra-teach.js';
const guide = 'algebra 高斯消元/行变换/求秩，1–6行×1–6列实有理数。首笔用 at:1 真正消一次并讲为什么，先猜同样 at:1 加 guess（只展示变换前），未写 at 是末帧会揭底。每行一个 equation{text:"2x+y=5"} 或 row{a:[2,1],b:5}，所有行都无 b 表示普通矩阵。自动逐行消元和回代，revise 同图 at 走下一笔。任选 setup{mode:"manual"/"echelon"/"rref",names:["x","y"]}。指定操作按当前行号从 1 计，swap{row,from}、scale{row,k}、add{row,from,k} 把 k 倍来源行加到 row。分数写字符串。trial{values:[1,3]} 代入原式。例 at:1,parts:[{id:"A",kind:"equation",text:"x+y=5"},{id:"B",kind:"equation",text:"2x-y=4"}]';
function check(scene) {
    try {
        lesson(scene);
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : '请检查行变换 / check row operations'];
    }
}
function stepSpeech(l, zh) {
    const t = pair(zh);
    if (!l.step || l.trial)
        return explain(l, zh);
    const { op } = l.step;
    const reason = explain(l, zh);
    if (op.kind === 'add' && l.system && op.col !== l.n && op.phase === 'down') {
        const rhs = calculation(l.step, l.n);
        return reason + t(`右边也一起算，${rhs}。`, ` The right side changes too, ${rhs}.`);
    }
    return reason;
}
function say(l, zh, previous) {
    const t = pair(zh);
    if (l.at <= previous + 1)
        return stepSpeech(l, zh);
    if (l.at <= l.echelonAt)
        return t('每列都用同一招，把主元下方的数逐个消成 0。', 'Clear the entries below each pivot, one at a time. ') + stepSpeech(l, zh);
    if (!l.system)
        return t('回头把主元化成 1，上方也逐个消成 0。', 'Scale each pivot to one and clear its column above. ') + stepSpeech(l, zh);
    return t('从最后一条有用的等式往上代，每次只消掉一个已知项。', 'Work upward from the last useful equation, substituting one known term at a time. ') + stepSpeech(l, zh);
}
function revisit(q) {
    if (!q.previous)
        return;
    const edit = change(q);
    const t = pair(q.zh), old = lesson(q.previous);
    if (!edit) {
        const step = old.step;
        if (!step || !old.system || !/右边|右端|右侧|常数|两边|等号|right.hand side|rhs/i.test(q.text))
            return;
        const reason = step.op.kind === 'swap' ? t('每一行代表一整条等式。换位置时，常数要跟着同一行走。', 'Move the constant with its equation when swapping rows.') :
            eq(step.before[step.op.row][old.n], step.after[step.op.row][old.n]) ?
                t('右边看起来没变，是因为做完同样的运算后数值碰巧相等。', 'The right side looks unchanged because the operation happens to preserve its value.') :
                t('我们在整条等式上做运算。只改左边，换回去就得不到原式。', 'Apply the operation to both sides. A one-sided edit cannot be undone by the same row operation.');
        const say = reason + t('这里右边算的是 ', ' Here the right side gives ') + calculation(step, old.n);
        return { steps: [{ do: { type: 'revise', target: q.previous.id, at: old.at, focus: [old.rows[step.op.row].id] }, say }] };
    }
    const after = lesson(preview(q.previous, edit));
    const resized = after.rows.length !== old.rows.length;
    const changed = resized || after.original.some((row, i) => row.some((v, j) => !eq(v, old.original[i][j])));
    const lead = resized ? t('增减的是原题的条件，解集也可能变。', 'Adding or removing an original constraint may change the solution set. ') : changed ? t('沿用其余原式，重新算到这一笔。', 'Keep the other givens and recompute up to this step. ') : '';
    const note = after.step && edit.add?.some(p => p.kind === after.step?.op.kind) ?
        opText(after.step.op) + t('。', '. ') : '';
    return { steps: [{ do: edit, say: lead + note + stepSpeech(after, q.zh) }] };
}
function plan(q) {
    if (!score(q))
        return;
    const t = pair(q.zh);
    try {
        if (follow(q))
            return revisit(q);
        const s = original(q), l = lesson(s), steps = [];
        const lead = s.example ? t('举个例子。', 'For example, ') : l.moved ?
            t('先把未知项移到左边，常数移到右边。', 'Collect unknowns on the left and constants on the right. ') : '';
        if (/先猜|猜一下|预测|我先试|predict|let me try/i.test(q.text) && l.prediction) {
            const why = quizLabel(l, q.zh) + t(' 会是多少？', ' — what will it be?');
            const at = l.ask === 'rank' ? l.end : 1;
            return { steps: [{ do: { ...s, at, guess: why }, say: lead + why }] };
        }
        if (/(?:只|先)(?:列出|写|看|化成|列|转成|排|写出).{0,6}增广矩阵|先(?:不|别)(?:解|消元|算)|only (?:write|set up)|without solving/i.test(q.text))
            return { steps: [{ do: s, say: lead + explain(l, q.zh) }] };
        // revise.at advances through every intermediate frame on the same board.
        // Keep the first two operations separate before grouping longer runs.
        const stops = l.end <= 5 ? Array.from({ length: l.end }, (_, k) => k + 1) :
            [1, 2, l.echelonAt > 2 ? l.echelonAt : 3, l.end - 1, l.end];
        let previous = 0;
        const firstOnly = /(?:只|先).{0,5}第(?:一|1)步|第一步怎么|(?:不要|先不|先别|暂时不|别).{0,7}(?:答案|结果)|don't (?:give|show).{0,12}(?:answer|solution)|first step only|just the first/i.test(q.text);
        for (const at of new Set(firstOnly ? [1] : stops)) {
            const edit = move(l, at);
            const action = previous ? { type: 'revise', target: s.id, ...edit } : { ...s, at, focus: edit.focus };
            const state = lesson({ ...s, at });
            steps.push({ do: action, say: (previous ? '' : lead) + say(state, q.zh, previous) });
            previous = at;
        }
        return { steps };
    }
    catch (e) {
        return { steps: [], why: e instanceof Error ? e.message : t('请给出原始等式和行号。', 'Specify the original system and row numbers.') };
    }
}
function knownRows(p, names) {
    if (!p.system)
        return p.original;
    return p.original.map(row => [...names.map(v => {
            const i = p.names.indexOf(v);
            return i < 0 ? zero : row[i];
        }), row[p.n]]);
}
function same(a, b) { return a.length === b.length && a.every((v, j) => eq(v, b[j])); }
function mismatch(p, b, zh) {
    const t = pair(zh);
    if (p.system !== b.system) {
        if (p.system && !b.system && b.n === p.n + 1 && b.original.length === p.original.length)
            return t('把等号右边单列为 b，不能把它当成一个未知量。', 'Separate the right-hand side from the coefficient columns.');
        return;
    }
    if (!p.system && p.n !== b.n)
        return;
    const named = p.system && b.system && (p.n !== b.n || p.names.every(x => b.names.includes(x)));
    const names = named ? [...new Set([...p.names, ...b.names])] : [];
    const left = named ? knownRows(p, names) : p.original, right = named ? knownRows(b, names) : b.original;
    const remaining = left.slice();
    for (const [i, row] of right.entries()) {
        const j = remaining.findIndex(a => same(a, row));
        if (j >= 0) {
            remaining.splice(j, 1);
            continue;
        }
        if (b.rows.length > p.rows.length)
            return;
        if (p.system && left.some(a => same(a.slice(0, -1), row.slice(0, -1))))
            return t(`${r(i)} 的常数项与原题不符，保留原式的右边。`, `Keep the original right-hand side in ${r(i)}.`);
        return t(`${r(i)} 的系数与原题不符。用原行起步，把行变换写成操作。`, `${r(i)} differs from the original coefficients. Start from the givens and record row operations.`);
    }
}
export function conflict(q, actual) {
    if (actual.domain !== 'algebra' || !score(q))
        return;
    const power = powerConflict(q.text);
    if (power)
        return power;
    try {
        const a = follow(q) ? change(q) : undefined;
        if (!a && !hasInput(question(q)))
            return;
        const expected = a && q.previous ? preview(q.previous, a) : original(q);
        if (expected.example && !a)
            return;
        const p = read(resolve(expected)), b = read(resolve(actual));
        const wrong = mismatch(p, b, q.zh);
        if (wrong)
            return wrong;
        if (p.values && b.values && !same(p.values, b.values))
            return pair(q.zh)('要验算的数和学生给的不同。', 'Use the candidate values supplied by the learner.');
        if (a?.add?.some(x => x.kind === 'swap' || x.kind === 'add' || x.kind === 'scale')) {
            const wanted = lesson(expected).step, seen = lesson(actual).step;
            if (wanted && seen && opText(wanted.op) !== opText(seen.op))
                return pair(q.zh)('按指定的行和倍数操作，', 'Use the specified rows and factor, ') + opText(wanted.op);
        }
    }
    catch { /* A partial statement need not identify a full system yet. */ }
}
export const engine = { domain: 'algebra', guide, score, plan, check, study, conflict };
//# sourceMappingURL=algebra.js.map