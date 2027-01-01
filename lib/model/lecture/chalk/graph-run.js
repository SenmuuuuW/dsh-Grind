/** Single-source traces. Every state records the actual edge just tested and the frontier.
 * References: MIT 6.006 Fall 2011 lectures 13, 14 and recitation 15. */
import { finding } from './graph-property.js';
import { graphLabel, lineName, names, network } from './graph-data.js';
export const traversalPath = (frame, to) => {
    const path = [];
    for (let a = frame.parent[to]; a; a = frame.parent[a.from])
        path.unshift(a);
    return path;
};
/** Highlight a route only when it has actually been discovered. A relaxed
 * estimate may still shrink before the goal comes out of the priority queue. */
export function visibleRoute(g, f) {
    const to = g.target;
    if (to < 0 || g.algorithm === 'none')
        return;
    const final = f.order.includes(to);
    if (!final && !(g.algorithm === 'dijkstra' && f.parent[to]))
        return;
    const arcs = traversalPath(f, to);
    return { arcs, final, total: f.distance[to] };
}
export function pathText(g, f, zh) {
    if (g.target < 0 || !f.order.includes(g.target))
        return '';
    const text = names(g, [g.start, ...traversalPath(f, g.target).map(a => a.to)]);
    if (g.algorithm === 'dfs')
        return (zh ? 'DFS 树上路径 ' : 'DFS tree path ') + text;
    const unit = g.algorithm === 'dijkstra' ? (zh ? '权重和' : 'cost') : (zh ? '边数' : 'hops');
    return text + ' · ' + unit + ' ' + f.distance[g.target] + (g.algorithm === 'dijkstra' && g.unit ? ' ' + g.unit : '');
}
/** Lift finite decimal weights to one integer lattice. Ties such as 0.1 + 0.2 = 0.3
 * then keep the announced tie order, even if the floating point sums would differ. */
function weights(g) {
    const positions = g.edges.map(e => {
        const [s, exponent] = String(e.weight).split('e');
        return { id: e.id, n: BigInt(s.replace('.', '')), scale: (s.split('.')[1]?.length ?? 0) - Number(exponent ?? 0) };
    });
    const places = Math.max(0, ...positions.map(p => p.scale));
    const cost = new Map(positions.map(p => [p.id, p.n * 10n ** BigInt(places - p.scale)]));
    const display = (n) => {
        if (!places)
            return String(n);
        const digits = String(n).padStart(places + 1, '0');
        const decimals = digits.slice(-places).replace(/0+$/, '');
        return digits.slice(0, -places) + (decimals ? '.' + decimals : '');
    };
    return { cost, display };
}
/** An ordered, connected selection can be a second itinerary. It is
 * compared only after the target has been settled. Never re-label a
 * tentative path, or add unrelated selected edges into one route. */
