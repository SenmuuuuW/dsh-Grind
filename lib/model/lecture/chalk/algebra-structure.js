import { fresh, preview } from './algebra-edit.js';
import { equationText } from './algebra-format.js';
import { equation, parseRow, rowOf, serial } from './algebra-linear.js';
import { repr } from './algebra-q.js';
import { lesson } from './algebra-solve.js';
/** Edits to givens intentionally differ from elementary row operations:
 * adding a constraint or removing one can change the solution set. */
export function reshape(l, old, what, i, raw = '') {
    const row = l.rows[i], newId = fresh(l), n = l.n;
    if (what !== 'append' && !row)
        throw Error('没有找到要改的原行 / identify the original row');
    if (what === 'remove' && l.rows.length === 1)
        throw Error('至少保留 1 行 / at least one row is required');
    if (what === 'append' && l.rows.length === 6)
        throw Error('最多保留 6 行 / at most six rows per drawing');
    const set = [], add = [], focus = [];
    // The old source positions are no longer safe references after a deletion.
    const drop = what === 'remove' ? [row.id, ...l.ops.map(op => op.id)] : [];
    if (l.trial)
        drop.push(l.trial.id);
    if (l.system && !l.setup?.names) {
        if (l.setup)
            set.push({ id: l.setup.id, names: l.names });
        else
            add.push({ kind: 'setup', id: newId('labels'), names: l.names });
    }
    if (what !== 'remove') {
        const eq = raw.includes('=');
        if (eq && !l.system)
            throw Error('矩阵没有增广列，请给一行系数 / give one numeric row without a right-hand side');
        const v = eq ? rowOf(equation(raw), l.names) : parseRow(raw.replace(/\|/g, ' '));
        if (v.length !== n + Number(l.system))
            throw Error('新行的宽度需要和原题一致 / the replacement row must have the original width');
        const id = what === 'append' ? newId('R' + (l.rows.length + 1)) : row.id;
        const part = l.rows[0].kind === 'equation' ?
            { id, kind: 'equation', text: eq ? raw : equationText(v, l.names).replaceAll('−', '-') } :
            { id, kind: 'row', a: serial(v.slice(0, n)), ...l.system ? { b: repr(v[n]) } : {} };
        if (what === 'append')
            add.push(part);
        else {
            const prior = old.parts.find(p => p.id === id);
            if (Array.isArray(prior.a) && prior.a.some(v => String(v).startsWith('$')) || String(prior.b).startsWith('$'))
                throw Error('这一行绑定了参数，请点具体的格子改值 / edit the bound entries individually');
            const patch = { ...part };
            delete patch.kind;
            set.push(patch);
        }
        focus.push(id);
    }
    const out = { focus, at: 0, ...set.length ? { set } : {}, ...add.length ? { add } : {}, ...drop.length ? { drop } : {} };
    const revised = lesson(preview(old, out));
    out.at = l.finished ? revised.end : Math.min(l.at, revised.end);
    return out;
}
//# sourceMappingURL=algebra-structure.js.map