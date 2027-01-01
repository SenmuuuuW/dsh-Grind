/** A cross may list f,g while its integral is g−f. Match the unordered pair,
 * not proximity, text labels or input order. Never pair different sets of roots. */
const pair = (m) => [m.f.serial, m.g?.serial ?? -1].sort((a, b) => a - b).join('/');
export const roots = (m) => m.region?.roots ?? m.roots ?? [];
const same = (a, b) => pair(a) === pair(b) && roots(a).length === roots(b).length &&
    roots(a).every((x, i) => Math.abs(x - roots(b)[i]) <= 16 * Number.EPSILON * Math.max(Math.abs(x), Math.abs(roots(b)[i])));
export function bandName(i, key) {
    let a = (key?.offset ?? 0) + i + 1, s = '';
    while (a > 0) {
        a--;
        s = String.fromCharCode(65 + a % 26) + s;
        a = Math.floor(a / 26);
    }
    return s;
}
export const pointName = (key, i) => 'P' + (key.point + i);
export function compareKeys(marks) {
    const crossed = marks.filter(m => m.roots?.length);
    const regions = marks.filter(m => m.region);
    const keys = new Map();
    if (crossed.length < 2 && regions.length < 2)
        return keys;
    const records = [...crossed, ...regions];
    const pairs = new Map(records.map(m => [pair(m), m]));
    const usage = (idx) => [...pairs.values()].filter(m => m.f.serial === idx || m.g?.serial === idx).length;
    const serials = new Map();
    let next = 1, offset = 0;
    for (const m of records) {
        if (m.region && regions.length === 1)
            continue;
        const id = pair(m);
        if (!serials.has(id)) {
            const choices = m.g ? [m.f.serial, m.g.serial] : [m.f.serial];
            const chosen = choices.sort((a, b) => usage(a) - usage(b) || b - a)[0];
            serials.set(id, chosen);
        }
        const serial = serials.get(id);
        const cross = m.region ? crossed.find(a => same(a, m)) : undefined;
        const prior = cross && keys.get(cross);
        const key = { serial, index: regions.indexOf(m), offset, point: prior?.point ?? next, cross };
        if (!prior)
            next += roots(m).length;
        if (m.region) {
            const r = m.region;
            key.inline = r.total && r.sections.length === 1 && r.roots.length === 2 && r.roots[0] === r.sections[0].a && r.roots[1] === r.sections[0].b;
            if (key.inline && prior)
                prior.inline = true;
            offset += r.sections.length;
        }
        keys.set(m, key);
    }
    return keys;
}
//# sourceMappingURL=math-region-key.js.map