export function comparedRoute(g, f, focus) {
    if (g.algorithm !== 'dijkstra' || !focus.length || !f.order.includes(g.target))
        return;
    const active = visibleRoute(g, f);
    if (!active || active.arcs.map(a => a.edge.id).join() === focus.join())
        return;
    const arcs = [], visited = new Set([g.start]);
    let node = g.start;
    for (const id of focus) {
        const link = g.rows[node].find(a => a.edge.id === id);
        if (!link || visited.has(link.to))
            return;
        arcs.push(link);
        node = link.to;
        visited.add(node);
    }
    if (node !== g.target)
        return;
    const { display, cost } = weights(g);
    const total = display(arcs.reduce((w, a) => w + cost.get(a.edge.id), 0n));
    return { arcs, total, final: false };
}
export function frames(g, zh) {
    const { start: s, algorithm: algo, vertices: v, rows } = g;
    const name = (i) => v[i].name;
    const order = [], front = [], seen = new Set();
    const parent = v.map(() => undefined);
    const dist = v.map(() => '∞');
    const all = [];
    const emit = (event, active, cn, en, arc) => {
        const previous = event === 'relax' && arc ? all.at(-1)?.distance[arc.to] : undefined;
        const changed = previous !== undefined && previous !== '∞' ? { previousCost: previous } : {};
        all.push({ ...changed, active, event, arc, order: [...order], front: [...front], parent: [...parent], distance: [...dist], caption: zh ? cn : en });
    };
    if (algo === 'none' || s < 0) {
        emit('ready', s, '', '');
        return all;
    }
    const route = (a) => name(a.from) + (a.edge.directed ? ' → ' : ' — ') + name(a.to);
    dist[s] = '0';
    if (algo === 'bfs') {
        front.push(s);
        seen.add(s);
        order.push(s);
        emit('ready', s, '先标记 ' + name(s) + '，把它放进队列。', 'Mark ' + name(s) + ' and enqueue it.');
        while (front.length) {
            const u = front.shift();
            emit('take', u, '从队首取出 ' + name(u) + '，检查相邻点。', 'Take ' + name(u) + ' from the front and check its neighbors.');
            for (const a of rows[u]) {
                const j = a.to;
                if (seen.has(j)) {
                    emit('skip', u, name(j) + ' 已标记，不再入队。', name(j) + ' is already marked. Do not enqueue it again.', a);
                    continue;
                }
                dist[j] = String(Number(dist[u]) + 1);
                parent[j] = a;
                front.push(j);
                order.push(j);
                seen.add(j);
                emit('visit', j, route(a) + '，标记 ' + name(j) + ' 并排在队尾。', route(a) + '. Mark ' + name(j) + ' and add it at the back.', a);
            }
        }
    }
    else if (algo === 'dfs') {
        function enter(i, arc) {
            order.push(i);
            front.push(i);
            seen.add(i);
            emit(arc ? 'visit' : 'ready', i, '进入 ' + name(i) + '，先沿未访问的分支往里走。', 'Enter ' + name(i) + ' and follow an unvisited branch first.', arc);
            for (const a of rows[i]) {
                const j = a.to;
                if (seen.has(j)) {
                    emit('skip', i, name(j) + ' 已访问，跳过这条边。', name(j) + ' was visited. Skip this edge.', a);
                    continue;
                }
                parent[j] = a;
                enter(j, a);
            }
            front.pop();
            const up = front.at(-1);
            if (up !== undefined)
                emit('leave', up, name(i) + ' 没有新邻居了，退回 ' + name(up) + '。', 'No new neighbor at ' + name(i) + '. Return to ' + name(up) + '.');
        }
        enter(s);
    }
    else {
        const { cost, display } = weights(g);
        const d = v.map(() => undefined);
        d[s] = 0n;
        front.push(s);
        emit('ready', s, '从 ' + name(s) + ' 出发，距离为 0。', 'Start with distance 0 at ' + name(s) + '.');
        while (front.length) {
            const i = front.shift();
            const here = d[i];
            order.push(i);
            seen.add(i);
            emit('take', i, '暂定距离最小的是 ' + name(i) + '，确定为 ' + dist[i] + '。', 'Settle ' + name(i) + ', the closest candidate at ' + dist[i] + '.');
            for (const a of rows[i]) {
                const j = a.to;
                const next = here + cost.get(a.edge.id);
                if (d[j] !== undefined && next >= d[j]) {
                    emit('skip', i, route(a) + ' 要 ' + display(next) + '，没有更近。', route(a) + ' costs ' + display(next) + ', no improvement.', a);
                    continue;
                }
                d[j] = next;
                dist[j] = display(next);
                parent[j] = a;
                if (!front.includes(j))
                    front.push(j);
                // With equal distances, keep the earlier discovered vertex.
                front.sort((p, q) => d[p] < d[q] ? -1 : d[p] > d[q] ? 1 : 0);
                emit('relax', i, name(j) + ' 的暂定距离改成 ' + dist[i] + ' + ' + a.edge.weight + ' = ' + dist[j] + '。', 'Update ' + name(j) + ' to ' + dist[i] + ' + ' + a.edge.weight + ' = ' + dist[j] + '.', a);
            }
        }
    }
    const missing = v.flatMap((x, i) => seen.has(i) ? [] : [x.name]);
    emit('done', g.target >= 0 && seen.has(g.target) ? g.target : -1, missing.length ? '从 ' + name(s) + ' 到不了 ' + missing.join('、') + '。' : '从 ' + name(s) + ' 能到达所有顶点。', missing.length ? 'Unreachable from ' + name(s) + ': ' + missing.join(', ') + '.' : 'Every vertex is reachable from ' + name(s) + '.');
    return all;
}
export function frameOf(scene, zh) {
    const g = network(scene), trace = frames(g, zh);
    return { g, trace, now: trace[scene.at ?? trace.length - 1] ?? trace.at(-1) };
}
export function study(scene, zh) {
    const { g, trace, now } = frameOf(scene, zh);
    const label = graphLabel(g, zh);
    const facts = [label, ...g.edges.map(e => lineName(g, e) + (g.weighted ? ' (' + e.weight + (g.unit ? ' ' + g.unit : '') + ')' : ''))];
    const lonely = g.vertices.filter((_, i) => !g.edges.some(e => e.u === i || e.v === i)).map(v => v.name);
    if (lonely.length)
        facts.push((zh ? '孤立点 ' : 'Isolated ') + lonely.join(', '));
    if (g.algorithm === 'none') {
        const info = finding(g, zh);
        if (info) {
            facts.push(info.caption);
            if (info.badge)
                facts.push(info.badge.map((v, i) => g.vertices[i].name + ' · ' + v).join(', '));
        }
        if (info?.degrees)
            facts.push(info.degrees.map(({ into, out }, i) => g.vertices[i].name + (zh ? ' 入度 ' : ' in ') + into + (zh ? ' 出度 ' : ' out ') + out).join(', '));
        return { facts, end: 0, caption: info?.caption };
    }
    const targetPath = pathText(g, now, zh);
    if (now.order.length)
        facts.push(g.algorithm.toUpperCase() + (zh ? ' 顺序 ' : ' order ') + names(g, now.order, zh ? '、' : ', '));
    if (now.front.length)
        facts.push((g.algorithm === 'dfs' ? (zh ? '栈 ' : 'Stack ') : g.algorithm === 'bfs' ? (zh ? '队列 ' : 'Queue ') : (zh ? '候选 ' : 'Candidates ')) + names(g, now.front, ', '));
    if (targetPath)
        facts.push(targetPath);
    const alternative = comparedRoute(g, now, scene.focus ?? []);
    if (alternative)
        facts.push((zh ? '对照路线 ' : 'Comparison route ') + names(g, [g.start, ...alternative.arcs.map(a => a.to)]) + ' · ' + alternative.total + (g.unit ? ' ' + g.unit : ''));
    const path = visibleRoute(g, now);
    if (path && !path.final)
        facts.push((zh ? '暂定路线 ' : 'Tentative route ') + names(g, [g.start, ...path.arcs.map(a => a.to)]) + ' · ' + path.total + (g.unit ? ' ' + g.unit : ''));
    if (g.algorithm === 'dijkstra' || g.algorithm === 'bfs') {
        const prefix = g.algorithm === 'bfs' ? (zh ? '最少边数 ' : 'Hops ') : (zh ? '已确定的距离 ' : 'Settled distances ');
        if (now.order.length)
            facts.push(prefix + now.order.map(v => g.vertices[v].name + ' ' + now.distance[v]).join(', '));
    }
    const second = trace.at(-1).order[1];
    const next = g.algorithm === 'dijkstra' ? (zh ? '第 2 个确定距离的点' : 'Second vertex settled') : (zh ? '第 2 个访问的点' : 'Second vertex visited');
    return { facts, end: trace.length - 1, caption: now.caption,
        prediction: second === undefined ? undefined : { value: second, label: next, choices: g.vertices.map(v => v.name) } };
}
//# sourceMappingURL=graph-run.js.map