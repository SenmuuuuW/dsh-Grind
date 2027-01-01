/** A layered layout with a median pass to reduce crossings. The chosen traversal / starting vertex cannot move a node.
 * Place disconnected components too. Keep a usable type size by allowing horizontal scroll. */
export function layers(g) {
    const near = g.vertices.map(() => new Set());
    for (const e of g.edges) {
        near[e.u].add(e.v);
        near[e.v].add(e.u);
    }
    const group = [], assigned = new Set();
    const order = g.vertices.map((_, i) => i);
    for (const i of order) {
        if (assigned.has(i) || !near[i].size)
            continue;
        let row = [i], col = 0;
        assigned.add(i);
        while (row.length) {
            const next = [];
            const list = group[col] ?? (group[col] = []);
            list.push(...row);
            for (const p of row)
                for (const u of near[p])
                    if (!assigned.has(u)) {
                        assigned.add(u);
                        next.push(u);
                    }
            row = next;
            col++;
        }
    }
    for (const i of order)
        if (!assigned.has(i)) {
            if (group.length < Math.min(4, Math.ceil(Math.sqrt(order.length))))
                group.push([]);
            const min = Math.min(...group.map(a => a.length));
            group.find(a => a.length === min).push(i);
        }
    // A median pass in each direction reduces crossings without changing graph semantics.
    for (let k = 0; k < 3; k++) {
        const lists = k % 2 ? [...group].reverse() : group;
        for (let j = 1; j < lists.length; j++) {
            const prev = lists[j - 1], row = lists[j];
            const median = (id) => {
                const touches = prev.map((v, pos) => near[id].has(v) ? pos : -1).filter(i => i >= 0);
                return touches.length ? touches.reduce((s, x) => s + x, 0) / touches.length : prev.length;
            };
            row.sort((a, b) => median(a) - median(b));
        }
    }
    // Between two singletons all row orders give the same inter-layer crossings.
    // Preserve the vertex order when a follow-up adds a missing link.
    for (let i = 1; i + 1 < group.length; i++) {
        if (group[i - 1].length === 1 && group[i + 1].length === 1)
            group[i].sort((a, b) => a - b);
    }
    return group;
}
// Keep the seats fixed while a newly introduced example grows edge by edge.
export function seatsOf(g, group = layers(g)) {
    const tall = Math.max(...group.map(a => a.length));
    const seats = g.vertices.map((v, i) => {
        const col = group.findIndex(a => a.includes(i)), list = group[col], row = list.indexOf(i);
        const x = v.x ?? (group.length === 1 ? 50 : 100 * col / (group.length - 1));
        const y = v.y ?? (list.length === 1 ? 50 : 50 + (row - (list.length - 1) / 2) * 100 / Math.max(1, tall - 1));
        return { id: v.id, x, y };
    });
    const fixed = (i) => g.vertices[i].x !== undefined && g.vertices[i].y !== undefined;
    // A hand may introduce a station into an already pinned drawing. Reserve the old
    // positions before placing any new ones. A different traversal cannot shift them.
    const occupied = seats.filter((_, i) => fixed(i));
    if (!occupied.length)
        return seats;
    const cols = Math.max(group.length - 1, 1), rows = Math.max(tall - 1, 1);
    for (const [i, seat] of seats.entries()) {
        if (fixed(i))
            continue;
        const clearance = (x, y) => Math.min(...occupied.map(p => Math.hypot((p.x - x) * cols, (p.y - y) * rows)));
        let best = clearance(seat.x, seat.y);
        if (best < 75) {
            for (let c = 0; c <= cols * 2; c++)
                for (let r = 0; r <= rows * 2; r++) {
                    const x = g.vertices[i].x ?? 50 * c / cols, y = g.vertices[i].y ?? 50 * r / rows;
                    const score = clearance(x, y);
                    if (score > best) {
                        seat.x = x;
                        seat.y = y;
                        best = score;
                    }
                }
        }
        occupied.push(seat);
    }
    return seats;
}
//# sourceMappingURL=graph-place.js.map