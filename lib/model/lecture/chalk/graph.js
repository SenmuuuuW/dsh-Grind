import { checkGraph, isVertex, nameOf, network } from './graph-data.js';
import { editing, followUp, parseQuestion, score, endpoints, direction, counts, pairContext } from './graph-ask.js';
import { withoutVisitOrder } from './graph-read.js';
import { modifying } from './graph-journey.js';
import { changePlan, edited, substitute } from './graph-edit.js';
import { fail, fresh, unitNames } from './graph-lesson.js';
import { frames, study } from './graph-run.js';
const freshProblem = /(?:另(?:举|一个|一张)|重画一张|新(?:题|图|例子)|换(?:一|个|成另)|new (?:example|graph|problem)|different graph|\bV\s*=)/i;
const changeOf = (q) => {
    if (!q.previous || q.previous.domain !== 'graph' || freshProblem.test(q.text))
        return false;
    const parsed = parseQuestion(q.text);
    if (parsed.query !== undefined && parsed.links.length && !editing.test(q.text) && !modifying(q.text)) {
        const old = network(substitute(q.previous));
        const known = new Set(old.vertices.map(v => v.name));
        if (parsed.links.length === 1 && parsed.names.every(n => known.has(n)) && !parsed.query)
            return true;
        if (!parsed.error)
            return false;
    }
    if (parsed.links.length >= 2 && !modifying(q.text) && !editing.test(q.text) && !followUp.test(q.text))
        return false;
    return true;
};
function plan(q) {
    if (!score(q))
        return;
    if (withoutVisitOrder(q.text) !== q.text && !parseQuestion(q.text).links.length && !modifying(q.text))
        return q.previous?.domain === 'graph' ? undefined : fail(q.zh ? '访问顺序不等于边表。请给出图上各点的连接关系。' : 'A visit order is not an edge list. Specify the connections.');
    if (changeOf(q)) {
        const changed = changePlan(q, q.previous);
        if (changed || !parseQuestion(q.text).links.length)
            return changed;
        return fail(q.zh ? '当前图已在板上，请说明要改哪里。' : 'Specify the edit to the current graph.');
    }
    return fresh(q);
}
function check(scene) {
    const result = checkGraph(scene);
    if (!result.length) {
        const trace = frames(network(scene), true);
        if (scene.at !== undefined && (!Number.isInteger(scene.at) || scene.at < 0 || scene.at >= trace.length))
            result.push('Choose a graph frame between 0 and ' + (trace.length - 1) + '.');
        if (scene.guess && trace.at(-1).order.length < 2)
            result.push('A second-vertex prediction requires at least two reachable vertices.');
    }
    return result;
}
/** Accept an incomplete correct subgraph. Only reject a provably foreign vertex,
 * impossible orientation, extra edge, inconsistent cost or explicitly conflicting start. */
