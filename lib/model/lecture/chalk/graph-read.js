/** Read relations, never infer a segment of the question from a vertex's position.
 * Recognition is deliberately narrow; the authoring language also supports arbitrary labels. */
import { narrativeBreaks } from './graph-route-speech.js';
const numeral = String.raw `[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const label = String.raw `(?:"[^"\n]{1,40}"|[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\d_₀-₉]+|[\p{Script=Han}]{1,30})`;
const units = String.raw `(?:公里|千米|米|分钟|小时|毫秒|秒|元|km\b|ms\b|s\b|m\b)`;
const sep = String.raw `(?:,|、|;|/|和|及|与|还有|以及|\band\b|\s)`;
const cn = /\p{Script=Han}/u;
const one = /^[甲乙丙丁戊己庚辛壬癸]$/;
const useless = /^(?:BFS|DFS|E|V|are|has|graph|first|breadth|depth|weight|weighted|to|of|start|edges?|nodes?|vertices|vertex|adjacency|matrix|linked|directed|undirected|and|is|from|queue|for|with|walk)$/i;
const firstWords = /^(?:(?:图上|图中|给定|请|再|如果|假如|举例|把|从|将|让|从|由|也|向|经过|添加|新增|删掉|删除|去掉|加入|加上|多一条|连一条|加一条|一条|新建|连上|接上|补上|边集|顶点集|有向图|无向图|带权图|这张图|有向边|无向边|节点|结点|顶点|起点|终点|两点|有边|包含|共有|有|是|边为|边|点|为|的)+)/;
const lastWords = /(?:的(?:边|权|距离|邻接|遍历|最短|路径|方向|时候|话)|之间|相连|开始|出发|进行|做广度|做深度|往下|再把|如果|这一|反向|会怎样|加一条|这条边|改成|权重|权值|这三个|四个点|三个点|两点|起步|开始).*$/u;
export function stripName(raw) {
    let n = raw.trim();
    if (n.startsWith('"') && n.endsWith('"'))
        return n.slice(1, -1);
    if (n.length > 1 && useless.test(n))
        return '';
    if (cn.test(n) && n.length > 1)
        n = n.replace(/(?:是个?|是一个)$/, '');
    if (cn.test(n) && n.length > 1) {
        n = n.replace(firstWords, '').replace(lastWords, '');
        if (/^(?:并|而|然后|如何|哪些|所有|分别|还是|依次|让|我们|按|并且|计算|只有|可达|其余|空|从|也|为|是|和|无|权|求|有|吗|做|边|点|到|往|的|向|顶点|相连|起始|起点|没有|组成|连通|其他|来|给|结束|连接|开始|路径|起|有几条|没有边|访问|权重)/.test(n))
            return '';
    }
    return n;
}
/** An explicitly reported visit order can contain arrows between
 * non-neighbours. Remove only that list, not a separately stated edge. */
const visitHeading = /(?:访问|遍历|出队|入队|标记|[BD]FS|[广宽深]度优先(?:遍历)?|[广深]搜)\s*的?\s*(?:先后)?(?:次序|顺序|序列|结果)|先后访问|依次访问|依次出队|访问记录|[BD]FS\s*(?:先访问|依次是|算出来|的?输出)|(?:visit|traversal|[BD]FS) order/i;
const visitChain = new RegExp('(' + visitHeading.source + ')' +
    String.raw `(?:分别)?\s*(?:(?:是|为|is\b)\s*)?(?:[:：=]\s*)?[\p{L}\d_·]{1,40}(?:\s*(?:→|->|—|⟶|⇒|-->)\s*[\p{L}\d_·]{1,40})+`, 'giu');
