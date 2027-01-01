import { chemicalUnit, normalize } from './matter-formula.js';
import { energyTicks } from './matter-energy.js';
import { ledgerTopic } from './matter-read.js';
const label = /(?:Δ\s*G|∆\s*G|\\Delta\s*G|吉布斯自由能|自由能(?:变化)?)/gi;
const unit = /k?J\s*(?:\/\s*mol|[·⋅]?\s*mol\s*(?:⁻¹|\^?-1))|千焦\s*\/\s*摩尔/gi;
const number = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)/g;
const missing = '每一步请给出同一基准下的 ΔG 和单位，如 +8、−12 kJ/mol。Supply each ΔG and unit on one basis.';
const unsupported = '这张图只核对明确的收支和各步 ΔG，不从浓度、平衡常数或焓熵反推。Give the steps and ΔG values directly.';
export function basisOf(s) {
    if (/ΔG\s*(?:[°º][′']|[′'][°º])|生化标准|biochemical standard/i.test(s))
        return 'biochemical';
    if (/ΔG\s*(?:[°º]|0\b)|标准态|standard state/i.test(s))
        return 'standard';
    return 'actual';
}
export function convertEnergy(s, source) {
    const scale = chemicalUnit(source);
    if (!scale || !Number.isFinite(Number(s)))
        throw new Error(missing);
    const n = Number(s + (scale === 1 ? '' : 'e-3'));
    energyTicks(n);
    return n;
}
function ledgerPair(cost, gain) {
    if (!(cost > 0 && gain > 0))
        throw new Error('请分别写出投入和产出的正整数。Give positive input and output counts.');
    return [
        { id: 'use', kind: 'energy', from: cost + ' ATP', to: cost + ' ADP', track: 'ATP' },
        { id: 'make', kind: 'energy', from: gain + ' ADP', to: gain + ' ATP', track: 'ATP' },
    ];
}
function ledger(raw) {
    const spent = /(?:消耗|投入|用掉|花掉|需用|用去|uses?|spends?|costs?|consumes?)\s*(?:了\s*)?(\d+)/i.exec(raw);
    const made = /(?:产出|产生|生成|收获|得到|产|赚到|makes?|yields?|produces?)\s*(?:了\s*)?(\d+)/i.exec(raw);
    if (spent && made && raw.match(/\d+/g)?.length === 2)
        return { parts: ledgerPair(Number(spent[1]), Number(made[1])) };
    if (!/\d/.test(raw) && /糖酵解|glycolysis/i.test(raw))
        return { parts: ledgerPair(2, 4), example: true };
    throw new Error('请写出这段收支各消耗、产生几个 ATP。Give ATP consumed and produced separately.');
}
function normalizeSum(raw) {
    return raw.replace(/\+(?=[\p{Letter}\d])/gu, ' + ').replace(/\s+/g, ' ').trim();
}
function explicitSteps(raw) {
    const steps = raw.replace(/,\s*(?=(?:Δ\s*G|自由能))/g, ' ').split(/[;,。\n]/).filter(x => x.includes('→') || x.match(label) && /\d/.test(x));
    const wanted = (raw.match(/→/g) ?? []).length;
    if (steps.length !== wanted || !wanted)
        throw new Error(missing);
    const parts = [];
    for (const step of steps) {
        const m = step.match(/([^:→]+)→(.+?)(?:Δ\s*G|自由能(?:变化)?|[（(]\s*[+-]?\d)/i);
        const u = step.match(unit);
        if (!m || u?.length !== 1)
            throw new Error('把每一步写成 A → B ΔG = +8 kJ/mol，各步用分号隔开。Separate named steps with semicolons and give their ΔG.');
        const tail = step.slice(m.index + m[1].length + m[2].length + 1).replace(label, '').replace(unit, '').replace(/^['°′ º]*\d+(?=\s*=)/, '');
        const n = tail.replace(/\s/g, '').match(number);
        if (n?.length !== 1)
            throw new Error(missing);
        const from = normalizeSum(m[1].replace(/^(?:.*[？?]|请(?:把|算)?|两步|反应|同温下|同条件下|(?:第\s*[一二三四\d]+\s*步)|[Ss]tep\s+\d+)+\s*/, '').trim());
        const to = normalizeSum(m[2].replace(/[(（]\s*$/, ''));
        parts.push({ id: 'g' + (parts.length + 1), kind: 'energy', from, to, dg: convertEnergy(n[0], u[0]), basis: basisOf(step) });
    }
    return parts;
}
export function readEnergy(source, zh) {
    const raw = normalize(source.replace(/mol⁻¹/gi, 'mol^-1')).replace(/∆|\\Delta\s*/g, 'Δ').replace(/[—–]/g, '-');
    if (ledgerTopic.test(raw) && !/(?:Δ\s*G|自由能|free energy|kJ)/i.test(raw))
        return ledger(raw);
    if (/kcal|千卡|摄氏|温度|浓度|平衡常数|反应商|pH\s*[=0-9]|Δ[HS]|(?:\d\s*K\b)|kJ\s*\/\s*g|activation energy|concentration/i.test(raw))
        throw new Error(unsupported);
    if (raw.includes('→'))
        return { parts: explicitSteps(raw) };
    const bases = new Set((raw.match(/ΔG\s*[°º'′]*/g) ?? []).map(basisOf));
    if (bases.size > 1)
        throw new Error('请统一自由能基准，不能把不同基准的数直接相加。Use the same energy basis throughout.');
    if (/(?:\d|[+-]\s*\.)/.test(raw)) {
        const units = raw.match(unit);
        if (!units?.length)
            throw new Error(missing);
        const rest = raw.replace(/ΔG\s*[_]?\d+(?=\s*=)/gi, 'ΔG').replace(unit, '').replace(/第\d+步|\d+\s*(?:步|steps?)|step\s*\d+/gi, '')
            .replace(/\b(?:Pi|ATP|ADP|AMP|NADH)\b/gi, '').replace(/([+-])\s+(?=\d)/g, '$1');
        const nums = rest.match(number);
        if (!nums?.length || nums.length > 12 || units.length !== 1 && units.length !== nums.length || /[a-zA-Z]\d|\d[eE]|[×*]|[\d.]\s*\/\s*\d|\d\s*(?:m?mol|克|个|分子)/.test(rest))
            throw new Error(missing);
        if (/(?:ΔG|自由能).{0,6}(?:为|=)?\s*[+-]?\d+(?:\.\d+)?\s*(?:和|与|或|,|、)\s*[+-]?\d+/.test(rest) && /k?J\/mol/i.test(raw.split(/和|与|或|,|、/)[0]) && units.length === 1)
            throw new Error(missing);
        if (nums.length === 1 && /两步|两项|[2二]步|two steps|分别/i.test(raw))
            throw new Error(missing);
        const parts = nums.map((n, i) => ({ id: 'g' + (i + 1), kind: 'energy', from: (zh ? '起点 ' : 'Start ') + (i + 1), to: (zh ? '终点 ' : 'End ') + (i + 1),
            dg: convertEnergy(n, units.length === 1 ? units[0] : units[i]), basis: basisOf(raw) }));
        return { parts };
    }
    if (/NADH|GTP|磷酸肌酸|乳酸|丙酮酸|乙酰|脂肪酸|柠檬酸|逆反应|oxidation|reduction/i.test(raw))
        throw new Error(missing);
    if (/ATP|偶联|coupl|葡萄糖/i.test(raw)) {
        const hydrolysis = { id: 'atp', kind: 'energy', from: 'ATP + H₂O', to: 'ADP + Pᵢ', dg: -30.5, basis: 'biochemical' };
        const activation = { id: 'glc', kind: 'energy', from: (zh ? '葡萄糖' : 'Glucose') + ' + Pᵢ', to: 'G6P + H₂O', dg: 13.8, basis: 'biochemical' };
        return { parts: /只.*(?:水解|hydrolysis)|ATP\s*水解(?!.*(?:偶联|葡萄糖))/i.test(raw) ? [hydrolysis] : [activation, hydrolysis], example: true };
    }
    return { parts: [{ id: 'g1', kind: 'energy', from: 'A', to: 'B', dg: 8 }, { id: 'g2', kind: 'energy', from: 'B', to: 'C', dg: -12 }], example: true };
}
//# sourceMappingURL=matter-read-energy.js.map