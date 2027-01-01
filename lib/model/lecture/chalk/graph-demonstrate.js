/** Choose a single counterfactual edit on a teacher's example. Never change a supplied graph. */
import { finding } from './graph-property.js';
import { lineName, network, uniqueId } from './graph-data.js';
import { seatsOf } from './graph-place.js';
export function demonstrate(input, g, text, zh) {
    const prop = g.walk?.property, walk = g.walk;
    const both = /(?:有向图.{0,8}无向图|无向图.{0,8}有向图|directed.{0,14}undirected|undirected.{0,14}directed)/i.test(text);
    const blank = !g.edges.length && /无边图|没有边|edgeless/i.test(text);
    const info = finding(g, zh);
    // Directed degrees use the existing staged row / column explanation.
    if (!both && !blank && (!info || info.degrees))
        return;
    const seats = new Map(seatsOf(g).map(p => [p.id, p]));
    const scene = { ...input, parts: input.parts.map(p => {
            if (p.id === walk.id && (both || blank || prop === 'degree') && g.view === 'graph' && g.vertices.length <= 6)
                return { ...p, view: 'matrix' };
            if (!input.example || p.kind !== 'vertex')
                return p;
            return { ...p, ...seats.get(p.id) };
        }) };
    const steps = [], target = scene.id;
    const first = (cn, en) => {
        const context = scene.example ? (zh ? '举个例子，' : 'For example, ') : '';
        steps.push({ say: context + (zh ? cn : en), do: scene });
    };
    const edge = g.edges[0];
    if (blank) {
        first('这里有 ' + g.vertices.length + ' 个顶点，边集是空的。没有边不代表没有顶点。', 'There are ' + g.vertices.length + ' vertices but no edges. The vertex set is still there.');
        return { steps };
    }
    if (both && edge) {
        const a = g.vertices[edge.u], b = g.vertices[edge.v];
        scene.focus = [edge.id];
        first('看 ' + a.name + ' 与 ' + b.name + ' 之间的边。反过来能否直达，要看两个方向的记录。', 'Check both directions between ' + a.name + ' and ' + b.name + ' separately.');
        if (scene.example && edge.u !== edge.v && !g.weighted) {
            const directed = !edge.directed;
            steps.push({ say: directed ? (zh ? '把每条边按写下的顺序加上方向。现在从 ' + b.name + ' 不能沿原边直接回到 ' + a.name + '。' :
                    'Orient each edge in its written order. The same edge no longer works in reverse.') :
                    zh ? '拿掉箭头，同一条边的两端可以往返。' : 'Remove the arrows. Each connection now works both ways.',
                do: { type: 'revise', target, set: [{ id: walk.id, directed }], focus: [b.id, a.id] } });
        }
        return { steps };
    }
    if (!info)
        return;
    const firstLine = prop === 'dag' ? ['给每个顶点排一个位置，试试能不能让所有箭头都往后指。', 'Can every arrow point to a later position?'] :
        prop === 'bipartite' ? ['沿每条边换一次组。回到出发点时，组号能对上吗？', 'Switch groups after each edge. Do you return to the same group?'] :
            prop === 'tree' ? ['任选一个点出发，检查能否走遍所有点，再检查是否有环。', 'Can every vertex be reached, without a cycle?'] :
                prop === 'degree' ? ['数的是落在顶点上的端点数。一条边有两个端点。', 'Count ends at each vertex. Each edge has two ends.'] :
                    prop === 'strong' ? ['沿箭头能去，还要能回来，才能编成同一组。', 'Two vertices share a group only when each can reach the other.'] :
                        ['任选一个顶点，沿边能走到的点都和它同组。遇到没有路相通的点，再编一组。', 'Follow edges from one vertex. Start another group wherever no path connects.'];
    first(firstLine[0], firstLine[1]);
    if (!scene.example || g.weighted || !edge || scene.parts.length >= 80 || info.cycle || /完全图|complete graph/i.test(text))
        return { steps };
    const a = prop === 'strong' || prop === 'dag' ? g.vertices.length - 1 : 0;
    const b = prop === 'strong' || prop === 'dag' ? 0 : prop === 'components' || prop === 'tree' ? g.vertices.length - 1 : 2;
    const u = g.vertices[a], v = g.vertices[b];
    if (!u || !v || a === b)
        return { steps };
    if (prop === 'degree') {
        const loop = g.edges.find(e => e.u === e.v);
        if (loop)
            steps.push({ say: zh ? '拿掉这个自环，矩阵的对角元减 1，顶点的度数却减 2。' :
                    'Remove the loop. Its diagonal entry drops by 1 but its degree drops by 2.',
                do: { type: 'revise', target, drop: [loop.id], focus: [g.vertices[loop.u].id] } });
        return { steps };
    }
    const parts = new Set(scene.parts.map(p => p.id));
    const id = uniqueId(parts, 'e');
    const candidate = { kind: 'edge', id, from: u.id, to: v.id };
    if (g.rows[a].some(arc => arc.to === b))
        return { steps };
    const next = network({ ...scene, parts: [...scene.parts, candidate] });
    const result = finding(next, zh);
    if (!result || result.caption === info.caption)
        return { steps };
    const name = lineName(next, next.edges.at(-1));
    const change = zh ? '只加一条边 ' + name + '。' : 'Add just ' + name + '. ';
    steps.push({ say: change + (result.cycle ? (zh ? '沿标出的边走一圈。' : 'Follow the marked cycle. ') :
            zh ? '其余的边没动，结论为什么变了？' : 'What changed even though every other edge stayed put?'),
        do: { type: 'revise', target, add: [candidate], focus: [id] } });
    return { steps };
}
//# sourceMappingURL=graph-demonstrate.js.map