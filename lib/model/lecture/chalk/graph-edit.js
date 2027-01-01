import { checkGraph, isVertex, nameOf, network, uniqueId } from './graph-data.js';
import { cleanText } from './graph-read.js';
import { direction, endpoints, parseQuestion, task, wantsBfs, wantsDfs } from './graph-ask.js';
import { explainTrace, fail, unitNames, vertex } from './graph-lesson.js';
import { journey, protectedSpeech } from './graph-journey.js';
import { badRouteEnds, reachQuestion, routeCostIssue, routeQuery } from './graph-routes.js';
import { propertyOf } from './graph-property.js';
const add = /增加|添加|补上|加(?:一条|一条新|入|上|一个|个|边|顶点|节点|连)?|补一条|新增|多一条|再连|添|新建|add\b|insert\b|create\b|include\b/i;
const drop = /移除|删(?:去|除|掉)?|去掉|移走|断开|拿掉|取消|去除|remove\b|delete\b|drop\b|disconnect\b/i;
const reverse = /反向|反转|反过来|调转|翻转|翻个方向|颠倒|倒过来|reverse\b|flip\b/i;
const change = /改(?:为|成|到|一下|掉)?|换(?:为|成)?|调(?:到|为|成)|变(?:为|成|到)|change\b|replace\b|update\b|set\b|make\b/i;
const cost = /权重|权值|代价|距离|边权|的权|weight|cost/i;
const price = /[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/g;
const explicitNode = /(?:顶点|节点|结点|孤立点|孤立顶点|vertex|node)\s*(?:"([^"]+)"|([A-Za-z_\d\u0370-\u03FF]+|[甲乙丙丁戊己庚辛壬癸]))/i;
export function substitute(scene) {
    const parts = scene.parts.map(item => {
        const p = { ...item };
        if (typeof p.weight === 'string' && p.weight.startsWith('$')) {
            const key = p.weight.slice(1);
            const knob = scene.vars?.find(v => v.name === key);
            if (knob)
                p.weight = knob.value;
        }
        return p;
    });
    return { ...scene, parts };
}
function operation(head, tail, weight) {
    const ops = [[drop, 'drop'], [add, 'add'], [reverse, 'reverse'], [change, 'change']];
    const before = head.split(/[,;。！？]/).at(-1) ?? '';
    const after = tail.split(/[,;。！？]/)[0] ?? '';
    if (add.test(after) && !/附加|加权/.test(after))
        return 'add';
    if (reverse.test(after))
        return 'reverse';
    if (drop.test(after))
        return 'drop';
    if (change.test(after) && cost.test(before + after))
        return 'weight';
    if (change.test(after) && weight !== undefined)
        return 'weight';
    for (const [re, kind] of ops)
        if (re.test(before))
            return kind === 'change' && cost.test(before + after) ? 'weight' : kind;
    if (cost.test(before + after) && weight !== undefined)
        return 'weight';
    return 'look';
}
function updates(previous, next, focus, compare) {
    const add = [], set = [], drop = previous.parts.filter(p => !next.parts.some(n => p.id === n.id)).map(p => p.id);
    for (const p of next.parts) {
        const prior = previous.parts.find(old => old.id === p.id);
        if (!prior)
            add.push(p);
        else {
            const diff = { id: p.id };
            for (const [k, v] of Object.entries(p))
                if (v !== prior[k])
                    diff[k] = v;
            if (Object.keys(diff).length > 1)
                set.push(diff);
        }
    }
    return { type: 'revise', target: previous.id, at: 0, focus, ...(add.length ? { add } : {}), ...(drop.length ? { drop } : {}),
        ...(set.length ? { set } : {}), ...(compare ? { compare: true } : {}), ...(next.vars !== previous.vars ? { vars: next.vars } : {}) };
}
function matching(g, link) {
    return g.edges.filter(e => {
        const a = g.vertices[e.u].name, b = g.vertices[e.v].name;
        return a === link.a && b === link.b || !e.directed && a === link.b && b === link.a;
    });
}
/** Resolve an edit of a named pair before looking for a traversal start. "From
 * the park add an edge to the library" must change topology, not the BFS root. */
