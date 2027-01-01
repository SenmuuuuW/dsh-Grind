/** A classroom graph is an ordered set of vertices and edges, not a list of paths.
 * Preserve edge identity for parallel edges, reversing an edge, and circling a cell. */
import { properties } from './graph-property.js';
export const isVertex = (p) => p.kind === 'vertex' || p.kind === 'node';
export const nameOf = (p) => typeof p.label === 'string' ? p.label : p.id;
export function uniqueId(taken, stem) {
    let id = stem;
    for (let n = 1; taken.has(id); n++)
        id = stem + n;
    taken.add(id);
    return id;
}
const kinds = {
    vertex: ['label', 'x', 'y'],
    edge: ['from', 'to', 'weight', 'directed'],
    walk: ['start', 'to', 'algorithm', 'view', 'order', 'directed', 'unit', 'property'],
};
/** Keep the display bounds explicit. Neither arithmetic nor the picture drops extra edges. */
export function checkGraph(scene) {
    const errors = [];
    const nodes = scene.parts.filter(isVertex), ids = new Set(nodes.map(n => n.id));
    if (nodes.length === 0)
        errors.push('Add at least one vertex.');
    if (nodes.length > 32 || scene.parts.length > 80)
        errors.push('This board holds 32 vertices or 80 parts in all. Split the graph explicitly.');
    if (new Set(scene.parts.map(p => p.id)).size !== scene.parts.length)
        errors.push('Each vertex, edge and walk needs its own id.');
    if (new Set(nodes.map(nameOf)).size !== nodes.length)
        errors.push('Use distinct displayed labels so each vertex is identifiable.');
    const walks = scene.parts.filter(p => p.kind === 'walk');
    if (walks.length > 1)
        errors.push('Use a single walk. Change its algorithm to compare traversals.');
    const walk = walks[0];
    for (const p of scene.parts) {
        const tag = p.id + ' · ', kind = p.kind === 'node' ? 'vertex' : p.kind;
        if (!Object.hasOwn(kinds, kind)) {
            errors.push(tag + 'Expected vertex, edge or walk.');
            continue;
        }
        const extra = Object.keys(p).filter(k => k !== 'kind' && k !== 'id' && !kinds[kind].includes(k));
        if (extra.length)
            errors.push(tag + 'Unknown ' + kind + ' fields: ' + extra.join(', '));
        if (kind === 'vertex') {
            if (p.label !== undefined && (typeof p.label !== 'string' || !p.label.trim() || p.label.trim() !== p.label || [...p.label].length > 40))
                errors.push(tag + 'Use a visible vertex label of 1–40 characters.');
            if (p.x !== undefined || p.y !== undefined) {
                if (![p.x, p.y].every(n => typeof n === 'number' && n >= 0 && n <= 100))
                    errors.push(tag + 'Supply both x and y in 0–100 percent.');
            }
        }
        if (p.directed !== undefined && typeof p.directed !== 'boolean')
            errors.push(tag + 'directed must be a boolean.');
        if (kind === 'edge') {
            for (const k of ['from', 'to'])
                if (typeof p[k] !== 'string' || !ids.has(p[k]))
                    errors.push(tag + k + ' must be a vertex id.');
            if (p.weight !== undefined && (typeof p.weight !== 'number' || !Number.isFinite(p.weight)))
                errors.push(tag + 'Edge weight must be finite.');
            if (walk?.algorithm === 'dijkstra' && typeof p.weight === 'number') {
                if (p.weight < 0)
                    errors.push(tag + 'Dijkstra requires nonnegative weights. Keep the original edge, change the algorithm.');
                if (p.weight > Number.MAX_VALUE / 32)
                    errors.push(tag + 'This distance can overflow. Rescale all weights with the same unit.');
            }
        }
        if (kind === 'walk') {
            if (p.unit !== undefined && (typeof p.unit !== 'string' || [...p.unit].length > 12))
                errors.push(tag + 'Use a short unit for every edge weight.');
            for (const [key, valid] of [
                ['property', properties], ['algorithm', ['none', 'bfs', 'dfs', 'dijkstra']], ['view', ['graph', 'list', 'matrix', 'both']], ['order', ['input', 'asc', 'desc']],
            ]) {
                const v = p[key];
                if (v !== undefined && !valid.includes(v))
                    errors.push(tag + key + ' must be one of ' + valid.join(', '));
            }
            if (p.start !== undefined || p.algorithm && p.algorithm !== 'none') {
                if (typeof p.start !== 'string' || !ids.has(p.start))
                    errors.push(tag + 'Choose an existing vertex id for start.');
            }
            if (p.to !== undefined && (typeof p.to !== 'string' || !ids.has(p.to)))
                errors.push(tag + 'Choose an existing vertex id for to.');
        }
    }
    return errors;
}
export function network(scene) {
    const vertices = scene.parts.filter(isVertex).map((p) => ({
        id: p.id, name: nameOf(p), x: typeof p.x === 'number' ? p.x : undefined, y: typeof p.y === 'number' ? p.y : undefined,
    }));
    const walk = scene.parts.find(p => p.kind === 'walk');
    const find = (id) => vertices.findIndex(v => v.id === id);
    const directed = walk?.directed === true;
    const edges = scene.parts.filter(p => p.kind === 'edge').map((p) => ({
        id: p.id, u: find(p.from), v: find(p.to), weight: typeof p.weight === 'number' ? p.weight : 1, weighted: p.weight !== undefined,
        directed: typeof p.directed === 'boolean' ? p.directed : directed,
    }));
    const rows = vertices.map(() => []);
    for (const e of edges) {
        rows[e.u].push({ edge: e, from: e.u, to: e.v });
        if (!e.directed && e.u !== e.v)
            rows[e.v].push({ edge: e, from: e.v, to: e.u });
    }
    const order = (walk?.order ?? 'input');
    if (order !== 'input') {
        // Keep independent machines deterministic. Numeric labels sort numerically, others by Unicode.
        const sign = order === 'asc' ? 1 : -1;
        for (const row of rows)
            row.sort((a, b) => {
                const x = vertices[a.to].name, y = vertices[b.to].name;
                return sign * (/^\d+$/.test(x) && /^\d+$/.test(y) ? Number(x) - Number(y) : x < y ? -1 : x > y ? 1 : 0);
            });
    }
    return { vertices, edges, rows, walk, directed, weighted: edges.some(e => e.weighted), unit: typeof walk?.unit === 'string' ? walk.unit : '', order,
        view: (walk?.view ?? 'graph'), algorithm: (walk?.algorithm ?? 'none'), start: find(walk?.start), target: find(walk?.to) };
}
export const lineName = (g, e) => g.vertices[e.u].name + (e.directed ? ' → ' : ' — ') + g.vertices[e.v].name;
export function cell(g, row, col) {
    const arcs = g.rows[row].filter(a => a.to === col);
    return { arcs, text: g.weighted ? arcs.length ? arcs.map(a => a.edge.weight).join(' / ') : '·' : String(arcs.length) };
}
export const names = (g, order, sep = ' → ') => order.map(i => g.vertices[i].name).join(sep);
export const fmt = (n) => Number.isFinite(n) ? String(+n.toPrecision(12)) : '∞';
export const methodName = (a) => a === 'none' ? '' : a === 'dijkstra' ? 'Dijkstra' : a.toUpperCase();
export function graphLabel(g, zh) {
    const oneWay = g.edges.some(e => e.directed) || (!g.edges.length && g.directed);
    const twoWay = g.edges.some(e => !e.directed);
    const label = oneWay && twoWay ? (zh ? '混合图' : 'Mixed') : oneWay ? (zh ? '有向图' : 'Directed') : (zh ? '无向图' : 'Undirected');
    return zh ? label + ' · ' + g.vertices.length + ' 个点，' + g.edges.length + ' 条边' : label + ' · |V| = ' + g.vertices.length + ', |E| = ' + g.edges.length;
}
//# sourceMappingURL=graph-data.js.map