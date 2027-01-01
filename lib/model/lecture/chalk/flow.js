import { assemble, symptom, edgeKey } from './flow-input.js';
import { measured } from './flow-time.js';
import { inputs, plan, score } from './flow-plan.js';
import { study as read } from './flow-report.js';
import { editing } from './flow-edit.js';
export function check(scene) {
    try {
        assemble(scene);
        return [];
    }
    catch (error) {
        return [symptom(error)];
    }
}
export function study(scene, zh) {
    try {
        return read(scene, zh);
    }
    catch (error) {
        return { caption: symptom(error), facts: [], end: 0 };
    }
}
const same = (a, b) => a.n * b.d === b.n * a.d;
function differentStation(x, y) {
    if (x.capacity !== y.capacity || x.rate !== y.rate)
        return true;
    if (x.service !== undefined && y.service !== undefined && !same(measured(x.service, x.unit), measured(y.service, y.unit)))
        return true;
    return false;
}
const release = (g, i) => {
    if (g.times)
        return measured(g.times[i], g.unit);
    const a = measured(g.start, g.unit), b = measured(g.interval, g.unit);
    return { n: a.n * b.d + b.n * a.d * BigInt(i), d: a.d * b.d };
};
/** Only compare known corresponding parts. A tutor may legitimately add stations or batches in stages. */
export function conflict(q, actual) {
    if (actual.domain !== 'flow' || !score(q) || editing.test(q.text))
        return;
    try {
        const given = inputs(q);
        if (given.example)
            return;
        const original = assemble({ ...actual, parts: given.parts }), current = assemble(actual);
        const zh = q.zh;
        const match = new Map();
        for (const currentStation of current.stations) {
            const s = original.stations.find(x => x.name === currentStation.name);
            if (s)
                match.set(currentStation.id, s);
        }
        if (original.batches.length === 1 && current.batches.length === 1) {
            const g = original.batches[0], c = current.batches[0];
            if (g.route.length === c.route.length) {
                for (let i = 0; i < c.route.length; i++) {
                    const old = original.indexed.get(g.route[i]), id = c.route[i];
                    if (match.has(id) && match.get(id) !== old)
                        return zh ? '经过的站点顺序与题目不同。' : 'The order of stations contradicts the route.';
                    match.set(id, old);
                }
            }
        }
        for (const [id, old] of match) {
            if (differentStation(old, current.indexed.get(id)))
                return zh ? old.name + ' 的工时、并行数、速率或传播延时与题设不符。'
                    : 'Check service time, capacity, rate or propagation at ' + old.name + '.';
        }
        for (const g of current.batches) {
            const old = original.batches.length === 1 && current.batches.length === 1 ? original.batches[0]
                : original.batches.find(b => b.name === g.name);
            if (!old)
                continue;
            if (g.bits !== old.bits)
                return zh ? '每包比特数与原题不符。别混淆 B 和 bit。' : 'Packet size differs. Check bytes versus bits.';
            if (g.count > old.count)
                return zh ? '任务数超过题设。' : 'Too many items.';
            if (g.count === old.count) {
                for (let i = 0; i < g.count; i++)
                    if (!same(release(g, i), release(old, i)))
                        return zh ? '到站时刻或批次间隔与题目不同。' : 'Arrival times or spacing differ.';
            }
            if (g.route.length === old.route.length && g.route.some((id, i) => match.has(id) && match.get(id).id !== old.route[i]))
                return zh ? '这批的路径与题目不同。' : 'This batch follows a different route.';
            const last = g.route.at(-1), orig = match.get(last);
            if (orig && orig.id === old.route.at(-1) && !same(orig.transit, current.indexed.get(last).transit))
                return zh ? '最后一站的出站延时与原题不符。' : 'Final post-service delay differs.';
            for (let i = 0; i < g.route.length - 1; i++) {
                const from = g.route[i], to = g.route[i + 1], a = match.get(from), b = match.get(to);
                if (!a || !b)
                    continue;
                const before = original.links.get(edgeKey(a.id, b.id)), after = current.links.get(edgeKey(from, to));
                const plus = (s, t) => t ? { n: s.n * t.d + t.n * s.d, d: s.d * t.d } : s;
                if (!same(plus(a.transit, before?.travel), plus(current.indexed.get(from).transit, after?.travel)) &&
                    (current.indexed.get(from).transit.n !== 0n || after || a.rate !== undefined))
                    return zh ? '站点间转运时间或传播延时不同。' : 'Transfer or propagation delay differs.';
            }
        }
        if (current.stations.length === original.stations.length && ((current.cycle === undefined) !== (original.cycle === undefined)
            || current.cycle !== undefined && original.cycle !== undefined && current.cycle * original.timer.base('s') !== original.cycle * current.timer.base('s')))
            return zh ? '同步时钟和做完就交接不能混算。核对节拍。' : 'The handoff mode or clock period differs.';
    }
    catch {
        return;
    }
    return;
}
export const engine = {
    domain: 'flow', score, plan, check, study, conflict,
    guide: 'flow 同钟排队/分流。station{name,service:单件用时,unit:"s"|"min"|"ms"等,capacity:并行数默认1}。可选 link{from,to,delay:转运}。batch{count:4,route:["a","b"],start:0,interval:0}，或用 arrivals 数组，按先到先服务；多批可分流再汇合。同步流水给 batch.clock 周期或 "slowest"。存储转发每跳 station 用 rate(Mb/s)+delay(传播，忽略写0)代替 service，batch 给 bytes 或 bits。可设 ask:"last"|"first"|"wait"|"bottleneck"。at=0 起点，随后按事件走。'
};
//# sourceMappingURL=flow.js.map