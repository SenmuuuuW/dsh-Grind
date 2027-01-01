import { equation, rowOf, variableOrder, varName } from './algebra-linear.js';
import { num } from './algebra-q.js';
import { isOp, keys } from './algebra-rows.js';
function fail(reason) { throw Error(reason); }
function unique(parts, kind) {
    const hits = parts.filter(p => p.kind === kind);
    if (hits.length > 1)
        fail(`只保留 1 个 ${kind} / use one ${kind}`);
    return hits[0];
}
export function vector(scene, v) {
    if (!Array.isArray(v) || !v.length || v.length > 6)
        fail('每行给 1–6 个系数 / use 1–6 coefficients per row');
    return v.map((x) => {
        if (typeof x === 'string' && x.startsWith('$')) {
            const k = scene.vars?.find(k => k.name === x.slice(1));
            if (!k)
                fail('未找到对应的参数 / parameter not defined');
            return num(k.value);
        }
        return num(x);
    });
}
function namesFor(n, system) {
    if (system && n <= 3)
        return ['x', 'y', 'z'].slice(0, n);
    return Array.from({ length: n }, (_, i) => system ? 'x' + (i + 1) : String(i + 1));
}
export function read(scene) {
    const parts = scene.parts;
    if (parts.length > 80 || new Set(parts.map(p => p.id)).size !== parts.length)
        fail('零件太多或编号重复 / too many parts or duplicate identifiers');
    const rows = [], ops = [];
    for (const p of parts) {
        if (p.kind === 'row' || p.kind === 'equation')
            rows.push(p);
        else if (isOp(p))
            ops.push(p);
        else if (p.kind !== 'setup' && p.kind !== 'trial')
            fail('用 row 指定系数，或用 equation 给等式 / supply rows or equations');
    }
    if (!rows.length || rows.length > 6)
        fail('每张图允许 1–6 行 / use 1–6 rows');
    if (ops.length > 60)
        fail('请把手动变换分成不超过 60 步的片段 / at most 60 manual row operations');
    const setup = unique(parts, 'setup'), trial = unique(parts, 'trial');
    if (setup)
        keys(setup, 'mode names ask');
    const mode = setup?.mode ?? 'auto', ask = setup?.ask ?? 'cell';
    if (mode !== 'auto' && mode !== 'manual' && mode !== 'echelon' && mode !== 'rref')
        fail('mode 取 auto、manual、echelon 或 rref / unsupported mode');
    if (ask !== 'cell' && ask !== 'rank')
        fail('ask 取 cell 或 rank / unsupported prediction');
    const labels = setup?.names;
    const chosen = labels === undefined ? [] : Array.isArray(labels) && labels.length && labels.every(x => typeof x === 'string') ?
        labels.map(varName) : fail('列名必须是未知量数组 / give an array of unknowns');
    let original, n, names, system, moved = false;
    if (rows.some(p => p.kind === 'equation')) {
        if (rows.some(p => p.kind !== 'equation'))
            fail('请统一给等式或系数，不能混在一起 / use one input notation');
        const eqs = rows.map(p => {
            keys(p, 'text');
            if (typeof p.text !== 'string' || !p.text.trim() || p.text.length > 256)
                fail('每个 equation.text 需要 1 条等式 / one equation per part');
            return equation(p.text);
        });
        moved = eqs.some(e => e.moved);
        names = chosen.length ? chosen : variableOrder(eqs);
        n = names.length;
        system = true;
        original = eqs.map(e => rowOf(e, names));
    }
    else {
        system = rows.some(p => p.b !== undefined);
        if (system && rows.some(p => p.b === undefined))
            fail('增广列每一行都要有右侧常数，0 也要写 / supply every right-hand side including zero');
        original = rows.map(p => {
            keys(p, 'a b');
            const a = vector(scene, p.a);
            if (system)
                a.push(num(p.b));
            return a;
        });
        n = original[0].length - Number(system);
        if (original.some(row => row.length !== original[0].length))
            fail('行宽不一致。缺项系数请写 0 / fill omitted coefficients with zero');
        names = chosen.length ? chosen : namesFor(n, system);
    }
    if (n < 1 || n > 6 || names.length !== n || new Set(names).size !== n)
        fail('给 1–6 个不同未知量，每列对应一个 / use 1–6 distinct labels, one per column');
    let values;
    if (trial) {
        keys(trial, 'values');
        values = vector(scene, trial.values);
        if (!system || values.length !== n)
            fail('验算要用带右侧常数的方程组，每个未知量给 1 个值 / check one value per variable against a system');
    }
    return { original, names, n, system, mode, ask, rows, ops, setup, trial, values, moved };
}
/** The live board resolves scalar variables. Follow-ups receive the original
 * unresolved diagram so a coefficient edit can retain its shared binding. */
export function resolve(scene) {
    if (!scene.vars?.length)
        return scene;
    return { ...scene, parts: scene.parts.map(p => {
            const copy = { ...p };
            for (const [key, v] of Object.entries(p)) {
                if (typeof v !== 'string' || !v.startsWith('$'))
                    continue;
                const k = scene.vars?.find(x => x.name === v.slice(1));
                if (k)
                    copy[key] = k.value;
            }
            return copy;
        }) };
}
//# sourceMappingURL=algebra-read.js.map