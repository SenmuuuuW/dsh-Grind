export const properties = ['none', 'components', 'strong', 'degree', 'bipartite', 'dag', 'tree'];
export function propertyOf(s) {
    if (/强连通|strongly connected|\bsccs?\b/i.test(s))
        return 'strong';
    if (/弱连通|连通分[量支]|不连通|图的连通性|孤立(?:点|顶点)|connected components?|isolated vert/i.test(s))
        return 'components';
    if (/二[部分]图|图的二染色|bipartite|two.colou?r(?:ing)? a graph/i.test(s))
        return 'bipartite';
    if (/拓扑排序|有向无环图|有向环|拓扑序|topological (?:order|sort)|directed acyclic graph|\bdag\b/i.test(s))
        return 'dag';
    if (/图.{0,7}(?:和|与|是不是|是否为|一定是|变成)树|(?:二叉)?树.{0,6}[和与是].{0,3}图(?:结构|论|的|有|$|[吗么?？])|graph (?:and|vs.?|is) (?:a )?tree/i.test(s))
        return 'tree';
    if (/入度|出度|\b(?:in|out)[- ]?degree\b|图的度|顶点的?度|结点的?度|握手定理|自环|多重图|vertex degree|self.loop|multigraph/i.test(s))
        return 'degree';
}
/** Ignore arrow direction only when a property is explicitly about the underlying graph. */
const underlying = (g) => {
    const rows = g.vertices.map(() => new Set());
    for (const e of g.edges) {
        rows[e.u].add(e.v);
        rows[e.v].add(e.u);
    }
    return rows.map(row => [...row]);
};
const reach = (rows, start) => {
    const seen = new Set([start]);
    for (const v of seen)
        for (const n of rows[v])
            seen.add(n);
    return seen;
};
export function components(rows, strong) {
    const reached = rows.map((_, i) => reach(rows, i));
    const groups = [];
    const numbers = Array(rows.length).fill(0);
    for (let i = 0; i < rows.length; i++) {
        if (numbers[i])
            continue;
        const group = rows.flatMap((_, j) => reached[i].has(j) && (!strong || reached[j].has(i)) ? [j] : []);
        groups.push(group);
        for (const j of group)
            numbers[j] = groups.length;
    }
    return { groups, numbers };
}
function joinCycle(i, j, parent) {
    const path = (v) => {
        const vertices = [];
        for (let k = v; k >= 0; k = parent[k])
            vertices.push(k);
        return vertices;
    };
    const a = path(i), b = path(j);
    const pivot = a.findIndex(v => b.includes(v)), root = a[pivot];
    return [...a.slice(0, pivot + 1), ...b.slice(0, b.indexOf(root)).reverse(), i];
}
/** Grow a forest in edge order. Appending a conflicting edge keeps the old group numbers
 * intact, so the student can see precisely which new edge violates the original split. */
