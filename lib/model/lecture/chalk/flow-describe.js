import { fail } from './flow-input.js';
import { allAs, jobCounts, timeGroups } from './flow-read.js';
const sep = /[,;。:!?？\n]/;
const nameToken = '(?:第\\d+站|[A-Za-z][A-Za-z_0-9-]{0,22}|[\\u4e00-\\u9fff]{1,18})';
const reserved = /^(?:经|有|共|每|站|批|级|条|处理|装配线|流程|传输|分别|连续|工序|工位|站点|依次|各|先后|服务|用时|生产|加工|经过|a single|processing|process|service|times?|durations?|latency|throughput|take|needs?|on|in|for|and|at|of|the|are|each|s|ms|ns|h|min|per|every)$/i;
function cleanName(t) {
    return t.trim().replace(/^.*(?:经过|依次是|依次为|分别是|工序为|路线为|流程为|依次|先到|顺序为|走|经过|到达|工位|站点|工序|经过了|流程是)/, '')
        .replace(/(?:各自|耗时|时间|的?处理时间|的?耗时|后|每件|各用|各需|分别|各|每个|三站|两站|需要|时延|用时|的工序|的工位|多台|并行|服务时间|每步).*$/, '').trim();
}
export function routes(raw) {
    const out = [];
    for (const m of raw.matchAll(new RegExp(nameToken + '(?:\\s*→\\s*' + nameToken + ')+', 'gu'))) {
        const names = m[0].split(/\s*→\s*/).map(cleanName);
        const prefix = raw.slice(0, m.index).split(sep).at(-1).trim(), suffix = raw.slice(m.index + m[0].length).split(sep)[0].trim();
        if (/运输|传递|延时|搬运|转运|运输时间|传输时间/.test(m[0] + suffix) && names.length === 2 && /^\s*\d/.test(suffix))
            continue;
        if (names.some(s => !s))
            fail('请把沿途每个站名写清，如 A→B→C。Name each stop in the route.');
        out.push({ names, prefix, suffix });
    }
    return out;
}
export function stationList(raw, size) {
    if (size < 2)
        return;
    const re = new RegExp(nameToken + '(?:\\s*(?:、|,|和|及| and )\\s*' + nameToken + ')+', 'gu');
    for (const match of raw.matchAll(re)) {
        const pieces = match[0].split(/\s*(?:、|,|和|及| and )\s*/).map(cleanName);
        if (pieces.length !== size || pieces.some(t => !t || reserved.test(t)))
            continue;
        if (pieces.every(t => /^[a-zA-Z][\w-]*$|^[甲乙丙丁戊己庚辛壬癸]$/.test(t)))
            return pieces;
        if (/经过|工序|工位|各需|各用|依次|分别|流程|阶段|切割|加工|装配|生产线/.test(raw))
            return pieces;
    }
    return;
}
export function precedingName(prefix) {
    const t = prefix.split(/[,、;。!?:？\n]/).at(-1).trim()
        .replace(/(?:的|每件|每个|每人|每站|工作|处理|加工|用时|耗时|花费|工时|要|需|消耗|单件|服务时间|时间|服务|需要|平均|为|占用| takes?| needs?| each| processing| service time| time|=| |是)+$/gi, '');
    const latin = t.match(/(?:^|[^A-Za-z0-9])([A-Za-z][\w-]{0,25})$/)?.[1];
    if (latin && !reserved.test(latin))
        return latin;
    const cn = t.replace(/^.*(?:生产线|工位|站点|阶段|第\d+站|工序|包括|经过|其中|分别)/, '');
    if (!cn || reserved.test(cn) || /窗口|级|环节|件|到达|计时|工作|台|依次|耗时|站点|人|每|处理|小组|按|周期|工厂|顾客|时间|级延迟/.test(cn))
        return;
    return cn.match(/^[\u4e00-\u9fff]{1,7}$/)?.[0];
}
export const clocked = /(?:同步|等节拍|锁步|同一时钟|按拍|clocked|synchronous|clock cycle|固定节拍|每拍|时钟周期|时钟驱动|周期取最慢|寄存器|指令流水)/i;
export const asynchronous = /异步|做完就|处理完就|立即(?:送|进入|交)|asynchronous|unclocked|无时钟/i;
export const stageCount = (raw) => {
    const t = raw.match(/(\d+)\s*(?:个|道|条)?\s*(?:工序|工位|站点|服务环节|级(?:流水|串联|处理|管线)|阶段|段流水|stages?\b|stations?\b|steps?\b|[- ]stage pipeline)/i);
    if (!t || /并行.{0,6}$/.test(raw.slice(0, t.index)))
        return;
    return Number(t[1]);
};
export function timing(raw, network) {
    const result = { service: [], prop: [], transfer: [], start: [], gap: [], times: [], clock: [], inspect: [] };
    let last, prev = 0;
    for (const g of timeGroups(raw)) {
        const changed = raw.slice(prev, g.index), prefix = changed.split(/[,;。:!?？\n]/).at(-1).trim();
        const head = prefix || changed.split(/[;。]/).at(-1).slice(-20), tail = g.suffix.split(sep)[0];
        let key;
        if (last && /^\s*(?:和|与|及|and|[,、\/])\s*$/i.test(changed) && !/^(?:同时|一起)?(?:到达|进入)/.test(tail))
            key = last;
        else if (/(?:每隔?|间隔|相隔|隔开|到达周期|arrival interval|inter.arrival|every|spaced|apart by)\s*(?:为|是|=|约)?$/i.test(head) || /^\s*(?:来|到达|放入|进入)1(?:件|个|人|包)|^\s*(?:apart|between arrivals)/i.test(tail))
            key = 'gap';
        else if (/(?:第|时刻|查看|回到|到第|t\s*=|看第|停在|at time|inspect at)\s*$/i.test(head) && !/(?:到达|开始|进入|进入系统|到站|首件)/.test(tail) || /^\s*(?:时谁|时有|时在|处的|时还|时看|时已经)/.test(tail))
            key = 'inspect';
        else if (/时钟(?:周期)?|节拍(?:为|是)|周期取|clock(?: cycle| period)?/i.test(head) && !/(?:各级|各段|各站|每级|分别)/.test(head))
            key = 'clock';
        else if (/传播|propagation|propagate/i.test(head) || /^\s*(?:传播|propagation)/i.test(tail))
            key = 'prop';
        else if (/转运|运输|站间|站之间|搬运|路上|传递|运送|transport|transfer|travel time/i.test(head) || /^\s*(?:转运|运输|搬运|transfer|travel)/i.test(tail))
            key = 'transfer';
        else if (/到达|进入|到站|入队|释放|排到|arrivals?|arrive|release|ready at/i.test(head) && !/(?:耗时|服务时间|需要|处理|service)/.test(head)
            || /^\s*(?:一起|依次|分别|同时)?(?:到达|到站|进入|入队|抵达|到$|来(?:了)?\d|arrival)/i.test(tail))
            key = g.values.length > 1 || /依次|分别|到达时间|arrival times/i.test(head) ? 'times' : 'start';
        else if (/首件.{0,6}(?:在|从)|从$|从第|开始时刻|发车|start(?:s|ing)? at|initial time/i.test(head) && /开始|出发|起|发送|入场|发出|arrival|^$/.test(tail))
            key = 'start';
        else
            key = network && !/处理|服务|processing|queueing|排队|转发用时/i.test(head) ? 'prop' : 'service';
        result[key].push(g);
        last = key;
        prev = g.end;
    }
    return result;
}
export function one(g, u) {
    const times = allAs(g, u);
    if (times.length > 1)
        fail('同一个参数出现了多个数，请标明各自所属的批次和站点。Assign each value to a specific batch or station.');
    return times[0];
}
export function arrivalFields(t, unit) {
    const inspect = one(t.inspect, unit), interval = one(t.gap, unit), start = one(t.start, unit), arrivals = allAs(t.times, unit);
    return { ...inspect !== undefined ? { inspect } : {}, ...interval !== undefined ? { interval } : {}, ...start !== undefined ? { start } : {}, ...arrivals.length ? { arrivals } : {} };
}
export function givenCount(raw, arrivals, network) {
    const counts = jobCounts(raw);
    if (counts.length > 1)
        fail('件数不止一个，请把每批写在各自的路线前。Put each count next to its route.');
    if (counts.length)
        return counts[0];
    if (Array.isArray(arrivals))
        return arrivals.length;
    if (network) {
        const n = raw.match(/(\d+)\s*(?:个|份)\s*(?:(?:大小为|长度为|每个)?\s*\d+(?:\.\d+)?\s*(?:[kmg]i?)?\s*(?:字节|比特|bytes?|bits?|B)\s*(?:的)?\s*(?:数据包|分组|包)|连续发送)/i);
        if (n)
            return Number(n[1]);
        const sequence = raw.match(/(?:连续|共|总共)(?:发|发送|发出)?\s*(\d+)\s*个/);
        if (sequence)
            return Number(sequence[1]);
        if (/(?:连续|多个|一批|共|若干|packets\b|each packet|每包|每个分组)/i.test(raw))
            return;
        if (/(?:一个|单|1个)?分组|单向|包长|一个包|1个包|\ba packet\b|\bsingle packet\b|transmission delay|传输时延/i.test(raw))
            return 1;
    }
    return;
}
//# sourceMappingURL=flow-describe.js.map