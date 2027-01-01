import { checkGraph, network, uniqueId } from './graph-data.js';
import { components } from './graph-property.js';
import { counts, direction, parseQuestion } from './graph-ask.js';
import { withoutNeighbourRule } from './graph-read.js';
export function neighbourQuestion(source) {
    const text = source.replace(/[\s*$]/gu, '');
    if (text.length > 1600 || direction(text) !== false || !/连通|连成一片|走得到|互相到达/.test(text))
        return false;
    const rest = withoutNeighbourRule(text);
    if (!/至少|起码|最少|有(?:邻居|邻点|邻接点)|[和跟与同](?:其他|别的)/.test(text))
        return false;
    if (rest === text || /[→←↔=＝\dA-Za-z甲乙丙丁]|自环|重边|多重|有向|带权|权重|强连通|恰好|最多|至多|只能|度数|树|完全图|边集|指定|不能|不许|分成|只连/.test(rest))
        return false;
    const spec = parseQuestion(source), { n, m } = counts(source);
    return !spec.error && !spec.links.length && !spec.names.length && n === undefined && m === undefined;
}
export function neighbourShape(scene) {
    if (scene.domain !== 'graph' || checkGraph(scene).length)
        return;
    const g = network(scene);
    if (g.directed || g.weighted || g.edges.some(e => e.directed))
        return;
    const rows = g.rows.map((row, i) => row.filter(a => a.to !== i).map(a => a.to));
    const groups = components(rows, false).groups.map(group => group.map(i => g.vertices[i].name));
    return { groups, isolated: groups.filter(group => group.length === 1).map(group => group[0]) };
}
/** One possible connection, held out from the claim about ALL connections.
 * The instructor supplied the example's vertices. Never change a student graph. */
export const exampleTitle = (zh) => zh ? '这只是其中一种接法' : 'One possible way to connect these vertices';
export function connectedExample(scene, source, zh) {
    if (scene.domain !== 'graph' || !scene.example || scene.guess || scene.vars?.length || !neighbourQuestion(source))
        return;
    const g = network(scene);
    if (g.vertices.length < 2 || g.edges.length || g.algorithm !== 'none' || g.walk?.property && g.walk.property !== 'none')
        return;
    const taken = new Set(scene.parts.map(p => p.id));
    const add = g.vertices.slice(1).map((v, i) => ({ id: uniqueId(taken, 'road'), kind: 'edge', from: g.vertices[i].id, to: v.id }));
    const shape = neighbourShape({ ...scene, parts: [...scene.parts, ...add] });
    if (!shape || shape.groups.length !== 1 || shape.isolated.length)
        return;
    return { type: 'revise', target: scene.id, add, focus: [],
        title: exampleTitle(zh) };
}
//# sourceMappingURL=graph-premise.js.map