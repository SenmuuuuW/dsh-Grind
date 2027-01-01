import { checkGraph, graphLabel, lineName, methodName, names, network, uniqueId } from './graph-data.js';
import { frames, pathText } from './graph-run.js';
import { counts, direction, endpoints, pairContext, pairRelation, parseQuestion, task, wantsBfs, wantsDfs } from './graph-ask.js';
import { propertyOf } from './graph-property.js';
import { demonstrate } from './graph-demonstrate.js';
import { seatsOf } from './graph-place.js';
import { asksOnly, badRouteEnds, routeCostIssue } from './graph-routes.js';
import { routeUnit } from './graph-stops.js';
import { cleanText, withoutNeighbourRule } from './graph-read.js';
import { exampleTitle, neighbourQuestion, neighbourShape } from './graph-premise.js';
import { sharedFriend } from './graph-people.js';
import { timeWords } from './graph-route-speech.js';
export const fail = (why) => ({ steps: [], why });
export const tidyId = (name, ids) => uniqueId(ids, /^[\p{L}\d_-]{1,32}$/u.test(name) && !['__proto__', 'constructor', 'prototype'].includes(name) ? name : 'v');
export function vertex(name, ids) {
    const id = tidyId(name, ids);
    return id === name ? { id, kind: 'vertex' } : { id, kind: 'vertex', label: name };
}
export const unitNames = (s) => new Set(Array.from(timeWords(s).matchAll(new RegExp('(?:\\d|单位(?:是|为|[:=])?|用时[（(]|时间[（(])\\s*(' + routeUnit + ')', 'gi')), m => m[1]));
const weightedTopic = /权重|边权|带权|有权图|代价|weighted|weight|cost|Dijkstra|迪杰斯特拉/i;
const hardSubject = /最小生成树|欧拉(?:回路|路径)|哈密顿|邻接多重表|关键路径|spanning tree|Hamiltonian|eulerian/i;
const exampleRequest = /举.{0,4}例|给我一(?:个|张)|自拟|自己编|任举|自己构造|例子|example|make up|illustrate/i;
const enoughInfo = /(?:[A-Za-z0-9]\s*[→←↔−-]\s*[A-Za-z0-9]|(?:权|边|起点|终点)\s*(?:为|是)?\s*[A-Z\d(]|[VE]\s*[=:]|→|权重\s*\d|\d+\s*(?:公里|分钟|km)|\b(?:from|at)\s+[A-Za-z0-9]\b)/i;
const noEdges = /孤立|无边图|没有边|边集为空|边\s*=\s*\{\s*\}|[Ee]\s*=\s*\{\s*\}|no edges|edgeless|isolated/i;
/** Build a witness for the concept. For BFS/DFS the two branches must reconverge;
 * for costs provide a longer path that beats a direct edge. This runs only for examples. */
function example(s, probe, n, m) {
    const property = propertyOf(s);
    const directed = direction(s) ?? (property === 'strong' || property === 'dag' || /出度|入度|指向|单向|in-degree|out-degree/i.test(s));
    const showCosts = weightedTopic.test(s);
    const split = wantsBfs.test(s) || wantsDfs.test(s) || /遍历|路径|travers|path/i.test(s);
    const isolated = noEdges.test(s) || /不(?:一定|必|要求)?连通|disconnected/i.test(s);
    const names = [...probe.names];
    const size = n ?? (names.length || (split || property === 'bipartite' || property === 'strong' ? 5 : 4));
    if (size < 1 || size > 32 || names.length > size || hardSubject.test(s))
        return;
    for (let i = 0; names.length < size; i++) {
        const x = i < 26 ? String.fromCharCode(65 + i) : 'V' + (i + 1);
        if (!names.includes(x))
            names.push(x);
    }
    const links = [];
    const end = isolated ? size - 1 : size;
    const add = (i, j) => {
        if (i === j || i >= end || j >= end || m !== undefined && links.length >= m)
            return;
        const a = names[i], b = names[j];
        if (links.some(l => l.a === a && l.b === b || !directed && l.a === b && l.b === a))
            return;
        const weight = showCosts ? (i === 0 && j === 2 ? 8 : 1 + (i + j) % 3) : undefined;
        links.push({ a, b, weight, directed, at: 0 });
    };
    if (/无边图|没有边|边集为空|no edges|edgeless/i.test(s)) {
        if (m || showCosts)
            return;
    }
    else if (/完全图|complete graph/i.test(s)) {
        if (isolated)
            return;
        for (let a = 0; a < end; a++)
            for (let b = 0; b < end; b++)
                add(a, b);
    }
    else if (property === 'tree') {
        for (let i = 1; i < end; i++)
            add(Math.floor((i - 1) / 2), i);
    }
    else if (property === 'components' || property === 'strong') {
        const splitAt = isolated ? end : Math.ceil(end / 2);
        for (let i = 1; i < end; i++) {
            if (i !== splitAt || property === 'strong')
                add(i - 1, i);
            if (property === 'strong' && i !== splitAt)
                add(i, i - 1);
        }
    }
    else if (property === 'bipartite') {
        for (let i = 0; i < end - 1; i++)
            add(i, i + 1);
        if (/不是二分图|非二分图|奇环|odd cycle/i.test(s))
            add(0, 2);
        if (m !== undefined)
            for (let a = 0; a < end; a++)
                for (let b = a + 1; b < end; b += 2)
                    add(a, b);
    }
    else {
        add(0, 1);
        add(0, 2);
        if (showCosts)
            add(1, 2);
        for (let i = 3; i < end; i++)
            add(i - 2, i);
        if (!showCosts && end >= 4)
            add(2, 3);
        if (/自环|self.loop/i.test(s) && !/无自环|没有自环|不含自环|no self.loop/i.test(s) && end > 0)
            links.push({ a: names[0], b: names[0], weight: showCosts ? 3 : undefined, directed, at: 0 });
        if (/多重图|multigraph/i.test(s) && links.length)
            links.push({ ...links[0] });
        if (directed && property !== 'dag' && /出度|入度|in-degree|out-degree/i.test(s))
            add(end - 1, 0);
        if (m !== undefined)
            for (let a = 0; a < end; a++)
                for (let b = property === 'dag' ? a + 1 : 0; b < end; b++)
                    add(a, b);
    }
    if (m !== undefined && links.length !== m)
        return;
    return { links, names, declared: [], directed };
}
export function makeWalk(id, s, names, ids, weighted, dir, unit) {
    const run = task(s, names, weighted);
    const { algorithm, view, order, start, to } = run;
    if (start !== undefined && !ids.has(start) || to !== undefined && !ids.has(to))
        return;
    const property = propertyOf(s);
    return { id, kind: 'walk', algorithm, order, directed: dir, view, ...(property ? { property } : {}),
        ...(start ? { start: ids.get(start) } : {}), ...(to ? { to: ids.get(to) } : {}), ...(unit ? { unit } : {}) };
}
const focusOrder = (g, zh) => {
    if (g.order === 'asc')
        return zh ? '按顶点名升序' : 'in ascending label order';
    if (g.order === 'desc')
        return zh ? '按顶点名降序' : 'in descending label order';
    return zh ? '按边给出的顺序' : 'in the stated edge order';
};
const describeBranch = (g, i, zh) => {
    const v = g.vertices[i].name;
    const adjacent = [...new Set(g.rows[i].map(a => a.to))];
    if (!adjacent.length)
        return zh ? v + ' 这一行没有可以直接走到的点。' : 'No neighbor can be reached directly from ' + v + '.';
    const label = names(g, adjacent.slice(0, 5), zh ? '、' : ', ') + (adjacent.length > 5 ? '…' : '');
    return zh ? '从 ' + v + ' 只走 1 条边，可以到 ' + label + '。' : 'The immediate neighbors of ' + v + ' are ' + label + '.';
};
export function explainTrace(scene, zh, steps, dual = false) {
    const g = network(scene);
    if (g.algorithm === 'none')
        return;
    const trace = frames(g, zh), target = scene.id, origin = g.vertices[g.start].name;
    const first = trace.findIndex(f => f.order.length >= 2);
    const last = trace.at(-1);
    const title = methodName(g.algorithm);
    if (first >= 0 && steps.length < 4) {
        const f = trace[first], id = g.vertices[f.active].id;
        const why = g.algorithm === 'dfs' ? (zh ? '先向深处走。' : 'Go deeper first.') : g.algorithm === 'bfs' ? (zh ? '先把同一层的点排进队列。' : 'Queue this layer first.') : (zh ? '取暂定距离最小的点。' : 'Take the smallest tentative distance.');
        const runner = f.front[0], here = g.vertices[f.active].name;
        const firstChoice = g.algorithm === 'dijkstra' && runner !== undefined ?
            zh ? (here + ' 暂记 ' + f.distance[f.active] + g.unit + '，' + g.vertices[runner].name + ' 暂记 ' + f.distance[runner] + g.unit + '。' +
                (f.distance[runner] === f.distance[f.active] ? '一样近，按发现顺序先确定 ' : '先确定较近的 ') + here + '。') :
                ('Compare ' + here + ' (' + f.distance[f.active] + ') with ' + g.vertices[runner].name + ' (' + f.distance[runner] + '). ' +
                    (f.distance[runner] === f.distance[f.active] ? 'Break the tie by discovery order. ' : '') + 'Settle ' + here + ' first.') :
            g.algorithm === 'dijkstra' ? f.caption : f.caption + ' ' + why;
        steps.push({ say: firstChoice, do: { type: 'revise', target, at: first, focus: [id] } });
    }
    if (g.algorithm === 'dijkstra' && g.target >= 0 && steps.length < 4) {
        const k = trace.findLastIndex(f => f.event === 'relax' && f.arc?.to === g.target);
        if (k > first && k > 0) {
            const f = trace[k], a = f.arc, old = trace[k - 1].distance[g.target];
            const via = g.vertices[a.from].name;
            const prior = old === '∞' ? '' : zh ? '原来暂记 ' + old + g.unit + '。' : 'Previously ' + old + ' ' + g.unit + '. ';
            const say = prior + (zh ? '现在经 ' + via + ' 走，' : 'Via ' + via + ', ') + f.caption;
            steps.push({ say, do: { type: 'revise', target, at: k, focus: [a.edge.id] } });
        }
    }
    const path = pathText(g, last, zh);
    const seq = names(g, last.order.slice(0, 12), zh ? '、' : ', ') + (last.order.length > 12 ? ' …' : '');
    const whole = zh ? title + ' 从 ' + origin + ' 开始，' + (g.algorithm === 'dijkstra' ? '定点' : '访问') + '顺序为 ' + seq + '。' :
        title + ' from ' + origin + (g.algorithm === 'dijkstra' ? ' settles ' : ' visits ') + seq + '.';
    const note = g.start === g.target ? (zh ? '起点就是终点，最短路可以不走任何边。' : 'The start is the goal, so a path of zero edges suffices.') : g.algorithm === 'dijkstra' && path ? (zh ? '各段代价非负，终点的距离从队首取出时就定下来了。' : 'With nonnegative costs the goal distance is final when popped from the queue.') : g.algorithm === 'bfs' && g.weighted ? (zh ? 'BFS 看边数，没把权重相加。' : 'BFS counts hops, not the sum of weights.') : last.caption;
    const unavailable = g.target >= 0 && !last.order.includes(g.target);
    const closed = unavailable ? (zh ? '从 ' + origin + ' 到不了 ' + g.vertices[g.target].name + '。' : 'There is no path from ' + origin + ' to ' + g.vertices[g.target].name + '. ') : '';
    steps.push({ say: unavailable ? closed + whole : path ? path + (zh ? '。' : '. ') + (g.algorithm === 'dfs' ? (zh ? '这是沿 DFS 树找到的路径，未必最短。' : 'This DFS tree path need not be shortest.') : note) : whole + ' ' + note,
        do: { type: 'revise', target, at: trace.length - 1, focus: [] } });
    if (dual && steps.length < 5 && g.walk) {
        const next = { ...g, algorithm: g.algorithm === 'bfs' ? 'dfs' : 'bfs' };
        const alternative = frames(next, zh), second = alternative.at(-1).order;
        const i = last.order.findIndex((item, k) => second[k] !== item);
        const difference = i < 0 ? (zh ? '这次顺序相同，回看时留意用的是栈还是队列。' : 'Same order this time. Step back to compare stack and queue.') :
            (zh ? '第 ' + (i + 1) + ' 个访问的点从 ' + g.vertices[last.order[i]].name + ' 换成了 ' + g.vertices[second[i]].name + '。' :
                'At visit ' + (i + 1) + ', ' + g.vertices[second[i]].name + ' replaces ' + g.vertices[last.order[i]].name + '.');
        steps.push({ say: (zh ? '保持这张图和起点，改用 ' : 'Keep this graph and start, now use ') + methodName(next.algorithm) + (zh ? '。' : '. ') + difference,
            do: { type: 'revise', target, set: [{ id: g.walk.id, algorithm: next.algorithm }], at: alternative.length - 1, compare: true, focus: [] } });
    }
}
// A two-edge path without the direct edge is a witness: reachability and adjacency differ.
function transfer(g, i) {
    const row = g.rows[i];
    const direct = new Set(row.map(a => a.to));
    for (const a of row) {
        const next = g.rows[a.to].find(b => b.to !== i && !direct.has(b.to));
        if (next)
            return [g.vertices[i], g.vertices[a.to], g.vertices[next.to]];
    }
    return undefined;
}
function introduce(scene, text, zh, social = false, whole = false) {
    const g = network(scene), walk = g.walk, target = scene.id;
    const contrast = scene.example && g.algorithm === 'none' && g.start < 0 && pairRelation(text);
    const first = g.start >= 0 ? g.start : g.rows.findIndex((r, i) => contrast ? !!transfer(g, i) : r.length > 0);
    if (contrast && (first < 0 || g.weighted))
        return fail(zh ? '不能按这些限制构造合适的图。' : 'Cannot build an example with these constraints.');
    const n = Math.max(0, first), here = g.vertices[n];
    const title = (scene.example ? (zh ? '举个例子，' : 'For example, ') : '') + graphLabel(g, zh) + (zh ? '。' : '. ');
    const steps = [];
    if (g.algorithm !== 'none') {
        const note = zh ? '从 ' + here.name + ' 开始，' + focusOrder(g, zh) + '看邻居。' : 'Start at ' + here.name + ' and check neighbors ' + focusOrder(g, zh) + '.';
        const canGuess = (scene.example && g.algorithm === 'dijkstra' || /先猜|先试|predict|guess/i.test(text)) && new Set(g.rows[n].map(a => a.to).filter(j => j !== n)).size > 1;
        const guess = g.algorithm === 'dijkstra' ? (zh ? '起点之后，哪个点的距离先确定？' : 'Which vertex is settled after the start?') :
            (zh ? '起点之后，第 2 个访问哪个点？' : 'Which vertex is visited second?');
        steps.push({ say: title + methodName(g.algorithm) + (zh ? ' ' : ' · ') + note,
            do: { ...scene, at: 0, focus: [here.id], ...(canGuess ? { guess } : {}) } });
        explainTrace(scene, zh, steps, wantsBfs.test(text) && wantsDfs.test(text));
        return { steps };
    }
    const proof = demonstrate(scene, g, text, zh);
    if (proof)
        return proof;
    const branch = g.rows[n];
    const route = transfer(g, n);
    if (social && branch.length) {
        const edge = branch[0].edge, person = g.vertices[branch[0].to];
        const note = zh ? '每个人是一个点。' + here.name + ' 和 ' + person.name + ' 互相认识，所以用一条无向边连接。' :
            'Each person is a vertex. ' + here.name + ' and ' + person.name + ' know each other, so the edge runs both ways.';
        const sample = scene.example && route;
        const newLink = sample && g.rows[g.vertices.indexOf(sample[1])].find(e => e.to === g.vertices.indexOf(sample[2]))?.edge.id;
        const more = newLink && scene.parts.find(p => p.id === newLink);
        const initial = more ? { ...scene, parts: scene.parts.filter(p => p.id !== more.id) } : scene;
        steps.push({ say: (sample ? (zh ? '举个反例。' : 'For a counterexample, ') : '') + note, do: { ...initial, focus: [edge.id] } });
        if (route) {
            const [a, b, c] = route;
            const witness = zh ? a.name + ' 和 ' + c.name + ' 都认识 ' + b.name + '。这条路经过 2 条边，不能把它当成 1 条直接关系。' :
                a.name + ' and ' + c.name + ' both know ' + b.name + '. A two-edge path is not a direct connection.';
            if (more)
                steps.push({ say: zh ? '再让 ' + b.name + ' 和 ' + c.name + ' 也认识。现在 ' + a.name + ' 和 ' + c.name + ' 有了共同的朋友。' :
                        'Add an edge from ' + b.name + ' to ' + c.name + '. Now the endpoints have a common friend.',
                    do: { type: 'revise', target, add: [more], focus: [more.id] } });
            steps.push({ say: witness, do: { type: 'revise', target, focus: [a.id, b.id, c.id], set: [{ id: walk.id, view: g.view === 'graph' ? 'matrix' : g.view }] } });
        }
        return { steps };
    }
    const transit = !!(scene.example && route && !g.weighted && !/入度|出度|degree|孤立|树结构|完全图/i.test(text));
    const local = new Set(branch.map(a => a.edge.id));
    const rest = scene.parts.filter(p => p.kind === 'edge' && !local.has(p.id));
    const initial = { ...scene, focus: [here.id] };
    // Only a teacher's own example may be introduced in pieces. A student's graph is intact at first sight.
    if (scene.example && !whole && rest.length && branch.length) {
        // A one-step repair must already show the two-hop path, not an
        // isolated destination that only becomes reachable in a later step.
        const ready = contrast && transit && route;
        if (ready)
            initial.focus = [ready[0].id, ready[2].id];
        else {
            const seats = new Map(seatsOf(g).map(p => [p.id, p]));
            initial.parts = scene.parts.filter(p => !rest.includes(p)).map(p => p.id === walk.id ? { ...p, view: 'graph' } : { ...p, ...seats.get(p.id) });
        }
        const grow = (zh ? '举个例子，先看 ' + here.name + ' 附近的边。' : 'For example, begin with the edges at ' + here.name + '. ') + describeBranch(g, n, zh);
        const start = zh ? '举个例子，用点表示车站，有直达车才连边。' : 'For example, use vertices for stations and edges for direct services. ';
        steps.push({ say: transit ? start + describeBranch(g, n, zh) : grow, do: initial });
        const next = ready ? { type: 'revise', target } : { type: 'revise', target, add: rest, focus: [rest[0].id], set: [{ id: walk.id, view: g.view }] };
        if (transit && route) {
            const [a, b, c] = route;
            const preface = ready ? '' : zh ? '再接上其余的边。' : 'Connect the remaining routes. ';
            const hop = preface + (zh ? '从 ' + a.name + ' 去 ' + c.name + '，可以在 ' + b.name + ' 换乘。' :
                'Travel from ' + a.name + ' to ' + c.name + ' with a change at ' + b.name + '.');
            next.focus = [g.rows[n].find(l => l.to === g.vertices.indexOf(b)).edge.id,
                g.rows[g.vertices.indexOf(b)].find(l => l.to === g.vertices.indexOf(c)).edge.id];
            steps.push({ say: hop, do: next });
        }
        else
            steps.push({ say: (zh ? '接上其余的边。' : 'Add the remaining edges. ') + graphLabel(g, zh) + (zh ? '。' : '.'), do: next });
    }
    else
        steps.push({ say: title + describeBranch(g, n, zh), do: initial });
    const edge = branch[0]?.edge ?? g.edges[0];
    if (!edge)
        return { steps };
    const u = g.vertices[edge.u], v = g.vertices[edge.v], pair = lineName(g, edge);
    const show = (next, say, focus = [edge.id]) => steps.push({ say, do: { type: 'revise', target, focus, set: [{ id: walk.id, view: next }] } });
    if (/出度|入度|degree/i.test(text) && g.edges.every(e => e.directed)) {
        const into = g.edges.filter(e => e.v === n).length;
        show('matrix', zh ? here.name + ' 这一行有 ' + branch.length + ' 条出边，这一列有 ' + into + ' 条入边。' : here.name + ' has ' + branch.length + ' outgoing edges along its row and ' + into + ' incoming along its column.');
    }
    else if (transit && route && g.view !== 'graph') {
        const [a, , b] = route;
        show('matrix', zh ? '看 ' + a.name + ' 行、' + b.name + ' 列。能换乘到达，为什么还是 0？这一格只记直达。' :
            'Row ' + a.name + ', column ' + b.name + ' still has a 0. Changing trains works, but this cell counts direct services only.', [a.id, b.id]);
    }
    else if (g.view === 'matrix' || g.view === 'both' || /邻接矩阵|图结构|图的表示|graph (?:representation|structure)/i.test(text)) {
        const cell = zh ? '看 ' + u.name + ' 行、' + v.name + ' 列，这一格对应 ' + pair + '。' : 'Row ' + u.name + ', column ' + v.name + ' records ' + pair + '. ';
        const symmetric = edge.directed ? (zh ? '反方向要另查。' : 'Check the reverse separately.') : edge.u === edge.v ? (zh ? '自环记在对角线上。' : 'A loop sits on the diagonal.') : (zh ? '同一条无向边还要在对称位置记一次。' : 'The same undirected edge also appears in the mirrored cell.');
        show('matrix', cell + symmetric);
    }
    if (g.view === 'both' || g.view === 'list' || /图结构|图的表示|邻接表|graph (?:structure|data structure)/i.test(text)) {
        show(g.view === 'both' ? 'both' : 'list', zh ? '邻接表只列直接相连的点。' + describeBranch(g, edge.u, true) :
            'The adjacency list keeps only direct neighbors. ' + describeBranch(g, edge.u, false), [u.id]);
    }
    if (steps.length === 1) {
        const w = edge.weighted ? (zh ? '，权重为 ' + edge.weight + g.unit : ', weight ' + edge.weight + g.unit) : '';
        const line = edge.directed ? (zh ? '从箭尾读到箭头。' : 'Follow its arrow. ') : (zh ? '沿这条边可以往返。' : 'This edge works both ways. ');
        steps.push({ say: line + pair + w + (zh ? '。' : '.'), do: { type: 'revise', target, focus: [edge.id] } });
    }
    return { steps };
}
export function fresh(q) {
    const { zh } = q;
    const say = (cn, en) => fail(zh ? cn : en);
    let text = cleanText(q.text);
    let input = parseQuestion(q.text);
    if (!input.links.length && (!input.error || input.query !== undefined && asksOnly(q.text)) && !input.names.length && q.context && q.text !== q.context) {
        const context = parseQuestion(q.context);
        const inherit = pairContext(q);
        if (context.links.length || context.names.length || context.error && !input.error || inherit) {
            input = context.query === undefined ? context : { ...context, query: context.query + '。' + text };
            text = inherit ? text + '。' + cleanText(q.context) : cleanText(q.context) + '。' + text;
        }
    }
    if (input.error)
        return fail(input.error);
    const { n, m } = counts(text);
    const supplied = !!input.social || input.links.length > 0 || noEdges.test(text) && input.names.length > 0 || /邻接矩阵|adjacency matrix/i.test(text) && input.names.length > 0 && text.includes('[');
    const explicitExample = exampleRequest.test(text);
    if (!supplied) {
        const ends = endpoints(text, input.names);
        if ((input.names.length || enoughInfo.test(text) || ends.start || ends.to || m !== undefined) && !explicitExample)
            return say('题里有具体顶点或条件，但还不能确定哪些点相连。请给出端点和方向。', 'I need the edge endpoints and directions to preserve these conditions.');
        if ((input.names.length && n && n !== input.names.length) || enoughInfo.test(text) && !input.names.length && !ends.start && !ends.to)
            return say('还不能保留全部题设，请把每条边分别写清。', 'Please specify each edge to keep all original conditions.');
        if (explicitExample && !input.names.length && (ends.start || ends.to)) {
            input.names = [...new Set([ends.start, ends.to].filter((v) => v !== undefined))];
        }
        // A shared neighbor gives a counterexample to transitivity. No
        // identifiers have been supplied here. Never replace a named roster.
        if (!input.names.length && !n && !m && sharedFriend(text) && !/[0-9A-Za-z]|单向|有向|无向边数|号|第/.test(text)) {
            const labels = ['甲', '乙', '丙'];
            const links = [0, 1].map(i => ({ a: labels[i], b: labels[i + 1], directed: false, at: i }));
            input = { names: labels, declared: labels, links, directed: false, social: true, query: '' };
        }
        else {
            const built = example(text, input, n ?? (explicitExample && input.names.length === 1 ? 4 : undefined), m);
            if (!built)
                return say('不能按这些限制构造合适的图。', 'Cannot build an example with these constraints.');
            input = built;
        }
    }
    const { names, links } = input;
    if (n !== undefined && names.length !== n || m !== undefined && links.length !== m)
        return say('题给的顶点或边数与读到的清单不一致，请核对孤立点和每条边。', 'The stated counts differ from the vertex or edge list. Check isolated vertices too.');
    if (input.directed === false && links.some(l => l.directed === true))
        return say('题里同时给了无向图和单向箭头，请明确边的方向。', 'A directed arrow conflicts with the undirected graph.');
    const dir = input.directed ?? (links.length > 0 && links.every(l => l.directed));
    const ids = new Set();
    const vertices = names.map(name => vertex(name, ids));
    const byName = new Map(names.map((name, i) => [name, vertices[i].id]));
    const edges = links.map((l) => ({ id: uniqueId(ids, 'e'), kind: 'edge', from: byName.get(l.a), to: byName.get(l.b),
        ...(l.directed !== undefined && l.directed !== dir ? { directed: l.directed } : {}), ...(l.weight === undefined ? {} : { weight: l.weight }) }));
    const unit = unitNames(text);
    if (unit.size > 1)
        return say('边权的单位不一致，请先换成同一单位。', 'Use one unit for all edge weights.');
    const weighted = links.some(l => l.weight !== undefined);
    if (weighted && links.some(l => l.weight === undefined) || links.length && !weighted && /(?:带权|权重|权值|边权|花费|weighted graph|has weight)/i.test(text))
        return say('有些边的权重没有给全，不能把空缺当成 1。', 'Missing weights cannot silently become 1.');
    const query = input.query ?? text;
    if (input.query !== undefined && badRouteEnds(query, names))
        return say('请用线路上标出的站名说明起点和终点。', 'Use the exact stop names for the start and goal.');
    const metric = routeCostIssue(query, weighted, [...unit][0], zh);
    if (metric)
        return fail(metric);
    const opt = makeWalk(uniqueId(ids, 'walk'), query, names, byName, weighted, dir, [...unit][0]);
    if (/回到|走一圈/.test(q.text) && opt?.start && opt.start === opt.to)
        return say('原地不动是 0 步，走出去再回到起点需要另外找回路。', 'A nonempty return trip is different from staying at the start.');
    if (!opt)
        return say('给出的起点或终点不在顶点清单里。', 'The start or destination is absent from this graph.');
    const scene = { type: 'chalk', domain: 'graph', id: q.id, parts: [...vertices, ...edges, opt], ...(!supplied ? { example: true } : {}) };
    const errors = checkGraph(scene);
    if (errors.length)
        return fail(errors.join(' '));
    // A single-frame fallback cannot leave a vertex isolated until later.
    const whole = !!scene.example && withoutNeighbourRule(q.text) !== q.text;
    if (whole) {
        const shape = neighbourShape(scene);
        if (!neighbourQuestion(q.text) || !shape || shape.groups.length !== 1 || shape.isolated.length)
            return say('不能按这些限制构造合适的图。', 'Cannot build an example with these constraints.');
        scene.title = exampleTitle(zh);
    }
    return introduce(scene, query, zh, input.social, whole);
}
//# sourceMappingURL=graph-lesson.js.map