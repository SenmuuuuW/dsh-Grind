import { changeScene, reroute, resolved, simple, splitLast, transferPatch } from './flow-change.js';
import { edgeKey, fail } from './flow-input.js';
import { clean, jobCounts, packetSizes, rates, stageTimes, timeGroups } from './flow-read.js';
import { routes } from './flow-describe.js';
import { convert } from './flow-time.js';
import { schedule, snapshot } from './flow-sim.js';
import { capacityReason, describe, item, queueReason } from './flow-report.js';
export const editing = /换成|换为|改成|改到|改为|改走|改道|调整到|调为|变成|提到|增至|减到|缩短|加快|翻倍|加倍|减半|新增|增开|多开|加(?:1|一)台|加(?:1|一)个|去掉|跳过|绕过|交换.{0,8}顺序|调换|反过来|换条|改用|改一下|增加到|改(?:一下)?包长|改(?:一下)?速率|如果.{0,12}\d|change|replace|reroute|instead|reverse|swap|skip|double|halve|set .{1,28} to|what if|add (?:a|one|1) /i;
export const revisit = /哪(?:里|一站|一段)(?:最慢|在等|排队)|谁先到|谁先完成|谁在排队|看第?\s*\d+|回到|停在|在第?\s*\d+|第\s*\d+\s*(?:秒|毫秒|分钟|ms|s)|\d+\s*(?:秒|毫秒|分钟|ms|s)\s*(?:时|后|的时候)|瓶颈在哪|最慢的|限制吞吐|最长等待|谁等得最久|at time|at \d|who waits|longest wait|bottleneck\?/i;
function batchFor(a, raw) {
    const pos = raw.match(/第\s*(\d+)\s*批|batch\s*(\d+)/i);
    if (pos)
        return a.batches[Number(pos[1] ?? pos[2]) - 1] ?? fail('这个批次不存在。Unknown batch.');
    if (a.batches.length === 1)
        return a.batches[0];
    const names = a.batches.filter(g => raw.includes(g.name) || raw.includes(g.name.replace(/批$/, '')));
    if (names.length !== 1)
        fail('请指明哪一批。Name the batch to change.');
    return names[0];
}
function namesIn(a, raw) {
    const found = a.stations.flatMap(s => {
        let at = raw.indexOf(s.name);
        if (/^[A-Za-z]+$/.test(s.name)) {
            const clean = s.name.replace(/[^A-Za-z]/g, '');
            const m = raw.match(new RegExp('(?<![a-zA-Z])' + clean + '(?![a-zA-Z])'));
            at = m?.index ?? -1;
        }
        return at >= 0 ? [{ s, at }] : [];
    });
    return found.sort((a, b) => a.at - b.at).map(x => x.s);
}
function stationFor(a, raw) {
    const ord = raw.match(/第\s*(\d+)\s*(?:个|条|道|台)?\s*(?:站|级|段|跳|工位|环节|阶段|机器|工序|链路)|(?:stage|link|station|hop)\s*(\d+)/i);
    if (ord)
        return a.stations[Number(ord[1] ?? ord[2]) - 1] ?? fail('没有这一站。Unknown station.');
    if (/首站|第一站|首跳|first (?:station|hop|stage|link)/i.test(raw))
        return a.stations[0];
    if (/末站|最后一站|最后1站|末跳|last (?:station|hop|stage|link)/i.test(raw))
        return a.stations.at(-1);
    const found = namesIn(a, raw);
    if (found.length === 1)
        return found[0];
    if (!found.length && a.stations.length === 1)
        return a.stations[0];
    if (/瓶颈|最慢|slowest|bottleneck/i.test(raw) && a.heavy.length === 1)
        return a.heavy[0].station;
    fail('请指明哪一站或第几跳。Name the station or link to change.');
}
function routeChange(a, raw, q) {
    const group = batchFor(a, raw);
    let route = [...group.route];
    const replacement = routes(raw);
    if (replacement.length) {
        if (replacement.length !== 1)
            fail('一次指定一批的新路线。Give one new route at a time.');
        route = replacement[0].names.map(name => a.stations.find(s => s.name === name || s.id === name)?.id ?? fail('路径中有未知站点 ' + name + '。Unknown station.'));
    }
    else if (/跳过|去掉|绕过|skip/i.test(raw)) {
        const station = stationFor(a, raw);
        if (!route.includes(station.id))
            fail('这批本来就不经过该站。That station is not on this route.');
        route = route.filter(s => s !== station.id);
    }
    else if (/调换|交换|swap/i.test(raw)) {
        const names = namesIn(a, raw);
        if (names.length !== 2 || names.some(s => !route.includes(s.id)))
            fail('请写出要交换的两个站名。Name two stations on this route.');
        route = route.map(id => id === names[0].id ? names[1].id : id === names[1].id ? names[0].id : id);
    }
    else if (/反过来|reverse/i.test(raw))
        route.reverse();
    else
        fail('请明确给出新路径，比如 A→C→D。Specify the new route as a sequence of station names.');
    if (!/忽略|不计|零|0\s*(?:ms|s|秒|分钟)/i.test(raw) && a.links.size && route.some((to, i) => i > 0 && !a.paths.has(edgeKey(route[i - 1], to))))
        fail('原题有站间转运。请写清新连接的传递时间，或说明忽略转运。Specify delay on the new connection.');
    const split = /最后(?:1|一)?(?:个)?(?:件|包|任务)|末件|末包|last (?:job|item|packet)/i.test(raw);
    return split ? splitLast(a, q.previous, group.id, route) : reroute(a, group.id, route);
}
function changed(a, raw, q) {
    const times = stageTimes(timeGroups(raw)), speed = rates(raw), sizes = packetSizes(raw);
    const timed = (unit = a.unit) => {
        if (times.length !== 1)
            fail('请给出新的时间和单位。Give the new time and unit.');
        return convert(times[0].value, times[0].unit, unit);
    };
    const timesOrScale = (n, u = a.unit) => times.length ? timed(u) : /翻倍|加倍|double/i.test(raw) ? n * 2 : /减半|halve/i.test(raw) ? n / 2 : timed(u);
    if (/运输|转运|搬运|站间|transfer|travel time/i.test(raw)) {
        const pair = namesIn(a, raw);
        if (pair.length !== 2)
            fail('请明确传递的两端。Name both transfer endpoints.');
        const [first, last] = [pair[0].id, pair[1].id];
        const path = a.paths.get(edgeKey(first, last));
        if (!path)
            fail('当前路线中没有这段传递。The current routes do not use this transfer.');
        return transferPatch(a, first, last, timed(path.link?.unit ?? a.unit));
    }
    if (/→|改走|换条|反过来|跳过|去掉|绕过|调换|交换|swap|skip|reroute|reverse/i.test(raw)) {
        const route = routeChange(a, raw, q);
        if (route)
            return route;
    }
    if (!editing.test(raw) && revisit.test(raw) && times.length) {
        const g = a.batches.find(b => b.inspect !== undefined) ?? a.batches[0];
        return simple(g.id, { inspect: timed(g.unit) });
    }
    if (/间隔|每隔|inter.arrival|every/i.test(raw)) {
        const g = batchFor(a, raw);
        return simple(g.id, { interval: timesOrScale(g.interval, g.unit) });
    }
    if (/时钟|节拍|clock/i.test(raw)) {
        const g = batchFor(a, raw);
        return simple(g.id, { clock: /最慢|slowest/i.test(raw) ? 'slowest' : timed(g.unit) });
    }
    if (sizes.length || /包长|每包|packet size/i.test(raw) && !speed.length) {
        const g = batchFor(a, raw);
        if (!g.bits || sizes.length > 1)
            fail('请给出这一批的新包长。Give the new packet length for this batch.');
        const n = sizes[0], bits = n?.bytes !== undefined ? n.bytes * 8 : n?.bits ?? timesOrScale(g.bits);
        return simple(g.id, g.bytes === undefined ? { bits } : { bytes: bits / 8 });
    }
    const cap = raw.match(/(\d+)\s*(?:个|台|名)?\s*(?:台|并行|个窗口|窗口|工位|机器|设备|服务台|服务器|workers?|machines?|servers?|lanes?)/i)
        ?? raw.match(/(?:容量|并行数|capacity).{0,8}?(\d+)/i);
    if (cap || /增开|多开|新增|加1台|add (?:a|one|1)/i.test(raw)) {
        const s = stationFor(a, raw);
        const value = Number(cap?.[1] ?? 1);
        const more = /增开|多开|新增|加1台|加1个|add (?:a|one|1)/i.test(raw);
        return simple(s.id, { capacity: more ? s.capacity + value : value });
    }
    const batchCount = jobCounts(raw);
    const n = raw.match(/(?:任务|工件|数量|件数|包数|分组).{0,6}?(?:改到|换成|改为|改成|变成)\s*(\d+)\s*个?$/);
    if (!batchCount.length && n)
        batchCount.push(Number(n[1]));
    if (batchCount.length === 1 && !times.length && !speed.length) {
        const g = batchFor(a, raw);
        return simple(g.id, { count: batchCount[0] });
    }
    const s = stationFor(a, raw);
    if (/传播|propagation|出站延时/i.test(raw)) {
        if (s.distance !== undefined)
            fail('原题用距离和速度算传播时间，请保持这组条件。This link uses distance and speed.');
        return simple(s.id, { delay: timesOrScale(s.delay ?? 0, s.unit) });
    }
    if (speed.length || /速率|带宽|rate|bandwidth/i.test(raw)) {
        if (!s.rate || speed.length > 1)
            fail('请给出这一跳的新速率。Provide one link rate.');
        return simple(s.id, { rate: speed[0] ?? timesOrScale(s.rate) });
    }
    if (!s.service)
        fail('这条链路的发送时间由包长和速率计算。Change packet length or rate.');
    return simple(s.id, { service: timesOrScale(s.service, s.unit) });
}
export function follow(q) {
    const old = q.previous;
    if (old?.domain !== 'flow')
        return;
    const raw = clean(q.text), zh = q.zh;
    if (!editing.test(raw) && !revisit.test(raw))
        return;
    const a = schedule(resolved(old));
    if (!editing.test(raw) && !timeGroups(raw).length) {
        if (/最长等待|谁等得最久|longest wait/i.test(raw)) {
            const j = a.maxWait;
            const say = zh ? '最长累计等待是 ' + a.timer.withUnit(j.waiting) + '，' + item(a, j, zh) + ' 达到了这个值。'
                : 'The longest total wait is ' + a.timer.withUnit(j.waiting) + '. ' + item(a, j, zh) + ' has this wait.';
            return { steps: [{ say, do: { type: 'revise', target: old.id, at: a.frame(j.done), focus: [j.batch.id] } }] };
        }
        const bottleneck = /瓶颈|最慢|限制吞吐|bottleneck/i.test(raw);
        const wait = /排队|等|wait/i.test(raw) && a.firstWait;
        if (!wait && !bottleneck && /排队|wait/i.test(raw)) {
            return { steps: [{ say: zh ? '每一件到站时都有空位，整批没有排队。' : 'A server was available at every arrival. Nobody queued.', do: { type: 'revise', target: old.id, at: a.end } }] };
        }
        const at = bottleneck ? a.end : wait ? a.frame(wait.arrival) : a.frame(a.first.done);
        const say = bottleneck ? capacityReason(a, zh) : wait ? queueReason(a, wait, zh) : describe(a, snapshot(a, at), zh);
        const action = { type: 'revise', target: old.id, at, focus: bottleneck ? a.heavy.map(x => x.station.id) : wait ? [wait.station] : [a.first.batch.id] };
        return { steps: [{ say, do: action }] };
    }
    const patch = changed(a, raw, q);
    const { schedule: next, op } = changeScene(old, patch);
    const inspect = patch.set?.some(x => x.inspect !== undefined) && next.inspect !== undefined;
    op.at = inspect ? next.frame(next.inspect) : next.end;
    const before = a.timer.withUnit(a.last.done), after = next.timer.withUnit(next.last.done);
    const frame = snapshot(next, op.at);
    const request = /排队|等待|waiting|queue/i.test(raw);
    const queued = frame.waiting.map(x => item(next, x.job, zh) + ' @ ' + next.indexed.get(x.visit.station).name);
    const waiting = queued.length ? (zh ? '正在排队的有 ' : 'Waiting ') + queued.join(zh ? '，' : ', ') : (zh ? '这时没人排队，正在处理的不算等待。' : 'Nobody is waiting. Items in service do not count.');
    const say = inspect ? (request ? waiting : describe(next, frame, zh)) : zh ? '原来全部完成在 ' + before + '。换条件后是 ' + after + '。'
        : 'All items used to finish at ' + before + '. With the change, they finish at ' + after + '.';
    return { steps: [{ say, do: op }] };
}
//# sourceMappingURL=flow-edit.js.map