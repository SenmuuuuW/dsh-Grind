import { balance } from './matter-balance.js';
import { normalize, parseFormula } from './matter-formula.js';
import { aliases, compositionTopic } from './matter-read.js';
import { revising, speciesIndex } from './matter-edit.js';
/** Keep a stated coefficient fixed. The primitive solution is a basis, not the requested answer. */
export function fixedPlan(q, p) {
    const raw = normalize(q.text);
    if ((raw.match(/固定|系数必须|系数为|限定/g) ?? []).filter(Boolean).length > 1 && !/固定\s*[^,;]{1,18}系数为/.test(raw))
        throw new Error('这里只处理 1 个固定系数。Specify one fixed coefficient at a time.');
    const fixed = raw.match(/(?:固定|保持|(?:keep|fix)\s+)(.{1,32}?)(?:的?系数)?\s*(?:是|为|等于|=|at|to)\s*(\d+(?:\.\d+)?)/i)
        ?? raw.match(/([A-Z][A-Za-z\d()·^+-]*)\s*的?系数(?:必须|固定|限定)?(?:为|取|是|=)\s*(\d+(?:\.\d+)?)/);
    if (!fixed) {
        if (/(?:固定|保持|系数(?:必须|固定|限定)|keep .+ coefficient|fix .+ coefficient)/i.test(raw))
            throw new Error('请写明哪种物质的系数固定为正整数。Specify one species and its fixed positive coefficient.');
        return;
    }
    const b = balance(p);
    const part = speciesIndex(fixed[1], p);
    const n = Number(fixed[2]);
    if (!part || !Array.isArray(b.ratio) || !Number.isInteger(n) || n < 1 || n > 1e6 || part.n !== 1 && part.n !== n)
        throw new Error('固定条件不明确或相互矛盾，不能自动调整。Check the fixed species, ratio and coefficient.');
    const k = b.ratio[b.species.findIndex(x => x.id === part.id)], multiplier = n / k;
    if (!Number.isInteger(multiplier))
        throw new Error('全用正整数时，' + part.formula.text + ' 的系数必须是 ' + k + ' 的倍数。Use a positive multiple of ' + k + '.');
    const values = b.ratio.map(x => x * multiplier);
    const original = { ...p, parts: p.parts.map(a => a.id === part.id ? { ...a, n } : a), focus: [part.id] };
    const final = revising(original, b.species.map((s, i) => ({ id: s.id, n: values[i] })), { at: b.end, focus: [] });
    const after = balance(final.next);
    const first = q.zh ? '按题设固定 ' + part.formula.text + ' 的系数为 ' + n + '，只调整其他项。' : 'Keep ' + part.formula.text + ' fixed at ' + n + ' and only change the other terms.';
    const say = q.zh ? '最简整数比里这一项是 ' + k + '，所以全部乘 ' + multiplier + '。得到 ' + after.expression + '。'
        : 'This entry is ' + k + ' in the primitive ratio, so multiply all terms by ' + multiplier + '. ' + after.expression;
    return { steps: [{ say: first, do: original }, { say, do: final.action }] };
}
export function sampleFormula(q) {
    const raw = normalize(q.text);
    if (!compositionTopic.test(raw) || /[→=⇌]|生成|配平|反应式|反应物|产物|摩尔|\bmol\b/.test(raw))
        return;
    const pieces = raw.match(/(?<![A-Za-z0-9])(?:\d+\s*(?:个|份)?\s*)?(?:[A-Z][a-z]?|[\d()[\]·])+(?:\^\d*)?[+-]?(?![A-Za-z0-9])/g) ?? [];
    const variants = pieces.flatMap(t => {
        const match = t.trim().match(/^(\d*)\s*(?:个|份)?\s*(.*)$/);
        if (!match || !match[2])
            return [];
        try {
            const f = parseFormula(match[2]);
            return [{ formula: match[2], n: Number(match[1] || 1), count: f.atoms.size }];
        }
        catch {
            return [];
        }
    });
    const specific = variants.filter(x => x.count > 1 || /\d/.test(x.formula));
    if (specific.length > 1)
        return;
    const alias = [...aliases.keys()].sort((a, b) => b.length - a.length).find(s => raw.toLowerCase().includes(s));
    const hit = specific[0] ?? (alias ? { formula: aliases.get(alias), n: 1 } : variants.length === 1 ? variants[0] : undefined);
    if (!hit)
        return;
    const part = { id: 'f1', side: 'left', kind: 'species', formula: hit.formula, n: hit.n };
    return part;
}
export function inventoryPlan(q, part) {
    const p = { type: 'chalk', id: q.id, domain: 'matter', parts: [part], at: 0, title: q.zh ? '元素组成 · Atom counts' : 'Atom counts' };
    const b = balance(p), s = b.species[0];
    const sum = b.rows.reduce((n, r) => n + (r.symbol === 'q' ? 0 : r.left), 0);
    const chinese = { 氢: 'H', 氧: 'O', 碳: 'C', 氮: 'N', 硫: 'S', 磷: 'P', 钙: 'Ca', 氯: 'Cl', 钠: 'Na', 铜: 'Cu', 铝: 'Al', 铁: 'Fe' };
    const target = q.text.match(/(氢|氧|碳|氮|硫|磷|钙|氯|钠|铜|铝|铁|[A-Z][a-z]?)\s*原子/)?.[1];
    const row = b.rows.find(r => target && r.symbol === (chinese[target] ?? target)) ?? b.rows.toSorted((a, c) => c.left - a.left)[0];
    const intro = q.zh ? '先看 ' + s.formula.text + ' 这一份。括号外的下标乘括号内各项，前面的系数再乘整份。' : 'Start with ' + s.formula.text + '. A group subscript multiplies the group, and the coefficient multiplies the entire formula.';
    const calc = q.zh ? row.symbol + ' 每份有 ' + s.formula.atoms.get(row.symbol) + ' 个，' + s.n + ' 份共 ' + row.left + ' 个。' : row.symbol + ' has ' + s.formula.atoms.get(row.symbol) + ' per unit, so ' + s.n + ' unit(s) contain ' + row.left + '.';
    const total = q.zh ? '把不同元素的个数相加，合计 ' + sum + ' 个原子。电荷不算原子。' : 'Adding only the elements gives ' + sum + ' atoms. Charge is separate.';
    return { steps: [{ do: p, say: intro }, { do: { type: 'revise', target: p.id, at: b.rows.indexOf(row) + 1 }, say: calc }, { do: { type: 'revise', target: p.id, at: b.end }, say: total }] };
}
//# sourceMappingURL=matter-formula-plan.js.map