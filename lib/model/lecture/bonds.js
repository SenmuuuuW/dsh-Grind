const GROUP = /^[⁻⁺−+·:δ]*(?:[A-Z][a-z]?[₀-₉⁰-⁹⁺⁻'′]*|[()]|[₀-₉])+$/;
/** 这些只会是基团。`F`、`N`、`PA` 也可能是力、是线段，光有它们不算。 */
const SURELY = /^[⁻⁺−:]?(?:Br|Cl|OH|HO|CN|SH|CHO|COOH|Et|Me|Ph|Bu|Nu|LG|.*[A-Z][a-z]?[₂-₉].*)[⁻⁺]?$/;
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.8;
export function bondsOf(parts, ends) {
    const lines = parts.flatMap((part) => {
        const text = part.text?.trim();
        // 带箭头的是力、是电子的走向，不是键
        const both = part.is === 'line' && !part.arrow && part.look !== 'gone' && text && GROUP.test(text) ? ends(part) : undefined;
        return both && text ? [{ part, text, both }] : [];
    });
    const bonds = new Map(), carbons = [];
    for (const hub of lines.flatMap(({ both }) => both)) {
        const star = lines.filter(({ part, both }) => !bonds.has(part.id) && both.some((end) => near(end, hub)));
        if (star.length < 3 || !(star.some(({ text }) => SURELY.test(text)) || star.every(({ text }) => text === 'H')))
            continue;
        const deep = star.some(({ part }) => part.thick);
        for (const { part, both } of star)
            bonds.set(part.id, { hub, from: near(both[0], hub) ? 'start' : 'end', reach: part.thick ? 'near' : deep && part.look === 'faint' ? 'far' : 'flat' });
        const named = parts.some(({ is, x, y, look }) => is !== 'line' && is !== 'shape' && look !== 'gone' && x !== undefined && y !== undefined && Math.hypot(x - hub.x, y - hub.y) < 5);
        if (!named && star.length === 4)
            carbons.push(hub);
    }
    return { bonds, carbons };
}
//# sourceMappingURL=bonds.js.map