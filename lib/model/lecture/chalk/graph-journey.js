import { withoutVisitOrder } from './graph-read.js';
import { costTail, orientation, routeText, routeUnit, segment, stopName } from './graph-stops.js';
import { goTo, reachQuestion, routeQuery, timedGoal } from './graph-routes.js';
const correction = /(?:说|画|写|讲|接|标|记|指|走|连)(?:的?方向)?(?:弄|搞)?反[了啦]|方向(?:弄|搞)?反[了啦]|按反方向画了/u;
const flip = /反过来|翻过来|反转|反向|改向|方向反了|倒过来|翻转|颠倒|调转|对调|换个方向|反着走|反着连|反过来走|reverse\b|flip\b/i;
const add = /加(?:入|上|边|一条|个|条|连)|再加|增加|添加|新增|插入|插一条|再插|补(?:上|一条|条|回)|多(?:一条|连)|新开|新建|开通|增设|增开|再连|新连|接上|连起来|连上|add\b|insert\b|create\b/i;
const drop = /删|去掉|移除|切断|断开|拿掉|取消|停运|撤(?:销|掉)|封闭|去除|移走|remove\b|delete\b|drop\b|disconnect\b/i;
const change = /改(?:接|成|为|到|走|一下)|换成|换为|换到|改由|调到|调成|调整为|变(?:为|成|到)|换方向|替换|重接|change\b|replace\b|update\b|set\b/i;
const keep = /同上|原样|照着原|保留原|不变|不改(?:了|$|,)|不动|照旧|还是\s*\d|同样|一样|相同|原值|沿用|照搬|保持|照原|和原来|还是原|仍[为是用按]|仍然|原来(?:的)?(?:权|耗时|时间)|same (?:weight|cost)|keep (?:its|the)/i;
const relation = /(?:到|至|去|往|直达|通往|开往|→|←|↔|连到|连向|接到|指向|和|与|跟|-|之间|这(?:一)?(?:条|段)|那条|\bto\b|\band\b)/iu;
const ambiguous = /(?:是不是|有没有|是否|难道|可能|会不会|假设).{0,16}(?:反[了啦]|方向错)|(?:画|走|说|写|接|连|指|记)反了(?:吗|么|没)|我(?:刚才|好像)?(?:走|记)反了|没有(?:走|说|画)反|并非(?:走|画)反|走反了吗|^(?:别|不要|请勿|请别|如果不|假如不|不想|假设不|不需要)|不(?:要|能|必|会|打算|允许|想|用|可以|应该|去)(?:再)?(?:加|增|补|删|改|颠倒|反|转|断|去|取消)|没(?:有)?(?:删|去|改|加)|加起来|加在一起|加在一块|相加|加法|加和|累加|合计|求和|加权(?:图|和)|为什么(?:要|可以|不能)|假设已经|原来有|怎么(?:删|加|改)|能否反向|能不能反向|反向(?:也)?能|反着走吗|可以反过来吗|do not |don't |sum of|add up|why |how to /iu;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const symbol = (s) => s.includes('↔') ? false : /[→←]/.test(s) ? true : undefined;
const operator = /(?:能否|是否|可以|能|可|都能|可直接|直接)?(?:直达|连接到|连到|通往|开往|到达|到|去往|去|至|接到|连向|指向|和|与|跟|往|→|↔|←|-|\bto\b|\band\b)/iu;
export const modifying = (s) => add.test(s) || drop.test(s) || change.test(s) || flip.test(s) || correction.test(s);
const deniedEdit = new RegExp(String.raw `(?:不(?:需要|要|用|必|能|会|应|应该)?|别|未|没(?:有)?)\s*再?(?:[把将]([^,;。!?！？\n]{1,42}?))?(?:${drop.source}|${flip.source}|${add.source})`, 'iu');
// Protect “不要改这条线路”, but “把线路换成…，不要改变耗时”
// explicitly asks us to change the endpoints, preserving the cost.
const keepTime = /(?:不要|不用|别|不)(?:再)?(?:改动?|改变|变动|调整|更改)(?:原先|原来|之前|原有|原)?的?(?:耗时|用时|时长|边权|权重|时间)(?=$|[，,。;；!?！？\s)）])/gu;
export const protectedSpeech = (s) => ambiguous.test(s.replace(keepTime, '照旧')) || /加上/.test(s) && /时间|费用|分[钟]|小时|路程|权重|距离|代价/.test(s) &&
    !/(?:边|连接|直达|线路|条|班车|公交)/.test(s);
