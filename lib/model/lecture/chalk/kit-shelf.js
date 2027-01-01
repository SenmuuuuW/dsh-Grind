import { MATH } from './kit-math.js';
import { BASICS } from './kit-basics.js';
import { CURVES } from './kit-curves.js';
import { RUNS } from './kit-runs.js';
import { TREES } from './kit-trees.js';
import { WIRES } from './kit-wires.js';
import { CALCULUS } from './kit-calculus.js';
import { CHANCE } from './kit-chance.js';
import { FORCE } from './kit-force.js';
import { CODE } from './kit-code.js';
import { SYSTEM } from './kit-system.js';
import { NET } from './kit-net.js';
import { MOVES } from './kit-moves.js';
import { MACHINE } from './kit-machine.js';
let all;
export const materials = () => (all ??= [...BASICS, ...MATH, ...CURVES, ...CALCULUS, ...CHANCE, ...FORCE, ...CODE, ...SYSTEM, ...NET, ...MOVES, ...MACHINE, ...TREES, ...RUNS, ...WIRES]);
export const materialOf = (name) => materials().find((one) => one.name === name);
/** 一段话里说到了哪几样素材，按先后。 */
export function materialsIn(texts, most = 4) {
    const out = [];
    for (const text of texts) {
        if (!text)
            continue;
        const found = materials().flatMap((one) => { const at = text.search(one.cue); return at < 0 ? [] : [{ one, at }]; }).sort((a, b) => a.at - b.at);
        for (const { one } of found)
            if (!out.includes(one))
                out.push(one);
        if (out.length >= most)
            break;
    }
    return out.slice(0, most);
}
/** 每一步图上多出什么，照零件自己算出来：停在哪一步不会把结果先说出去，导师填的时候就看得见。 */
function stages({ parts, inputs, end }) {
    if (typeof end !== 'number' || end < 1)
        return '';
    const made = parts(Object.fromEntries(Object.entries(inputs).map(([key, { value }]) => [key, value])), (_, en) => en);
    const at = (step) => made.filter(({ show, kind }) => show === step && kind !== 'let').map(({ id, kind, text }) => (kind === 'read' ? 'the value of ' + String(text ?? id) : id)).slice(0, 6).join(', ');
    const steps = Array.from({ length: end }, (_, i) => [i + 1, at(i + 1)]).filter(([, what]) => what);
    return '. Steps 0 to ' + String(end) + (steps.length ? ' (' + steps.map(([step, what]) => String(step) + ' adds ' + what).join('; ') + ')' : '');
}
/** 一样素材怎么填，一行说完。 */
export function materialLine(material) {
    const { name, shows, inputs, end } = material;
    const fields = Object.entries(inputs).map(([key, { value, opt, pick, is, unit }]) => {
        const sample = pick ? pick.join('|') : Array.isArray(value) ? '[' + value.slice(0, 3).join(',') + ',…]' : typeof value === 'number' ? 'number' : 'text';
        return key + (opt ? '?' : '') + ':' + sample + (is || unit ? ' (' + [is, unit].filter(Boolean).join(', ') + ')' : '');
    });
    return '- ' + name + ': ' + shows + '. ' + fields.join(', ') + (typeof end === 'number' ? stages(material) : end ? '. Goes step by step' : '');
}
/** 按课程排的目录，只写名字，常驻在讲课规则里。 */
export function shelfIndex() {
    const byCourse = new Map();
    for (const { course, name } of materials())
        byCourse.set(course, [...(byCourse.get(course) ?? []), name]);
    return [...byCourse].map(([course, names]) => course + ': ' + names.join(', ')).join('\n');
}
//# sourceMappingURL=kit-shelf.js.map