export function conflict(question, actual) {
    if (actual.domain !== 'graph' || checkGraph(actual).length)
        return;
    const q = question;
    const say = (cn, en) => q.zh ? cn : en;
    const raw = parseQuestion(q.text);
    const continuing = changeOf(q);
    const text = !raw.links.length && !raw.names.length && pairContext(q) ? q.text + '。' + q.context : q.text;
    const numeric = counts(text);
    if (!raw.links.length && !raw.names.length && !continuing && numeric.n === undefined && numeric.m === undefined) {
        if (direction(text) === undefined)
            return;
    }
    const graph = network(actual);
    const allowed = raw.query === undefined ? direction(text) : raw.directed;
    if (allowed !== undefined && graph.edges.some(e => e.directed !== allowed) && !continuing)
        return say('边的方向与题设不一致。', 'Edge orientation differs from the question.');
    if (!continuing && ((numeric.n !== undefined && graph.vertices.length > numeric.n) || (numeric.m !== undefined && graph.edges.length > numeric.m)))
        return say('图上的顶点或边多于题设。', 'The graph contains more vertices or edges than specified.');
    let spec = raw, query = q.text;
    if (!spec.links.length && !spec.names.length && q.context) {
        spec = parseQuestion(q.context);
        if (spec.links.length || spec.names.length)
            query = q.context;
    }
    if (spec.error && !continuing)
        return;
    let allowedNames = new Set(spec.names), links = spec.links;
    const ends = endpoints(spec.query ?? query, spec.names);
    let expectedStart = ends.start, expectedGoal = ends.to, expectedUnit = [...unitNames(query)][0];
    let expectedWeights = false;
    if (continuing) {
        const edit = edited(q, q.previous);
        if (!edit || typeof edit === 'string')
            return;
        const scene = substitute(edit.next);
        const g = network(scene);
        allowedNames = new Set(g.vertices.map(v => v.name));
        links = g.edges.map(e => ({ a: g.vertices[e.u].name, b: g.vertices[e.v].name, weight: e.weighted ? e.weight : undefined, directed: e.directed, at: 0 }));
        expectedStart = g.start >= 0 ? g.vertices[g.start].name : undefined;
        expectedGoal = g.target >= 0 ? g.vertices[g.target].name : undefined;
        expectedUnit = g.unit;
        expectedWeights = true;
    }
    if (!allowedNames.size)
        return;
    const complete = continuing || spec.social || links.length > 0 || /[Vv]\s*=|顶点集|结点集|节点集|vertices|nodes/i.test(query);
    const visible = new Map(actual.parts.filter(isVertex).map(p => [p.id, allowedNames.has(nameOf(p)) ? nameOf(p) : allowedNames.has(p.id) ? p.id : nameOf(p)]));
    const label = (i) => visible.get(graph.vertices[i].id);
    if (complete) {
        const extra = Array.from(visible.values()).find(n => !allowedNames.has(n));
        if (extra && (numeric.n === undefined || spec.declared.length === numeric.n))
            return say('题中没有顶点 ' + extra + '。', 'Vertex ' + extra + ' is absent from the question.');
    }
    if (expectedUnit && (graph.unit || spec.query !== undefined && graph.edges.length === links.length && graph.weighted) && graph.unit !== expectedUnit)
        return say('边权单位与题设不同。', 'Edge units differ from the question.');
    if (!continuing && spec.query !== undefined && links.length && links.every(l => l.weight === undefined) && graph.edges.some(e => e.weighted && (e.weight !== 1 || !!graph.unit)))
        return say('题里只给了直达关系，不能添上没有给出的边权。', 'The question lists connections, not travel costs.');
    if (expectedStart && graph.start >= 0 && label(graph.start) !== expectedStart)
        return say('应从 ' + expectedStart + ' 开始。', 'The specified start is ' + expectedStart + '.');
    if (expectedGoal && graph.target >= 0 && label(graph.target) !== expectedGoal)
        return say('终点应为 ' + expectedGoal + '。', 'The specified goal is ' + expectedGoal + '.');
    if (!links.length && !expectedWeights && !spec.social)
        return;
    const used = new Set();
    for (const e of graph.edges) {
        const a = label(e.u), b = label(e.v);
        const pair = (k) => {
            const l = links[k];
            return !used.has(k) && (l.directed === undefined || e.directed === l.directed) &&
                (a === l.a && b === l.b || !l.directed && a === l.b && b === l.a);
        };
        const k = links.findIndex((l, i) => pair(i) && (l.weight === undefined || e.weighted && l.weight === e.weight));
        const name = a + (e.directed ? ' → ' : ' — ') + b;
        if (k < 0) {
            const weight = links.find((l, i) => pair(i) && l.weight !== undefined)?.weight;
            if (weight !== undefined)
                return say(name + ' 的题设权重为 ' + weight + '。', name + ' should have weight ' + weight + '.');
            return say('题中没有这条边或方向不同：' + name + '。', 'Missing or reversed edge: ' + name + '.');
        }
        used.add(k);
    }
}
export const engine = {
    domain: 'graph', score, plan, check, study,
    guide: 'domain:"graph". Points joined by lines; it knows no left and right, so draw a binary tree with kit binary-tree or search-tree, not here. Add each {id,kind:"vertex",label?}, then {id,kind:"edge",from:vertexId,to:vertexId,weight?}. Include one {id,kind:"walk",directed,view,algorithm,start?:vertexId}. Every given edge cost needs weight, including 0 and 1. Use unit on walk for dimensional costs. Dijkstra accepts nonnegative weights including zero, directed or undirected. For bfs, dfs or dijkstra set start to an existing vertex id. Default undirected. Use directed:true for one-way routes, override each mixed edge. A path query sets start and to, never an extra edge. view graph|list|matrix|both; list means adjacency list: a vertex may store neighbors. Missing links differ from links grouped under each vertex. Use graph until you want an adjacency table. algorithm none|bfs|dfs|dijkstra (nonnegative), order input|asc|desc, optional destination to and unit. With algorithm none, optional property components|strong|dag|degree|bipartite|tree updates the proof when edges change. Announce tie order. Start traversals at:0. Use revise at:"visit:3" for the third visit (BFS/DFS), "settle:2" for the second permanent distance (Dijkstra), "end" when done. Do not count animation frames. When changing topology or starting a new traversal use {type:"revise",target:boardId,at:0,set:[{id:walkId,start:vertexId,algorithm:"dfs"}]}. Use guess only for the second visited/settled vertex. Concept only: construct a labeled example in stages and explicitly call it an example.',
};
//# sourceMappingURL=graph.js.map