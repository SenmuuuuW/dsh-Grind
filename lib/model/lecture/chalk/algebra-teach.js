import { abs, approx, eq, nonzero, pretty } from './algebra-q.js';
import { calculation, equationText, opText, pair, r, rearrange, resultText } from './algebra-format.js';
import { contradiction, inverse } from './algebra-rows.js';
import { lesson } from './algebra-solve.js';
export const column = (l, j, zh) => j === l.n ? pair(zh)('右边', 'RHS') :
    l.system ? l.names[j] : pair(zh)(`第 ${j + 1} 列`, `column ${j + 1}`);
const values = (row) => '[' + row.map(pretty).join(', ') + ']';
function mismatch(l, zh) {
    if (!l.trialCheck)
        return;
    const t = pair(zh), i = l.trialCheck.findIndex(x => !x.ok);
    if (i < 0)
        return t('代回最初的每一行，左右都相等。这组数是一个解。', 'Both sides agree in every original row. This is a solution.');
    const test = l.trialCheck[i];
    return t(`原来第 ${i + 1} 行的左边算出 ${pretty(test.lhs)}，右边是 ${pretty(test.rhs)}。这一行就能排除这组数。`, `Original row ${i + 1} gives ${pretty(test.lhs)} instead of ${pretty(test.rhs)}. That rules this candidate out.`);
}
export function outcome(l, zh) {
    const t = pair(zh), s = l.solution;
    if (s.kind === 'rank') {
        if (!s.rank)
            return t('每行全是 0，没有主元，所以秩为 0。', 'All rows vanish. With no pivots the rank is 0.');
        const rows = l.original.length - s.rank;
        return t(`阶梯形里有 ${s.rank} 行各有 1 个主元，所以秩为 ${s.rank}。` +
            (rows ? `另外 ${rows} 行归零了，没有增加新方向。` : ''), `There are ${s.rank} pivot rows, so the rank is ${s.rank}. ` + (rows ? 'Zero rows add no new direction.' : ''));
    }
    if (s.kind === 'none') {
        const b = pretty(l.now[s.inconsistent][l.n]);
        return t(`第 ${s.inconsistent + 1} 行变成 0 = ${b}。代任何数都不成立，所以无解。`, `Row ${s.inconsistent + 1} gives 0 = ${b}. No values can satisfy this equation.`);
    }
    if (s.kind === 'infinite') {
        const free = s.free.map(j => l.names[j]).join(', ');
        return t(`${free} 所在列没有主元。它们可以任取，其他未知量跟着变，所以有无穷多组解。`, `There is no pivot for ${free}. Vary the free variables and let the rest follow. There are infinitely many solutions.`);
    }
    return t('每个未知量都对应一个主元，且没有矛盾行。把这组数代回每条原式，左右都相等。', 'Each variable has a pivot and no row contradicts the others. The solution satisfies every original equation.');
}
function actionReason(l, step, zh) {
    const { op, before, after } = step, { kind, row, from, col, k } = op, t = pair(zh);
    const newRow = after[row], old = before[row], src = before[from], v = old[col], p = src[col];
    const name = column(l, col, zh);
    if (kind === 'swap') {
        if (!nonzero(v) && nonzero(p) && op.phase === 'down')
            return t(`${name} 的主元位置是 0，没法用它消元。把有 ${pretty(p)} 的第 ${from + 1} 行整行换上来。`, `The pivot position in ${name} is zero. Bring the nonzero entry ${pretty(p)} up by swapping whole rows.`);
        return t('两行只是交换位置，所有列一起挪。再交换一次就回到原样。', 'Every entry follows its row. Swap again to undo it.');
    }
    if (kind === 'scale') {
        if (op.phase === 'back' && l.system && col < l.n) {
            return t(`整行同乘 ${pretty(k)}，把 ${name} 的系数变成 1。现在能读出 ${rearrange(newRow, l.names)}。`, `Multiply the entire row by ${pretty(k)} to make the coefficient of ${name} one. Read ${rearrange(newRow, l.names)}.`);
        }
        return t(`整行都乘 ${pretty(k)}。用倒数 ${pretty(inverse(op).k)} 就能换回来，所以倍数不能取 0。`, `Multiply the whole row by ${pretty(k)}. Its reciprocal ${pretty(inverse(op).k)} undoes the step, which is why zero is excluded.`);
    }
    if (old.every((x, j) => eq(x, newRow[j])))
        return t('这次加上的一行全是 0，原行没变。', 'The added terms are all zero. The row stays unchanged.');
    if (!nonzero(newRow[col]) && nonzero(v)) {
        if (op.phase === 'back' && l.system && col < l.n) {
            const srcEq = rearrange(src, l.names);
            return t(`把 ${srcEq} 代回第 ${row + 1} 行。这一步消掉 ${name}，等号右侧也一起算。`, `Substitute ${srcEq} into row ${row + 1}. Remove ${name} and update the right-hand side too.`);
        }
        const choice = k.n < 0n ? t('减去', 'subtract') : t('加上', 'add');
        const reason = op.phase === 'down' ? t(`选 ${pretty(p)} 作主元。`, `Use ${pretty(p)} as the pivot. `) :
            t(`用 ${r(from)} 的 ${pretty(p)}。`, `Use ${pretty(p)} in ${r(from)}. `);
        const times = abs(k).n === k.d ? '' : '的 ' + pretty(abs(k)) + ' 倍';
        return reason + t(`第 ${row + 1} 行${choice}第 ${from + 1} 行${times}，${pretty(v)} 正好变成 0。`, `In row ${row + 1}, ${choice} ${pretty(abs(k))} times row ${from + 1} to turn ${pretty(v)} into zero.`);
    }
    return t(`${name} 变成了 ${pretty(newRow[col])}。${r(from)} 还在，用相反的倍数就能把原行还原。`, `The new entry in ${name} is ${pretty(newRow[col])}. The source row stays, so the opposite multiple recovers the old row.`);
}
export function explain(l, zh) {
    const t = pair(zh), trial = mismatch(l, zh);
    if (trial)
        return trial;
    if (l.finished)
        return outcome(l, zh);
    if (l.step)
        return actionReason(l, l.step, zh);
    if (l.moved)
        return t('含未知量的项放到左边，常数放到右边。每个未知量对应一列。', 'Collect variables on the left and constants on the right. Each variable gets its own column.');
    return l.system ? t('一行就是一条等式。竖线是等号，缺项的系数写 0。', 'One row is one equation. The bar marks equality. A missing term has coefficient zero.') :
        t('从左往右找能用的非零项。同一列下方的数会用它来消。', 'Find a nonzero pivot from the left. Use it to clear entries below it.');
}
export function quizLabel(l, zh) {
    const t = pair(zh), q = l.prediction;
    if (!q)
        return;
    if (!q.step)
        return t('矩阵的秩', 'Rank');
    const place = q.col === l.n ? t('右边的常数', 'right-hand side') : t(`第 ${q.col + 1} 列`, `column ${q.col + 1}`);
    return opText(q.step.op) + ' · ' + t(`第 ${q.row + 1} 行${place}`, `row ${q.row + 1}, ${place}`);
}
export function study(scene, zh) {
    const l = lesson(scene), t = pair(zh), facts = [];
    const cols = l.names.join(', ');
    facts.push(l.system ? t('未知量顺序 ', 'Variable order ') + cols : t('列号 ', 'Columns ') + cols);
    const step = l.step;
    if (step) {
        const { op } = step;
        facts.push(opText(op) + ' · ' + t('逆操作 ', 'Undo ') + opText(inverse(op)));
        facts.push(t('变换前 ', 'Before ') + r(op.row) + ' ' + values(step.before[op.row]));
        facts.push(column(l, op.col, zh) + ' · ' + calculation(step, op.col));
        if (l.system && op.col !== l.n)
            facts.push(t('右边 ', 'RHS ') + calculation(step, l.n));
    }
    l.now.forEach((row, i) => {
        const name = l.rows[i].id === r(i) ? r(i) : l.rows[i].id + ' · ' + r(i);
        facts.push(name + ' ' + values(row) + (l.system ? ' · ' + equationText(row, l.names) : ''));
        if (contradiction(row, l.n))
            facts.push(t('矛盾行 ', 'Contradictory row ') + r(i));
    });
    if (l.finished && l.solution) {
        const s = l.solution;
        facts.push(`rank(A) = ${s.rank}` + (l.system ? ` · rank([A|b]) = ${s.augmented}` : ''));
        if (s.kind === 'unique' || s.kind === 'infinite') {
            for (const j of s.pivots)
                facts.push(resultText(l, j));
            if (s.free.length)
                facts.push(t('自由变量 ', 'Free variables ') + s.free.map(j => l.names[j]).join(', '));
        }
    }
    if (l.trialCheck && l.values) {
        facts.push(t('代回原题 ', 'Trial ') + values(l.values));
        l.trialCheck.forEach((v, i) => facts.push(r(i) + ' · ' + pretty(v.lhs) + (v.ok ? ' = ' : ' ≠ ') + pretty(v.rhs)));
    }
    const label = quizLabel(l, zh), value = l.prediction ? approx(l.prediction.value) : NaN;
    const clue = l.ask === 'rank' ? t('只数阶梯形里有主元的行。', 'Count the pivot rows in echelon form.') :
        l.system ? t('竖线右边的常数也在这一行里，整行要做同一步变换。', 'Include the constant on the right in the same row operation.') :
            t('看虚线框里的数会怎样变。', 'Track the entry in the dashed box.');
    return { end: l.end, caption: scene.guess ? clue : explain(l, zh), facts, prediction: label && Number.isFinite(value) ? { label, value } : undefined };
}
//# sourceMappingURL=algebra-teach.js.map