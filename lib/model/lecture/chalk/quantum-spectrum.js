import { invalid, pair, units, thermalLabel } from './quantum-base.js';
import { equals, numeric, ordinal, reject } from './quantum-text.js';
export const heatCue = /玻[尔耳]兹曼(?:因子|权重|分布)|玻耳?兹曼统计|正则系综|配分函数|能级.{0,32}(?:简并|占据|布居|温度|热平衡|平均能量|Boltzmann)|(?:热平衡|简并度).{0,20}能级|Boltzmann (?:population|weight|factor|distribution)|canonical ensemble|partition function|energy levels?.{0,30}(?:degener|occup|temperature|probabilit)|\bE\s*=\s*[[{(].+\bg\s*=/i;
export const energyUnit = String.raw `(?:[μukmM]?eV|kJ\/mol|J\/mol|J|GHz|cm\^?-1|K|ε|毫电子伏(?:特)?|电子伏(?:特)?)`;
const atom = String.raw `(?:${numeric}\s*(?:${energyUnit})?|[+-]?ε)`;
const mark = String.raw `\s*(?:,|和|与|及|\band\b)\s*`;
const countPattern = /([一二两三四五六七八九十]|\d+)\s*(?:个)?(?:不同的?)?\s*能级|(\d+)[- ](?:energy )?levels?\b/i;
export function canonicalUnit(raw) {
    const name = raw.replace('^', '').replace(/^u/, 'μ');
    if (/^MeV$/i.test(name) && name.startsWith('M'))
        return 'MeV';
    if (name.startsWith('毫电子伏'))
        return 'meV';
    if (name.startsWith('电子伏'))
        return 'eV';
    return [...units.keys()].find(k => k.toLowerCase() === name.toLowerCase()) ?? invalid(`不支持能量单位 / unsupported unit ${raw}`);
}
export function convert(value, from, to) {
    if (from === to)
        return value;
    if (from === 'ε' || to === 'ε')
        invalid('ε 和物理能量之间还缺比例 / ε needs a physical scale');
    const power = { 'μeV': -6, meV: -3, eV: 0, keV: 3, MeV: 6 };
    if (power[from] !== undefined && power[to] !== undefined)
        return value * 10 ** (power[from] - power[to]);
    return value * (units.get(from) / units.get(to));
}
function parseEnergy(raw) {
    const m = raw.trim().match(new RegExp(`^(${numeric})?\\s*(${energyUnit})?$`, 'i'));
    if (!m && /^[+-]?ε$/.test(raw.trim()))
        return { value: raw.includes('-') ? -1 : 1, unit: 'ε' };
    if (!m || !m[1] && m[2] !== 'ε')
        invalid('请逐项给能量值 / numeric energy required');
    return { value: m[1] ? Number(m[1]) : 1, unit: m[2] ? canonicalUnit(m[2]) : undefined };
}
function list(text, start, item, unit = false) {
    const suffix = unit ? `\\s*(${energyUnit})?` : '';
    const pattern = new RegExp(`(?:${start})${equals}[\\[(\\{]?\\s*((?:${item})(?:${mark}(?:${item}))+)\\s*[\\])\\}]?${suffix}`, 'i');
    const m = text.match(pattern);
    if (!m)
        return;
    return { items: m[1].split(new RegExp(mark, 'i')), rest: text.replace(m[0], ' '), unit: m[2] ? canonicalUnit(m[2]) : undefined };
}
function named(text, prefix, item) {
    const re = new RegExp(`(?<![a-z])${prefix}_?(\\d+)\\s*(?:=|:|为|是)\\s*(${item})`, 'gi');
    const values = [];
    const rest = text.replace(re, (_, index, value) => {
        if (values.some(v => v.id === index))
            invalid('同一能级给出了不止一个值 / repeated level label');
        values.push({ id: index, raw: value });
        return ' ';
    });
    return { values, rest };
}
export function temperatures(text, reduced) {
    const values = [];
    let rest = text;
    const record = (_, n, u) => {
        const value = Number(n) + (u?.toUpperCase() === '°C' || u === '℃' ? 273.15 : 0);
        if (!Number.isFinite(value) || value < 0)
            invalid('温度以绝对零度为下限 / temperature must be nonnegative');
        values.push(value);
        return ' ';
    };
    if (reduced) {
        rest = rest.replace(new RegExp(`kB\\s*T\\s*/\\s*ε${equals}(${numeric})`, 'gi'), (_m, n) => record('', n));
        rest = rest.replace(new RegExp(`(?:kB\\s*T|\\bT)${equals}(${numeric})?\\s*ε(?:\\s*/\\s*kB)?`, 'gi'), (_m, n) => record('', n ?? '1'));
        const beta = rest.match(new RegExp(`β\\s*ε${equals}(${numeric})`, 'i'));
        if (beta) {
            if (+beta[1] <= 0)
                invalid('βε 需要正数 / positive βε required');
            values.push(1 / +beta[1]);
            rest = rest.replace(beta[0], ' ');
        }
    }
    else {
        const sweep = new RegExp(`(${numeric})\\s*(?:K|开尔文)?\\s*(?:到|至|升至|升到|降到|降至|→|to)\\s*(${numeric})\\s*(?:K|开尔文)(?![a-z])`, 'i');
        rest = rest.replace(sweep, (_m, a, b) => { record('', a); return record('', b); });
        rest = rest.replace(new RegExp(`(${numeric})\\s*(K|°C|开尔文)(?![a-z])`, 'gi'), record);
        rest = rest.replace(new RegExp(`(?:温度|温度为|\\bT|temperature)${equals}(${numeric})(?![a-z\\d.])`, 'gi'), (_m, n) => record('', n));
    }
    if (values.length > 2)
        invalid('一次只比较两个温度 / at most two temperatures');
    return { to: values.at(-1), from: values.length > 1 ? values[0] : undefined, rest };
}
function spectrum(text) {
    const byName = named(text, 'E', atom);
    const namedG = named(byName.rest, 'g', numeric);
    let rest = namedG.rest, relative = false, unit;
    let levels = byName.values.map(v => parseEnergy(v.raw));
    const groups = list(rest, String.raw `简并(?:度|数)?|多重度|degenerac(?:y|ies)|multiplicities|(?<!\w)g`, numeric);
    if (groups && namedG.values.length)
        invalid('不要重复列简并度 / duplicate degeneracy data');
    rest = groups?.rest ?? rest;
    if (!levels.length) {
        const series = list(rest, String.raw `能级(?:能量)?|能量(?:值)?|energy levels?|energies|levels?|(?<![a-z])E(?:\s*/\s*kB)?`, atom, true)
            ?? list(rest, String.raw `(?<![\w.])(?=[\[(\dε+\-])`, atom, true);
        if (series?.items) {
            levels = series.items.map(parseEnergy);
            unit = series.unit;
            rest = series.rest;
        }
        else {
            const gap = rest.match(new RegExp(`(?:能级差|能隙|能量差|Δ(?:E)?|(?:energy )?gap)(?:\\s*/\\s*kB)?${equals}(${atom})`, 'i'));
            if (gap) {
                const top = parseEnergy(gap[1]);
                if (top.value < 0)
                    invalid('能隙不能为负 / negative gap');
                levels = [{ value: 0 }, top];
                relative = true;
                rest = rest.replace(gap[0], ' ');
            }
        }
    }
    const ids = levels.map((_, i) => byName.values[i]?.id ?? String(i));
    const multiplicities = groups?.items.map(Number);
    if (multiplicities && multiplicities.length !== levels.length ||
        namedG.values.some(v => !ids.includes(v.id)))
        invalid('每个能级要有对应的简并度 / one degeneracy per level');
    const g = ids.map((id, i) => multiplicities?.[i] ?? Number(namedG.values.find(v => v.id === id)?.raw ?? 1));
    const individual = /(基态|低能级|上能级|高能级|激发态)(?:的)?简并(?:度|数)?\s*(?:=|:|为|是)?\s*(\d+)/g;
    let specified = !!groups || !!namedG.values.length;
    rest = rest.replace(individual, (_, name, n) => {
        if (levels.length !== 2 || multiplicities || namedG.values.length)
            invalid('请将每层的 g 按顺序列出 / list degeneracies in order');
        g[/基态|低能级/.test(name) ? 0 : 1] = Number(n);
        specified = true;
        return ' ';
    });
    if (levels.length) {
        unit ??= levels.find(x => x.unit)?.unit;
        if (!unit && /E\s*\/\s*kB|Δ\s*\/\s*kB/i.test(text))
            unit = 'K';
        if (!unit)
            invalid('请给能量单位，例如 meV 或 E/k_B 的 K / energy unit required');
        if (levels.some(l => !l.unit && l.value !== 0) && new Set(levels.map(l => l.unit).filter(Boolean)).size > 1)
            invalid('混合单位时每个非零能量都需要写单位 / label mixed energy units individually');
        if (levels.some(l => l.unit === 'K') && !/\/\s*kB|折算|温标/i.test(text))
            invalid('若能量用 K 给出，请注明是 E/k_B / specify E/k_B for energies in kelvin');
    }
    const parts = levels.map((l, i) => ({ id: 'E' + ids[i], kind: 'level', energy: convert(l.value, l.unit ?? unit, unit), g: g[i] }));
    return { parts, unit, rest, relative, specified };
}
export function thermalLesson(text, zh) {
    const z = pair(zh);
    if (/负温|巨正则|微正则|费米|玻色|化学势|振动态|速度分布|麦克斯韦|negative temperature|grand canonical|microcanonical|Fermi|Bose|Maxwell/i.test(text))
        invalid('这里只算正则系综的有限能级，T ≥ 0 / a finite canonical spectrum at T ≥ 0 only');
    const count = text.match(countPattern);
    const size = count ? ordinal((count[1] ?? count[2])) : undefined;
    const parsed = spectrum(count ? text.replace(count[0], ' ') : text);
    const temps = temperatures(parsed.rest, parsed.unit === 'ε');
    const example = !parsed.parts.length;
    if (example && (temps.to !== undefined || parsed.specified || /能量分别|E\s*=|能量为|给定能量|given energies/i.test(text)))
        invalid('还缺明确的能级和单位 / supply the spectrum and unit');
    reject(temps.rest.replace(/kB/gi, ''));
    if (size !== undefined && (size < 1 || size > 16 || !example && size !== parsed.parts.length))
        invalid('能级个数与题目不符，支持 1–16 层 / inconsistent level count');
    const levels = example ? Array.from({ length: size ?? 3 }, (_, i) => ({
        id: 'E' + i, kind: 'level', energy: 8 * i * (i + 1), g: i === 0 ? 1 : 2 ** (i + 1),
    })) : parsed.parts;
    const unit = parsed.unit ?? 'meV';
    let temperature = example ? 300 : temps.to;
    const sweep = /随温度|升温|降温|温度变化|versus temperature|temperature dependence/i.test(text);
    if (temperature === undefined && sweep) {
        const energies = levels.map(p => p.energy);
        temperature = (Math.max(...energies) - Math.min(...energies)) * units.get(unit);
        if (!temperature)
            invalid('请指定温度范围 / specify a sweep range');
    }
    if (temperature === undefined)
        invalid('还需要温度 T，或 k_B T/ε / temperature required');
    const bath = { id: 'bath', kind: 'bath', unit, temperature, from: temps.from ?? 0 };
    const target = levels.reduce((a, b) => a.energy > b.energy ? a : b);
    const note = parsed.relative ? z('把基态能量定为 0。', 'Set the ground energy to 0. ') :
        !example && !parsed.specified ? z('未标简并度，每个列出的状态先按 g = 1 计。', 'Count each listed state once where g is unspecified. ') : '';
    return {
        example, relative: parsed.relative, parts: [bath, ...levels], target: target.id,
        title: z('能级与占据 Boltzmann', 'Boltzmann populations'),
        intro: note + z(`在 ${thermalLabel(unit, temperature)}，先看 ${target.id} 有几个等能态，再比较整层和单个状态。`, `At ${thermalLabel(unit, temperature)}, count the states in ${target.id}. Compare the whole level with a single state.`),
        guess: levels.length > 1 && target.g > 1,
    };
}
//# sourceMappingURL=quantum-spectrum.js.map