import { freeTransfer, parallelTrip, sameDirection, serviceCount, travelClauses, travelHeader } from './graph-route-speech.js';
import { costTail, orientation, quotedStops, routeText, routeUnit, segment, stopName } from './graph-stops.js';
export const timedGoal = /(?:多少|几)(?:分钟|小时|秒|元|公里|米)|多少钱|需要几分|要几分|得几分|多久|how long |最短(?:几分|要几|多久|多少)|最快|最省时|最省钱|耗时最短|最短耗时|所需时间最少|用时最少|最少用时|最省多少时间|最短(?:用时|时间)|用时最短|最便宜|耗时最少|最少(?:需要|要|用|花)?(?:多少|几)?(?:分钟|小时|秒|元|公里|米)|fastest|cheapest|minimum (?:time|cost)/i;
const ask = /多少分钟|多少小时|多少秒|多少米|有几条|几站|谁能|能走吗|能到吗|能走到|能直接到哪|是否|有几班|哪些|哪一|从哪|能不能|可以到吗|最短|最快|最少|最小(?:代价|费用|耗时)|最省|最便宜|最划算|能否|可否|怎么走|如何走|用什么路线|如何去|怎么去|如何到|到得了|几分钟|多少钱|多久|怎样走|多少公里|几个站|哪条|可以到哪|能到哪|shortest|fastest|cheapest|fewest|minimum (?:time|cost)|how (?:long|many)|can .+reach/i;
const commands = /为起点|作为起点|为终点|作终点|广度优先|深度优先|广搜|深搜|遍历|邻接表|邻接矩阵|图的表示|出度|入度|连通分[量支]|二分图|拓扑排序|先猜|Dijkstra|\b[BbDd][Ff][Ss]\b|adjacency (?:matrix|list)|breadth first|depth first/i;
const askStart = /^(?:请问|问|求|计算|试求|找出|请找|如何|如果从|要从|想从|现在从|若从|从哪里|how |find |what |which )/i;
const networkWord = /(?:单向|双向|单行)(?:通道|通路|线路|路段)|单向路|双向路|单行路|单向边|双向边|单向道路|双向道路|公交|班车|车站|站点|站与站|路线图|直达|(?:可|能|双向)往返|往返于|单行道|双向通[车行]|道路网|交通网|地铁|路网|公交网|巴士|图结构|有向图|无向图|图论|边权|权重|带权|bus (?:line|stop|route|network)|one[- ]way|two[- ]way|bidirectional/i;
const routeWord = /直达|去(?!掉|年|除)|到|至|通往|开往|指向|发往|往返|互通|相连|双向|单向|单行|连接|→|↔|←|\bto\b|\bserves?\b/iu;
const hasCost = new RegExp(String.raw `\d\s*${routeUnit}|[权费]\s*(?:重|为|是|[:=])?\s*\d`, 'iu');
const explicitTools = /[VE]\s*=\s*\{|邻接(?:表|矩阵).{0,28}?\[|\(\s*[\p{L}\d_]+\s*,\s*[\p{L}\d_]+(?:\s*,\s*[-\d.]+)?\s*\)/u;
const handWritten = /(?:^|[，,;；。:：、])\s*(?:从\s*)?[^,，;；:：。?？、→←↔=()]{1,28}?(?:到|至|通向|直达|开往|通往|\bto\b)[^,，;；。?？、→←↔=()]{1,20}?(?:\s+|\(|需|用|耗时|权重|为|票价)\s*[+\-]?\d+(?:\.\d+)?\s*[)]?\s*(?=[，,;；。、]|$)/iu;
const hasMixedName = /(?:[\p{Script=Han}][A-Za-z]\d*站?|[A-Za-z]\d*[\p{Script=Han}])\s*(?:→|↔|←)|(?:→|↔|←)\s*(?:[\p{Script=Han}][A-Za-z]\d*站?|[A-Za-z]\d*[\p{Script=Han}])/u;
/** Arrows describe messages, reactions and assignments too. Such statements
 * are not itineraries, even when the lesson mentions a round trip or timing. */
export const processFlow = /[A-Za-z0-9₀-₉)\]]\s*\+\s*\d*[A-Za-z(]|(?:总线|处理器|内存|寄存器|主存|读写周期|存储器|取指令|读地址|写地址|握手|客户端|服务端|服务器|网络协议|数据帧|请求与响应|请求响应|请求包|应答包|收发包|数据包|报文|信号传输|信号流|传输时延|传播时延|往返时延|网络延迟|传输延迟|赋值|变量|数据流|参数传递|执行顺序|值传递|指令流|化学式|反应式|反应物|生成物|化学方程|中间产物|配平)|\b(?:CPU|RAM|DMA|TCP|UDP|IP|HTTP[S]?|DNS|ACK|SYN|RTT|UART|I2C|SPI|processor|memory|server|client|register|assignment|variable|packet|protocol|signal|chemical reaction)\b/iu;
/** Require positive evidence of a network. One mention of a journey, e.g.
 * "从 0 到 1", is insufficient to hijack a math lesson. */
export function routeTopic(s) {
    s = goTo(routeText(s));
    if (processFlow.test(s) || !routeWord.test(s) || /直达(?:官网|网页|入口|按钮|链接|菜单)|一键直达|点击直达|直达车票|直达航班|直达用户|直达客户/.test(s))
        return false;
    if (/(?:站|路口|码头|大门|北门|南门|东门|西门).{0,6}(?:到|直达|至).{1,10}(?:站|路口|码头|大门|北门|南门|东门|西门)|(?:可|能)(?:以|够)?直接到/.test(s))
        return true;
    if (networkWord.test(s) && (/直达|通往|到|至|开往|相连|双向|单向|往返|单行|互通|\bto\b|[←→↔]/i.test(s)))
        return true;
    // Bounds, timestamps and changing readings are not route endpoints.
    // Explicit stations, named links, weights and arrows take priority above.
    if (!/(?:路径|路程|线路|路线|车程|赶到|道路|行驶|通行|路口|过路|耗时|票价|地点|顶点|单行|起终点|中转|班次|边长|最短|最快|通往|↔|→|←|route|station|path|trip)/i.test(s) &&
        /(?:时间常数|水位|液面|温度|充放电|指数衰减|初(?:始)?值|稳态|响应|高度差|曲线|函数|抛物线|积分|累加|面积|第\s*\d+(?:\.\d+)?\s*秒|[a-z]\s*\^\s*\d+|\\(?:frac|int|sqrt)|time constant|water level|exponential|integral|polynomial)/i.test(s))
        return false;
    // Two durations in ordinary prose need not be a journey or a graph.
    if (/单词|语句|句子|段落|课文|做题|复习|讲解|教案|生产线|工序|练习题|早上|上午|中午|下午|傍晚|晚上|凌晨|换算|加热|冷却|烘干|装配|煮熟/.test(s))
        return false;
    if (hasCost.test(s) && parallelTrip.test(s))
        return true;
    const multi = /[到至→←↔][^。；;\n]{1,48}[,，；;。、\n].{0,45}[到至→←↔]|\bto\b.+\bto\b/iu.test(s);
    return (multi || commands.test(s)) && (hasCost.test(s) || handWritten.test(s) || hasMixedName.test(s) || /\S\s*(?:→|←|↔)\s*\S+\s+\d/i.test(s));
}
// Only normalize a travel verb. Keep 去掉、拿去、过去 and 去年 intact.
export const goTo = (s) => s.replace(/(?<!拿|过|减|失|除|移|删|离|脱)去(?:往)?(?!掉|除|年|世|了|向)(?=\s*[\p{L}\d_"])/gu, '到');
export const reachQuestion = (s) => /(?:还|仍然?|是否|能否|能不能|可不可以|可否)(?:有(?:路|路径)|(?:能|可以)?(?:从|到|回到|抵达|走到|走通|去|到得了|通往|可达))|(?:能|可以|能不能|可否|能否)(?:从|到|回到|去|走到|到达).{0,36}(?:吗|么|呢|[?？])|可达吗|到得了吗|can .+reach|still reachable/iu.test(s);
const destinationRequest = /最短|最少.*(?:边|几段|几站)|能否到|能走吗|能不能到|路径|shortest|fewest|Dijkstra/i;
/** Do not let an unrecognised Han label silently fall back to vertex 0.
 * Require labels to end at a real boundary (e.g. 西门 is not 西门2). */
export function badRouteEnds(s, names, prior = false) {
    if (!destinationRequest.test(s) && !timedGoal.test(s) && !reachQuestion(s))
        return false;
    const endpoints = [...names].sort((a, b) => b.length - a.length);
    const isKnown = (raw) => {
        const tail = raw.trimStart().replace(/^"/, '');
        return endpoints.some(n => tail.startsWith(n) && /^(?:$|["\s.，,;。?？]|到|至|→|能|可|最|的|开|走|怎|就|用|需|要|有|路|先|共|找|还|出发|做|开始|跑|遍历|为|执行|做|按|进|和|到达|能否|是否|起|算|呢|吗|得|去|哪条|哪个|多少|多久|几|后|在|时|经过|是不是|有没有|是否|发车|现在|这次|如今|此时|还能|还会|回到)/u.test(tail.slice(n.length)));
    };
    const from = s.match(/(?:从|由|\bfrom\b)\s*(?:顶点|节点|结点)?\s*(.+)/iu)?.[1];
    if (from && !isKnown(from) && !/小到大|大到小|左到右|头|这里|起点|哪个/.test(from))
        return true;
    const across = /(?:能否|能不能|是否能|可以|能)?(?:到达|到|至|→|\bto\b)/iu.exec(s);
    if (!across)
        return !prior && (!from && !/起点|源点|出发|开始|start|Dijkstra/i.test(s));
    const after = s.slice(across.index + across[0].length);
    if (prior && /^\s*(?:吗|呢|么|得了|了|\?|？|$)/.test(after))
        return false;
    if (/^(?:所有|每个|各个|其他|其余|各站|哪些|哪里|哪一|几个|达哪些|终点|目的地)/u.test(after))
        return false;
    if (!isKnown(after))
        return true;
    const before = s.slice(0, across.index).trimEnd().replace(/"$/, '');
    if (from || endpoints.some(n => before.endsWith(n)))
        return false;
    return !prior || !/^(?:(?:那|现在|就|这样|然后|改了|这次|这趟|下一趟|这一趟|这样一来|改完|问|请问|到|是否|如今|之前|还|从起点|起点|我|如果|这时|之后|\s))*$/u.test(before);
}
/** A path with the fewest hops does not answer a travel-time question, and
 * no amount of elaborating a fare table will tell us which route is fastest. */
export function routeCostIssue(query, weighted, unit, zh) {
    if (!timedGoal.test(query) && !/多久|几分|多少钱|多少公里|多少元|多少时间|怎么走最省|how long/i.test(query))
        return;
    if (!weighted)
        return zh ? '只有直达关系，不能从段数算出时间或费用。请给出每段的权重。' : 'Give the duration or cost of each segment. Hops do not measure time or money.';
    if (!unit)
        return;
    const duration = /^(?:天|分钟|秒|小时|毫秒|s|ms|minutes?|mins?|hours?|hr)$/i.test(unit);
    const mismatch = /(?:最快|时间|耗时|用时|最省时|几分|多久|fastest|minimum time)/i.test(query) && !duration ||
        /省钱|便宜|多少元|多少钱|cheapest/i.test(query) && unit !== '元' ||
        /多少公里|几公里|多少米/i.test(query) && !/^(?:米|公里|千米|km|m)$/i.test(unit);
    if (mismatch)
        return zh ? '题里的边权单位是 ' + unit + '，不能用它算出所问的量。' : 'Edge units (' + unit + ') do not measure the requested quantity.';
}
export const asksOnly = (raw) => (ask.test(raw) || timedGoal.test(raw)) && !hasCost.test(raw) && !/[→←↔]/.test(raw);
export function routeQuery(s) {
    const spoken = reachQuestion(s) ? goTo(s)
        .replace(/回到/gu, '到')
        .replace(/(?:还|仍然|仍|是否)?(?:可以|可不可以|能不能|能否|可否|能)(?:直接)?(?:抵达|走到|到达|到)/gu, '能否到')
        .replace(/(?:还|仍然|仍)?(?:到得了|走得到)/gu, '能否到') : s;
    return spoken.replace(/^(?:那|那么|现在|这样|改完|改后|重新|请问)*(?:这(?:一)?[次趟回]|下一趟|还是)?(?:运|送|送货|运货|开|去|走|跑|运输|搬|搬运)(?=到|至)/u, '')
        .replace(/→|回到/g, '到').replace(/(?:从|由)\s*([^,;。]{1,32}?)\s*(?:出发|起步|发车)(?:[,，]?\s*(?:再|要|最后)?)?(?=到|至|去往|去|抵达|前往)/gu, '从$1')
        .replace(/(^|[,;，。])由(?=[\p{L}\d])/gu, '$1从').replace(/(?:出发再|出发|抵达|前往|去往|走到|能否到达|能到达|到达|去)(?=[\p{L}\d])/gu, m => m.startsWith('出发') ? '' : '到');
}
function header(raw) {
    if (travelHeader(raw))
        return true;
    const plain = raw.replace(/^图论(?:里|中)/u, '图论').replace(/^(?:在)?[^,;。:到去与和、→↔←]{1,22}?(?:里|里边|里面|中|内|上)(?=只|有|现|共|设|以下|下面|这些|下列|给|是)/u, '')
        .replace(/^(?:所有的?|全部的?|各个|各|每个|每条)?(?:站点|地点|顶点|街道|道路|线路|节点|车站|城市|站|点|路|边)(?:之间)?(?=都|是|全|只|均|有|存在|只能)/u, '')
        .replace(/只有|只允许|下列|以下|这些|这几|这么几|这几条|几条|全是|都是|均为|均是|只算|共有|给出|按照|如下|已知/gu, '');
    return plain.replace(/(?:有向|无向|给定|已知|这(?:是|张|个)?|下面的?|如下|一(?:个|趟|条)|某(?:个|地|城市)?|有|现有|的|城市|校园|学校|全校|某市|小区|示例|图论|数据结构|公交|公共汽车|巴士|站点|列车|车站|站|车|地铁|交通|直达|网络|线路|这些线|这段|路线|班车|混合|加权|带权|权重|图|边|行程|用时|时间|票价|路程|距离|分钟|公里|路网|道路|路段|路|关系|连接|信息|是|为|都|全|部|均|双向|单向|单行|可|通行|通车|按|走|以|计|元|明细|单位|表示|路径|条|个|[零一二三四五六七八九十两\d]|[()\s:])/gu, '') === '' ||
        /^(?:(?:bus |train |transport |road |weighted |directed |undirected )*(?:route|network|graph|line|link)s?)(?: are)?[: ]*$/i.test(raw);
}
function globalMode(s) {
    if (/无向图|\bundirected graph\b/i.test(s))
        return false;
    if (/有向图|\bdirected graph\b/i.test(s))
        return true;
    const all = s.match(/(?:所有|全部|每条|各条|每段|均为|都为|都是|均是|全是)(?:的)?(?:线路|路段|通道|通路|道路|边|路)?(?:均为|全是|都是|是|均|都)?(?:可)?(双向|无向|往返|单向|有向|单行)/u);
    return all ? orientation(all[1]) : undefined;
}
function clauses(text) {
    // A parallel list uses 、. Split at 、 only if another explicit route follows it.
    const pieces = travelClauses(text, routeUnit)
        .replace(/(分别(?:是|用时|需|花费|为|需要)?\s*\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)+)(?=\s*(?:分钟|元|公里|秒|米))/gu, b => b.replaceAll(',', '、'))
        .replace(/(直达|能到|可到|站点|顶点|公交站)(\s*[A-Za-z]\d*站?(?:\s*,\s*[A-Za-z]\d*站?)+)(?=\s*[,;。]|$)/gu, b => b.replaceAll(',', '、'))
        .replace(/([^\s,;。])\s*,\s*((?:仅|只能)?(?:单向|双向|单行道?)(?:边|通车|通行|行驶)?)(?=\s*[,;。?!？！]|$)/gu, '$1($2)')
        .replace(/((?:公交站点|公交站|车站|顶点|站点|城市|节点)(?:包括|有|为|是)?)\s*:\s*(?=[^;。,:到去→↔←达]{1,15}、)/gu, '$1 ')
        .replace(/、(?=(?:从|到|再到|直达|至)|(?!(?:[^、,;。:\n]{1,20}?)?(?:都|均|分别)(?:能|可)?(?:直达|到|至))[^、,;。:\n]{1,28}?(?:到|直达|开往|至|通往|→|←|↔))/gu, ',')
        .replace(/(\S)(?=(?:再|接着|然后|最后)(?:到|抵达|开到|直达))/gu, '$1,')
        .replace(/,\s*(?=(?:分别|各自)\s*(?:是|为|要|需|用|花|花费|需要|耗时|用时|收取)?\s*\d)/gu, ' ')
        .replace(/,\s*(?=(?:分别|均|各|都)?(?:耗时|用时|时间|需要|需|路程|票价|权重|边权|花费|时长)\s*(?:为|是|:)?\s*\d)/gu, ' ')
        .replace(/,\s*(?=(?:分别|各|均)?\s*\d+(?:\.\d+)?(?:\s*、\s*\d+)+\s*(?:分钟|公里|元))/gu, ' ')
        .replace(/(?:[.]\s+(?=[A-Z])|[。;!?！？\n])/gu, ';')
        .replace(/\s*:\s*(?=[^\d+\-])/g, ';')
        .split(/([;,])/u);
    const result = [];
    for (let i = 0; i < pieces.length; i += 2) {
        const s = pieces[i].trim();
        if (s)
            result.push({ s, reset: pieces[i - 1] !== ',' });
    }
    return result;
}
/** Reserved for natural routes. Formula/tuple/adjacency inputs stay on their
 * previous exact grammar, even if the last sentence mentions a destination. */
export function readRoutes(raw) {
    // A ride time belongs to this named service only. A separate waiting
    // time, paid transfer or a second destination must remain a new clause.
    const text = goTo(routeText(raw)).replace(/有(?:一班|一趟)?直达(?:公交车?|班车|车)?\s*,\s*(?:乘坐|乘车|坐车|坐|车程|坐了|只需|只要)\s*(?=\d+(?:\.\d+)?\s*(?:分钟|小时|秒)(?:\s*[,;。！？!?\n]|$))/gu, '有直达车 ');
    if (processFlow.test(text) || !routeWord.test(text))
        return;
    if (explicitTools.test(text))
        return;
    const spoken = /(?:站.{1,6}(?:到|至).{1,6}站|[→↔←]\s*\S+\s+\d|(?:可|能)(?:以|够)?直接到|直达|公交|站点|车站|地铁|班车|通往|发往|开到|开往|单向|双向|单行|双向通行|互通|往返|巴士|[路站]网|bus (?:line|network|stop|route)|one[- ]way|two[- ]way|bidirectional)/iu.test(text);
    const routed = routeTopic(text);
    const endsOnly = (ask.test(text) || timedGoal.test(text)) && /(?:从|由).{1,24}?(?:到|至|抵达|前往|去往)|[^\s,;:。]到[^\s,;:。]|from .{1,25} to /iu.test(text) && !/[→↔←\-]/u.test(text);
    if (!spoken && !handWritten.test(text) && !hasMixedName.test(text) && !endsOnly &&
        !(routed && hasCost.test(text) && !/(?:的花费为|的权重为)/u.test(text)))
        return;
    if (!routed && !endsOnly && !spoken && !hasMixedName.test(text))
        return;
    const zh = /\p{Script=Han}/u.test(text);
    const links = [], declared = [], questions = [], mentioned = [], isolated = [];
    // For “A、B 都到 C” the stated vertex order is A,B,C even though the
    // first edge ends at C. Retain that order in the matrix and the point list.
    const names = () => [...new Set([...declared, ...mentioned, ...isolated])];
    let mode = globalMode(text), listed;
    const fail = (cn, en) => ({ names: names(), links, declared, directed: mode, query: '', error: zh ? cn : en });
    const incomplete = () => fail('还不能确定这段路的起点、终点或方向。请逐段列出直达关系和题给的权重。', 'Specify the direct routes, their endpoints, directions and any costs.');
    const pending = [];
    let source, prior;
    for (const { s: line, reset } of clauses(text)) {
        let s = line;
        if (reset && !/^(?:到|还到|再到)/.test(s))
            source = prior = undefined;
        const roster = s.match(/^(?:公交车?|巴士|班车|校车|地铁)(?:在|停靠|经过)(.+?)(?:这|等)?(?:[零一二三四五六七八九十两\d]+个?)?站(?:之间运行|之间往返|之间通行|停靠)$/u)?.[1] ??
            s.match(/^(?:图里|图中|图上|网络里|网络中)(?:有|包含|包括)([^,。:到达→←↔]+)$/u)?.[1];
        const list = roster ?? s.match(/^(?:(?:某市|城市|校园|学校|这条线|该线|公交|全线)*(?:设有|设|共有|有|包括)?(?:[0-9一二三四五六七八九十两]+个)?)?(?:顶点|节点|公交站点|站点|车站|公交站|站|城市)(?:分别)?(?:包括|包含|有|为|是|列表为)?\s*(.*)$/u)?.[1];
        if (list && /[、和与]/.test(list) && !routeWord.test(list)) {
            const items = quotedStops(list);
            if (!items)
                return incomplete();
            declared.push(...items);
            continue;
        }
        if (new RegExp(String.raw `^[-+]?\d+(?:\.\d+)?\s*${routeUnit}$`, 'iu').test(s))
            return incomplete();
        if (freeTransfer.test(s))
            continue;
        const count = serviceCount.exec(s)?.[1];
        if (count) {
            const amount = count === '两' ? 2 : Number(count) || '零一二三四五六七八九'.indexOf(count);
            if (listed !== undefined && listed !== amount)
                return incomplete();
            listed = amount;
            continue;
        }
        if (sameDirection.test(s)) {
            if (mode === false || links.some(l => !l.directed))
                return incomplete();
            mode = true;
            continue;
        }
        if (header(s)) {
            mode = mode ?? orientation(s);
            continue;
        }
        const fixedLoop = s.match(/^([\p{L}\d_]+?)\s*(?:自己|自身)?(?:还|也)?(?:有|带|包含)\s*(?:一条|一个|个|条)?\s*(?:边权|权重|权值|权)\s*(?:为|是|=)?\s*([+\-]?\d+(?:\.\d+)?)(?:的)?自环(?:边)?$/u);
        if (fixedLoop && stopName(fixedLoop[1]))
            s = fixedLoop[1] + '到' + fixedLoop[1] + ' 权重 ' + fixedLoop[2];
        if (!/回到|是否|能否|吗|\?/.test(s))
            s = s.replace(/^(?:从)?([\p{L}\d_]{1,22}?)(?:→|到|指向)(?:自己|自身)(?=\s*(?:$|的|权|耗时|\d|\())/u, '$1到$1');
        const loop = s.match(/^([\p{L}\d_]+?)\s*(?:还|也)?(?:有|带|包含)\s*(?:一条|一个|条|个)?\s*(?:到自己(?:的边)?|自环|指向自己(?:的边)?)(.*)$/u);
        if (loop && stopName(loop[1]))
            s = loop[1] + '到' + loop[1] + loop[2];
        const sole = s.match(/^(?:孤立(?:站点|顶点|点)(?:是|为)?\s*)?([\p{L}\d_]+?)\s*(?:是|为)(?:一个)?孤立(?:点|站点|顶点)$/u);
        if (sole && stopName(sole[1])) {
            isolated.push(sole[1]);
            continue;
        }
        if (/^[^,;:。]{1,20}?(?:[→↔←][\p{L}\d_]+){2,}$/u.test(s)) {
            const stops = s.split(/([→↔←])/u);
            for (let j = 1; j < stops.length; j += 2) {
                const part = segment(stops[j - 1] + stops[j] + stops[j + 1], undefined, mode, text.indexOf(s));
                if (!part || part.links.length !== 1 || mode !== undefined && part.links[0].directed !== mode)
                    return incomplete();
                links.push(...part.links);
            }
            mentioned.push(...stops.filter((_, i) => i % 2 === 0).map(v => v.trim()));
            source = undefined;
            prior = stops.at(-1);
            continue;
        }
        if (ask.test(s) || askStart.test(s) || reachQuestion(s) || commands.test(s) && !hasCost.test(s) || /^(?:终点|起点|源点|目的地|目标点)/.test(s)) {
            if (/(?:分钟|小时|公里|元|→|↔|←).{1,20}(?:到|至|直达|→|↔|←).{0,10}\d/u.test(s))
                return incomplete();
            questions.push(s);
            continue;
        }
        s = s.replace(/^(?:公交站|公交车?|列车|班车)(?=从)/u, '');
        if (/^(?:从|由).{1,28}?(?:出发|发车|起步)$/u.test(s)) {
            source = stopName(s.slice(1, -2));
            if (!source)
                return incomplete();
            continue;
        }
        s = s.replace(/^(?:已知|给定)(?:公交|线路|路线|网络)?/u, '').replace(/^(?:公交线路为|公交路线是|公交线路是|公交网络中|在公交网络中|图中|站点之间|带权有向图|带权无向图|有向图|无向图|带权图|混合图|边为|各条边为|路线为|线路为|其中|有一条|还有一条)\s*/u, '');
        const onward = /^(?:再|随后|接着|然后|继续|最后|下一站)(?:从|到|开往|直达|抵达|去|是|为)/u.test(s);
        const via = s.replace(/^(?:接着|然后|再|随后|最后|继续|下一站)(?:是|为|去)(?=.)/u, '到')
            .replace(/^(?:随后|最后|下一站)/u, '');
        const leg = segment(via, onward ? prior : source, mode, text.indexOf(line));
        if (!leg) {
            if (routeWord.test(s) || hasCost.test(s) || costTail(s).values.length || /或者|不明|未知/.test(s))
                return incomplete();
            pending.push(s);
            continue;
        }
        if (mode !== undefined && leg.links.some(l => l.directed !== mode))
            return fail('整张图和这段路的方向条件冲突，请标明每段能否往返。', 'The segment and network directions disagree.');
        if (leg.links.length > 1 && leg.links.some(l => l.a !== leg.links[0].a))
            source = undefined;
        else
            source = leg.root;
        prior = leg.links.length === 1 ? leg.last : undefined;
        const ends = leg.links.map(l => l.a).concat(leg.links.map(l => l.b));
        mentioned.push(...(via.includes('←') ? ends.reverse() : ends));
        links.push(...leg.links);
    }
    if (!links.length) {
        if (/只有这些|只允许|线路如下|单行路如下|单向路如下/.test(text) || endsOnly || questions.length && spoken && routeWord.test(questions.join(',')) || pending.some(s => hasCost.test(s)) || declared.length)
            return incomplete();
        return;
    }
    if (pending.some(s => !/^请|^给我|想学|怎么|为什么|解释|讲讲|计算|举例/iu.test(s)))
        return incomplete();
    if (isolated.some(x => mentioned.includes(x)))
        return incomplete();
    if (declared.length) {
        // An explicitly listed lettered stop may also be called A站. Never
        // shorten a real place name or alias two distinct stated stations.
        const canonical = (name) => {
            const bare = name.match(/^([A-Za-z]\d*)\s*站$/u)?.[1];
            return !declared.includes(name) && bare && declared.includes(bare) ? bare : name;
        };
        for (const l of links) {
            l.a = canonical(l.a);
            l.b = canonical(l.b);
        }
        mentioned.forEach((n, i) => { mentioned[i] = canonical(n); });
        questions.forEach((s, i) => { questions[i] = s.replace(/[A-Za-z]\d*\s*站/gu, canonical); });
    }
    if (declared.length && links.some(l => !declared.includes(l.a) || !declared.includes(l.b)))
        return incomplete();
    const stated = text.match(/([0-9]+)\s*(?:个|座)\s*(?:公交站点|公交站|站点|车站|地铁站)/u);
    if (stated && Number(stated[1]) !== names().length)
        return incomplete();
    if (listed !== undefined && listed !== links.length)
        return incomplete();
    let query = routeQuery(questions.join(','));
    // A named direct service plus alternatives with the very same unique
    // source and sink can license “怎么走最快”. Never use input order as
    // a proxy for the two ends of an arbitrary network.
    if (/^(?:请问|问|那么|所以)?(?:怎么走|怎样走|如何走|哪条路线|哪条路|哪种走法)(?:才|能|才会|会)?(?:最快|最省时|最便宜|用时最少|耗时最少|最少用时|用时最短|耗时最短)$/u.test(query) &&
        /直达/.test(text) && links.every(l => l.directed && l.weight !== undefined)) {
        const start = names().filter(n => !links.some(l => l.b === n)), end = names().filter(n => !links.some(l => l.a === n));
        if (start.length === 1 && end.length === 1 && links.some(l => l.a === start[0] && l.b === end[0]))
            query = '从' + start[0] + '到' + end[0] + query;
    }
    if (badRouteEnds(query, names()))
        return fail('没有找到题目里指定的起点或终点。请给出与线路相同的完整站名。', 'Use the exact stop names on this network for both endpoints.');
    if (/换乘|必须经过|必须路过|中间经过|只许经过|禁止经过|不得经过|不经过|途经|经过且|避开|中途要|经停|必须经|经由|至少经过|via |avoid |transfer/i.test(query))
        return fail('绕行、必经点或换乘还需要单独的限制，不能当作普通最短路。', 'Via, transfer and avoidance constraints require more than a shortest path.');
    if (links.some(l => l.weight !== undefined && l.weight < 0) && /(?:分钟|秒|小时|公里|千米|天|minutes?|hours?)/iu.test(text))
        return fail('行程的时间和路程不能是负数。请核对数字。', 'Travel times and distances must be nonnegative.');
    const first = links[0].directed;
    const directed = links.every(l => l.directed === first) ? first : undefined;
    return { links, names: names(), declared, directed, query };
}
//# sourceMappingURL=graph-routes.js.map