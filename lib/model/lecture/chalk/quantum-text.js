import { invalid } from './quantum-base.js';
export function normal(s) {
    return s.normalize('NFKC').replace(/[−–—]/g, '-').replace(/[⁄／]/g, '/').replace(/[，、]/g, ',')
        .replace(/[。；]/g, ';').replace(/µ/g, 'μ').replace(/ϵ/g, 'ε').replace(/\\(?:varepsilon|epsilon)/gi, 'ε')
        .replace(/\\pi/g, 'π').replace(/k\s*_?\s*[Bb]\b/g, 'kB').replace(/k_B/g, 'kB')
        .replace(/\\(?:left|right)/g, '').replace(/[$]/g, '').trim();
}
export const numeric = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
export const equals = String.raw `\s*(?:(?:分别)?(?:等于|为|是|取|有)|=|:|are|is|of)?\s*`;
const cn = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
export const ordinal = (s) => cn[s] ?? Number(s);
export function reject(value) {
    if (/\d|π|ε|Δ|[+-][xyz]\b/i.test(value))
        invalid('有条件未能对应，请标出各数值、单位和操作 / unresolved input, unit or operation');
}
export function fresh(parts, prefix) {
    let i = 1;
    const ids = new Set(parts.map(p => p.id));
    while (ids.has(prefix + i))
        i++;
    return prefix + i;
}
export function equal(a, b) {
    return a === b || Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 1e-10;
}
//# sourceMappingURL=quantum-text.js.map