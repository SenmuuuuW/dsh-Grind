import { balance, rowText } from './matter-balance.js';
import { revising, reduceAction } from './matter-edit.js';
function gcd(a, b) {
    while (b > 0)
        [a, b] = [b, a % b];
    return a;
}
function focused(b, r) {
    return b.species.filter((_, i) => r.contributions[i] !== 0).map(x => x.id);
}
/** One train of reasoning a student can follow. Show an actual pair of changes first
 * whenever a single atom balance determines two coefficients of the final ratio. */
function pair(b, r) {
    if (!Array.isArray(b.ratio) || r.delta === 0 || r.symbol === 'q')
        return;
    const left = b.species.flatMap((s, i) => s.side === 'left' && r.contributions[i] ? [i] : []);
    const right = b.species.flatMap((s, i) => s.side === 'right' && r.contributions[i] ? [i] : []);
    if (left.length !== 1 || right.length !== 1)
        return;
    const li = left[0], ri = right[0];
    const l = r.contributions[li] / b.species[li].n, k = r.contributions[ri] / b.species[ri].n;
    const multiple = l / gcd(l, k) * k;
    if (multiple / l !== b.ratio[li] || multiple / k !== b.ratio[ri])
        return;
    return { li, ri, l, k, multiple, row: r };
}
export function countSteps(p, b, zh) {
    if (!Array.isArray(b.ratio))
        return;
    const choices = b.rows.map(r => pair(b, r)).filter(x => x !== undefined);
    const selected = choices.toSorted((a, c) => c.multiple - a.multiple)[0];
    if (!selected)
        return;
    const { l, k, multiple, row, li, ri } = selected, focus = focused(b, row), at = b.rows.indexOf(row) + 1;
    const lPart = b.species[li], rPart = b.species[ri];
    const say = zh ? row.symbol + ' 在左边每份有 ' + l + ' 个，右边每份有 ' + k + ' 个。两边最少都要凑到 ' + multiple + ' 个。'
        : 'Each ' + lPart.formula.text + ' has ' + l + ' ' + row.symbol + ' and each ' + rPart.formula.text + ' has ' + k + '. The smallest common count is ' + multiple + '.';
    const next = revising(p, [{ id: lPart.id, n: multiple / l }, { id: rPart.id, n: multiple / k }], { at, focus });
    const updated = balance(next.next);
    const worked = zh ? '把 ' + lPart.formula.text + ' 写成 ' + multiple / l + ' 份，' + rPart.formula.text + ' 写成 ' + multiple / k + ' 份。'
        : 'Use coefficients ' + multiple / l + ' for ' + lPart.formula.text + ' and ' + multiple / k + ' for ' + rPart.formula.text + '. ';
    const steps = [
        { say, do: { type: 'revise', target: p.id, at, focus } },
        { say: worked + l + ' × ' + multiple / l + ' = ' + k + ' × ' + multiple / k + ' = ' + multiple + (zh ? '。' : '.'), do: next.action },
    ];
    if (updated.balanced) {
        steps.push({ say: zh ? '再看其余各行，两边也都相同。这组最简系数不用再改。' : 'All remaining counts match too. These are the smallest positive coefficients.',
            do: { type: 'revise', target: p.id, at: b.end, focus: [] } });
        return steps;
    }
    const issue = updated.problem;
    steps.push({ do: { type: 'revise', target: p.id, at: updated.rows.indexOf(issue) + 1, focus: focused(updated, issue) },
        say: (zh ? '先别停，刚才的一次修改会连带改变整份物质。' : 'A coefficient changes the whole formula. ') + rowText(issue, zh) + (zh ? '。' : '.') });
    const rest = b.species.map((s, i) => ({ ...s, n: updated.species[i].n, desired: b.ratio[i] })).filter(s => s.n !== s.desired);
    const remaining = rest.map(s => s.formula.text + ' × ' + s.desired).join(zh ? '、' : ', ');
    const tail = zh ? '再把剩下的系数补齐，' + remaining + '。逐行看，原子数和总电荷都对上了。'
        : 'Complete the remaining coefficients, ' + remaining + '. Each element and total charge now match.';
    steps.push({ say: tail, do: reduceAction(next.next).action });
    return steps;
}
//# sourceMappingURL=matter-teach.js.map