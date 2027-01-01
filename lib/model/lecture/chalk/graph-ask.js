/** Context-sensitive parsing for spoken graph questions. Preserve the original labels and order. */
import { modifying } from './graph-journey.js';
import { contacts } from './graph-people.js';
import { processFlow, readRoutes, reachQuestion, routeTopic, timedGoal } from './graph-routes.js';
import { cleanText, declarations, readLinks, withoutNeighbourRule, withoutVisitOrder } from './graph-read.js';
export const wantsBfs = /\bBFS\b|广度优先|宽度优先|广搜|层序遍历|breadth[ -]first/i;
export const wantsDfs = /\bDFS\b|深度优先|深搜|depth[ -]first/i;
const dijkstra = /Dijkstra|迪杰?克?斯特拉|狄克斯特拉|迪杰斯特拉/i;
const shortest = /最短(?:路|$|[?？。,.])|最少(?:走|经过)?几段|最少坐几站|最少几站|最少站数|最少经过几站|最少走几站|最小(?:代价|费用|耗时)|最短距离|路径最短|哪条路更短|最便宜的路径|最少(?:经过|走)?几条边|最少边数|最少跳数|最少[^,，。]{0,8}几条边|最小路径|shortest (?:route|path|distance)|fewest hops/i;
const directed = /有向(?:图|边|连接|带权|网络)|(?:设成|转为|变为|变成|改成|改为|换成|换为|是|按)有向|单向边|\bdigraph\b|\bdirected\b/i;
const undirected = /无向(?:图|边|连接|带权|网络)|(?:设成|转为|变为|变成|改成|改为|换成|换为|是|按)无向|双向边|\bundirected\b/i;
const graphConcept = /(?:两个?顶点|两点|两个结点).{0,8}?(?:直接相邻|有边相连)|二分图|自环|无边图|孤立顶点|多重图|握手定理|(?:顶点|结点)的?度|有向无环图|连通分[量支]|[强弱]连通图|图的拓扑排序|\b(?:DAG|edgeless graph|multigraph|self.loop|bipartite|topological sort|connected components?)\b|图论|图(?:这种|这个|的)?(?:数据)?结构|图的(?:定义|概念|邻接|存储|表示|遍历|边|顶点|结点|节点|连通性|路径|度|组成|构成)|边集|顶点集|有权图|带权(?:无向|有向)?图|(?:连通|完全|二部|简单)图|出度|入度|孤立点|邻接(?:点|矩阵|表)|数据结构.{0,12}(?:(?:学到|学了|看到|讲到|复习到|这章的|里面的|里的|的|[“「《"‘' ])图(?![像形片])|图(?=$|[和与，,。、!?？]|["」》”]?\s*(?:怎么|如何|为什么|到底|究竟|是什么|是啥|有什么|有啥|干什么)))|(?:图(?![像形片])|graph).{0,10}(?:数据结构|data structure)|\b(?:vertices|adjacency (?:matrix|list)|graph theory|graph traversal|weighted graph|isolated vertex|vertex degree|data structures?.{0,12}graphs?)\b/i;
const conflict = /自由落体|匀加速|加速度|斜面|落地时间|抛体|摆动|滑轮|路程随时间|函数|曲线|横轴|纵轴|正弦|余弦|位移|光学|质量|受力|波形|电流|电势|电压|二极管|电阻|电路|电容|电场|电感|运放|半导体|化学|原子|反应|核酸|胰岛|物质|代谢|递质|光子|电子|流程图|统计图|柱状图|散点图|直方图|折线图|二叉树|图[像形片]|插图|几何|向量|平面|等比|积分|信号|有向线段|有向量|multimeter|voltage|circuit|current|waveform|probability|sine|function|plot |binary tree|\by\s*=/i;
const concrete = /[→↔←]|[A-Za-z0-9甲乙丙丁戊己庚辛壬癸]\s*[-–—]\s*[A-Za-z0-9甲乙丙丁戊己庚辛壬癸]|(?:有|加|删|改|权|无向|有向)?边(?:是|为|集|\s*[:=]|\s*[A-Z]|[(<])|[VE]\s*=\s*\{|(?:nodes|vertices|edges)\b.{0,10}[=:({]/iu;
const details = /(?:图|点|边|遍历|邻接|起点|入队|出队|回溯|连|访问|到达|走法|路径|节点|[Vv]=|[Ee]=|edge|vertex|graph|start|queue|stack|visit|reachable|weight)/i;
export const followUp = /^(?:再|然后|现在|沿用|如果|那么|那|换|把|将|改|删|去|移|补|加|添|倒|反|只看|用|从|以|同一|接着|继续|这|now |then |instead |keep |change |replace |remove |delete |add |what if |switch |start |use )/i;
export const editing = /删除|删掉|移除|去掉|减去|拿掉|断开|加(?:入|上|一条|一条边|一条弧|边|个|一个|节点|顶点)|添加|增(?:加|设|添)|新增|补(?:一条|上)|反向|翻转|反过来|改(?:成|为|到|回|走)|调成|调整|换(?:成|为|到|从)|改从|重连|交换|删|添|多连|改用|remove|delete|drop |reverse|add |change|replace|connect |switch|instead|make (?:it|the)|insert /i;
const strongly = (s) => graphConcept.test(s) || directed.test(s) || undirected.test(s) || wantsBfs.test(s) || wantsDfs.test(s) || dijkstra.test(s);
// Contrast one edge with a path, rather than answering a question about
// adjacency with a traversal order. The subject still has to be a graph.
export function pairRelation(s) {
    return /(?:[两二2]\s*个?\s*[顶结节]?点|[一1]\s*个?\s*[顶结节]?点.{0,20}另[一1]|(?:two|2)\s+(?:vertices|nodes))/i.test(s)
        && /相邻|邻接(?!矩阵|表)|\badjacent\b/i.test(s)
        && /走到|走通|到达|能到|通路|可达|有路|连通|互通|\b(?:reachable|connected|path|reach)\b/i.test(s)
        && !/数组|座位|像素|坐标|链表|内存|多边形|三角形|地图/.test(s);
}
// A standalone question can refer to totals given in the original prompt.
export function pairContext(q) {
    if (q.previous || !q.context || q.context === q.text || !pairRelation(q.text))
        return false;
    const { n, m } = counts(q.context);
    return n !== undefined || m !== undefined || direction(q.context) !== undefined;
}
export function score(q) {
    const s = cleanText(q.text).trim(), known = q.previous?.domain === 'graph';
    // A process arrow in this step or an abbreviated continuation of such a
    // lesson needs explicit graph evidence before it can become a route.
    const requested = (t) => strongly(t) || /最短路|最少跳数|边权|图上可达|shortest path|fewest hops/i.test(t);
    const graphTask = requested(s);
    if (!graphTask && (processFlow.test(s) || !known && processFlow.test(q.context) && !requested(q.context) &&
        !/公交|单行路|车站|单行道|单向路|班车|地铁|道路网|公交站/.test(s)))
        return 0;
    if (/数据包|报文|分组交换|链路时延|流水线|排队时间|传输速率|带宽|吞吐量|packet|throughput|latency/i.test(s) && !/(?:最短路|Dijkstra|图论|邻接表|邻接矩阵|广搜|深搜|BFS|DFS|shortest path)/i.test(s))
        return 0;
    if (/链表|指针|栈帧|代谢|因果链|工艺流程|电子传递|消息传递|反应式|化学方程|linked list|pipeline|metabolic|chemical reaction/i.test(s) &&
        !/图论|邻接[表矩]|无向图|有向图|图结构|图的遍历|graph theory/i.test(s) && !graphConcept.test(s))
        return 0;
    if (!s || conflict.test(s) && !/(?:有向图|无向图|图论|邻接表|邻接矩阵|BFS|DFS|Dijkstra|图结构|graph theory)/i.test(s))
        return 0;
    if (pairRelation(s) && (known || !conflict.test(q.context) &&
        /图论|有向图|无向图|数据结构|图结构|图[中里上].{0,12}(?:顶点|可达)|graph theory|data structures?/i.test(s + ' ' + q.context)))
        return 5;
    if (strongly(s) || /^(?:图结构|图论|graphs?|digraphs?)[。?？!]?$/i.test(s) && !conflict.test(q.context))
        return 5;
    if (/^(?:这[个种]|那个)?图\s*(?:怎么|如何|为什么|到底|究竟|是什么|是啥|有什么|有啥|干什么)/.test(s) && /数据结构|图论|graph theory/i.test(q.context) && !conflict.test(q.context))
        return 4;
    if (routeTopic(q.text))
        return 5;
    if (known && (reachQuestion(q.text) || /从.+(?:回到|返回)|矩阵|切换到表|改成表|(?:和|与).{1,14}之间/.test(s) || /(?:到|至|直达).{1,16}(?:时间|费用|权重|分钟|公里|里程|直达|多少|最快|几分|要多久|几站)/u.test(s) || modifying(q.text) || followUp.test(s) || /connect\b|between .+ and|连起来/i.test(q.text) || details.test(s) || editing.test(s) || concrete.test(s) || /\b(?:to|from)\s+\w/i.test(s)))
        return 5;
    if (requested(q.context) && !conflict.test(q.context) && contacts(q.text)?.names.length)
        return 4;
    if (requested(q.context) && !conflict.test(q.context) && (concrete.test(s) || details.test(s) || /双向通行|互相直达|双向相连|直达线路|双向直达/.test(q.text)))
        return 4;
    if ((shortest.test(s) || timedGoal.test(s) && /到|至|from .+ to /i.test(s) && !/(?:转换|换算|光速|匀速|每秒|速度|转速|走路|步行|降落|升温|冷却|广告|加载|航程|延迟|时延|传输|速率|信道|延时|耗电|流量)/.test(s)) && (!conflict.test(q.context) || concrete.test(s)))
        return 3;
    if (conflict.test(q.context))
        return 0;
    if (/(?:图|边|点|graph|edges?|nodes?)\s*[:=]?\s*.{0,12}(?:[A-Za-z0-9]\s*[-→↔←]|[VE]\s*=\s*\{|[<(][^)]{1,15},)/i.test(s) && concrete.test(s))
        return 3;
    if (/^(?:数据结构[：:的\s]*)?图[。?？!]?$/i.test(s) && /(?:算法|计算机|数据结构|图论|graph)/i.test(q.context))
        return 4;
    if (concrete.test(s) && /(?:[a-zA-Z0-9甲乙丙丁戊己庚辛壬癸]\s*[→←↔]\s*[a-zA-Z0-9甲乙丙丁戊己庚辛壬癸])/.test(s) && s.split(/[→←↔]/).length >= 3)
        return 2;
    return 0;
}
const count = (s) => {
    if (/^\d+$/.test(s))
        return Number(s);
    const [a, b] = s.split('十');
    const digit = (n) => n === '两' ? 2 : '零一二三四五六七八九'.indexOf(n);
    return b === undefined ? digit(s) : (a ? digit(a) : 1) * 10 + (b ? digit(b) : 0);
};
// “两个点是否可达” asks about a pair, even when neither point has a
// name. Keep a declared graph size and any later, independent totals.
function withoutPairReferences(s) {
    const pair = /(?<![\d零一二三四五六七八九十])(?:[一1两二2]\s*(?:个?\s*(?:顶点|结点|节点)|个\s*点)|\b(?:two|2)\s+(?:vertices|nodes)\b)/giu;
    const total = /(?:(?:只有|仅有)(?:这|那)?|有|共|至多|最多|共计|含|给定|画出|用|构造|由|\b(?:with|has|contains?|exactly|only|of))\s*$/i;
    const relation = /^[，,:：]?\s*(?:之间|间有|间没|前后相邻|访问顺序|[^\da-z甲乙丙丁、，,。;；！？]{0,18}(?:相邻|邻接|直达|连通|相连|可达|互通|到达|走到|走通|有路|路径|有边|没边))/i;
    const adjacent = /^(?:(?:are|can|must|be|become|always|not|necessarily|directly|mutually|both|still)\s+)*(?:adjacent|connected|reachable|neighbors?|reach)\b/i;
    return s.replace(pair, (word, i) => {
        const before = s.slice(Math.max(0, i - 26), i);
        if (total.test(before))
            return word;
        const after = s.slice(i + word.length).trimStart();
        if (/^[一1]/.test(word))
            return /^[^，,。;；！？]{0,12}另一(?:个|顶点|节点|结点)/.test(after) ? ' ' : word;
        return relation.test(after) || adjacent.test(after) || /\b(?:between|connects?|connecting|adjacent to)\s*$/i.test(before) ? ' ' : word;
    });
}
export function counts(s) {
    s = withoutNeighbourRule(s);
    // A direct edge between those endpoints isn't a count of all edges.
    s = withoutPairReferences(s.replace(/((?:顶点|结点|节点|个点|两点)\s*(?:之间|间)\s*(?:只要|必须|如果)?(?:有|有没有|没有|存在|需要|隔着))\s*[一1]\s*条((?:有向|无向)?边|弧)(?=.{0,14}(?:相邻|邻接|可达|相连|直达))/gu, '$1$2'));
    // “从同一个点出发” constrains the starts, never the size of the graph.
    // Remove the reference, leaving any actual totals in the same sentence.
    s = s.replace(/(?:同|每|任意|任取|任选|这|那|某|另外|另|从|选|以|对|固定|随便找)\s*(?:同|任意)?\s*[1一]\s*(?:个?(?:顶点|结点|节点|点)|条(?:有向|无向)?边|条弧)/gu, ' ')
        .replace(/(?<![\d零一二三四五六七八九十])[1一]\s*个?(?:顶点|结点|节点|点)(?=出发|开始访问|作为起点)/gu, ' ')
        // Pairs in a traversal or a statement about arbitrary vertices do
        // not set the order of the whole graph. Keep actual totals elsewhere.
        .replace(/(?:任意|任取|任选|(?<!只有|仅有)[这那]|某|相邻的?|连续的?|挨着的?|挨在一起的?|前后紧?接的?|依次访问的?|先后访问的?|刚访问的?)\s*(?:[两二三四五六七八九十]|\d+)\s*个?(?:顶点|结点|节点|个点)/gu, ' ')
        .replace(/\b(?:any|these|those|consecutive|adjacent|successive)\s+\d+\s+(?:vertices|nodes)\b/giu, ' ')
        .replace(/(?:一定|可能|必须|总|就|不一定)(?:都)?(?:有|存在|要有)\s*[一1]\s*条(?:有向|无向)?边/gu, ' ');
    const n = s.match(/(?<!第|[0-9])([0-9零一二三四五六七八九十两]+)\s*(?:个)?(?:顶点|结点|节点|个点)|(\d+)\s+(?:vertices|nodes)/i);
    const m = s.match(/(?<!第|[0-9])([0-9零一二三四五六七八九十两]+)\s*(?:条(?:有向|无向)?边|条弧)|(\d+)\s+edges/i);
    return { n: n ? count(n[1] ?? n[2]) : undefined, m: m ? count(m[1] ?? m[2]) : undefined };
}
export function direction(s) {
    return undirected.test(s) ? false : directed.test(s) ? true : undefined;
}
function view(s) {
    const table = /邻接表|adjacency list|看表|用表|换成表|改成表|切换到表|→\s*表/i.test(s);
    const matrix = /邻接矩阵|adjacency matr|矩阵/i.test(s);
    if (matrix && table) {
        const next = s.match(/(?:换(?:用|成|为)|改(?:用|成|为)|切换?(?:成|到|为)|接着看|再看|然后看|→|switch to)\s*(?:邻接|adjacency )?(表|矩阵|list|matrix)/iu)?.[1];
        if (next)
            return /表|list/i.test(next) ? 'list' : 'matrix';
        return 'both';
    }
    if (matrix)
        return 'matrix';
    if (table)
        return 'list';
    if (/只看图|只留图|只要图|graph only/i.test(s))
        return 'graph';
    return undefined;
}
function algorithm(s, weighted) {
    if (dijkstra.test(s))
        return 'dijkstra';
    if (wantsBfs.test(s))
        return 'bfs';
    if (wantsDfs.test(s))
        return 'dfs';
    if ((reachQuestion(s) || /能不能到|能走吗|能否到达|能否到|能走到|能到达|是否可达|可达吗|可以到达|能从.+到/.test(s)) && !shortest.test(s) && !timedGoal.test(s))
        return 'bfs';
    if (shortest.test(s) || timedGoal.test(s))
        return weighted && !/最少(?:几站|站数|经过几站|走几站|坐几站|走几段|经过几段|几段)|最少(?:经过|走)?几条边|最少边数|最少跳数|fewest hops/i.test(s) ? 'dijkstra' : 'bfs';
    if (/图的遍历|遍历(?:这个|一下|全图|图)|graph traversal/i.test(s))
        return 'bfs';
    return undefined;
}
function order(s) {
    if (/从大到小|(?:字母|编号|数字)?[倒降逆]序|逆字母|descending|reverse (?:lexical|alphabetical)/i.test(s))
        return 'desc';
    if (/字母|字典序|从小到大|升序|按编号|按序号|小的优先|alphabetical|ascending|lexicograph/i.test(s))
        return 'asc';
    if (/输入顺序|给定顺序|列出的顺序|插入顺序|边的顺序|input order|insertion order/i.test(s))
        return 'input';
    return undefined;
}
const simple = String.raw `("[^"\n]{1,40}"|[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\d_₀-₉]+|[甲乙丙丁戊己庚辛壬癸])`;
const rx = (s) => new RegExp(s, 'iu');
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const unquote = (s) => s?.replace(/^"|"$/g, '');
export function endpoints(text, names) {
    const han = names.filter(x => /[\p{Script=Han}]|\s/u.test(x)).sort((a, b) => b.length - a.length);
    const vertex = han.length ? '(' + han.map(escape).join('|') + '|' + simple.slice(1) : simple;
    const from = String.raw `(?:起点|起始点|源点|出发点|起始顶点|开始点|初始结点)\s*(?:设(?:置)?|调|换|改|变|选)?\s*(?:为|成|到|是|用|在|取|选|从|改为|设为|选择|[:=])?\s*`;
    const a = text.match(rx(from + vertex)) ?? text.match(rx(String.raw `(?:从|以|起于|由|从顶点|从节点|从结点|\bfrom\s+|\bstart(?:ing)?(?!\s+(?:BFS|DFS|Dijkstra)\b)(?:\s+(?:at|from|with|vertex|node))?\s*[:=]?\s*|\bsource\s*[=:]?\s*|\b(?:bfs|dfs)\s*\(\s*)` + '\\s*' + vertex + '(?![-→↔])'))
        ?? text.match(rx(vertex + String.raw `\s*(?:改成起点|改为起点|作为起点|为起点|为源点|作起点|开始遍历|出发|起步)`));
    const target = text.match(rx(String.raw `(?:终点|目标点|目标顶点|目的地|目的点|终止点|目标结点|target|destination)\s*(?:设|换|改|变|选)?\s*(?:为|成|到|是|选|[:=])?\s*` + vertex))
        ?? text.match(rx(vertex + String.raw `\s*(?:作为终点|改成终点|改为终点|为终点|作终点|作目的地|为目标点)`));
    const routeText = cleanText(text).replace(/(?:[顶结节]点|编号)\s*[\w]+\s*(?:到|至)\s*[\w]+/g, '')
        .replace(/(?:[A-Za-z0-9_]+|[甲乙丙丁戊己庚辛壬癸])\s*到\s*(?:[A-Za-z0-9_]+|[甲乙丙丁戊己庚辛壬癸])(?=\s*(?:的)?(?:边|权|花费|代价|成本|长度))/g, '');
    const path = dijkstra.test(text) || wantsBfs.test(text) || wantsDfs.test(text) || shortest.test(text) || timedGoal.test(text) || reachQuestion(text) || /能不能到|能走吗|可达|能否到|能走到|到达|\bpath\b|\breach(?:able)?\b/i.test(text)
        ? routeText.match(rx(vertex + String.raw `\s*(?:到达|到|能否到达|能否到|能不能到|能走到|能到达|能到|可以到|至|\bto\b)\s*` + vertex)) : undefined;
    const repeat = !path && timedGoal.test(text) ? text.match(rx('^(?:那|这次|这一趟|这趟|下一趟|还是|现在|改后|这样|能否)*到\\s*' + vertex)) : undefined;
    const goal = !path && reachQuestion(text) ? text.match(rx('能否到\\s*' + vertex)) : undefined;
    return { start: unquote(a?.[1] ?? path?.[1]), to: unquote(target?.[1] ?? path?.[2] ?? goal?.[1] ?? repeat?.[1]) };
}
export function task(text, names, weighted, previous) {
    const ends = endpoints(text, names);
    const existing = previous && previous.start >= 0 ? previous.vertices[previous.start].name : undefined;
    const goal = previous && previous.target >= 0 ? previous.vertices[previous.target].name : undefined;
    const pair = !previous && !ends.start && !ends.to && pairRelation(text) && !wantsBfs.test(text) && !wantsDfs.test(text) && !dijkstra.test(text) && !shortest.test(text) && !timedGoal.test(text);
    const method = pair ? 'none' : algorithm(text, weighted) ?? previous?.algorithm ?? 'none';
    return { algorithm: method, start: ends.start ?? existing ?? (method !== 'none' ? names[0] : undefined), to: ends.to ?? goal,
        order: order(text) ?? previous?.order ?? 'input', view: view(text) ?? previous?.view ?? (pair ? 'list' : /图结构|图的存储|图的表示|数据结构.{0,12}图|图的数据结构|graph (?:representation|data structure)/i.test(text) ? 'list' : 'graph') };
}
/** A 0/1 adjacency matrix is unambiguous. Other matrices need an explicit absence convention. */
function matrixRows(text, declared, dir) {
    if (!/邻接矩阵|adjacency matrix/i.test(text) || !/(?:\[\s*[[(]|\[[0-9.+\s∞·,\-]+[,;]|(?:矩阵|matrix)\s*[:=为]?\s*\(\s*[-+.\d∞·])/i.test(text))
        return;
    const rows = Array.from(text.matchAll(/[[(]([0-9.+\s∞·,;\-]+)[\])]/gu)).flatMap(m => m[1].split(';').map(x => x.trim().split(/[,\s]+/)));
    const n = rows.length;
    if (!n)
        return;
    const names = declared.length ? declared : Array.from({ length: n }, (_, i) => String(i + 1));
    const links = [];
    const fail = (error) => ({ error, names, links, declared, directed: dir });
    if (rows.some(r => r.length !== n) || n !== names.length)
        return fail('A square matrix needs one vertex for each row.');
    const weighted = rows.some(r => r.some(x => x === '·' || x === '∞'));
    if (!weighted && !rows.every(r => r.every(x => x === '0' || x === '1')))
        return fail('Mark absent edges with · in a weighted matrix.');
    const symmetric = rows.every((row, i) => row.every((item, j) => item === rows[j][i]));
    if (dir === false && !symmetric)
        return fail('The given undirected adjacency matrix is not symmetric.');
    const isDirected = dir ?? !symmetric;
    for (let u = 0; u < n; u++)
        for (let v = 0; v < n; v++) {
            const x = rows[u][v];
            if ((!isDirected && u > v) || x === '∞' || x === '·' || (!weighted && x === '0'))
                continue;
            if (!Number.isFinite(Number(x)))
                return fail('A matrix entry is not a number.');
            links.push({ a: names[u], b: names[v], weight: weighted ? Number(x) : undefined, directed: isDirected, at: 0 });
        }
    return { links, names, declared, directed: isDirected };
}
function adjacencyRows(text, declared, dir) {
    const rows = new Map();
    for (const m of text.matchAll(/([\p{L}0-9_]+)\s*:\s*\[([^\][\n]+|)\]/gu)) {
        const name = m[1].replace(/^邻接表/, '');
        if (!name || /^(?:顶点|边|图|vertices|edges|graph)$/i.test(name))
            continue;
        rows.set(name, m[2].trim().split(/[、,\s]+/).filter(Boolean));
    }
    if (!rows.size)
        return;
    const names = [...new Set([...declared, ...rows.keys(), ...[...rows.values()].flat()])];
    const links = [];
    let paired = true;
    for (const [a, targets] of rows) {
        for (const b of targets)
            if (!rows.get(b)?.includes(a))
                paired = false;
    }
    const isDirected = dir ?? !paired;
    for (const [a, targets] of rows) {
        for (const b of targets) {
            if (!/^[\p{L}0-9_]+$/u.test(b))
                return { links: [], names, declared, directed: dir, error: 'Use plain vertex names in adjacency rows.' };
            const reverse = rows.get(b)?.filter(x => x === a);
            if (!isDirected && reverse && reverse.length !== targets.filter(x => x === b).length)
                return { links: [], names, declared, directed: dir, error: 'The two adjacency rows do not list the same number of copies of an undirected edge.' };
            if (!isDirected && reverse?.length && names.indexOf(b) < names.indexOf(a))
                continue;
            links.push({ a, b, directed: isDirected, at: 0 });
        }
    }
    return { links, names, declared, directed: isDirected };
}
export function parseQuestion(raw, previous) {
    const text = cleanText(raw), declared = declarations(withoutPairReferences(text)), dir = direction(text);
    const matrix = matrixRows(text, declared, dir);
    if (matrix)
        return matrix;
    const list = adjacencyRows(text, declared, dir);
    if (list)
        return list;
    const people = contacts(raw, previous?.vertices.map(v => v.name) ?? declared);
    if (people)
        return { links: people.links, names: people.names, declared: people.names, directed: false, social: true,
            query: people.query, error: people.error };
    const spoken = previous ? undefined : readRoutes(withoutVisitOrder(raw));
    if (spoken)
        return spoken;
    const links = readLinks(text, { known: previous?.vertices.map(v => v.name) ?? declared, directed: dir, edit: !!previous });
    const all = links.flatMap(l => [l.a, l.b]);
    const names = [...new Set(/(?:[Vv]\s*=|顶点|节点|结点|vertices|nodes)\s*(?:集|顺序|集合)?\s*(?:为|是|有|包括|[:={]|\s+[a-zA-Z](?=[,、]))/i.test(text)
            ? [...declared, ...all] : [...all, ...declared])];
    return { links, names, declared, directed: dir };
}
//# sourceMappingURL=graph-ask.js.map