import { balance, equationStudy, readSpecies } from './matter-balance.js';
import { energy, budgetStudy } from './matter-energy.js';
import { molecule, moleculeStudy } from './matter-molecule.js';
import { plan, score, subject } from './matter-plan.js';
import { stateError, equationTokens, verifyOnly } from './matter-read.js';
import { readStructure } from './matter-read-molecule.js';
import { sampleFormula } from './matter-formula-plan.js';
import { readEnergy } from './matter-read-energy.js';
import { editing } from './matter-edit.js';
const allowed = new Map([
    ['species', ['side', 'formula', 'charge', 'n', 'arrow']],
    ['atom', ['symbol', 'x', 'y', 'charge']],
    ['bond', ['from', 'to', 'order']],
    ['energy', ['from', 'to', 'dg', 'factor', 'basis', 'track']],
]);
export function check(scene) {
    const errors = [];
    for (const p of scene.parts) {
        const fields = allowed.get(p.kind);
        if (!fields)
            errors.push(p.id + ' 请用 species、atom、bond 或 energy。Unknown matter part.');
        else {
            const extra = Object.keys(p).filter(f => f !== 'kind' && f !== 'id' && !fields.includes(f));
            if (extra.length)
                errors.push(p.id + ' 不支持字段 ' + extra.join(', ') + '. Use ' + fields.join(', ') + '.');
        }
    }
    if (errors.length)
        return errors;
    try {
        const kind = scene.parts[0]?.kind;
        if (kind === 'species')
            balance(scene);
        else if (kind === 'energy')
            energy(scene);
        else
            molecule(scene);
        return [];
    }
    catch (error) {
        return [stateError(error)];
    }
}
export function study(scene, zh) {
    try {
        const kind = scene.parts[0]?.kind;
        if (kind === 'species')
            return equationStudy(balance(scene), zh);
        if (kind === 'energy')
            return budgetStudy(energy(scene), zh);
        return moleculeStudy(molecule(scene), zh);
    }
    catch (error) {
        return { facts: [], caption: stateError(error), end: 0 };
    }
}
function sameSpecies(given, actual) {
    const l = given.formula, r = actual.formula;
    return given.side === actual.side && l.charge === r.charge && (!l.state || !r.state || l.state === r.state)
        && l.atoms.size === r.atoms.size && [...l.atoms].every(([s, n]) => r.atoms.get(s) === n);
}
/** Match a partially taught structure without depending on the tutor's object IDs or positions.
 * Stop inconclusively on high symmetry rather than blocking a correct partial diagram. */
function structuralConflict(given, actual) {
    const ordered = actual.atoms.toSorted((a, b) => b.links.length - a.links.length);
    const placed = new Map(), used = new Set();
    let budget = 5000;
    function fits(i) {
        if (i === ordered.length || --budget <= 0)
            return true;
        const a = ordered[i];
        for (const other of given.atoms) {
            if (used.has(other.id) || other.symbol !== a.symbol || other.charge !== a.charge || a.links.length > other.links.length)
                continue;
            if (a.links.some(l => placed.has(l.to) && !other.links.some(m => m.to === placed.get(l.to) && m.order === l.order)))
                continue;
            placed.set(a.id, other.id);
            used.add(other.id);
            if (fits(i + 1))
                return true;
            placed.delete(a.id);
            used.delete(other.id);
        }
        return false;
    }
    return !fits(0);
}
export function conflict(q, actual) {
    if (actual.domain !== 'matter' || !actual.parts.length || q.text.length > 4000 || editing.test(q.text))
        return;
    try {
        const topic = subject(q);
        if (topic === 'species' && actual.parts[0]?.kind === 'species') {
            const inventory = sampleFormula(q);
            const original = inventory ? [inventory] : equationTokens(q.text);
            if (!original)
                return;
            const given = original.map(readSpecies);
            for (const p of actual.parts) {
                const s = readSpecies(p);
                const candidates = given.filter(g => sameSpecies(g, s));
                if (!candidates.length)
                    return q.zh ? s.formula.text + ' 所在一侧、元素计数或电荷与题设不符。' : 'The side, composition or charge of ' + s.formula.text + ' disagrees with the question.';
                if ((inventory || verifyOnly.test(q.text)) && !candidates.some(g => g.n === s.n))
                    return q.zh ? '题目要求核对原式，不能先改 ' + s.formula.text + ' 的系数。' : 'Keep the original coefficient of ' + s.formula.text + ' when checking the given equation.';
            }
        }
        else if (topic === 'structure' && actual.parts.some(p => p.kind === 'atom')) {
            const source = readStructure(q.text);
            if (source.example)
                return;
            if (structuralConflict(molecule({ ...actual, parts: source.parts }), molecule(actual)))
                return q.zh ? '原子、形式电荷或键与明确给出的结构不符。' : 'The atoms, formal charges or bonds contradict the specified structure.';
        }
        else if (topic === 'energy' && actual.parts[0]?.kind === 'energy') {
            const source = readEnergy(q.text, q.zh);
            if (source.example)
                return;
            const given = energy({ ...actual, parts: source.parts }), found = energy(actual);
            for (const row of found.rows) {
                const exact = given.rows.filter(r => r.from === row.from && r.to === row.to);
                if (exact.length && given.tracked === found.tracked && !exact.some(r => r.base === row.base))
                    return q.zh ? '同一步的收支与题设不符。' : 'The same named step has a different change.';
            }
        }
    }
    catch {
        return;
    }
    return;
}
export const engine = {
    domain: 'matter', score, plan, conflict, check, study,
    guide: 'matter 每张图选一类。①配平 species{side:left|right,formula:"Fe^3+"或"Ca(OH)2",n:整数系数}，双方逐物质给全，含电荷，改 n 不改下标。②结构 atom{symbol:"O",charge?:形式电荷,x?,y?:0..100} 和 bond{from,to,order:1|2|3}，H 也显式，2/8 电子示意。③收支 energy{from:"A + X",to:"B",dg:8,factor?:1,basis?:actual|standard|biochemical}，同基准 kJ/mol，反向用负倍率；只记数时去掉 dg 和 basis，写 track:"ATP"。at 0 原题，随后逐元素/原子/步骤，末帧总核对。'
};
//# sourceMappingURL=matter.js.map