function namedRoute(line, graph) {
    const labels = graph.vertices.map(v => v.name).filter(n => n && !/["\n]/.test(n)).sort((a, b) => b.length - a.length);
    const clauses = line.split(/([,，。；;！？\n])/u);
    return clauses.map(clause => {
        const prefix = clause.match(/^\s*(?:请|那|假如|如果|再|现在|然后|能否|能不能|那就)*从\s*/u)?.[0];
        if (!prefix)
            return clause;
        const rest = clause.slice(prefix.length);
        for (const from of labels) {
            if (!rest.startsWith(from))
                continue;
            const verb = /^\s*(?:再|向|往|先|新|额外|直接|想|多)*(加|连|画|添|接|补|新增|增加|添加|删除|删去|删掉|去掉|移除|断开)\s*(?:上|入|出)?(?:一条|条|一个)?(?:新的?)?(有向|无向|单向|双向)?(?:边|弧|连线|连接|路)?(?:指向|通往|通向|连接到|连到|至|到)\s*/u.exec(rest.slice(from.length));
            if (!verb)
                continue;
            const tail = rest.slice(from.length + verb[0].length);
            const endpoint = labels.find(s => tail.startsWith(s) && /^(?:[，,。；;?!？！\s、]|之后|以后|的|再|会|有|权|时|呢|后|$)/u.test(tail.slice(s.length)));
            const explicit = tail.trim().replace(/(?:(?:之)?后|会怎样|会如何|呢|呀)[?？]?$/, '');
            const to = endpoint ?? (!drop.test(verb[1]) && /^[\p{L}\d_]{1,12}$/u.test(explicit) &&
                !/怎么|什么|哪个|哪儿|那里|这里|会|这个|原来|起点|终点|别的|怎样|那边|如果|然后|路径|矩阵|再|有几/.test(explicit) ? explicit : undefined);
            if (!to)
                continue;
            const mode = drop.test(verb[1]) ? '删边' : '加边';
            const symbol = verb[2] ? /无向|双向/.test(verb[2]) ? '↔' : '→' : graph.directed ? '→' : '-';
            return prefix.replace(/从\s*$/, '') + mode + ' "' + from + '"' + symbol + '"' + to + '"' + tail.slice(to.length);
        }
        return clause;
    }).join('');
}
export function edited(q, previous) {
    const zh = q.zh;
    // Keep edit verbs attached to their operands. A relationship "between X and Y"
    // is an instruction to edit a pair here, not a declaration of two new vertices.
    const before = network(substitute(previous));
    if (protectedSpeech(q.text))
        return;
    const direct = journey(q.text, before, previous.focus ?? [], zh);
    if (typeof direct === 'string')
        return direct;
    if (direct && !direct.actions.length && !direct.query)
        return;
    const natural = namedRoute(q.text, before)
        .replace(/(?:邻接)?矩阵\s*(?:→|->)\s*(?:邻接)?表/u, '换成邻接表')
        .replace(/(?:邻接)?表\s*(?:→|->)\s*(?:邻接)?矩阵/u, '换成邻接矩阵')
        .replace(/([A-Za-z0-9_甲乙丙丁戊己庚辛壬癸]+)\s*(?:和|与|跟|同)\s*([A-Za-z0-9_甲乙丙丁戊己庚辛壬癸]+)\s*(?:之间)?\s*(?:的|那条|这条|的一条|的那条)?\s*(?:边|连线|连接|连边|相连|连起来|连上|加一条边)/gu, (s, a, b, i, raw) => (/(?:连起来|连上|加一条边|连接|相连)/.test(s) && !drop.test(raw.slice(0, i)) ? '加边 ' : '') + a + '-' + b)
        .replace(/(?:between\s+)([a-zA-Z0-9_]+)\s+and\s+([a-zA-Z0-9_]+)/gi, '$1-$2')
        .replace(/\bconnect\s+([a-zA-Z0-9_]+)\s+(?:to|and|with)\s+([a-zA-Z0-9_]+)/gi, 'add $1-$2')
        .replace(/([A-Za-z0-9_甲乙丙丁戊己庚辛壬癸]+)\s*到\s*([A-Za-z0-9_甲乙丙丁戊己庚辛壬癸]+)(?=\s*(?:的)?(?:方向|反向|反过来|翻|反转|改|去掉|删))/gu, '$1-$2');
    const text = cleanText(natural);
    const parsed = parseQuestion(text, before);
    const parts = previous.parts.map(p => ({ ...p }));
    const next = { ...previous, parts, at: 0 };
    const ids = new Set(parts.map(p => p.id));
    const look = (n) => parts.find(p => isVertex(p) && nameOf(p) === n);
    const present = (n) => {
        const existing = look(n);
        if (existing)
            return existing.id;
        const created = vertex(n, ids);
        parts.splice(parts.findLastIndex(isVertex) + 1, 0, created);
        return created.id;
    };
    const focus = [];
    const changes = [];
    const why = (cn, en) => zh ? cn : en;
    const setWeight = (part, value) => {
        if (typeof part.weight === 'string' && part.weight.startsWith('$')) {
            const key = part.weight.slice(1), binding = next.vars?.find(v => v.name === key);
            if (!binding || value < binding.min || value > binding.max)
                return why('新数值超过原来的共享变量范围。', 'The new weight is outside the bound variable range.');
            if (value !== binding.value)
                next.vars = next.vars.map(v => v === binding ? { ...v, value } : v);
        }
        else
            part.weight = value;
    };
    const prices = unitNames(text);
    if (prices.size > 1 || prices.size && before.unit && ![...prices].includes(before.unit))
        return why('新旧边权单位不同，请先换成原单位。', 'Convert the new weight to the original unit first.');
    const dir = direct ? undefined : direction(text);
    const links = direct ? direct.actions.map(a => a.link) : parsed.links;
    if (parsed.error)
        return parsed.error;
    const opAt = (j) => {
        const l = links[j];
        const head = text.slice(j ? links[j - 1].at : 0, l.at);
        const tail = text.slice(l.at, links[j + 1]?.at);
        return operation(head, tail, l.weight);
    };
    const replacement = links.length === 2 && change.test(text) && !cost.test(text) &&
        /改成|改为|换成|替换成|换为|\bto\b|\bwith\b/i.test(text.slice(links[0].at, links[1].at));
    let last = 'look';
    for (let j = 0; j < links.length; j++) {
        const link = links[j];
        const command = direct?.actions[j];
        let mode = command ? (command.kind === 'direction' || command.kind === 'replace' ? 'change' : command.kind) : opAt(j);
        if (mode === 'look' && j > 0 && /^(?:add|drop)$/.test(last) && !change.test(text.slice(links[j - 1].at, link.at)))
            mode = last;
        last = mode;
        const g = network(substitute(next));
        let matches = matching(g, link);
        if (mode === 'drop' && link.weight !== undefined)
            matches = matches.filter(e => e.weight === link.weight);
        const pair = link.a + ((matches[0]?.directed ?? link.directed ?? before.directed) ? ' → ' : ' — ') + link.b;
        if (mode === 'add') {
            if (matches.length && !/平行|再加一条|重边|parallel|another/i.test(text))
                return why('已有 ' + pair + '，新增平行边需要明确说明。', pair + ' already exists. Specify a parallel edge explicitly.');
            const fromEdge = command?.copy ? previous.parts.find(p => p.id === command.copy) : undefined;
            const weight = fromEdge?.weight ?? link.weight;
            if (before.weighted && weight === undefined)
                return why('请给出 ' + pair + ' 的权重。', 'Give the weight of ' + pair + '.');
            const id = uniqueId(ids, 'e');
            const p = { kind: 'edge', id, from: present(link.a), to: present(link.b) };
            if (weight !== undefined)
                p.weight = weight;
            if (link.directed !== undefined && link.directed !== before.directed)
                p.directed = link.directed;
            parts.push(p);
            focus.push(id);
            changes.push(why('接上 ', 'Add ') + pair + (weight !== undefined ? ' (' + (before.edges.find(v => v.id === command?.copy)?.weight ?? weight) + (before.unit || [...prices][0] || '') + ')' : ''));
            continue;
        }
        if (matches.length !== 1)
            return matches.length ? why(pair + ' 有多条边，请指出是哪一条。', 'Identify which parallel edge ' + pair + ' to change.') :
                why('原图中没有 ' + pair + '，请确认端点和方向。', 'No ' + pair + ' in this graph. Check endpoints and direction.');
        const e = matches[0], p = parts.find(x => x.id === e.id);
        if (mode === 'drop') {
            parts.splice(parts.indexOf(p), 1);
            focus.push(String(p.from), String(p.to));
            changes.push(why('删去 ', 'Remove ') + pair);
            continue;
        }
        focus.push(e.id);
        if (command?.dest || !direct && replacement && j === 0) {
            const dest = command?.dest ?? links[1];
            const duplicate = g.edges.some(other => {
                if (other.id === e.id)
                    return false;
                const a = g.vertices[other.u].name, b = g.vertices[other.v].name;
                return a === dest.a && b === dest.b || (!other.directed || !(dest.directed ?? e.directed)) && a === dest.b && b === dest.a;
            });
            if (duplicate && !/平行|重边|parallel/i.test(text))
                return why('改接后会多出一条平行边，请先确认。', 'Rewiring would create a parallel edge. Please confirm.');
            p.from = present(dest.a);
            p.to = present(dest.b);
            if (dest.directed !== undefined)
                p.directed = dest.directed;
            if (dest.weight !== undefined) {
                const problem = setWeight(p, dest.weight);
                if (problem)
                    return problem;
            }
            const target = dest.a + (p.directed ?? before.directed ? ' → ' : ' — ') + dest.b;
            const kept = e.weighted && (dest.weight === undefined || dest.weight === e.weight);
            const costText = kept ? why('，仍是 ', ', still ') + e.weight + (g.unit ? ' ' + g.unit : '') :
                dest.weight === undefined ? '' : ' (' + dest.weight + (g.unit || [...prices][0] || '') + ')';
            changes.push(why('把 ', 'Rewire ') + pair + why(' 改接为 ', ' to ') + target + costText);
            break;
        }
        if (command?.kind === 'direction') {
            p.from = look(link.a).id;
            p.to = look(link.b).id;
            p.directed = link.directed;
            changes.push(pair + (link.directed ? why(' 改为单向', ' becomes one-way') : why(' 改为双向', ' works both ways')));
            if (link.weight === undefined)
                continue;
            mode = 'weight';
        }
        if (mode === 'reverse') {
            if (!e.directed)
                return why('无向边本来就能双向通过。', 'An undirected edge already works both ways.');
            [p.from, p.to] = [p.to, p.from];
            changes.push(why('把 ', 'Reverse ') + pair + why(' 反过来', ''));
        }
        else if (mode === 'weight' || mode === 'change' && (link.weight !== undefined || cost.test(text))) {
            const after = text.slice(link.at, links[j + 1]?.at);
            const lastNumber = after.match(price)?.at(-1);
            const explicit = /改(?:成|为)|调到|换成|变成|\bto\b/i.test(after);
            const value = !direct && explicit && lastNumber !== undefined ? Number(lastNumber) : link.weight;
            if (value === undefined || !Number.isFinite(value))
                return why('需要新的边权数值。', 'Give the new numeric weight.');
            const problem = setWeight(p, value);
            if (problem)
                return problem;
            changes.push(why('把 ', 'Set ') + pair + why(' 的权重改成 ', ' to ') + value + (before.unit || [...prices][0] || ''));
        }
        else if (mode === 'change' && dir !== undefined) {
            p.directed = dir;
            changes.push(pair + (dir ? why(' 改为单向', ' becomes directed') : why(' 改为双向', ' becomes undirected')));
        }
        else if (link.weight !== undefined && e.weight !== link.weight)
            return why('这条边原来的权重不同，请确认是否要修改。', 'This differs from the current weight. Confirm a weight change.');
        else if (mode === 'look' && direct)
            changes.push(pair + (e.weighted ? ' · ' + e.weight + before.unit : ''));
        else if (mode === 'change')
            return why('请说明要改哪一个端点或权重。', 'Specify the new endpoint or weight.');
    }
    if (direct?.actions.length && direct.actions.every(a => a.kind === 'look'))
        return { next: previous, focus, label: changes.join(zh ? '，' : ', '), inspect: true };
    const node = text.match(explicitNode);
    if (!links.length && node) {
        const n = (node[1] ?? node[2]);
        const old = look(n);
        if (drop.test(text)) {
            if (!old)
                return why('原图中没有顶点 ', 'No such vertex: ') + n;
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i];
                if (p === old || p.kind === 'edge' && (p.from === old.id || p.to === old.id))
                    parts.splice(i, 1);
            }
            changes.push(why('删去 ' + n + ' 和与它相接的边', 'Remove ' + n + ' and its incident edges'));
        }
        else if (add.test(text)) {
            if (old)
                return why('这个顶点已经存在。', 'That vertex already exists.');
            focus.push(present(n));
            changes.push(why('加入顶点 ', 'Add vertex ') + n);
        }
        else if (old)
            focus.push(old.id);
    }
    if (!direct && !links.length && !node && (add.test(text) || drop.test(text) || reverse.test(text)) && (/(?:增加?|加|去掉|删[掉除去]?|移除|断开|添加|补)(?:一条)?(?:有向|无向)?边/.test(text) || !/遍历|算法|起点|矩阵|邻接表/.test(text)))
        return why('请指出要改的点或边的两个端点。', 'Give a vertex or both endpoints for the edit.');
    let walk = parts.find(p => p.kind === 'walk');
    if (!walk) {
        walk = { kind: 'walk', id: uniqueId(ids, 'walk') };
        parts.push(walk);
    }
    const names = parts.filter(isVertex).map(nameOf);
    const routeText = direct?.query ?? (links.length ? text.replace(/(?:从|\bfrom\s+)\s*[\p{L}\d_]{1,32}\s*(?:到|[→↔-]|\bto\b)\s*[\p{L}\d_]{1,32}(?!\s*的?最短)/giu, '') : routeQuery(text));
    if (badRouteEnds(routeText, names, true))
        return why('请沿用图上的完整站名。', 'Use the exact stop names shown on this network.');
    const weighted = parts.some(p => p.kind === 'edge' && p.weight !== undefined);
    const metric = routeCostIssue(routeText, weighted, before.unit || [...prices][0], zh);
    if (metric)
        return metric;
    const taskInfo = task(routeText, names, weighted, before);
    const { view, order, start, to } = taskInfo;
    if (/回到|回到原点|回到起点|走一圈/.test(q.text) && (start === to || /自己|原地|起点|原点|自身/.test(q.text)))
        return why('原地不动是 0 步。要问走出去再回来，得找一条至少含 1 条边的回路。', 'Staying put takes zero edges. A return trip requires a nonempty cycle.');
    if (reachQuestion(routeText) && !to && !/哪里|哪些|所有|每个|其他|各站|各个/.test(routeText))
        return why('请指出要从哪一站到哪一站。', 'Specify the origin and destination for this reachability question.');
    const property = propertyOf(text);
    const algorithm = property && !/BFS|DFS|Dijkstra|遍历/i.test(text) ? 'none' : taskInfo.algorithm;
    if (property) {
        walk.property = property;
        changes.push(why('沿用这张图重新核对', 'Recheck the same graph'));
    }
    if (prices.size && !before.unit)
        walk.unit = [...prices][0];
    if (dir !== undefined && !links.length) {
        walk.directed = dir;
        for (const p of parts)
            if (p.kind === 'edge' && p.directed !== undefined)
                p.directed = dir;
        changes.push(dir ? why('改为有向图', 'Orient each edge as listed') : why('改为无向图', 'Use undirected edges'));
    }
    for (const [prop, n] of [['start', start], ['to', to]]) {
        if (n === undefined)
            continue;
        const v = look(n);
        if (!v)
            return why('顶点 ' + n + ' 不在图里，请明确新的起点和终点。', 'Vertex ' + n + ' is absent. Check the requested start and goal.');
        walk[prop] = v.id;
    }
    walk.algorithm = algorithm;
    walk.order = order;
    walk.view = view;
    const requested = endpoints(routeText, names);
    if (requested.to && requested.to !== before.vertices[before.target]?.name)
        changes.push(why('终点换到 ' + requested.to, 'End at ' + requested.to));
    if (requested.start)
        changes.push(why('从 ' + requested.start + ' 出发', 'Start at ' + requested.start));
    if (algorithm !== before.algorithm && algorithm !== 'none')
        changes.push(why('改用 ', 'Use ') + algorithm.toUpperCase());
    if (!changes.length && !focus.length && order === before.order && view === before.view && !reachQuestion(routeText) && !/BFS|DFS|dijkstra|遍历|访问|[广宽深]搜|邻接|矩阵|先后|顺序|出度|入度|起点|边数|路径|最短|reachable|neighbor|adjacency|path/i.test(text))
        return;
    if (!focus.length && walk.start)
        focus.push(String(walk.start));
    const errors = checkGraph(substitute(next));
    if (errors.length)
        return errors.join(' ');
    if (!links.length && !node && dir === undefined && !property && algorithm === before.algorithm && order === before.order &&
        start === before.vertices[before.start]?.name && to === before.vertices[before.target]?.name && view !== before.view) {
        const title = view === 'list' ? why('邻接表', 'adjacency list') : view === 'matrix' ? why('邻接矩阵', 'adjacency matrix') :
            view === 'both' ? why('邻接矩阵和邻接表', 'both adjacency views') : why('图', 'graph');
        return { next, focus: previous.focus ?? [], inspect: true, label: why('保留这一步的点和边，换成 ' + title, 'Keep this step and show the ' + title) };
    }
    const label = changes.length ? changes.join(zh ? '，' : ', ') : why('沿用这张图，接着看相邻的点', 'Keep this graph and inspect its neighbors');
    return { next, focus: [...new Set(focus)].filter(id => parts.some(p => p.id === id)), label };
}
export function changePlan(q, previous) {
    const result = edited(q, previous);
    if (typeof result === 'string')
        return fail(result);
    if (!result)
        return;
    const { next, focus, label } = result;
    const action = updates(previous, next, focus, /比较|对比|区别|compare/i.test(q.text));
    if (result.inspect)
        action.at = previous.at;
    const draft = { say: label + (q.zh ? '。' : '.'), do: action };
    const steps = [draft];
    if (!result.inspect)
        explainTrace(substitute(next), q.zh, steps, wantsBfs.test(q.text) && wantsDfs.test(q.text));
    return { steps };
}
//# sourceMappingURL=graph-edit.js.map