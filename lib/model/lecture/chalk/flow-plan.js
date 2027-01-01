import { clean, lineWords, outOfScope, packetWords, question, quiet, timeGroups } from './flow-read.js';
import { clocked, asynchronous } from './flow-describe.js';
import { production } from './flow-line.js';
import { packets } from './flow-network.js';
import { editing, follow, revisit } from './flow-edit.js';
import { fail, symptom } from './flow-input.js';
import { schedule, snapshot } from './flow-sim.js';
import { conclusion, describe, item, predict, queueReason, transitReason } from './flow-report.js';
const branching = /分(?:叉|支|流)|汇(?:合|流)|合流|两批|多批|branch|merg(?:e|ing)|two routes/i;
const queue = /排队|服务台|窗口|并行服务|queue|server|customers?|先来先服务/i;
const narrowTopic = /^.{0,6}(?:数据流|排队现象|(?:为什么|为何|怎么)(?:会|要)?排队|排队(?:一般)?(?:为什么|为何|怎么)(?:会)?(?:很久|这么久)|流程的?瓶颈(?:是什么)?|流水线瓶颈|生产节拍|排队等待|等待时间与吞吐量|数据包排队|queueing|data flow|process flow|pipeline throughput)[?？!！。.\s]*$/i;
const fifo = /先来先服务|先到先服务|FCFS/i;
const roleWords = /站点|批货|\d+\s*件|并行机|工件|服务时间|工时|个任务|个窗口|分组|数据包|到达时间|排队|任务经过|工厂|延迟|传送带|工作站|件产品|jobs?|items?|packets?|workers?|service|latency|bottleneck/i;
export function score(q) {
    if (!q.text.trim() || q.text.length > 3500 || quiet.test(q.text) || outOfScope.test(q.text))
        return 0;
    const raw = clean(q.text);
    if (q.previous?.domain === 'flow' && (editing.test(raw) || revisit.test(raw)))
        return 4;
    if (/(?:CPU|指令|处理器|微架构|pipeline hazard|computer architecture)/i.test(raw + ' ' + q.context) && !timeGroups(raw).length)
        return 0;
    if (/(?:框架|gitlab|github|jenkins|CI\/CD|编译|语法|搭建|如何实现|股票|调度策略|软件包|窗口函数|路由表|运行程序)/i.test(raw))
        return 0;
    if (packetWords.test(raw) || lineWords.test(raw))
        return 4;
    if (narrowTopic.test(q.text))
        return 3;
    if (fifo.test(raw) && !/(?:操作系统|调度|进程|OS\b)/i.test(q.context))
        return 3;
    if ((raw.includes('→') || queue.test(raw) || branching.test(raw)) && roleWords.test(raw) && timeGroups(raw).length)
        return 3;
    if (roleWords.test(raw) && timeGroups(raw).length && (lineWords.test(q.context) || packetWords.test(q.context)))
        return 2;
    return 0;
}
function example(raw, zh) {
    const ask = question(raw);
    const group = (names, times, count, unit, extras = {}) => {
        const stations = names.map((name, i) => ({ id: 's' + (i + 1), kind: 'station', name, service: times[i], unit }));
        return [...stations, { id: 'g1', kind: 'batch', count, route: stations.map(s => s.id), ask, ...extras }];
    };
    if (packetWords.test(raw)) {
        const stations = [8, 4, 12].map((rate, i) => ({ id: 's' + (i + 1), name: (zh ? '链路 ' : 'Link ') + (i + 1),
            kind: 'station', rate, delay: [1, 2, .5][i], unit: 'ms' }));
        return [...stations, { id: 'g1', kind: 'batch', count: 4, route: stations.map(s => s.id), bytes: 750, ask }];
    }
    if (branching.test(raw)) {
        const names = zh ? ['接单', '加工', '快检', '出库'] : ['Receive', 'Process', 'Check', 'Ship'];
        const nodes = group(names, [1, 5, 2, 2], 1, 'min').slice(0, -1);
        return [...nodes, { id: 'g1', kind: 'batch', name: zh ? '甲批' : 'A', route: ['s1', 's2', 's4'], count: 2, interval: 2, ask },
            { id: 'g2', kind: 'batch', name: zh ? '乙批' : 'B', route: ['s1', 's3', 's4'], count: 2, start: 1, interval: 2 }];
    }
    if (queue.test(raw) && !/流水线|工位|pipeline|process line/i.test(raw)) {
        const list = group([zh ? '服务台' : 'Desk'], [3], 5, 'min', { arrivals: [0, 1, 2, 3, 4] });
        if (/多|并行|parallel|servers/i.test(raw))
            list[0].capacity = 2;
        return list;
    }
    const data = /数据|data|管道/i.test(raw);
    const names = data ? (zh ? ['读入', '处理', '写回'] : ['Read', 'Process', 'Write']) : (zh ? ['切割', '打磨', '装配'] : ['Cut', 'Polish', 'Assemble']);
    const sync = clocked.test(raw) && !asynchronous.test(raw);
    const line = group(names, [2, 5, 1], 4, data ? 'ms' : 's', sync ? { clock: 'slowest' } : {});
    if (!sync && /并行|parallel/i.test(raw))
        line[1].capacity = 2;
    return line;
}
export function inputs(q) {
    const raw = clean(q.text);
    const rest = raw.replace(/1条生产线|1个例子|1个问题|讲1下/g, '');
    if (!/\d|→|(?:[A-Z甲乙丙丁][、,和]){1,}|分别|依次(?:是|经过|为)|given |through [A-Z]\b/.test(rest))
        return { parts: example(raw, q.zh), example: true };
    if (/并行线路|分配到空闲|自动选|最短队列|各走一半|额外开销|(?:寄存器|锁存器)(?:开销|延迟|时间)|同步.{1,10}异步|register overhead|dynamic routing/i.test(raw))
        fail('这里按指定路径和给定工时计算。请注明每批走哪条路，以及开销是否已计入。Give fixed routes and effective service times.');
    if (packetWords.test(raw))
        return packets(raw, q.zh);
    if (/\d+\s*(?:件|人|个任务)\s*每(?:秒|分钟|小时)|每(?:秒|分钟|小时)(?:来|到|进入|发出)?\s*\d+/.test(raw))
        fail('请把到达率写成明确的到达时刻或相邻间隔。Specify arrival times or a deterministic gap.');
    return { parts: production(raw) };
}
function opening(q, a, r) {
    const zh = q.zh;
    const first = r.example ? (zh ? '举个例子。' : 'For example, ') : '';
    if (r.justSend)
        return zh ? '这里仅求把这些比特送上链路的时间，不含传播。' : 'Only serialization is requested. Propagation is excluded.';
    if (a.network)
        return first + (zh ? '每跳先收齐整包再发。发送器发完末比特就能空出来，末比特这时还可能在路上。'
            : 'Each hop must receive the whole packet. The last bit can still be traveling after its transmitter becomes free.');
    if (a.cycle)
        return first + (zh ? '每级做完自己的计算，仍要等同一只钟到交接点。这里只算理想同步流水。'
            : 'A stage can finish its work early, but hands off only on the common clock. This is an ideal pipeline.');
    if (a.batches.length > 1)
        return first + (zh ? '沿每批自己的路线走。到了同一站，谁先到谁先用，同时到就按批次和件号排。'
            : 'Trace each route separately. At shared stations, earlier arrivals go first. Ties use batch then item order.');
    return first + (zh ? '各站做完就交给下一站，没空位才排队。先把一件走完的用时和整批完成的时刻分开。'
        : 'Stations hand off immediately and queue when all servers are occupied. Separate one item’s trip from the whole batch.');
}
function walk(q, p, r) {
    const a = schedule(p), zh = q.zh;
    const steps = [];
    const target = a.inspect !== undefined ? a.frame(a.inspect) : a.end;
    if (target > 0 && a.inspect === undefined && (a.jobs.length > 1 || a.stations.length > 1 || a.network))
        p.guess = predict(a, zh).label;
    steps.push({ say: opening(q, a, r), do: p });
    const stops = new Map();
    function seed(time, say, focus) {
        const at = a.frame(time);
        if (at > 0 && at < target && !stops.has(at) && stops.size < 3)
            stops.set(at, { say, focus });
    }
    if (a.firstTrip) {
        const v = a.firstTrip;
        seed(a.frame((v.finish + v.delivered) / 2n) >= 0 ? (v.finish + v.delivered) / 2n : v.finish, transitReason(a, v, zh), [v.station]);
    }
    if (a.cycle) {
        const early = a.operations.find(o => o.ready < o.finish);
        if (early)
            seed((early.ready + early.finish) / 2n, zh ? '这一级已在 ' + a.timer.withUnit(early.ready) + ' 做完。仍要等到 ' + a.timer.withUnit(early.finish) + '，下一站才能接手。'
                : 'This stage is ready at ' + a.timer.withUnit(early.ready) + ', but handoff must wait until ' + a.timer.withUnit(early.finish) + '.', [early.station]);
    }
    if (a.firstWait) {
        const v = a.firstWait;
        seed((v.arrival + v.start) / 2n, queueReason(a, v, zh), [v.station]);
    }
    if (a.batches.length > 1) {
        const diverge = a.operations.find(o => o.step > 0 && o.job === a.jobs.find(j => j.batch.order === 1)?.index);
        if (diverge) {
            const label = item(a, a.jobs[diverge.job], zh), name = a.indexed.get(diverge.station).name;
            seed(diverge.arrival, zh ? label + ' 到了 ' + name + '。它不用等另一条支路做完，汇合后再按到达时间排队。'
                : label + ' reaches ' + name + '. Routes proceed independently, then queue by arrival at shared stations.', [diverge.station]);
        }
    }
    if (a.first.done < a.last.done) {
        const completed = snapshot(a, a.frame(a.first.done)).done.length;
        seed(a.first.done, zh ? item(a, a.first, zh) + ' 在 ' + a.timer.withUnit(a.first.done) + ' 先到。此时还有 ' + (a.jobs.length - completed) + ' 件没完成。'
            : item(a, a.first, zh) + ' is delivered at ' + a.timer.withUnit(a.first.done) + '. ' + (a.jobs.length - completed) + ' remain unfinished.', [a.first.batch.id]);
    }
    if (!stops.size) {
        const v = a.operations.find(o => o.step > 0);
        if (v)
            seed(v.start, describe(a, snapshot(a, a.frame(v.start)), zh), [v.station]);
    }
    for (const [at, { say, focus }] of [...stops].sort((x, y) => x[0] - y[0]))
        steps.push({ say, do: { type: 'revise', target: p.id, at, focus } });
    const summary = a.inspect !== undefined ? describe(a, snapshot(a, target), zh) : conclusion(a, zh);
    steps.push({ say: summary, do: { type: 'revise', target: p.id, at: target, focus: a.inspect !== undefined ? [] : a.heavy.map(x => x.station.id) } });
    return { steps };
}
export function plan(q) {
    if (!score(q))
        return;
    try {
        const continuation = follow(q);
        if (continuation)
            return continuation;
        const source = inputs(q), net = source.parts.some(p => p.rate !== undefined);
        const title = net ? (q.zh ? '逐跳传输 · Store and forward' : 'Store and forward')
            : (q.zh ? '工位与排队 · Process flow' : 'Process flow');
        const board = { type: 'chalk', domain: 'flow', id: q.id, at: 0, title, parts: source.parts };
        if (source.example)
            board.example = true;
        return walk(q, board, source);
    }
    catch (error) {
        return { steps: [], why: symptom(error) };
    }
}
//# sourceMappingURL=flow-plan.js.map