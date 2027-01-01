import { signed } from './matter-formula.js';
const scale = 1_000_000;
export function energyTicks(v) {
    if (!Number.isFinite(v) || Math.abs(v) > 1e6 || Math.round(v * scale) / scale !== v)
        throw new Error('ΔG 绝对值不超过 10⁶ kJ/mol，最多 6 位小数。Use |ΔG| ≤ 10⁶ kJ/mol with at most 6 decimal places.');
    return Math.round(v * scale);
}
export function terms(v) {
    if (typeof v !== 'string' || v.length > 160 || !v.trim())
        throw new Error('每一步都要写出两边的物质或代号。Name both sides of each formal step.');
    if (v.trim() === '∅')
        return [];
    const out = [];
    for (const chunk of v.trim().split(/\s+\+\s+/)) {
        const m = chunk.match(/^(?:(\d+)\s+)?([^\s][^;→]*)$/);
        if (!m || /^[+\-−.]|\d\.\d|\+\S|\s\+$|^\d+$/.test(m[2]) || m[2].length > 42 || /^\d+[A-Za-z]/.test(m[2]))
            throw new Error('各项请用空格和加号分开，如 2 ATP + X。Separate terms and counts with spaces, e.g. 2 ATP + X.');
        const n = Number(m[1] ?? 1);
        if (n < 1 || n > 1e6)
            throw new Error('计数限 1–1000000。Counts range from 1 to 1000000.');
        out.push({ n, name: m[2] });
    }
    if (out.length > 8)
        throw new Error('每一步每边最多 8 项。Use at most 8 terms per side.');
    return out;
}
export const termText = (t) => (t.n === 1 ? '' : t.n + ' ') + t.name;
export const sumText = (terms) => terms.map(termText).join(' + ') || '∅';
const tally = (side, k) => side.reduce((s, t) => s + (t.name === k ? t.n : 0), 0);
const scaled = (side, multiplier) => side.map(t => ({ ...t, n: t.n * Math.abs(multiplier) }));
export function net(rows) {
    const sums = new Map();
    for (const row of rows)
        for (const i of [0, 1])
            for (const t of i === 0 ? row.left : row.right) {
                const pair = sums.get(t.name) ?? [0, 0];
                pair[i] += t.n;
                sums.set(t.name, pair);
            }
    const left = [], right = [], cancelled = [];
    for (const [name, [l, r]] of sums) {
        if (Math.min(l, r) > 0)
            cancelled.push({ n: Math.min(l, r), name });
        if (l > r)
            left.push({ name, n: l - r });
        if (r > l)
            right.push({ name, n: r - l });
    }
    return { left, right, cancelled, text: sumText(left) + ' → ' + sumText(right) };
}
export function energy(scene) {
    if (!scene.parts.length || scene.parts.length > 12 || scene.parts.some(p => p.kind !== 'energy'))
        throw new Error('每张收支图放 1–12 项 energy。Use 1–12 formal steps.');
    const tracked = scene.parts.find(p => p.track !== undefined)?.track;
    if (tracked !== undefined && (typeof tracked !== 'string' || !tracked.trim() || tracked !== tracked.trim() || tracked.length > 42))
        throw new Error('请给出要数的名称，如 ATP。Specify a single accounting label, e.g. ATP.');
    const basis = scene.parts[0].basis ?? 'actual';
    if (basis !== 'actual' && basis !== 'biochemical' && basis !== 'standard')
        throw new Error('ΔG 基准请用 actual、standard 或 biochemical。Unknown energy basis.');
    const rows = [];
    let accumulated = 0;
    for (const p of scene.parts) {
        if ((p.basis ?? 'actual') !== basis || p.track !== undefined && p.track !== tracked || tracked !== undefined && (p.dg !== undefined || p.basis !== undefined))
            throw new Error('不能混算标准态、实际条件和分子个数。Keep energy bases and counts separate.');
        const k = p.factor === undefined ? 1 : p.factor;
        if (typeof k !== 'number' || !Number.isInteger(k) || Math.abs(k) > 100 || k === 0)
            throw new Error('步数倍率取非零整数，绝对值 ≤ 100。Use a nonzero integer factor within ±100.');
        const from = terms(p.from), to = terms(p.to);
        if (!from.length && !to.length)
            throw new Error('不能两边都没有项目。At least one side must have a term.');
        if (!tracked && typeof p.dg !== 'number')
            throw new Error('请给出同条件下每步 ΔG，单位 kJ/mol。Supply every ΔG in kJ/mol on the same basis.');
        const ticks = tracked ? tally(to, tracked) - tally(from, tracked) : energyTicks(p.dg);
        const unit = tracked ? 1 : scale;
        const before = accumulated / unit;
        accumulated += ticks * k;
        const left = scaled(k > 0 ? from : to, k), right = scaled(k > 0 ? to : from, k);
        rows.push({ id: p.id, left, right, factor: k, from: sumText(from), to: sumText(to), base: ticks / unit, delta: ticks * k / unit, before, after: accumulated / unit });
    }
    if (tracked && !rows.some(r => tally(r.left, tracked) + tally(r.right, tracked) > 0))
        throw new Error('收支表里没有 ' + tracked + '。The tracked term is absent.');
    const end = rows.length + 1, at = scene.at ?? end;
    const visible = rows.slice(0, at);
    const current = visible.at(-1)?.after ?? 0;
    const total = rows.at(-1).after;
    const symbol = tracked || (basis === 'biochemical' ? 'ΔG°′' : basis === 'standard' ? 'ΔG°' : 'ΔG');
    const unit = tracked ? '' : 'kJ/mol';
    return { rows, current, total, visible, net: net(visible), end, at, symbol, unit, tracked, basis: basis };
}
export function budgetStudy(b, zh) {
    const row = b.rows[b.at - 1];
    const suffix = b.tracked ? ' ' + b.symbol : ' kJ/mol';
    const caption = b.at === 0 ? (b.tracked ? (zh ? '只数 ' + b.symbol + '，先把投入和产出分开。' : 'Separate inputs from outputs of ' + b.symbol + '.')
        : (zh ? '把第一步的起点定为 0，按同一基准逐步相加。' : 'Start at zero. Add changes on the same basis.'))
        : row ? (zh ? '这步 ' + signed(row.delta) + '，累计 ' + signed(b.current) + suffix + '。' : 'This step ' + signed(row.delta) + ', running total ' + signed(b.current) + suffix + '.')
            : b.tracked ? (zh ? '抵消两边相同的项，' + b.symbol + ' 净变化为 ' + signed(b.total) + '。' : 'Cancel matching terms. Net ' + b.symbol + ' change is ' + signed(b.total) + '.')
                : (zh ? '总 ' + b.symbol + ' 为 ' + signed(b.total) + ' kJ/mol。相加不证明真实偶联，也不说明反应快慢。' : 'Total ' + b.symbol + ' is ' + signed(b.total) + ' kJ/mol. A sum does not establish coupling or rate.');
    const label = b.tracked ? (zh ? b.symbol + ' 的净变化' : 'Net ' + b.symbol) : (zh ? '总 ' + b.symbol : 'Total ' + b.symbol);
    const prompt = b.tracked ? (zh ? b.symbol + ' 的净变化是多少？' : 'Net change in ' + b.symbol + '?') : (zh ? '同一基准下，总 ' + b.symbol + ' 是多少？' : 'What is the total ' + b.symbol + ' on this basis?');
    const facts = b.visible.map(r => sumText(r.left) + ' → ' + sumText(r.right) + ' · ' + (b.tracked ? '' : b.symbol + ' ') + signed(r.delta) + suffix);
    if (b.at === b.end)
        facts.push(b.net.text);
    return { end: b.end, caption, facts: [...facts, caption], prediction: { label, prompt, unit: b.unit, value: b.total } };
}
//# sourceMappingURL=matter-energy.js.map