function bipartite(g) {
    const rows = g.vertices.map(() => []);
    const owner = g.vertices.map((_, i) => i);
    for (const { u, v } of g.edges) {
        const a = owner[u], b = owner[v];
        if (a === b)
            continue;
        rows[u].push(v);
        rows[v].push(u);
        for (let i = 0; i < owner.length; i++)
            if (owner[i] === b)
                owner[i] = a;
    }
    const badge = Array(rows.length).fill(0);
    const parent = badge.map(() => -1);
    let cycle;
    for (let i = 0; i < rows.length; i++) {
        if (badge[i])
            continue;
        badge[i] = 1;
        const queue = [i];
        for (const u of queue)
            for (const v of rows[u]) {
                if (!badge[v]) {
                    badge[v] = 3 - badge[u];
                    parent[v] = u;
                    queue.push(v);
                }
            }
    }
    const clash = g.edges.find(({ u, v }) => badge[u] === badge[v]);
    if (clash)
        cycle = joinCycle(clash.u, clash.v, parent);
    return { badge, cycle };
}
function topological(rows) {
    const done = new Set(), path = [], order = [];
    let cycle;
    function visit(v) {
        if (done.has(v) || cycle)
            return;
        const i = path.indexOf(v);
        if (i >= 0) {
            cycle = [...path.slice(i), v];
            return;
        }
        path.push(v);
        for (const j of rows[v])
            visit(j);
        path.pop();
        done.add(v);
        order.push(v);
    }
    for (let i = rows.length - 1; i >= 0; i--)
        visit(i);
    return { order: order.reverse(), cycle };
}
export function directedDegrees(g) {
    if (g.edges.length ? g.edges.some(e => !e.directed) : !g.directed)
        return;
    const counts = g.vertices.map(() => ({ into: 0, out: 0 }));
    for (const e of g.edges) {
        counts[e.u].out++;
        counts[e.v].into++;
    }
    return counts;
}
export function finding(g, zh) {
    if (g.algorithm !== 'none' || !g.walk?.property || g.walk.property === 'none')
        return;
    const prop = g.walk.property;
    const linked = underlying(g);
    const out = g.rows.map(arcs => arcs.map(a => a.to));
    const directed = g.edges.some(e => e.directed) || !g.edges.length && g.directed;
    const plain = directed ? (zh ? '先忽略方向。' : 'Ignore arrow directions. ') : '';
    const names = (points, sep) => points.map(i => g.vertices[i].name).join(sep);
    if (prop === 'dag') {
        if (g.edges.some(e => !e.directed))
            return { caption: zh ? '拓扑排序需要有向边，先确定每条边的方向。' : 'Specify a direction for each edge before sorting.' };
        const { order, cycle } = topological(out);
        if (cycle)
            return { cycle, caption: (zh ? '沿箭头又回到起点，排不出拓扑序。' : 'A cycle prevents any topological order. ') + names(cycle, ' → ') };
        return { badge: out.map((_, i) => order.indexOf(i) + 1),
            caption: (zh ? '一种拓扑序是 ' : 'One topological order is ') + names(order, zh ? '、' : ', ') + (zh ? '。每条边都从小编号指向大编号。' : '. Every arrow points to a later position.') };
    }
    if (prop === 'degree') {
        const degrees = directedDegrees(g);
        if (degrees) {
            const loop = g.edges.some(e => e.u === e.v);
            return { degrees, caption: (zh ? '每支箭头在起点记 1 次出度，在终点记 1 次入度。' : 'Each arrow counts once out of its source and once into its destination.')
                    + (loop ? zh ? '自环在同一个点上各记 1 次。' : ' A loop adds one of each at the same vertex.' : '') };
        }
        const incident = g.vertices.map((_, i) => g.edges.reduce((s, e) => s + Number(e.v === i) + Number(e.u === i), 0));
        const sum = incident.reduce((x, y) => x + y, 0);
        const count = (zh ? '度数之和' : 'Sum of degrees') + ' ' + sum + ' = 2 × ' + g.edges.length;
        const label = directed ? (zh ? '混合图，这里标的是总度数。' : 'Mixed graph. Labels give total degrees. ') : '';
        return { badge: incident, caption: label + (g.edges.some(e => e.u === e.v) ?
                zh ? '自环的两端都在同一点，度数加 2。' : 'A loop contributes twice at the same vertex. ' :
                zh ? '每条边的两个端点各数 1 次。' : 'Count both ends of every edge. ') + count };
    }
    if (prop === 'bipartite') {
        const { cycle, badge } = bipartite(g);
        if (cycle)
            return { cycle, badge, two: true, caption: plain + (zh ? '这个环有 ' + (cycle.length - 1) + ' 条边。每走一条边就换组，回来时组号对不上。' :
                    'This odd cycle prevents a two-way split. ') + names(cycle, ' — ') };
        return { badge, two: true, caption: plain + (zh ? '可以分成两组。每条边的两个端点都分属不同组。' : 'Each edge joins a vertex in group 1 to one in group 2.') };
    }
    const strong = prop === 'strong';
    const { numbers, groups } = components(strong ? out : linked, strong);
    if (prop === 'tree') {
        const m = g.edges.length, n = g.vertices.length;
        const comment = groups.length > 1 ? (zh ? '分成 ' + groups.length + ' 块，不是树。' : 'Disconnected, so this cannot be a tree.') :
            m === n - 1 ? (zh ? '连通且无环，是树。' : 'Connected and acyclic, a tree.') :
                (zh ? '连通，但多出的边构成了环。' : 'Connected, but the extra edges form cycles.');
        return { caption: plain + n + (zh ? ' 个点，' : ' vertices, ') + m + (zh ? ' 条边。' : ' edges. ') + comment };
    }
    const detail = groups.length + ' ' + (strong ? (zh ? '个强连通分量。同一组必须能沿箭头互相到达。' : 'strong components. Paths must work in both directions.') :
        (zh ? '个连通分量。编号相同的点之间有路可走。' : 'connected components. Matching numbers mean a path exists.'));
    return { badge: numbers, caption: (strong ? '' : plain) + detail };
}
//# sourceMappingURL=graph-property.js.map