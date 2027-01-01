import { balance, diagnosis, rowText } from './matter-balance.js';
import { molecule, atomFacts, stick } from './matter-molecule.js';
import { energy, budgetStudy } from './matter-energy.js';
import { normalize, parseFormula } from './matter-formula.js';
import { aliases } from './matter-read.js';
import { convertEnergy } from './matter-read-energy.js';
export const editing = /改成|换成|换为|改为|调到|调成|变为|加倍|翻倍|乘以|反过来|反向|倒过来|减半|设为|把.{1,30}(?:改|调|加|减|换|倒)|(?:系数|键级).{0,3}(?:是|为|写|用|设|取)\s*\d|change|set .{1,25} to|replace .+ with|double (?:it|the)|reverse|multiply|halve|what if/i;
export const more = /加(?:到|上|入)?\s*(?:一|两|\d+)?\s*个?\s*(?:电子|e[⁻-])|(?:add|include).{0,8}electron|(?:只看|再数|够不够|数一数|数得对吗)|(?:元素|原子|电荷)(?:呢|相同吗|守恒吗|对吗)/i;
const order = /单键|双键|三键|single bond|double bond|triple bond/i;
const words = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
function index(raw) {
    const pos = raw.match(/第\s*(\d+|十[一二]|[一二三四五六七八九十])\s*(?:步|项|个|条|个键)|(?:step|term|bond)\s*(\d+)/i);
    const n = pos?.[1] ?? pos?.[2];
    if (n)
        return /^\d+$/.test(n) ? Number(n) - 1 : n === '十一' ? 10 : n === '十二' ? 11 : words.indexOf(n);
    if (/第一|first/i.test(raw))
        return 0;
    if (/第二|second/i.test(raw))
        return 1;
    if (/第三|third/i.test(raw))
        return 2;
    if (/最后|last (?:one|step|term)/i.test(raw))
        return -2;
    return -1;
}
export function resolved(original) {
    const vars = new Map(original.vars?.map(v => [v.name, v.value]));
    const parts = original.parts.map(p => {
        const copy = { ...p };
        for (const [k, v] of Object.entries(p))
            if (typeof v === 'string' && v.startsWith('$') && vars.has(v.slice(1)))
                copy[k] = vars.get(v.slice(1));
        return copy;
    });
    return { ...original, parts };
}
export function revising(original, set, fields) {
    const vars = original.vars?.map(v => ({ ...v }));
    const touched = new Map();
    const direct = [];
    for (const change of set) {
        const p = original.parts.find(a => a.id === change.id);
        const delta = { id: change.id };
        for (const [field, value] of Object.entries(change)) {
            if (field === 'id')
                continue;
            const old = p?.[field];
            const knob = typeof old === 'string' && old.startsWith('$') ? vars?.find(v => v.name === old.slice(1)) : undefined;
            if (!knob)
                delta[field] = value;
            else {
                if (typeof value !== 'number' || value < knob.min || value > knob.max || touched.has(knob.name) && touched.get(knob.name) !== value)
                    throw new Error('这个值超出原变量范围，或与共享变量矛盾。Check the range and shared-variable constraints.');
                touched.set(knob.name, value);
                knob.value = value;
            }
        }
        if (Object.keys(delta).length > 1)
            direct.push(delta);
    }
    const parts = original.parts.map(p => ({ ...p, ...direct.find(d => d.id === p.id) }));
    const action = { type: 'revise', target: original.id, ...fields };
    if (direct.length)
        action.set = direct;
    if (touched.size)
        action.vars = vars;
    const next = resolved({ ...original, parts, vars, at: fields.at, focus: fields.focus });
    return { next, action };
}
const elementNames = { 氢: 'H', 氦: 'He', 锂: 'Li', 硼: 'B', 碳: 'C', 氮: 'N', 氧: 'O', 氟: 'F', 钠: 'Na', 镁: 'Mg', 铝: 'Al', 硅: 'Si', 磷: 'P', 硫: 'S', 氯: 'Cl', 钾: 'K', 钙: 'Ca', 铁: 'Fe', 铜: 'Cu', 锌: 'Zn', 溴: 'Br', 碘: 'I' };
const pickNumber = (raw) => {
    const match = raw.match(/(?:改成|改为|变为|调到|调成|换为|换成|设为|写成|乘以|系数(?:为|是|取|写|用)|[×=]|to|by)\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))/i);
    if (match)
        return match[1];
    const cn = raw.match(/(?:改成|改为|调到|换成|设为|取|写成)\s*([一二两三四五六七八九十])(?=份|个|$)/);
    if (cn)
        return String(words.indexOf(cn[1].replace('两', '二')) + 1);
    return;
};
export function speciesIndex(raw, scene) {
    const { species } = balance(scene), left = /左边?|left|反应物|reactant/i.test(raw), right = /右边?|right|产物|product/i.test(raw);
    const options = species.filter(s => !left && !right || s.side === (left ? 'left' : 'right'));
    const ordinal = index(raw);
    if (ordinal !== -1)
        return ordinal === -2 ? options.at(-1) : options[ordinal];
    const names = raw.match(/(?<![a-zA-Z])(?:[A-Z][a-z]?\d*|[()[\]])+(?:\^\d*)?[+-]?(?![a-zA-Z])/g) ?? [];
    const known = [...aliases.keys()].sort((a, b) => b.length - a.length).find(s => raw.toLowerCase().includes(s));
    if (known)
        names.push(aliases.get(known));
    const target = names.flatMap(name => {
        try {
            return [parseFormula(name).key];
        }
        catch {
            return [];
        }
    });
    const hits = options.filter(s => target.includes(s.formula.key));
    if (hits.length === 1)
        return hits[0];
    return;
}
export function reduceAction(original) {
    const b = balance(resolved(original)), ratio = b.ratio;
    if (!Array.isArray(ratio))
        throw new Error('不能从这些条件推出唯一的最简正整数比。These inputs do not give one positive ratio.');
    const update = revising(original, b.species.map((s, i) => ({ id: s.id, n: ratio[i] })), { at: b.end, focus: [] });
    if (!balance(update.next).balanced)
        throw new Error('共享变量与整数组合不相容。Check the shared variables.');
    return update;
}
export function editMatter(q) {
    const old = q.previous;
    if (!old || old.domain !== 'matter')
        return;
    const raw = normalize(q.text), zh = q.zh, current = resolved(old);
    if (old.parts[0]?.kind === 'species') {
        if (/→|⇌|生成(?:了)?|\byields?\b/.test(raw))
            return;
        if (/(?:加|add|include).{0,14}(?:电子|electron|e[⁻-])/i.test(raw)) {
            const b = balance(current);
            const num = raw.match(/(?:加(?:上|入)?|add|include)\s*(\d+|[一两二三四五六七八九十]|one|an?)?/i)?.[1] ?? '1';
            const n = /^\d+$/.test(num) ? Number(num) : words.includes(num) ? words.indexOf(num) + 1 : num === '两' ? 2 : 1;
            const delta = b.rows.find(r => r.symbol === 'q')?.delta;
            const side = /左|left|反应物/i.test(raw) ? 'left' : /右|right|产物/i.test(raw) ? 'right' : delta === -n ? 'left' : delta === n ? 'right' : undefined;
            if (!side)
                throw new Error('请指定电子放在哪一侧。Specify which side receives the electrons.');
            const present = b.species.find(s => s.side === side && s.formula.key === 'e^-');
            let id = present?.id ?? 'electron';
            let update;
            if (present)
                update = revising(old, [{ id, n: present.n + n }], { focus: [id] });
            else {
                while (old.parts.some(p => p.id === id))
                    id += '_';
                const item = { id, kind: 'species', side, formula: 'e^-', n };
                update = { next: { ...current, parts: [...current.parts, item] }, action: { type: 'revise', target: old.id, add: [item], focus: [id] } };
            }
            const changed = balance(update.next);
            const qrow = changed.rows.find(r => r.symbol === 'q');
            update.action.at = changed.rows.indexOf(qrow) + 1;
            return { steps: [{ say: (zh ? '把 ' + n + ' 个电子放在' + (side === 'left' ? '左边' : '右边') + '。' : 'Add ' + n + ' electron(s) on the ' + side + '. ') + rowText(qrow, zh), do: update.action }] };
        }
        if (!editing.test(raw)) {
            if (/^(?:那|再|接着|然后|如何|帮我|请|怎么|继续|把它|把这个|\s)*(?:配平|约分|化为最简|最简整数比|用(?:最简|整数)系数|balance it|reduce it)/i.test(raw)) {
                const { action, next } = reduceAction(old), expression = balance(next).expression;
                return { steps: [{ say: (zh ? '保持每种物质不变，取最简正整数比，得到 ' : 'The smallest positive ratio leaves every species unchanged. ') + expression, do: action }] };
            }
            if (more.test(raw) || /检查|核对|只数|count|check/i.test(raw)) {
                const b = balance(current), i = b.rows.findIndex(r => r.symbol === 'q' ? /电荷|charge/i.test(raw) : new RegExp('(?<![A-Za-z])' + r.symbol + '(?![A-Za-z])').test(raw) || Object.entries(elementNames).some(([n, s]) => s === r.symbol && raw.includes(n)));
                if (i !== -1)
                    return { steps: [{ say: rowText(b.rows[i], zh), do: { type: 'revise', target: old.id, at: i + 1, focus: [] } }] };
            }
            return;
        }
        const target = speciesIndex(raw, current);
        if (!target)
            throw new Error('请说清要改哪一侧、哪种物质的系数。Specify the side and species whose coefficient changes.');
        const value = pickNumber(raw);
        const n = value !== undefined ? Number(value) * (/乘以|×|multiply/i.test(raw) ? target.n : 1) : /加倍|翻倍|double/i.test(raw) ? 2 * target.n : /减半|halve/i.test(raw) ? target.n / 2 : undefined;
        if (!n || /下标|化学式|反应物改为|分子式|subscript|formula/i.test(raw))
            throw new Error('请指定新的正整数系数，例如“把 H2 前面的系数改为 3”。Specify the new positive coefficient.');
        const update = revising(old, [{ id: target.id, n }], { focus: [target.id], at: balance(current).end });
        const b = balance(update.next);
        const change = zh ? target.formula.text + ' 的系数从 ' + target.n + ' 改到 ' + n + '。' : target.formula.text + ' changes from ' + target.n + ' to ' + n + '. ';
        return { steps: [{ say: change + (b.problem ? rowText(b.problem, zh) : diagnosis(b, zh)), do: update.action }] };
    }
    if (old.parts[0]?.kind === 'energy' && editing.test(raw) && !raw.includes('→')) {
        const b = energy(current), i = index(raw);
        const named = b.rows.filter(r => r.from.split(' + ').some(name => name !== 'H₂O' && name !== 'Pᵢ' && name.length >= 2 && raw.toLowerCase().includes(name.toLowerCase())));
        const row = i < 0 ? (i === -2 ? b.rows.at(-1) : b.rows.length === 1 ? b.rows[0] : named.length === 1 ? named[0] : undefined) : b.rows[i];
        if (!row)
            throw new Error('请说清要改第几步，例如“把第 2 步倒过来”。Specify the step number.');
        const change = { id: row.id };
        const n = pickNumber(raw);
        if (/反过来|倒过来|反向|逆向|reverse/i.test(raw))
            change.factor = -row.factor;
        else if (/翻倍|加倍|double/i.test(raw))
            change.factor = 2 * row.factor;
        else if (n && /乘以|×|multiply/i.test(raw))
            change.factor = Number(n) * row.factor;
        else if (n && !b.tracked)
            change.dg = convertEnergy(n, raw);
        else
            throw new Error('写出新的 ΔG 和单位，或指定把哪一步反向。Specify the change with units or reverse a step.');
        const update = revising(old, [change], { at: b.end, focus: [row.id] });
        return { steps: [{ say: budgetStudy(energy(update.next), zh).caption, do: update.action }] };
    }
    if (old.parts.some(p => p.kind === 'atom') && editing.test(raw) && order.test(raw)) {
        const m = molecule(current), i = index(raw);
        const hit = raw.match(/([A-Z][a-z]?)\s*[–—=#≡-]\s*([A-Z][a-z]?)/);
        const candidates = hit ? m.bonds.filter(b => [m.indexed.get(b.from).symbol, m.indexed.get(b.to).symbol].sort().join('.') === [hit[1], hit[2]].sort().join('.')) : m.bonds;
        const b = i < 0 ? (i === -2 ? m.bonds.at(-1) : candidates.length === 1 ? candidates[0] : undefined) : m.bonds[i];
        if (!b)
            throw new Error('有多条键，请指出要改第几条。Specify the bond number.');
        const target = raw.split(/改为|改成|变成|换成|换为|变为| to | with /i).at(-1);
        if (!order.test(target))
            throw new Error('请说清要改成单键、双键还是三键。Specify the new bond order.');
        const wanted = /三键|triple bond/i.test(target) ? 3 : /双键|double bond/i.test(target) ? 2 : 1;
        const update = revising(old, [{ id: b.id, order: wanted }], { at: m.end, focus: [b.id] });
        const changed = molecule(update.next);
        const l = changed.indexed.get(b.from), r = changed.indexed.get(b.to);
        const msg = zh ? '现在 ' + l.symbol + stick(wanted) + r.symbol + ' 共用 ' + 2 * wanted + ' 个电子。' : 'The ' + l.symbol + stick(wanted) + r.symbol + ' bond now shares ' + 2 * wanted + ' electrons. ';
        return { steps: [{ say: msg + atomFacts(l, zh), do: update.action }] };
    }
    return;
}
//# sourceMappingURL=matter-edit.js.map