export function withoutVisitOrder(s) {
    return s.replace(visitChain, (chain, heading) => /邻接|边集|边表|有向边|无向边|adjacency|edges?\b/i.test(chain) ? chain : heading);
}
// A local neighbour requirement names neither endpoint. Leave explicit
// vertex rosters, total counts and individually named links untouched.
const vertexNoun = '(?:[顶结节]?点|村子|村庄|车站|城市|站点)';
const another = '(?:(?:另(?:外)?|其[它他]|别的|不同的)(?:[一1]个?)?|[一1]个(?:别的|其[它他]|不同的)?)' + vertexNoun;
const each = '(?:每(?:[一1]?个)?|各个|任意[一1]?个|所有的?)' + vertexNoun + '(?:都|均)?(?:至少|起码|最少)?(?:要|得|会)?';
const local = new RegExp(each + '(?:[跟和与同]' + another + '(?:直接)?(?:相连|相接|相邻|有边)|(?:连到|连着|连接到?|接到)' + another + '|(?:有|拥有)(?:至少)?(?:[一1]个)?(?:邻居|邻点|邻接点)|(?:通|有)(?:往)?[一1]条(?:边|路))', 'gu');
export const withoutNeighbourRule = (s) => s.replace(local, ' ');
export const cleanText = (src) => narrativeBreaks(withoutNeighbourRule(withoutVisitOrder(src))).normalize('NFC')
    .replace(/\\(?:long)?(?:right)?arrow|\\to\b|[➝⟶⟹➜⇒]|(?:--?|=)>/g, '→')
    .replace(/[⟷⇄⇆⇋]|<→|←>/g, '↔').replace(/<--?/g, '←').replace(/[—–─－‑]/g, '-')
    .replace(/[“”「」『』]/g, '"').replace(/[（）【】：，；−]/g, c => ({ '（': '(', '）': ')', '【': '[', '】': ']', '：': ':', '，': ',', '；': ';', '−': '-' }[c]))
    .replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[$]/g, '')
    .replace(/\b(?:points?\s+to|links?\s+to|goes\s+to|leads?\s+to|sends?\s+to)\b/gi, '→')
    .replace(/\b(?:is\s+)?(?:connected\s+to|connects?(?:\s+to)?)\b/gi, '-')
    .replace(/(?:也|都)?(?:可以|能够|能)?(?:双向通行|互相直达|互相通行|双向直达)/g, '双向相连')
    .replace(/也直接相连/g, '直接相连')
    // Pair declarations are distinct from asking how to get from one named place to another.
    .replace(/(^|[，,;；。！？、\n])\s*(?:把|让|将|从)?\s*([\p{Script=Han}A-Za-z0-9_]{1,10}?)\s*[和与跟]\s*([\p{Script=Han}A-Za-z0-9_]{1,10}?)\s*(?:之间)?(?:直接|双向|互相)?(?:相连|有(?:一条)?边|连起来|相接|互连)(?=[,，、;；。！？\n]|$)/gu, (whole, sep, a, b) => /不|没有|没法|并非|如果|假如|哪|是否|从而|只有/.test(a + b) ? whole : sep + '"' + a + '"-"' + b + '"')
    .replace(/([a-zA-Z\d甲乙丙丁戊己庚辛壬癸]+)\s*(?:和|与|同|跟)\s*([a-zA-Z\d甲乙丙丁戊己庚辛壬癸]+)\s*(?:之间)?(?:双向相连|相连|相接|互连|加(?:一条)?边|有(?:一条)?边|连(?:一条)?边|连接起来|连起来)/g, '$1-$2')
    .replace(/([甲乙丙丁戊己庚辛壬癸])(?:和|与|及)(?=[甲乙丙丁戊己庚辛壬癸])/g, '$1、')
    .replace(/\b([A-Z0-9])\s+to\s+([A-Z0-9])(?=[,;]|\s*(?:has|with)\s+weight|\s+and\s+[A-Z]\s+to\b|\.\s|$)/g, (pair, a, b, i, raw) => /(?:from|path|route|distance|change)\s*$/i.test(raw.slice(0, i)) ? pair : a + '-' + b)
    .replace(/分别指向|同时指向|都指向|指向|发往|通向|通往|单向连到|连向/g, '→')
    .replace(/分别连接|同时连接|分别相连|相连接|连着|相接|连到|连接到|连接(?!(?:关系|方式|性|数))|连通到|相邻于/g, '-')
    .replace(/([A-Za-z\d甲乙丙丁戊己庚辛壬癸])\s*也?\s*连\s*(?=[A-Za-z\d甲乙丙丁戊己庚辛壬癸])/g, '$1-')
    .replace(/\b(?:breadth|depth)-first/gi, s => s.replace('-', ' '))
    .replace(/(?<=\d)\s*(?:公里|千米|米|分钟|小时|毫秒|秒|元|km\b|ms\b)(?=\s*(?:[,;、。]|$))/gi, s => s.trimStart());