const named = (n) => '"?' + escape(n) + '"?';
/** References must identify whole names, including A vs A站 and T1 vs T10. */
function findPairs(g, s) {
    const choices = g.vertices.map(v => v.name).sort((a, b) => b.length - a.length).map(named).join('|');
    const regex = new RegExp('(' + choices + ')\\s*(' + operator.source + ')\\s*(' + choices + ')', 'gu');
    const pairs = [];
    for (const m of s.matchAll(regex)) {
        const head = s.slice(0, m.index).trim(), tail = s.slice(m.index + m[0].length);
        if (head && !/(?:[^\p{L}\d_]|从|由|去掉|撤销|断开|移除|取消|停运|停掉|删|删掉|删除|删去|增加|添加|加入|加上|新增|再加|连上|连|开通|新开|接上|一条|条|边|路|线|把|将|为|到|改接|改成|换成|反向|方向|反转|反过来|颠倒|翻转|单向|有向|双向|无向|连线|直达|连接|线路|公交|通道|通路|原来|原先|原本|原来的|原先的|原本的|沿用|保留|照着|和|与|看|刚才|之前|说|讲|画|写|应该|实际|方向是|是|顶点|节点|站点|车站|看一下|这条|关注|留意|在|走|求|比较|如果|假如|这次|再|[a-zA-Z]+\s)$/u.test(s.slice(0, m.index)))
            continue;
        if (!/^(?:[^\p{L}\d_]|$|这|那|的|之间|两地|两站|两个地方|间|双向|单向|走反|说反|接反|画反|连|相|先|也|开通|新开|改|换|替|从(?=\s*[\d.])|由(?=\s*[\d.])|通道|通路|变|调|重|反|再|方向|倒|颠|翻|权|耗|花|要|需|依|仍|取|用|保|边|线路|直达|时间|路|删|移除|撤|断|去掉|取消|停|保持|不变|加|一[条样]|与|还是|只|能|和|[0-9.]+\s*(?:分钟|公里|元|秒|小时))/u.test(tail))
            continue;
        const a = m[1].replaceAll('"', ''), b = m[3].replaceAll('"', ''), op = m[2];
        const unordered = /和|与|跟|\band\b/i.test(op);
        const existing = unordered ? g.edges.filter(e => {
            const u = g.vertices[e.u].name, v = g.vertices[e.v].name;
            return u === a && v === b || u === b && v === a;
        }) : [];
        const reversed = op === '←' || existing.length === 1 && g.vertices[existing[0].u].name === b;
        pairs.push({ a: reversed ? b : a, b: reversed ? a : b, at: m.index, directed: symbol(op) });
    }
    return pairs;
}
function newPair(s, g) {
    const plain = s.replace(/^(?:(?:如果|请|那|现在|接下来|然后|把|将|给|再|多|加上|加入|加|插入|插|补上|补|新增|增加|添加|开通|增设|新开|增开|另开|新建|连上|接上|设|一条|条|新的|公交|直达线|直达|线路|通道|通路|边|弧|改接为|改为|改成|换成|从|的)\s*)+/u, '')
        .replace(/(?:(?:这条|那条|的)(?:直达|连接|班车|公交)?(?:边|弧|线|路|车|线路|通道|连线|路线)|线路|连线|直达车|路线|通道|通路|直达|边|弧)(?=\s*(?:$|权重|时间|耗时|需|\d))/u, '')
        .replace(/(?:再|额外|新|多)*(?:增加|添加|新增|加|连|接|画|补|开通|开)(?:上|入|出)?(?:一条|条)?(?:有向|单向|双向|无向)?(?:边|线|路|弧)?(?=指向|连到|到|通往|至)/u, '');
    const leg = segment(goTo(plain), undefined, g.directed, 0);
    if (leg?.links.length !== 1)
        return;
    const link = leg.links[0];
    link.directed = orientation(s) ?? symbol(s) ?? (/直达|通往|连向|指向|开往/.test(s) ? true : undefined);
    return link;
}
// A change with two end pairs is scoped to the two sides of the verb.
// In particular, a typo in the old stop must not select the new pair as
// the edge to edit. Re-read the right side independently if it adds stops.
const rewire = /(?:替换成|替换为|改接成|改接为|改接到|改接至|重接为|换成|换为|换到|改成|改为|改由|改到)\s*/u;
const travelVerb = /到|直达|通往|去(?!掉)|至|指向|连向|[→↔←]/u;
function reroute(command, pairs, g) {
    const verb = rewire.exec(command);
    if (!verb)
        return;
    const left = command.slice(0, verb.index), right = command.slice(verb.index + verb[0].length);
    const [text = '', ...details] = right.split(/[,;。]/u);
    if (!travelVerb.test(left) || !travelVerb.test(text))
        return;
    if (!pairs[0] || pairs[0].at >= left.length || pairs[1] && pairs[1].at < left.length)
        return false;
    if (/或者|可能|之一|还是从|也许|不确定|大概|假若|也可以|另加|以及|、/.test(text))
        return false;
    const body = text.trim().replace(/\s*\([^()]*?(?:不变|照旧|保持原样|不改)\)$/u, '');
    const exact = findPairs(g, body);
    if (exact.length > 1)
        return false;
    const dest = exact[0] ?? newPair(body, g);
    if (!dest)
        return false;
    const stated = body.slice(dest.at).match(new RegExp(String.raw `(?:耗时|要|需要|需|用时|时间|[ :(])?\s*([+\-]?\d+(?:\.\d+)?)\s*${routeUnit}\s*\)?$`, 'iu'));
    const weight = requestedWeight(details.join(',')) ?? (stated ? Number(stated[1]) : dest.weight);
    return { dest, weight, left };
}
const numeral = new RegExp(String.raw `(?:^(?:\s*)|改为|调整为|改成|换成|调为|调到|变为|变成|改到|设为|设成|(?:票价|权重|边权|代价|耗时|用时|时间|距离|路程|费用|只要|需要|花费|权|需|要|用|花|为|是|[:=])\s*(?:为|是|[:=])?|[,(]\s*|\bto\s+|\bweight\s+)\s*([+\-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:${routeUnit})?(?=$|[,.，。;；？?!)\s]|的|这|保|其|后|再|不)`, 'iu');
function requestedWeight(s) {
    const match = s.match(numeral);
    if (match)
        return Number(match[1]);
    const cost = costTail(s);
    return cost.values.length === 1 ? cost.values[0] : undefined;
}
export function journey(raw, g, focus, zh) {
    const s = routeText(withoutVisitOrder(raw)).replace(keepTime, '照旧').replace(/[。?!！？]+$/u, '').trim()
        .replace(/、(?=[^,;。]{1,30}(?:两地|两站|之间))/gu, '和')
        .replace(/之后(?=还|仍|能否|是否)|后(?=还|仍|能否|是否)/gu, ',');
    // “A→C 不删” points at the existing edge. A mixed or unclear
    // instruction must not accidentally execute the negated verb.
    if (deniedEdit.test(s)) {
        const rest = s.replace(deniedEdit, ' $1 ');
        const pairs = findPairs(g, rest);
        if (pairs.length === 1 && !modifying(rest))
            return { actions: [{ kind: 'look', link: pairs[0] }], query: '' };
        return { actions: [], query: '' };
    }
    if (!relation.test(s))
        return;
    if (!modifying(s)) {
        if (reachQuestion(s))
            return { actions: [], query: routeQuery(s.split(/[,;。]/u).filter(reachQuestion).join(',')) };
        if (/最短|最少|最快|能否|能不能|多少站|路径|怎么|经过|换乘|BFS|DFS|Dijkstra/i.test(s))
            return;
        const known = findPairs(g, s);
        if (!known.length || !/(?:看看|看|关注|留意|这段|直达|耗时|权重|分钟|公里|之间|\d+\s*元)/.test(s))
            return;
        const price = requestedWeight(s);
        return { actions: known.map(link => ({ kind: 'look', link: { ...link, weight: known.length === 1 ? price : undefined } })), query: '' };
    }
    if (/^(?:那|再|如果)?反过来[,，]?\s*(?:从|由)/.test(s) && !/(?:边|路段|连接|方向|翻转|颠倒)/.test(s))
        return { actions: [], query: routeQuery(s) };
    if (protectedSpeech(s))
        return { actions: [], query: '' };
    const fail = (cn, en) => zh ? cn : en;
    const missing = fail('请指出是哪段路，给出两个完整的端点。', 'Name both endpoints of the route to change.');
    const more = fail('这里有多段路，先明确要改哪条、怎样改。', 'Identify each affected route and its change.');
    const noCopy = fail('没有唯一的原边可沿用，请给出原边的两个端点和权重。', 'Identify the original edge or give its weight.');
    const clauses = s.split(/[,;。]/u);
    const taskClause = (x) => reachQuestion(x) || /最短|最少|遍历|改用|从.+出发|邻接矩阵|邻接表|BFS|DFS|Dijkstra/.test(x) || timedGoal.test(x);
    const query = routeQuery(clauses.filter(taskClause).join(','));
    const command = clauses.filter(c => !taskClause(c) || modifying(c) && !/改用|改从|换成(?:BFS|DFS)/i.test(c)).join(',');
    const pairs = findPairs(g, command);
    const list = (actions) => ({ actions, query });
    const matching = (l) => g.edges.filter(e => {
        const a = g.vertices[e.u].name, b = g.vertices[e.v].name;
        return a === l.a && b === l.b || !e.directed && l.b === a && l.a === b;
    });
    if (!pairs.length && /(?:这|那)(?:一)?(?:条|段)(?:边|路|线路|线|公交|直达|连接|弧|走|说|画)|两地之间|两站之间/.test(s)) {
        const namedFocus = g.vertices.filter(v => focus.includes(v.id));
        const active = g.edges.length === 1 ? g.edges : g.edges.filter(e => focus.includes(e.id) ||
            namedFocus.length === 2 && e.u !== e.v && focus.includes(g.vertices[e.u].id) && focus.includes(g.vertices[e.v].id));
        if (active.length !== 1)
            return missing;
        const edge = active[0];
        pairs.push({ a: g.vertices[edge.u].name, b: g.vertices[edge.v].name, directed: edge.directed, at: 0 });
    }
    const plus = add.test(command), minus = drop.test(command), rev = flip.test(command) || correction.test(command), rebind = change.test(command);
    if (!plus && !minus && !rev && !rebind)
        return;
    if (/改从|改用|改为从.+(?:出发|开始)|起点|终点|换成(?:BFS|DFS)|(?:改|换)成(?:无向图|有向图)/i.test(command) && !minus && !plus && !rev)
        return;
    if (plus && !pairs.length) {
        const pair = newPair(command.split(',')[0], g);
        if (pair)
            pairs.push(pair);
    }
    let old = pairs[0];
    if (!old) {
        if (correction.test(s))
            return missing;
        if (/(?:单|双)向|直达|通往|开往|耗时|分钟|颠倒|翻转|反过来/.test(command))
            return missing;
        return;
    }
    if (pairs.length > 2)
        return more;
    // “说反了，应该从乙去甲” names the desired direction. If it already
    // exists, leave it alone. An unordered pair needs a single physical edge.
    if (pairs.length === 1 && correction.test(command) && /(?:应该|应当|应为|正确方向|实际是|正确的是|是从|应该是|本来是)/.test(command.slice(0, old.at))) {
        const reverse = { ...old, a: old.b, b: old.a };
        const existing = matching(old), opposite = matching(reverse);
        if (existing.length === 1 && !opposite.length)
            return list([{ kind: 'look', link: old }]);
        if (existing.length || opposite.length !== 1)
            return more;
        old = reverse;
    }
    if (rev && old.a !== old.b && /(?:和|与|两地|之间|两站)/u.test(command) &&
        matching(old).length + matching({ ...old, a: old.b, b: old.a }).length > 1 && matching(old).some(e => e.directed))
        return more;
    const keepPrice = keep.test(command.replace(/(?:其[他余]|其他的|别的|方向|拓扑|起点|终点)(?:的|几|[一二两三四五六七八九十\d]+)?(?:段路|条路|趟车?|班车?|边|道路|路段|路线|线路)?(?:的)?(?:时间|权重|耗时)?(?:都|全|仍|保持)?(?:不变|不动|照旧|沿用原值)|不改(?:变)?其[他余][^,]*/gu, ''));
    const rerouted = rebind && !plus && !minus && !rev ? reroute(command, pairs, g) : undefined;
    if (rerouted === false)
        return missing;
    const mismatch = fail('给的数值与要保留的原权重不同。', 'The stated value differs from the original weight.');
    if (rerouted) {
        const prior = rerouted.left.match(new RegExp(String.raw `(\d+(?:\.\d+)?)\s*${routeUnit}`, 'iu'));
        if (prior && !matching(old).some(e => e.weighted && e.weight === Number(prior[1])))
            return mismatch;
    }
    // In “从 x 变成 y，其余几趟不变” x is testable evidence about
    // the selected edge, not its new cost or an instruction to freeze y.
    const range = rebind && !rerouted && !minus && !plus && !rev && command.match(new RegExp('(?:从|由)\\s*([+\\-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*(?:' + routeUnit + ')?\\s*(?:改成|改为|调到|变成|变为|换成|升到|降到)\\s*([+\\-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))(?![\\d.])', 'iu'));
    if (range && !matching(old).some(e => e.weighted && e.weight === Number(range[1])))
        return mismatch;
    const w = range ? Number(range[2]) : rerouted ? rerouted.weight : requestedWeight(command);
    const dir = orientation(rebind ? command.slice(command.search(change)) : command);
    if (w !== undefined && w < 0 && /^(?:分钟|秒|小时|公里|千米|天|minutes?|hours?)$/iu.test(g.unit))
        return fail('行程的时间和路程不能是负数。', 'Travel times and distances must be nonnegative.');
    if (w !== undefined && keepPrice) {
        const prior = plus && !minus ? pairs[1] ?? (matching(old).length ? old : { ...old, a: old.b, b: old.a }) : old;
        if (!matching(prior).some(e => e.weight === w))
            return mismatch;
    }
    const after = command.slice(old.at);
    let next = rerouted?.dest ?? pairs[1];
    if (plus && minus) {
        if (!next)
            next = newPair(command.slice(command.search(add)).split(',')[0], g);
        if (!next || command.search(drop) > command.search(add))
            return more;
        const copy = matching(old);
        if (keepPrice && copy.length !== 1)
            return noCopy;
        return list([{ kind: 'drop', link: old }, { kind: 'add', link: { ...next, weight: w }, copy: keepPrice ? copy[0].id : undefined }]);
    }
    if (minus && next && rebind)
        return list([{ kind: 'replace', link: old, dest: { ...next, directed: dir ?? next.directed, weight: w } }]);
    if (minus && next && !/和|与|及|、|都|一起|同时|分别/.test(command) && command.slice(command.search(drop) + 1).search(drop) < 0)
        return more;
    if (minus)
        return list(pairs.map(link => ({ kind: 'drop', link: { ...link, weight: w } })));
    if (plus) {
        let link = old, copy;
        if (next && keepPrice) {
            const prior = command.search(add) > old.at ? old : next;
            link = prior === old ? next : old;
            const edges = matching(prior);
            if (edges.length !== 1)
                return noCopy;
            copy = edges[0].id;
        }
        else if (next)
            return more;
        if (rev && matching(link).length === 1)
            link = { ...link, a: link.b, b: link.a, directed: true };
        if (!copy && keepPrice) {
            const prior = matching({ ...link, a: link.b, b: link.a }).filter(e => e.directed);
            if (prior.length !== 1)
                return noCopy;
            copy = prior[0].id;
        }
        const directed = dir ?? link.directed ?? (rev || /开通|直达|通往|开往|指向|单行/.test(command) ? true : undefined);
        if (directed === undefined && g.edges.some(e => e.directed) && g.edges.some(e => !e.directed))
            return fail('这张图有单向和双向路，请说明新边的方向。', 'Specify which directions are permitted on the new edge.');
        return list([{ kind: 'add', link: { ...link, weight: w ?? link.weight, directed: directed ?? g.edges[0]?.directed ?? g.directed }, copy }]);
    }
    if (next && correction.test(command)) {
        if (next.a !== old.b || next.b !== old.a || !/(?:应该|应为|是从|应当|实际(?:是|为)|正确|应是|改为|改成)/.test(command))
            return more;
        if (w !== undefined && !matching(old).some(e => e.weight === w))
            return more;
        return list([{ kind: 'reverse', link: old }]);
    }
    if (next && rebind)
        return list([{ kind: 'replace', link: old, dest: { ...next, directed: dir ?? next.directed, weight: w } }]);
    if (next)
        return more;
    if (rev) {
        if (old.a === old.b)
            return fail('自环的起点和终点相同，反过来仍是这条自环。', 'A loop starts and ends at the same vertex. Reversing it changes nothing.');
        if (w !== undefined && !matching(old).some(e => e.weight === w))
            return more;
        return list([{ kind: 'reverse', link: old }]);
    }
    if (dir !== undefined && rebind)
        return list([{ kind: 'direction', link: { ...old, directed: dir, weight: w } }]);
    if (rebind && w !== undefined && !/改接|重接/.test(after))
        return list([{ kind: 'weight', link: { ...old, weight: w } }]);
    const dest = after.split(/改接为|改接到|改为|改成|换成|换为|改接|重接/u)[1]?.trim();
    if (dest && rebind) {
        const pair = newPair(dest.split(',')[0], g);
        if (pair)
            return list([{ kind: 'replace', link: old, dest: { ...pair, weight: w ?? pair.weight } }]);
        if (/改接到|改接为|改接至/.test(after)) {
            const b = stopName(dest.split(',')[0]);
            if (b)
                return list([{ kind: 'replace', link: old, dest: { ...old, b, weight: w } }]);
        }
    }
    return missing;
}
//# sourceMappingURL=graph-journey.js.map