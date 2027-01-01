import { decimal, numeric, textNumber } from './flow-time.js';
import { schedule, snapshot } from './flow-sim.js';
export const batchName = (g, zh) => g.name === g.id ? (zh ? '批次 ' : 'Batch ') + (g.order + 1) : g.name;
export function item(a, j, zh) {
    if (a.batches.length === 1 && j.batch.name === j.batch.id)
        return zh ? '第 ' + (j.serial + 1) + (a.network ? ' 包' : ' 件') : (a.network ? 'Packet ' : 'Item ') + (j.serial + 1);
    return j.batch.name === j.batch.id ? tag(a, j) : j.batch.name + (j.batch.count === 1 ? '' : '·' + (j.serial + 1));
}
export function tag(a, j) {
    if (a.batches.length === 1)
        return String(j.serial + 1);
    return String.fromCharCode(65 + j.batch.order) + (j.batch.count > 1 ? String(j.serial + 1) : '');
}
export const namedRoute = (a, g) => g.route.map(s => a.indexed.get(s).name).join(' → ');
export function conditions(a, s, zh) {
    let txt = s.name + ' · ' + (s.rate !== undefined ? s.rate + ' Mb/s' : s.service + ' ' + s.unit);
    if (s.capacity > 1)
        txt += zh ? ' × ' + s.capacity + ' 并行' : ' × ' + s.capacity + ' servers';
    if (s.distance !== undefined)
        txt += ' · ' + s.distance + ' m / ' + s.speed + ' m/s';
    else if (s.delay !== undefined)
        txt += (zh ? ' · 传递 ' : ' · travel ') + s.delay + ' ' + s.unit;
    return txt;
}
export function released(g, zh) {
    if (g.times)
        return (zh ? '到达 ' : 'arrival ') + g.times.join(zh ? '、' : ', ') + ' ' + g.unit;
    if (g.count === 1)
        return (zh ? '到达 ' : 'arrival ') + g.start + ' ' + g.unit;
    const t = g.start === 0 ? '' : g.start + ' ' + g.unit + (zh ? ' 起，' : ' on, ');
    return t + (g.interval === 0 ? (zh ? '一起到达' : 'all together') : (zh ? '间隔 ' : 'every ') + g.interval + ' ' + g.unit);
}
export function shipment(g, zh) {
    return g.bits === undefined ? g.count + (zh ? ' 件' : ' item' + (g.count === 1 ? '' : 's')) : g.count + (zh ? ' 包' : ' packet' + (g.count === 1 ? '' : 's')) + ' × ' + (g.bytes !== undefined ? g.bytes + ' B' : g.bits + ' bit');
}
export function inventory(a, s, zh) {
    return (zh ? '未到 ' + s.future.length + '，等待 ' + s.waiting.length + '，占用工位 ' + s.active.length + '，途中 ' + s.moving.length + '，完成 ' + s.done.length
        : 'Not yet here ' + s.future.length + ', waiting ' + s.waiting.length + ', at stations ' + s.active.length + ', moving ' + s.moving.length + ', finished ' + s.done.length)
        + ' = ' + a.jobs.length;
}
export function capacityReason(a, zh) {
    const names = a.heavy.map(p => p.station.name).join(zh ? '、' : ', ');
    const first = a.heavy[0], val = a.timer.withUnit;
    if (a.cycle)
        return zh ? '最长处理在 ' + names + '，每级都要等到 ' + val(a.cycle) + ' 的节拍边界才交接。'
            : 'The longest work is at ' + names + '. Handoffs happen only at ' + val(a.cycle) + ' clock boundaries.';
    if (!a.uniform)
        return zh ? names + ' 的总处理时间除以并行数最大。各批走法不同，完成次序要按实际到达算。'
            : names + ' has the most work per server. Different routes make the arrival order matter.';
    const scale = a.timer.base(a.unit) * BigInt(first.station.capacity) * BigInt(a.jobs.length);
    const period = textNumber(numeric(first.work, scale)), r = decimal(Number(period));
    const rate = (r.n * scale === r.d * first.work ? '' : '≈') + period + ' ' + a.unit;
    const label = zh ? '持续供料时，' + names + ' 限制长期产量，平均每件至少需要 ' + rate + '。'
        : 'With a steady supply, the limit comes from ' + names + '. Allow at least ' + rate + ' per item on average.';
    return label + (a.supplyBound ? (zh ? '这里来料更慢。' : ' The input is slower here.') : '');
}
export function queueReason(a, v, zh) {
    const name = item(a, a.jobs[v.job], zh), station = a.indexed.get(v.station).name;
    const show = a.timer.withUnit;
    return zh ? name + ' 在 ' + show(v.arrival) + ' 到 ' + station + '，到 ' + show(v.start) + ' 才能开始，共需等 ' + show(v.start - v.arrival) + '。'
        : name + ' reaches ' + station + ' at ' + show(v.arrival) + ', starts at ' + show(v.start) + ' and waits ' + show(v.start - v.arrival) + '.';
}
export function transitReason(a, v, zh) {
    const origin = a.indexed.get(v.station), j = a.jobs[v.job], name = item(a, j, zh);
    const dest = v.next ? a.indexed.get(v.next).name : zh ? '终点' : 'the destination';
    const t = a.timer.withUnit;
    if (origin.rate !== undefined) {
        return zh ? name + ' 的末比特在 ' + t(v.finish) + ' 离开发送器，到 ' + t(v.delivered) + ' 才到 ' + dest + '。传播不占着发送器。'
            : name + ' frees the transmitter at ' + t(v.finish) + '. Its last bit reaches ' + dest + ' at ' + t(v.delivered) + '.';
    }
    return zh ? name + ' 在 ' + t(v.finish) + ' 离开 ' + origin.name + '，还要走 ' + t(v.delivered - v.finish) + ' 才到 ' + dest + '。'
        : name + ' leaves ' + origin.name + ' at ' + t(v.finish) + ' and travels another ' + t(v.delivered - v.finish) + ' to ' + dest + '.';
}
export function conclusion(a, zh) {
    const t = a.timer.withUnit;
    if (a.jobs.length === 1)
        return zh ? '从 ' + t(a.first.release) + ' 到 ' + t(a.first.done) + '，用时 ' + t(a.first.done - a.first.release) + '。'
            : 'From ' + t(a.first.release) + ' to ' + t(a.first.done) + ', elapsed time is ' + t(a.first.done - a.first.release) + '.';
    const total = zh ? (a.network ? '首包在 ' : '首件在 ') + t(a.first.done) + (a.network ? ' 到达，全部到达是 ' : ' 完成，全部完成是 ') + t(a.last.done) + '。'
        : 'First completion at ' + t(a.first.done) + ', all finished at ' + t(a.last.done) + '.';
    return total + (a.stations.length > 1 ? capacityReason(a, zh) : a.maxWait.waiting > 0n ?
        (zh ? item(a, a.maxWait, zh) + ' 累计等了 ' + t(a.maxWait.waiting) + '。' : item(a, a.maxWait, zh) + ' waited ' + t(a.maxWait.waiting) + ' in total.') : '');
}
export function predict(a, zh) {
    if (a.ask === 'bottleneck' && a.stations.length > 1 && a.stations.length <= 10) {
        const choices = a.stations.map(s => s.name);
        choices.push(zh ? '有并列' : 'A tie');
        const value = a.heavy.length > 1 ? a.stations.length : a.stations.indexOf(a.heavy[0].station);
        const label = a.cycle ? (zh ? '哪一级处理时间最长？' : 'Which stage needs the longest processing time?')
            : a.uniform ? (zh ? '不缺来料时，哪一站限制长期产量？' : 'With a steady supply, which station limits throughput?')
                : (zh ? '哪一站的总工作量除以并行数最大？' : 'Which station has the greatest work per server?');
        return { choices, value, label };
    }
    const value = a.timer.value(a.ask === 'wait' ? a.maxWait.waiting : a.ask === 'first' ? a.first.done : a.last.done);
    const label = a.ask === 'wait' ? (zh ? '等得最久的一件累计等了多久？' : 'What is the largest cumulative wait of any item?')
        : a.ask === 'first' ? (zh ? '第一件在什么时刻到达终点？' : 'When is the first item delivered?')
            : a.network ? (zh ? '最后一包的末比特在什么时刻抵达？' : 'When does the last bit of the last packet arrive?')
                : (zh ? '从 0 开始计时，全部完成是几时？' : 'At what time is everything finished, measured from zero?');
    const rounded = Number(value.toPrecision(7));
    return { label: label + (rounded === value ? '' : zh ? '（取 7 位有效数字）' : ' (7 significant figures)'), value: rounded, unit: a.unit };
}
export function describe(a, f, zh) {
    if (f.at === a.end)
        return conclusion(a, zh);
    if (!f.active.length && !f.moving.length && !f.waiting.length && f.done.length)
        return zh ? '已经完成 ' + f.done.length + ' 件，这时各站都空闲。' : f.done.length + ' complete. All stations are idle.';
    if (!f.active.length && !f.moving.length && !f.waiting.length)
        return zh ? '这时还没有新任务到站。' : 'Nothing has arrived at this time.';
    const traveling = f.traveled;
    if (traveling && (!f.queue || f.queue.visit.step === 0))
        return transitReason(a, traveling.visit, zh);
    if (f.queue && f.queue.visit.step > 0)
        return queueReason(a, f.queue.visit, zh);
    const held = f.active.find(i => i.state === 'hold');
    if (held)
        return zh ? item(a, held.job, zh) + ' 这一段已经算完，时钟还没到交接点。'
            : item(a, held.job, zh) + ' has finished processing but must wait for the clock.';
    if (f.done.length && f.done.at(-1).done === f.time) {
        const name = item(a, f.done.at(-1), zh);
        return zh ? name + ' 刚到终点，已完成 ' + f.done.length + ' / ' + a.jobs.length + '。'
            : name + ' just finished. ' + f.done.length + ' / ' + a.jobs.length + ' are complete.';
    }
    const now = f.encounters.at(-1) ?? f.active.at(-1)?.visit;
    if (now) {
        const s = a.indexed.get(now.station), name = item(a, a.jobs[now.job], zh), time = a.timer.withUnit(now.ready - now.start);
        return zh ? name + ' 在 ' + s.name + (s.rate !== undefined ? ' 发送' : ' 处理') + '，这一步需要 ' + time + '。'
            : name + ' is at ' + s.name + '. ' + (s.rate !== undefined ? 'Transmission' : 'Processing') + ' takes ' + time + '.';
    }
    if (f.queue)
        return queueReason(a, f.queue.visit, zh);
    return inventory(a, f, zh);
}
export function study(scene, zh) {
    const a = schedule(scene), f = snapshot(a, scene.at), caption = describe(a, f, zh);
    const facts = [a.timer.withUnit(f.time), caption, inventory(a, f, zh)];
    for (const group of a.batches)
        facts.push(batchName(group, zh) + ' ' + shipment(group, zh) + ' · ' + released(group, zh) + ' · ' + namedRoute(a, group));
    for (const s of a.stations) {
        const here = f.occupied.get(s.id);
        const busy = here.active.map(i => tag(a, i.job)).join(',') || '—', queue = here.waiting.map(i => tag(a, i.job)).join(',') || '—';
        facts.push(conditions(a, s, zh) + (zh ? ' 占用 ' : ' busy ') + busy + (zh ? ' 等待 ' : ' waiting ') + queue);
    }
    if (f.done.length)
        facts.push((zh ? '完成 ' : 'Completed ') + f.done.map(j => tag(a, j) + '@' + a.timer.label(j.done)).join(', '));
    return { end: a.end, caption, facts, prediction: predict(a, zh) };
}
//# sourceMappingURL=flow-report.js.map