import { countOf, parseFormula, signed } from './matter-formula.js';
const magnitude = (n) => n < 0n ? -n : n;
function gcd(a, b) {
    while (b !== 0n)
        [a, b] = [b, a % b];
    return magnitude(a);
}
const primitive = (v) => {
    const g = v.reduce(gcd, 0n);
    return g > 1n ? v.map(x => x / g) : v;
};
/** Integer elimination on the stoichiometry matrix. Never round a real-valued null vector. */
function solve(a, cols) {
    const pivots = [];
    for (let c = 0; c < cols; c++) {
        const r = pivots.length, k = a.findIndex((row, i) => i >= r && row[c] !== 0n);
        if (k < 0)
            continue;
        const pivot = a[k];
        a[k] = a[r];
        a[r] = pivot;
        for (let j = r + 1; j < a.length; j++) {
            const row = a[j], b = row[c];
            if (b !== 0n)
                a[j] = primitive(row.map((x, i) => x * pivot[c] - b * pivot[i]));
        }
        pivots.push(c);
    }
    if (pivots.length === cols)
        return 'impossible';
    if (pivots.length !== cols - 1)
        return 'ambiguous';
    let result = Array.from({ length: cols }, (_, i) => pivots.includes(i) ? 0n : 1n);
    for (let r = pivots.length - 1; r >= 0; r--) {
        const col = pivots[r], row = a[r], pivot = row[col];
        const rhs = -row.reduce((s, v, i) => s + v * result[i], 0n);
        const scale = magnitude(pivot) / gcd(rhs, pivot);
        result = result.map(n => n * scale);
        result[col] = rhs * scale / pivot;
    }
    result = primitive(result);
    if (result.some(n => n <= 0n))
        return 'impossible';
    if (result.some(n => n > 1000000n))
        return 'large';
    return result.map(Number);
}
export function readSpecies(p) {
    if (p.kind !== 'species' || (p.side !== 'left' && p.side !== 'right') || typeof p.formula !== 'string')
        throw new Error('物质请写明左边或右边、化学式。Use species with side left or right and formula.');
    const n = p.n === undefined ? 1 : p.n;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 1_000_000)
        throw new Error('系数 n 取 1–1000000 的整数，不要改下标。Use a positive integer coefficient up to 1000000.');
    if (p.charge !== undefined && typeof p.charge !== 'number')
        throw new Error('电荷请用整数。Use an integer charge.');
    return { id: p.id, side: p.side, formula: parseFormula(p.formula, p.charge), n };
}
export function balance(scene) {
    if (!scene.parts.length || scene.parts.length > 16)
        throw new Error('一张反应式放 1–16 种物质。Use 1–16 species.');
    const species = scene.parts.map(readSpecies), seen = new Set(), keys = new Set();
    for (const s of species) {
        const k = s.side + s.formula.key;
        if (seen.has(k))
            throw new Error('同一侧重复的物质要合并系数。Combine repeated species on the same side.');
        seen.add(k);
        for (const x of s.formula.atoms.keys())
            keys.add(x);
    }
    if (keys.size > 30)
        throw new Error('每张图最多 30 种元素。Limit the display to 30 different elements.');
    if (species.some(s => s.formula.charge !== 0))
        keys.add('q');
    const matrix = [];
    const rows = [...keys].map(symbol => {
        const counts = species.map(s => symbol === 'q' ? s.formula.charge : countOf(s.formula.atoms, symbol));
        matrix.push(counts.map((c, i) => BigInt(species[i].side === 'left' ? c : -c)));
        const contributions = counts.map((c, i) => c * species[i].n);
        const sum = (side) => contributions.reduce((a, n, i) => species[i].side === side ? a + n : a, 0);
        const left = sum('left'), right = sum('right');
        return { symbol, left, right, delta: right - left, contributions };
    });
    const both = species.some(s => s.side === 'left') && species.some(s => s.side === 'right');
    const ratio = both ? solve(matrix, species.length) : 'partial';
    const balanced = both && rows.every(r => r.delta === 0);
    const end = rows.length + 1, at = scene.at ?? end;
    const selected = rows[at - 1];
    const problem = rows.find(r => r.delta !== 0);
    const missingIndex = Array.isArray(ratio) ? species.findIndex((s, i) => ratio[i] !== s.n) : -1;
    const prompt = missingIndex >= 0 ? species[missingIndex] : undefined;
    const order = ['left', 'right'].flatMap(side => species.filter(s => s.side === side));
    const arrow = scene.parts.find(p => p.arrow !== undefined)?.arrow ?? '→';
    if ((arrow !== '→' && arrow !== '⇌') || scene.parts.some(p => p.arrow !== undefined && p.arrow !== arrow))
        throw new Error('请给出一致的反应方向。Use one arrow, → or ⇌.');
    const expression = ['left', 'right'].map(side => order.filter(s => s.side === side)
        .map(s => (s.n === 1 ? '' : String(s.n)) + s.formula.text).join(' + ') || '…').join(' ' + arrow + ' ');
    return { species, rows, problem, selected, end, at, ratio, balanced, both, expression, arrow, missingIndex, prompt };
}
export function rowText(r, zh) {
    const name = r.symbol === 'q' ? (zh ? '净电荷' : 'Net charge') : r.symbol;
    const left = r.symbol === 'q' ? signed(r.left) : String(r.left), right = r.symbol === 'q' ? signed(r.right) : String(r.right);
    return name + (zh ? ' 左边 ' + left + '，右边 ' + right : ' left ' + left + ', right ' + right);
}
export function diagnosis(b, zh) {
    if (b.ratio === 'partial')
        return zh ? '另一侧还没写全，现在只能数已有的原子和电荷。' : 'Finish the other side before checking conservation.';
    if (b.balanced)
        return zh ? '所有元素和总电荷两边都相同。配平不说明反应一定发生。' : 'All elements and the total charge match. This does not prove feasibility.';
    if (b.ratio === 'ambiguous')
        return zh ? '守恒条件不能确定唯一比例。还缺独立条件或可行性检查。' : 'Conservation alone gives no unique ratio. Check feasibility or give another constraint.';
    if (b.ratio === 'impossible')
        return zh ? '不改物质就找不到全为正的系数。请核对两边的化学式和电荷。' : 'No all-positive ratio exists. Check formulas, charges and missing species.';
    if (b.ratio === 'large')
        return zh ? '最简整数比超出了可显示的系数范围。' : 'The smallest ratio exceeds the coefficient range.';
    return zh ? '还没配平。只改式子前面的系数，分子里的下标不动。' : 'Change coefficients, keeping subscripts fixed.';
}
export function equationStudy(b, zh) {
    const sel = b.selected;
    const lone = b.species.length === 1 ? b.species[0] : undefined;
    if (lone) {
        const facts = b.rows.map(r => (r.symbol === 'q' ? (zh ? '净电荷' : 'Charge') : r.symbol) + ' ' + (lone.side === 'left' ? r.left : r.right));
        const caption = b.at === 0 ? (zh ? '下标只乘对应的元素或括号，系数乘整个化学式。' : 'A subscript multiplies its element or group. A coefficient multiplies the whole formula.')
            : sel ? (sel.symbol === 'q' ? (zh ? '总电荷为 ' : 'Net charge is ') + signed(lone.n * lone.formula.charge)
                : zh ? '每份有 ' + lone.formula.atoms.get(sel.symbol) + ' 个 ' + sel.symbol + ' 原子，' + lone.n + ' 份共 ' + sel.contributions[0] + ' 个。'
                    : 'Each formula unit has ' + lone.formula.atoms.get(sel.symbol) + ' ' + sel.symbol + ' atoms, giving ' + sel.contributions[0] + ' in total.')
                : facts.join(' · ');
        return { end: b.end, caption, facts: [(lone.n === 1 ? '' : String(lone.n)) + lone.formula.text, ...(b.at === 0 ? [] : facts)] };
    }
    const caption = sel ? rowText(sel, zh) + (sel.delta === 0 ? (zh ? '，两边相同。' : ' — equal.') : (zh ? '，右边减左边是 ' : ' — right minus left is ') + signed(sel.delta))
        : b.at === 0 ? (zh ? '没写系数按 1 算。每种元素和总电荷都要两边相同。' : 'An omitted coefficient means 1. Count elements and net charge separately.') : diagnosis(b, zh);
    const facts = [b.expression, ...(sel ? [sel] : b.at === 0 ? [] : b.rows).map(r => rowText(r, zh)), caption];
    const f = b.prompt;
    const name = f && (f.side === 'left' ? (zh ? '左边的 ' : 'Left ') : (zh ? '右边的 ' : 'Right ')) + f.formula.text;
    const prediction = f && Array.isArray(b.ratio) ? {
        label: zh ? name + ' 的系数' : 'Coefficient of ' + name,
        reason: zh ? '按反应式里的顺序，最小正整数比是 ' + b.ratio.join('∶') + '。' : 'In equation order, the smallest whole-number ratio is ' + b.ratio.join('∶') + '.',
        prompt: zh ? '最简整数比里，' + name + ' 前面写几？' : 'In the smallest integer ratio, what coefficient goes before ' + name + '?', value: b.ratio[b.missingIndex]
    } : undefined;
    return { end: b.end, caption, facts, prediction };
}
//# sourceMappingURL=matter-balance.js.map