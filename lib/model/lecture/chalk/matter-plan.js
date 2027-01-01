import { balance, rowText, diagnosis, equationStudy } from './matter-balance.js';
import { molecule, moleculeStudy, atomFacts } from './matter-molecule.js';
import { budgetStudy, energy, sumText } from './matter-energy.js';
import { editMatter, reduceAction, editing, more } from './matter-edit.js';
import { examplesBlocked, compositionTopic, chargeTopic, structureTopic, equationTopic, energyTopic, asExample, equationTokens, equationLike, conditions, stateError, verifyOnly, chemistryMention } from './matter-read.js';
import { readStructure } from './matter-read-molecule.js';
import { readEnergy } from './matter-read-energy.js';
import { fixedPlan, sampleFormula, inventoryPlan } from './matter-formula-plan.js';
import { countSteps } from './matter-teach.js';
import { normalize, signed } from './matter-formula.js';
function picture(q, parts, title, example) {
    const scene = { type: 'chalk', domain: 'matter', id: q.id, parts, at: 0, title };
    if (example)
        scene.example = true;
    return scene;
}
function move(chalk, at, focus = []) {
    return { type: 'revise', target: chalk.id, at, focus };
}
const intro = (q, scene) => scene.example ? asExample(q) : '';
const failure = (why) => ({ steps: [], why });
const reactionTip = '请给出反应式两边的物质、下标和离子电荷，例如 Fe^3+ + e^- → Fe^2+。Supply both sides with explicit formulas and charges.';
const structuralNotation = /(?:[A-Z][a-z]?\d*)\s*(?:–|—|-|≡|#|=)\s*(?:[A-Z][a-z]?\d*)(?:\s*(?:–|—|-|≡|#|=)\s*(?:[A-Z][a-z]?\d*))+/;
export function subject(q) {
    const t = q.text;
    if (energyTopic.test(t))
        return 'energy';
    if (eqRecognized(t) && (equationTopic.test(t) || chargeTopic.test(t) || !structureTopic.test(t) && !structuralNotation.test(t)))
        return 'species';
    if (structureTopic.test(t) || structuralNotation.test(t))
        return 'structure';
    if (equationTopic.test(t) || chargeTopic.test(t) || compositionTopic.test(t))
        return 'species';
    return;
}
function eqRecognized(raw) {
    if (!equationLike(raw))
        return false;
    try {
        return !!equationTokens(raw);
    }
    catch {
        return false;
    }
}
export function score(q) {
    if (!q.text.trim() || examplesBlocked.test(q.text) || q.text.length > 4000)
        return 0;
    const prev = q.previous?.domain === 'matter';
    if (prev && (editing.test(q.text) || more.test(q.text)))
        return 4;
    if (/有向图|无向图|顶点|节点|边顺序|图结构|连接图|链表|树形|graph |vertices|traversal/i.test(q.text) && !structureTopic.test(q.text) && !equationTopic.test(q.text))
        return 0;
    if (energyTopic.test(q.text))
        return 4;
    if (compositionTopic.test(q.text) && sampleFormula(q))
        return 4;
    if (equationTopic.test(q.text) || chargeTopic.test(q.text) || structureTopic.test(q.text))
        return 4;
    if (prev && /数一数|只数|再数|核对|只看|约分|检查|count|check/i.test(q.text))
        return 3;
    if (structuralNotation.test(q.text) && (chemistryMention(q) || /(?:[HO]|CH\d)\s*[=–-]\s*[OCNH]/.test(q.text)))
        return 3;
    if (eqRecognized(q.text) && !structuralNotation.test(q.text))
        return 4;
    if (chemistryMention(q) && equationLike(q.text))
        return 2;
    return 0;
}
function coefficients(b, zh) {
    if (!Array.isArray(b.ratio))
        return diagnosis(b, zh);
    const ordered = ['left', 'right'].flatMap(side => b.species.map((s, i) => ({ s, i })).filter(x => x.s.side === side).map(x => x.i));
    const ns = b.ratio;
    const ratio = ordered.map(i => ns[i]).join('∶');
    const first = b.problem ?? b.rows[0];
    const value = (i) => first.contributions[i] / b.species[i].n * ns[i];
    const pieces = (side) => ordered.filter(i => b.species[i].side === side && value(i) !== 0).map(i => ns[i] + ' × ' + (value(i) < 0 ? '(' + value(i) / ns[i] + ')' : value(i) / ns[i])).join(' + ') || '0';
    const name = first.symbol === 'q' ? (zh ? '净电荷' : 'net charge') : first.symbol;
    return zh ? '让各行同时相等，最小正整数比是 ' + ratio + '。代回 ' + name + ' 这行，' + pieces('left') + ' = ' + pieces('right') + '。'
        : 'Matching all rows gives the smallest positive ratio ' + ratio + '. Check ' + name + ' with ' + pieces('left') + ' = ' + pieces('right') + '.';
}
function equationPlan(q) {
    const zh = q.zh;
    const inventory = sampleFormula(q);
    if (inventory)
        return inventoryPlan(q, inventory);
    if (/\d+\s*(?:mol\b|立方|毫升|克|千克|摩尔|升|kg\b|g\b|mL\b)/i.test(q.text))
        return failure(zh ? '这里核对系数和元素，带物质的量、体积或质量的题还需要单独换算。' : 'This checks coefficients. Convert the stated amounts, masses or volumes separately.');
    const raw = normalize(q.text);
    const extra = raw.split(/[,;。]/).filter(s => !/[→=⇌]|生成|变成|yields?|produces?/i.test(s) && /\d/.test(s));
    if (extra.some(s => !/固定|保持|系数|\b(?:fix|keep)\b/i.test(s)) && /[→=⇌]|生成|变成|yields?|produces?/i.test(raw))
        return failure(zh ? '题中还有额外数值条件。请先把系数和化学式写进同一条反应式，另列其他限制。' : 'Additional numeric constraints need a separate check. Put coefficients into the equation.');
    let parts = equationTokens(q.text);
    let example = false;
    if (!parts) {
        if (conditions(q.text) || /\b(?:reactants?|products?)\b|反应物|产物|盐酸|糖|酶|烷|酯|醚|丙|丁|烃|碱|酸|磷|钾|钡|氢|氯|硝|锌|醇|燃烧|碳酸|中和|氧化物|分解|电解|复分解/.test(q.text))
            return failure(reactionTip);
        example = true;
        parts = equationTokens(chargeTopic.test(q.text) ? 'Fe^3+ + e^- → Fe^2+' : 'Al + O2 → Al2O3');
    }
    const p = picture(q, parts, zh ? '逐项核对反应式 · Balancing equations' : 'Balancing equations', example);
    const fixed = fixedPlan(q, p);
    if (fixed)
        return fixed;
    const b = balance(p);
    const check = verifyOnly.test(q.text);
    const purpose = zh ? '先原样写下两边，没写系数按 1 算。改前面的系数才会把整份物质一起放大。' : 'Start with the given formulas. An omitted coefficient is 1, and a coefficient multiplies the whole formula.';
    if (!check && b.prompt)
        p.guess = equationStudy(b, zh).prediction?.prompt;
    const steps = [{ do: p, say: intro(q, p) + purpose }];
    if (!check && !b.balanced) {
        const teaching = countSteps(p, b, zh);
        if (teaching)
            return { steps: [...steps, ...teaching] };
    }
    const row = b.problem ?? b.rows.find(r => r.symbol === 'q') ?? b.rows[0];
    const ids = b.species.filter((_, i) => row.contributions[i] !== 0).map(s => s.id);
    const why = row.delta === 0 ? (zh ? '，这一项两边相同，还要逐项核对。' : '. Check every other row too.')
        : (zh ? '，右边减左边是 ' + signed(row.delta) + '。' : '. Right minus left is ' + signed(row.delta) + '.');
    steps.push({ do: move(p, b.rows.indexOf(row) + 1, ids), say: rowText(row, zh) + why });
    if (Array.isArray(b.ratio) && b.prompt && !check) {
        const { action } = reduceAction(p);
        steps.push({ do: action, say: coefficients(b, zh) });
    }
    else
        steps.push({ do: move(p, b.end), say: diagnosis(b, zh) });
    return { steps };
}
function structurePlan(q) {
    const zh = q.zh, r = readStructure(q.text);
    const p = picture(q, r.parts, zh ? '连接与电子 · Covalent bonds' : 'Covalent bonds', r.example);
    const m = molecule(p);
    const focus = m.atoms.find(a => a.symbol === 'O') ?? m.atoms.toSorted((a, b) => b.bonded - a.bonded)[0];
    const start = r.isomers ? (zh ? '这两组原子都是 C₂H₆O。先沿着两边的线看看氧原子分别和谁相连。' : 'Both groups have formula C₂H₆O. Trace the bonds around each oxygen.')
        : (zh ? '先看哪两个原子连在一起。1 条线代表 1 对共用电子，图上角度只为了排得清楚。' : 'Follow each connection. One line is one shared pair, not a measured bond angle.');
    if (!r.isomers && m.bonds.length)
        p.guess = moleculeStudy(m, zh).prediction?.prompt;
    const steps = [{ do: p, say: intro(q, p) + start }];
    if (r.isomers) {
        const os = m.atoms.filter(a => a.symbol === 'O');
        const pair = (i) => os[i].links.map(l => m.indexed.get(l.to).symbol).sort().join('、');
        const text = zh ? '第一组的 O 连 ' + pair(0) + '，第二组连 ' + pair(1) + '。分子式相同，原子连接不同，这叫构造异构。'
            : 'The first O touches ' + pair(0).replace('、', ' and ') + ', the second ' + pair(1).replace('、', ' and ') + '. Same formula, different connectivity: constitutional isomers.';
        steps.push({ do: move(p, m.end, os.map(a => a.id)), say: text });
        return { steps };
    }
    const note = zh ? '用价电子数减形式电荷，再减键级之和。' : 'Subtract formal charge and the sum of bond orders from the valence count. ';
    steps.push({ do: move(p, m.atoms.indexOf(focus) + 1, [focus.id]), say: note + atomFacts(focus, zh) });
    steps.push({ do: move(p, m.end), say: moleculeStudy({ ...m, at: m.end }, zh).caption });
    return { steps };
}
function energyPlan(q) {
    const zh = q.zh, r = readEnergy(q.text, zh);
    const p = picture(q, r.parts, r.parts[0]?.track ? (zh ? '分子收支 · Accounting' : 'Molecule accounting') : (zh ? '自由能变化 · Gibbs energy' : 'Gibbs energy changes'), r.example);
    const b = energy(p), u = b.unit ? ' ' + b.unit : ' ' + b.symbol;
    const setup = b.tracked ? (zh ? '只记 ATP 这一笔，消耗记负，产生记正。这里只列核算项。' : 'Track ATP only. Spending is negative and production is positive. This is a partial ledger.')
        : b.basis === 'biochemical' && b.rows.some(row => row.to.includes('G6P')) ? (zh ? '这里用生化标准态的 ΔG°′。Pᵢ 是无机磷酸，G6P 是葡萄糖-6-磷酸。' : 'Use biochemical standard changes. Pᵢ is inorganic phosphate and G6P is glucose 6-phosphate.')
            : (zh ? '用同一基准，把第一步起点记为 0。一段的终点接下一段，表示变化量相加。' : 'Use a common basis. Stack each change on the previous one, starting at zero.');
    if (b.rows.length > 1)
        p.guess = budgetStudy(b, zh).prediction?.prompt;
    const steps = [{ do: p, say: intro(q, p) + setup }];
    for (const [i, row] of b.rows.slice(0, 3).entries()) {
        const say = zh ? '第 ' + (i + 1) + ' 步变化 ' + signed(row.delta) + u + '，从 ' + signed(row.before) + ' 走到 ' + signed(row.after) + '。'
            : 'Step ' + (i + 1) + ' changes by ' + signed(row.delta) + u + ', from ' + signed(row.before) + ' to ' + signed(row.after) + '.';
        steps.push({ do: move(p, i + 1, [row.id]), say });
    }
    const joined = energy({ ...p, at: b.end }), cancelled = joined.net.cancelled;
    const prefix = cancelled.length ? (zh ? '抵消两边相同的 ' + sumText(cancelled) + '。' : 'Cancel matching ' + sumText(cancelled) + '. ') : '';
    const end = budgetStudy(joined, zh).caption;
    const say = b.rows.some(row => row.from.includes('ATP') && !b.tracked) ?
        (zh ? '总变化 ' + signed(b.total) + u + ' 来自整个反应，不能归给断开某根键。' : 'The total ' + signed(b.total) + u + ' describes the whole reaction, not the breaking of one bond.') : end;
    steps.push({ do: move(p, b.end), say: prefix + say });
    return { steps };
}
export function plan(q) {
    if (!score(q))
        return;
    try {
        const revision = editMatter(q);
        if (revision)
            return revision;
        if (editing.test(q.text) && q.previous?.domain === 'matter' && !equationLike(q.text))
            return failure(q.zh ? '请指明要改的物质、键或步骤和新值。' : 'Name the species, bond or step and its new value.');
        const topic = subject(q);
        if (topic === 'energy')
            return energyPlan(q);
        if (topic === 'structure')
            return structurePlan(q);
        if (topic === 'species')
            return equationPlan(q);
        if (equationLike(normalize(q.text)))
            return failure(reactionTip);
    }
    catch (error) {
        return failure(stateError(error));
    }
}
//# sourceMappingURL=matter-plan.js.map