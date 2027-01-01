import { fail } from './flow-input.js';
import { convert, decimal, numeric, timeUnit } from './flow-time.js';
const digit = '零一二三四五六七八九';
function han(t) {
    const s = t.replace(/两/g, '二');
    if (!s.includes('十'))
        return [...s].map(c => digit.indexOf(c)).join('');
    const a = s.split('十');
    return String(10 * (a[0] ? digit.indexOf(a[0]) : 1) + (a[1] ? digit.indexOf(a[1]) : 0));
}
export function clean(source) {
    return source.replace(/[，；：（）＋－−]/g, c => ({ '，': ',', '；': ';', '：': ':', '（': '(', '）': ')', '＋': '+', '－': '-', '−': '-' })[c])
        .replace(/[０-９]/g, d => String(d.charCodeAt(0) - 65248)).replace(/\\(?:mathrm|text)\{([^{}]+)\}/g, '$1')
        .replace(/\\(?:to|rightarrow)\b|-->?|⇒|⟶|=>/g, '→').replace(/\\(?:times|cdot)|[×*]/g, '×')
        .replace(/(\d(?:\.\d+)?)\s*[x×]\s*10\s*\^\s*\{?([+-]?\d+)\}?/gi, '$1e$2')
        .replace(/(?:零|一|二|两|三|四|五|六|七|八|九|十){1,3}(?=\s*(?:个|件|站|级|人|包|批|步|秒|分钟|小时|台|条|名|段|道|种|跳|倍|并行|工序|任务|窗口|服务台|工位|件货))/g, han)
        .replace(/([a-zA-Z])(\d+)(?=个工位|道工序|个阶段|条链路)/g, '$1 $2')
        .replace(/每(?:隔|过)?一(?=秒|分钟|小时)/g, '每1')
        .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?=\s*(?:jobs?|tasks?|steps?|stations?|packets?|links?|hop|parts?|items?|machines?|servers?|customers?|stages?|workers?|pieces?|orders?)\b)/gi, s => String(' one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(s.toLowerCase())))
        .replace(/(\d)(?:\s*[,，]\s*(?=\d{3}(?![\d,])))(?=\d{3}\s*(?:bytes?|bits?|B\b|字节|比特))/gi, '$1')
        .trim();
}
export const numericToken = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
const listJoin = '(?:、|,|/|和|与|及|\\s+and\\s+|\\s*&\\s*)';
const series = '(' + numericToken + '(?:\\s*' + listJoin + '\\s*' + numericToken + ')*)';
const units = '(?:毫秒|微秒|纳秒|秒钟?|分钟|小时|分(?!组|布|流|配|别)|时(?!间|延|钟)|(?:ms|[µμu]s|ns|s|mins?|hrs?|h|(?:nano|micro|milli)?seconds?|secs?|minutes?|hours?)(?![a-zA-Z]))';
function quantities(raw, pattern) {
    const groups = [];
    for (const m of raw.matchAll(new RegExp('(?<![0-9.])' + series + '\\s*(' + pattern + ')', 'gi'))) {
        const values = (m[1].match(new RegExp(numericToken, 'gi')) ?? []).map(Number);
        const index = m.index, end = index + m[0].length;
        groups.push({ index, end, prefix: raw.slice(Math.max(0, index - 55), index), suffix: raw.slice(end, end + 36), values, unit: m[2] });
    }
    return groups;
}
export function timeGroups(raw) { return quantities(raw, units); }
export function stageTimes(groups) {
    return groups.flatMap(g => g.values.map(value => ({ value, unit: timeUnit(g.unit) })));
}
export const allAs = (groups, unit) => stageTimes(groups).map(t => convert(t.value, t.unit, unit));
const ratePattern = '(?:[kKmMgG]?(?:bits?|[bB])\\s*\\/\\s*(?:s|sec)|[kKmMgG]?[bB]ps|[千兆吉]?比特[每/]秒|[千兆吉]?字节[每/]秒)(?![a-zA-Z])';
const sizePattern = '(?:[kKmMgG]i?(?:bytes?|bits?|B)|[bB]|bytes?|bits?|[千兆吉]?字节|[千兆吉]?比特)(?![a-zA-Z]|\\s*[/每])';
function inBits(q, v) {
    const u = q.unit.replace(/\s+/g, '');
    const k = /^[kK千]/.test(u) ? 1 : /^[mM兆]/.test(u) ? 2 : /^[gG吉]/.test(u) ? 3 : 0;
    const bytes = /byte|字节/i.test(u) || /B(?:$|ps|\/)/.test(u);
    const factor = (bytes ? 8 : 1) * (/^[kmg]i/i.test(u) ? 1024 : 1000) ** k;
    const n = decimal(v);
    return { n: n.n * BigInt(factor), d: n.d, bytes };
}
export function packetSizes(raw) {
    return quantities(raw, sizePattern).flatMap(q => q.values.map(v => {
        const b = inBits(q, v);
        if (b.n <= 0n || b.n % b.d !== 0n)
            fail('包长必须是正整数比特。Use a positive whole number of bits.');
        const bits = Number(b.n / b.d);
        return b.bytes && bits % 8 === 0 ? { bytes: bits / 8 } : { bits };
    }));
}
export const rates = (raw) => quantities(raw, ratePattern).flatMap(q => q.values.map(v => {
    const b = inBits(q, v);
    return numeric(b.n, b.d * 1000000n);
}));
export function lengths(raw) {
    return quantities(raw, '(?:千米|公里|米|km|m)(?![a-zA-Z]|\\s*[/每])').flatMap(q => q.values.map(v => convertDistance(v, /^(km|公里|千米)$/i.test(q.unit))));
}
export function speeds(raw) {
    return quantities(raw, '(?:千米|公里|米|km|m)\\s*(?:\\/|每)\\s*(?:秒|s)(?![a-zA-Z])').flatMap(q => q.values.map(v => convertDistance(v, /^(km|公里|千米)/i.test(q.unit))));
}
function convertDistance(v, km) {
    const f = decimal(v);
    return numeric(f.n * (km ? 1000n : 1n), f.d);
}
export function jobCounts(raw) {
    const out = [];
    for (const m of raw.matchAll(/(?<![0-9.])(\d+)\s*(?:个|份|名|批)?\s*(?:数据包|包(?!长|含)|分组(?!交换|传输时延)|任务|作业|工件|产品|零件|件|条指令|人|位顾客|用户|顾客|订单|请求|条数据|条记录|packets?|jobs?|items?|pieces?|tasks?|workpieces?|requests?|customers?|orders?|loads?|records?|parts?)(?![a-zA-Z])/gi)) {
        if (/(?:每|每隔|并行|同时处理|每次|容量|最多|处理能力|第|每.{0,14}(?:来|进|到|投入|放入|送入|发出|送达)|per|capacity of|handles?)\s*$/i.test(raw.slice(0, m.index)))
            continue;
        if (m[1] === '1' && /^(?:用时|耗时|需|需要|处理时间|时间|包长|大小)/.test(raw.slice(m.index + m[0].length)))
            continue;
        if (/^每(?:秒|分钟|小时)/.test(raw.slice(m.index + m[0].length)))
            continue;
        out.push(Number(m[1]));
    }
    return [...new Set(out)];
}
export const packetWords = /网络时延|存储(?:并|再|和|与|式)?转发|分组交换|链路速率|分组.{0,14}(?:传播|排队|转发|链路)|传输时延|传播时延|包长|数据包|packet(?:s| switching)?\b|store.and.forward|propagation delay|(?:M|G|k)bps\b|[kMG]b\s*\/\s*s|兆比特每秒/i;
export const lineWords = /生产线|装配线|工位|工序|工站|串联排队|串行排队|排队(?:时延|时间|系统|论|模型)|服务台|流水(?:线|作业|处理)|数据流水|数据流(?:动|.{0,8}(?:分支|汇合|交接|排队))|处理流程|任务流|工艺节拍|多级处理|排队.{0,12}窗口|流水节拍|处理瓶颈|瓶颈工位|串行.{0,12}并行|吞吐量.{0,10}延迟|延迟.{0,10}吞吐量|production (?:line|stations?)|manufacturing line|assembly line|(?:\d+|two|three) servers? (?:take|serve|handle)|flow shop|queuing (?:delay|time|system)|queueing (?:delay|time|system)|tandem queue|multistage|pipelin(?:e|ing)|processing stations?|server queue|service time|bottleneck (?:station|stage)|throughput and latency/i;
export const outOfScope = /链表|栈|广度优先|深度优先|拓扑排序|二叉树|最大流|最小割|信号(?:与系统|流图)|脉冲|滤波|频谱|电路|交流电|气压|流体|水流|水管|复用器|CPU.{0,6}调度|缓存命中|指令冒险|流水线冒险|数据冒险|前递|转发旁路|进程调度|时间片|抢占|优先级队列|调度算法|截止期|滑动窗口|拥塞控制|双工|重传|丢包|往返|TCP|UDP|HTTP|ACK\b|RTT\b|有限缓冲|泊松|指数分布|M\s*\/\s*M\s*\/|出生死亡|BFS|DFS|KMP|linked list|data hazard|forwarding hazard|cpu schedul|priority queue|stack|round.trip|packet loss|poisson|store.forward hazard/i;
export const quiet = /不要(?:画|图)|不用(?:画|图)|只(?:要|讲|用)(?:定义|文字)|不需要图|without (?:a )?diagram|no (?:chart|diagram)/i;
export function question(raw) {
    if (/等(?:待)?(?:得)?最久|最长等待|max(?:imum)? wait/i.test(raw))
        return 'wait';
    if (/瓶颈|最慢|卡在哪|哪个工位|限制产量|bottleneck|slowest (?:stage|station)/i.test(raw))
        return 'bottleneck';
    if (/首件|首包|第一(?:件|包)|第\s*1\s*(?:件|包)|first (?:item|packet|job)/i.test(raw) && !/全部|最后|末包|all (?:items|packets)/i.test(raw))
        return 'first';
    return 'last';
}
//# sourceMappingURL=flow-read.js.map