/** Preserve a stated order, including isolated vertices and numeric labels. */
export function declarations(text) {
    // The noun in “6 个顶点，V={…}” is a count, not the beginning of
    // a roster that should swallow the following explicit V declaration.
    text = text.replace(/[,，](?=\s*(?:V\s*=|[顶结节]点集))/giu, ';');
    const names = [];
    const add = (s) => { const n = stripName(s); if (n && !names.includes(n))
        names.push(n); };
    const block = /(?:^|[^→←↔\p{Script=Latin}\d_-])(?:V\s*=\s*|(?:顶点|结点|节点|城市|站点)(?:集(?:合)?|顺序|编号)?(?:分别)?\s*(?:包括|包含|是|为|有|[=:])?\s*|\b(?:vertices|nodes)\s*(?:are|include|[:=])?\s*)[({\[]?([^{}\n;。.！？:→\-]{1,300})/giu;
    for (const m of text.matchAll(block)) {
        const b = m[1].split(/边集|(?:,|、)?边\s*(?:[a-zA-Z甲乙丙丁]|分别|为|是|包括|有|[(:]|$)|孤立|有向|无向|从|当|以|相连|之间|\bedges?\b|\bwith\b|\band\s+(?:arcs|links)\b|[)\]]/i)[0].trim();
        if (/^(?:\d+\s*个|[,、和与]|(?:can|might|could|does|do|is|have|in|of|at|will)\b)/i.test(b) || !b)
            continue;
        if (!/[,、\s和与]/.test(b) && !/[{[(=:是为]/.test(m[0]) && !/^\s*[a-zA-Z0-9]\s*$/.test(b))
            continue;
        const range = b.match(/^([a-zA-Z_]*)(\d+)\s*(?:到|至|~|…)\s*([a-zA-Z_]*)(\d+)/);
        if (range && range[1] === range[3] && +range[4] >= +range[2] && +range[4] - +range[2] < 32) {
            for (let i = +range[2]; i <= +range[4]; i++)
                add(range[1] + String(i));
            continue;
        }
        for (const x of b.split(new RegExp(sep + '+', 'giu'))) {
            if (x.length > 1 && useless.test(x))
                continue;
            if (/^[甲乙丙丁戊己庚辛壬癸]{2,}$/.test(x)) {
                [...x].forEach(add);
                continue;
            }
            if (new RegExp('^' + label + '$', 'u').test(x) && !/^(?:集|都|依次|各|分别|的|可达|按|间|还有|均|没有|用|下|要|边|左|到|有|第|编号|从|点|结点|顶点|路径|环|权值|度数|邻接|之间)/.test(x))
                add(x);
        }
    }
    for (const m of text.matchAll(new RegExp('(?:孤立(?:顶点|结点|节点|点)|isolated(?:\\s+(?:vertex|node))?)\\s*(?:是|为|[:=])?\\s*(' + label + ')', 'giu')))
        add(m[1]);
    for (const m of text.matchAll(new RegExp('(' + label + ')\\s*(?:(?:是(?:个|一个)?)?孤立(?:点)?|没有(?:出边|入边|邻居|相邻点)|is isolated)', 'giu')))
        add(m[1]);
    return names;
}
const weighted = new RegExp('^\\s*(?:' +
    '(?:\\(|\\[)\\s*(?:(?:权重|边权|权值|权|代价|花费|费用|成本|耗时|距离|长度|weight|cost)\\s*[=:为是]?\\s*)?(' + numeral + ')\\s*' + units + '?\\s*[)\\]]|' +
    '(?:(?:的)?\\s*(?:权重|边权|权值|权|代价|花费|费用|成本|耗时|距离|长度)(?:从\\s*' + numeral + '\\s*)?(?:改(?:为|成)|调(?:为|到)|变(?:为|成)|换(?:为|成)|为|是|[:=])?|(?:(?:with|has)\\s+)?(?:a\\s+)?(?:weight|cost)(?:\\s+(?:is|of|to))?\\s*[:=]?|[:=])\\s*(' + numeral + '))', 'i');
function suffix(s) {
    const m = s.replace(/^,\s*(?=权重|权值|边权|权|weight)/i, x => ' '.repeat(x.length)).match(weighted);
    return { weight: m ? Number(m[1] ?? m[2]) : undefined, len: m?.[0].length ?? 0 };
}
export function readLinks(source, opt) {
    const out = [];
    const known = new Set(opt.known);
    const occupied = [];
    const inUse = (at) => occupied.some(([l, r]) => l <= at && at < r);
    function add(a0, b0, arrow, weight, at, end) {
        let a = stripName(a0), b = stripName(b0);
        if (!a || !b)
            return;
        if (arrow === '←')
            [a, b] = [b, a];
        const directed = /[→←]/.test(arrow) ? true : arrow === '↔' ? false : opt.directed;
        out.push({ a, b, directed, weight, at });
        occupied.push([at, end]);
        known.add(a);
        known.add(b);
    }
    // Ordered pairs and weighted triples, including V/E notation.
    const tuple = new RegExp('([<(\\[])\\s*(' + label + ')\\s*[,、]\\s*(' + label + ')\\s*(?:[,、]\\s*(' + numeral + '))?\\s*[>)\\]]', 'gu');
    for (const m of source.matchAll(tuple)) {
        const i = m.index, prefix = source.slice(0, i);
        if (/(?:\bV|顶点|节点|结点|vertices|nodes)\s*(?:集|集合)?\s*[=:为]?\s*$/i.test(prefix))
            continue;
        const next = i + m[0].length, extra = suffix(source.slice(next));
        add(m[2], m[3], m[1] === '<' ? '→' : '', m[4] !== undefined ? Number(m[4]) : extra.weight, i, next + extra.len);
    }
    const chain = new RegExp('(' + label + ')\\s*(?:(?:-\\s*(' + numeral + ')\\s*-?(?=→|←))|(?:-?\\[(' + numeral + ')\\]-?))?\\s*([→←↔]|--?)(?!>)\\s*(' + label + ')', 'gu');
    // Separate N→M from "N to M" when asking for a path. Never insert the requested path as an edge.
    const text = source.replace(/([\p{Script=Latin}\d甲乙丙丁戊己庚辛壬癸])\s*到\s*(?=[\p{Script=Latin}\d甲乙丙丁戊己庚辛壬癸])/gu, (s, v, i) => {
        const head = source.slice(Math.max(0, i - 12), i), tail = source.slice(i + s.length, i + s.length + 20);
        return /(?:边|权|删|去掉|连|加|补|改|移除)[^,;。]{0,8}$/.test(head) || /^(?:[a-zA-Z\d]+|[甲乙丙丁戊己庚辛壬癸])\s*(?:的|这条)?(?:边|权)/.test(tail) ? v + '-'.padEnd(s.length - v.length) : s;
    });
    let item;
    while ((item = chain.exec(text))) {
        const [full, left, c1, c2, arrow, right] = item;
        const i = item.index, end = i + full.length;
        if (inUse(i) && !occupied.some(([, r]) => r === i + left.length))
            continue;
        const extra = suffix(text.slice(end));
        const weight = c1 !== undefined || c2 !== undefined ? Number(c1 ?? c2) : extra.weight;
        add(left, right, arrow, weight, i, end + extra.len);
        if (!extra.len && /^\s*(?:→|←|↔|-)/.test(text.slice(end)))
            chain.lastIndex = end - right.length;
        else
            chain.lastIndex = end + extra.len;
    }
    // A→B、C or A: B,C. Explicit separators initiate a new edge, never a new spoke.
    const fan = new RegExp('(' + label + ')\\s*([:→↔]|--?)\\s*(' + label + ')', 'gu');
    for (const m of text.matchAll(fan)) {
        const hub = m[1], symbol = m[2], first = m[3], i = m.index;
        let end = i + m[0].length;
        if (symbol === ':') {
            if (inUse(i) || /^(?:节点|顶点|结点|边|边集|有向图|无向图|图|起点|从|最短路|adjacency|graph|weights?|from|source|start|target|to|bfs|dfs|dijkstra|list|order|example)$/i.test(hub))
                continue;
            if (!known.has(hub) && cn.test(hub) && hub.length > 1)
                continue;
            if (!known.has(hub) && /^\d+$/.test(first) && !/[;、,]/.test(text.slice(end)))
                continue;
            if (/^\s*(?:[→←↔-])/.test(text.slice(end)))
                continue;
            add(hub, first, '', undefined, i, end);
        }
        const next = new RegExp('^\\s*(?:[,、和与及]|and\\s+|以及)\\s*(' + label + ')', 'iu');
        let piece;
        while ((piece = text.slice(end).match(next))) {
            const token = piece[1], after = end + piece[0].length, rest = text.slice(after);
            if (/^\s*(?:[:→←↔(\[=\-]|到|权|的边|有|也|是|孤立|没有|无出|无入|各|开始|出发|为|is\b)/.test(rest) || inUse(after - token.length))
                break;
            if (!(known.has(token) || one.test(token) || /^(?:[A-Z][a-zA-Z0-9_]*|[a-z]|\d+)$/.test(token)) || useless.test(token) && token.length > 1)
                break;
            add(hub, token, symbol, undefined, end, after);
            end = after;
        }
    }
    // Compact edge names AB, BC, … only in an explicit edge context or among known one-character labels.
    const compact = /(?:^|[^a-zA-Z\d甲乙丙丁戊己庚辛壬癸])([A-Z甲乙丙丁戊己庚辛壬癸])([A-Z甲乙丙丁戊己庚辛壬癸])(?=$|[^a-zA-Z\d甲乙丙丁戊己庚辛壬癸])/gu;
    for (const m of source.matchAll(compact)) {
        const i = m.index + m[0].length - 2, a = m[1], b = m[2];
        if (/(?:节点|结点|顶点|vertices|nodes|V)\s*(?:集合|集)?\s*(?:为|是|[:=])?\s*[({[]?\s*$/i.test(source.slice(0, i)))
            continue;
        if (inUse(i) || inUse(i + 1) || /^(?:AI|ID|OS|IP|OK|CS)$/.test(a + b) && !known.has(a))
            continue;
        if (!opt.edit && !(known.has(a) && known.has(b)) && !/(?:边|无向图|有向图|带权图|E\s*=|edges?|[、,]\s*)/i.test(source.slice(0, i)))
            continue;
        const extra = suffix(source.slice(i + 2));
        add(a, b, '', extra.weight, i, i + 2 + extra.len);
    }
    return out.sort((a, b) => a.at - b.at);
}
//# sourceMappingURL=graph-read.js.map