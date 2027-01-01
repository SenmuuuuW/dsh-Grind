import { normalise } from './quantity.js';
const token = /([±+-]?\s*(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*([pnuμmkKMG]?)\s*(Ω|[VvAaFfs])(?![A-Za-z0-9])/g;
const scales = { G: 9, M: 6, K: 3, k: 3, m: -3, u: -6, μ: -6, n: -9, p: -12, '': 0 };
export function clean(text) {
    const t = normalise(text.slice(0, 2400)).replace(/千欧姆?|[Kk]ilo[- ]?ohms?/gi, 'kΩ').replace(/兆欧姆?|mega?[- ]?ohms?/gi, 'MΩ')
        .replace(/毫欧姆?/g, 'mΩ').replace(/欧姆?|[Oo]hms?/g, 'Ω').replace(/伏特?|volts?\b/gi, 'V').replace(/安培|amperes?\b|amps?\b/gi, 'A')
        .replace(/(?<=\d)安(?![装全])/g, 'A').replace(/法拉|farads?\b/g, 'F').replace(/秒|seconds?\b/g, 's')
        .replace(/(?:毫|milli)(?=[VAFs])/g, 'm').replace(/(?:微|micro)(?=[VAFs])/g, 'μ')
        .replace(/(?:纳|nano)(?=[VAFs])/g, 'n').replace(/(?:皮|pico)(?=F)/g, 'p')
        .replace(/(?<=\d)\s*([kK])(?=\s*(?:[,、;。.)!?]|$|的|电阻|和|与|并联|串联|反馈|接地|到地))/g, '$1Ω')
        .replace(/(\d+)\s*[-–]\s*([kK]?Ω)/g, '$1 $2')
        .replace(/(?<![a-zA-Z\d.])([Rr]\d+)\s*=\s*([Rr]\d+)\s*=\s*(\d+(?:\.\d+)?\s*[kKMm]?\s*Ω)/g, '$1=$3, $2=$3')
        .replace(/(?<![a-zA-Z\d.])((?:\d+(?:\.\d+)?\s*(?:(?:和|与|、|,|\band\b)\s*)){1,6})(\d+(?:\.\d+)?\s*([kKMm]?\s*Ω))/gi, (_, list, last, unit) => list.replace(/\d+(?:\.\d+)?/g, '$& ' + unit) + last);
    return t.replace(/(两|二|三|四|2|3|4)\s*(?:只|个|根|条)(?:相同的|一样的|阻值均为|均为|都是|各为|都是|均是)?\s*(\d+(?:\.\d+)?\s*[kKMm]?\s*Ω)/g, (_, count, r) => Array.from({ length: { 两: 2, 二: 2, 三: 3, 四: 4 }[count] ?? Number(count) }, () => r).join('、'));
}
const endings = /(?:电阻|电源|阻值|电压|的|是|为|取|等于|调到|调为|升至|增为|降至|设为|改成|换成|改为|换为|变成|变为|如果|改到|增加至|=|:|,|\s|\bof\b|\bis\b|\bto\b)+$/gi;
function component(left, unit) {
    const s = left.replace(endings, '');
    const id = s.match(/(?<![a-zA-Z0-9])([RVUEIC](?:\d{1,3}|in|out|f|g|L|s|a|b|上|下)?)$/i)?.[1];
    if (id && { Ω: /^r/i, V: /^[vue]/i, A: /^i/i, F: /^c/i, s: /$^/ }[unit].test(id))
        return id;
    return undefined;
}
export function givens(text) {
    const out = [];
    for (const m of text.matchAll(token)) {
        const start = m.index, end = start + m[0].length;
        const left = text.slice(0, start).trimEnd(), right = text.slice(end).trimStart();
        if (!/^\s/.test(m[0]) && /[a-zA-Z0-9.]/.test(text.slice(start - 1, start)))
            continue;
        const u = m[3], unit = (u === 's' ? u : u.toUpperCase());
        const digits = m[1].replace(/[±\s]/g, '');
        const exponent = scales[m[2]];
        const value = Number(digits + 'e' + exponent);
        out.push({ start, end, left, right, unit, id: component(left, unit), symmetric: m[1].includes('±'),
            value: exponent === 0 ? Number(digits) : Number.isNaN(value) ? Number(digits) * 10 ** exponent : value });
    }
    return out;
}
export function listRs(g) {
    const rs = g.filter(v => v.unit === 'Ω');
    const named = rs.flatMap(x => x.id ? [x.id] : []);
    const ids = new Set();
    return rs.map((r, i) => {
        let k = i + 1;
        while (named.includes('R' + k) || ids.has('R' + k))
            k++;
        const id = r.id ?? 'R' + k;
        if (ids.has(id))
            throw Error('同一电阻有多个值 / conflicting resistance ' + id);
        ids.add(id);
        return { id, kind: 'resistor', value: r.value };
    });
}
export function resistance(value, id, a, b) { return { id, kind: 'resistor', a, b, value }; }
export function supplyPart(value, id = 'V1', a = 'P', b = '0') { return { id, kind: 'source', a, b, value }; }
/** Explicit connections supersede shorthand like "series". The two terminals
 * are always in their written order, even for a current source. */
const terminal = '(?:[a-zA-Z][a-zA-Z0-9_]{0,9}|0|地)';
const pair = new RegExp('(?:^|[\\s,;，。:、]|把|给定|已知|令|接|电阻|电流源|电压源|电源)([RrVIiUuVv][a-zA-Z0-9]{0,9})(?:\\s*[(:：]\\s*|\\s+)(' + terminal + ')\\s*(?:,|→|->|[-–]|\\s+)\\s*(' + terminal + ')\\s*[)]?\\s*[:=]?\\s*$');
const pairCN = new RegExp('(?:^|[，,;。:、]|节点|点|从|接|连接|\\s)\\s*(' + terminal + ')\\s*(?:→|->|[-–]|和|与|至|到|对)\\s*(' + terminal + ')\\s*(?:之?间|两端|连|串|接|一个|电源|电压源|电流源|电阻|电池|为|是|\\s|[:=])*([RVIU]\\d*)?\\s*[:=]?\\s*$', 'i');
export function connected(g) {
    const entries = [];
    for (const given of g) {
        const named = given.left.match(pair);
        // A quantity ending in “V battery feeds ...” is not a pair of named pins.
        const m = named && !/[(:]/.test(named[0]) && (!/^[rivuc](?:[a-z]?\d+|in|out|f|g|ref|cc|dd|load)?$/i.test(named[1]) || named[1].length === 1 && [named[2], named[3]].some(k => /[a-z]{2}/.test(k))) ? null : named;
        const u = !m ? given.left.match(pairCN) : undefined;
        if (!m && !u)
            continue;
        const { value, unit } = given;
        if (unit !== 'Ω' && unit !== 'V' && unit !== 'A')
            continue;
        const kind = unit === 'V' ? 'source' : unit === 'Ω' ? 'resistor' : 'current';
        const id = m?.[1] ?? u?.[3] ?? (unit === 'V' ? 'V' : unit === 'Ω' ? 'R' : 'I') + (1 + entries.filter(p => p.kind === kind).length);
        const a = m?.[2] ?? u[1], b = m?.[3] ?? u[2];
        entries.push({ id, kind, a, b, value });
    }
    if (!entries.length)
        return;
    if (entries.length !== g.length)
        throw Error('部分元件没有标出两个端点 / identify both terminals of every component');
    return entries;
}
/** A resistor named by an already supplied value in the question is a
 * reference to that part. It must not create another resistor. */
export function withoutReferences(all) {
    return all.filter((item, index) => {
        if (item.unit !== 'Ω' || !/(?:求|通过|流过|看|计算|算(?:出|一下)?|测量|测|比较|检查|find|across|through|into|current in|power in)\s*(?:那个|那只|那条|这一支|原来的?|the)?$/i.test(item.left) ||
            !/^(?:的|这只|那只|上|两端|电阻|这一支|那条|支路|分支|\s|resistor|branch)/i.test(item.right))
            return true;
        const hits = all.slice(0, index).filter(v => v.unit === 'Ω' && v.value === item.value);
        if (hits.length > 1)
            throw Error('有多个同值电阻，请指明编号。 / Identify the resistor by its label.');
        return !hits.length;
    });
}
//# sourceMappingURL=circuit-values.js.map