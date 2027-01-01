import { fail, read } from './chance-mass.js';
export function nameOf(p) {
    const s = p.name ?? p.id;
    if (typeof s !== 'string' || !s.trim() || s.length > 32)
        fail(p.id + ' 请用 1–32 字命名。Use a name of 1–32 characters.');
    return { id: p.id, name: s.trim() };
}
export function list(raw, count, id, mode = 'probability') {
    if (!Array.isArray(raw) || raw.length !== count)
        fail(id + ' 需要 ' + count + ' 个值，次序和列相同。Supply one entry for each column.');
    return raw.map((v, i) => read(v, id + '[' + i + ']', mode));
}
export function distinct(items) {
    if (new Set(items.map(t => t.name)).size !== items.length)
        fail('同组内不能重名。Choose distinct labels within each group.');
}
export const exists = (t) => t !== undefined;
export function oneOf(p, fields) {
    const use = fields.filter(f => exists(p[f]));
    if (use.length !== 1)
        fail(p.id + ' 只选一种写法。Choose one of ' + fields.join(', ') + '.');
    return use[0];
}
//# sourceMappingURL=chance-shape.js.map