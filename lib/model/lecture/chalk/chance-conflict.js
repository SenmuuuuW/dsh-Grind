import { evaluate, calculate } from './chance-model.js';
import { eq } from './chance-mass.js';
import { formulas, normalize, askFrom, excluded } from './chance-read.js';
import { bind } from './chance-bind.js';
import { countCue, withoutGuess } from './chance-count.js';
import { follow } from './chance-follow.js';
const disagree = (name, zh) => zh ? '请核对 ' + name + '，画出的值与给定条件不同。' : 'Check ' + name + '. The displayed value conflicts with a supplied condition.';
const known = (x, y) => !!x && !!y && !eq(x, y);
function checkRelation(a, f, zh) {
    const spec = askFrom(f, a.events);
    const target = a.events.find(e => e.id === spec.target), given = a.events.find(e => e.id === spec.given);
    const result = calculate({ ...a, target, given, negate: spec.not === true, negateGiven: spec.notGiven === true, op: f.op });
    if (known(result.answer, f.supply))
        return disagree('P(' + f.x + (f.y ? (f.op === 'conditional' ? ' | ' : f.op === 'union' ? ' ∪ ' : ' ∩ ') + f.y : '') + ')', zh);
}
function compare(wanted, actual, zh, complete) {
    if (wanted.asProbability === actual.asProbability && wanted.mode === actual.mode) {
        for (const subject of wanted.atoms) {
            if (wanted.mode === 'pair')
                break;
            const found = actual.atoms.find(c => c.name === subject.name);
            if (found && known(found.mass, subject.mass))
                return disagree(subject.name, zh);
        }
    }
    if (wanted.mode === 'tree' && actual.mode === 'tree')
        for (const source of wanted.branches) {
            const row = actual.branches.find(r => r.name === source.name);
            if (!row)
                continue;
            if (known(row.prior, source.prior))
                return disagree(source.name, zh);
            for (const [i, c] of wanted.cols.entries()) {
                const j = actual.cols.findIndex(m => m.name === c.name);
                if (j >= 0 && known(row.rates[j], source.rates[i]))
                    return disagree(c.name + ' | ' + source.name, zh);
            }
        }
    if (!complete || !wanted.given || !actual.given)
        return;
    if (wanted.op === 'conditional' && actual.op === 'conditional' && wanted.given.name !== wanted.target.name && wanted.target.name === actual.given.name && wanted.given.name === actual.target.name)
        return zh ? '条件和所求事件反了，请先看 ' + wanted.given.name + ' 这个分母。' : 'The target and the condition are reversed. Condition on ' + wanted.given.name + '.';
    if (wanted.op === actual.op && wanted.target.name === actual.target.name && wanted.given.name === actual.given.name && wanted.negate === actual.negate && wanted.negateGiven === actual.negateGiven
        && wanted.atoms.length === actual.atoms.length && known(wanted.answer, actual.answer))
        return disagree(wanted.target.name + ' / ' + wanted.given.name, zh);
}
export function conflict(q, scene) {
    if (scene.domain !== 'chance' || excluded.test(q.text) || q.text.length > 2400)
        return;
    try {
        const actual = evaluate(scene), s = normalize(q.text);
        for (const f of formulas(countCue(s) ? withoutGuess(s) : s))
            if (f.supply) {
                try {
                    const issue = checkRelation(actual, f, q.zh);
                    if (issue)
                        return issue;
                }
                catch { /* unmatched event names are inconclusive */ }
            }
        const next = follow(q);
        const source = next ? next.scene : bind(q.text, q.zh, false);
        if (!source || source.example && !next)
            return;
        const wanted = evaluate({ ...scene, parts: source.parts });
        return compare(wanted, actual, q.zh, (scene.at ?? 3) >= 3);
    }
    catch {
        return;
    }
}
//# sourceMappingURL=chance-conflict.js.map