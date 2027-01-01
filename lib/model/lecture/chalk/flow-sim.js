import { assemble, edgeKey } from './flow-input.js';
import { measured, maxTick, minTick, numeric, orderTick } from './flow-time.js';
const higher = (a, b) => orderTick(a.work * BigInt(b.station.capacity), b.work * BigInt(a.station.capacity));
function align(at, period) {
    return period === undefined ? at : (at + period - 1n) / period * period;
}
function freeLane(free, at) {
    let best = 0;
    for (let i = 0; i < free.length; i++) {
        if (free[i] <= at)
            return i;
        if (free[i] < free[best])
            best = i;
    }
    return best;
}
/** Event times remain exact, including ties. An assigned server is occupied over [start,finish).
 * Service is strictly positive, so all same-time arrivals are already known before dispatch.
 * Simultaneous arrivals use batch declaration order, then item index. */
export function schedule(scene) {
    const input = assemble(scene);
    const { stations, batches, links, timer, rates, cycle } = input;
    const jobs = [], pools = new Map(), paths = new Map();
    for (const station of stations)
        pools.set(station.id, { station, free: Array(station.capacity).fill(0n), visits: [], work: 0n, occupied: 0n, waiting: 0n });
    for (const batch of batches) {
        for (let serial = 0; serial < batch.count; serial++) {
            const release = batch.times ? timer.ticks(measured(batch.times[serial], batch.unit))
                : timer.ticks(measured(batch.start, batch.unit)) + BigInt(serial) * timer.ticks(measured(batch.interval, batch.unit));
            jobs.push({ index: jobs.length, serial, batch, release, visits: [], done: release, waiting: 0n });
        }
        batch.route.forEach((from, i) => {
            const to = batch.route[i + 1], key = edgeKey(from, to ?? ''), link = links.get(key);
            const lag = timer.ticks(input.indexed.get(from).transit) + (link ? timer.ticks(link.travel) : 0n);
            const path = paths.get(key);
            if (path) {
                if (!path.batches.includes(batch.id))
                    path.batches.push(batch.id);
            }
            else
                paths.set(key, { from, to, key, link, lag, batches: [batch.id] });
        });
    }
    const pending = [...jobs];
    const operations = [];
    while (pending.length) {
        // One pending arrival per item. No downstream reservations before the actual arrival.
        let best = 0;
        for (let i = 1; i < pending.length; i++) {
            const next = pending[i], early = pending[best];
            if (next.done < early.done || next.done === early.done && next.index < early.index)
                best = i;
        }
        const job = pending.splice(best, 1)[0], { route } = job.batch, step = job.visits.length;
        const station = route[step], pool = pools.get(station), next = route[step + 1];
        const arrival = job.done, lane = freeLane(pool.free, arrival);
        const start = align(maxTick(arrival, pool.free[lane]), cycle);
        const service = timer.ticks(rates.get(edgeKey(job.batch.id, station)));
        const ready = start + service, finish = cycle ? start + cycle : ready;
        const delivered = finish + paths.get(edgeKey(station, next ?? '')).lag;
        const visit = { job: job.index, step, station, next, lane, arrival, start, ready, finish, delivered };
        pool.free[lane] = finish;
        pool.work += service;
        pool.occupied += finish - start;
        pool.waiting += start - arrival;
        pool.visits.push(visit);
        operations.push(visit);
        job.visits.push(visit);
        job.waiting += start - arrival;
        job.done = delivered;
        if (next)
            pending.push(job);
    }
    const order = jobs.toSorted((a, b) => orderTick(a.done, b.done) || a.index - b.index);
    const first = order[0], last = order.at(-1);
    const maxWait = jobs.reduce((a, j) => a.waiting >= j.waiting ? a : j);
    const innerWait = operations.find(o => o.step > 0 && o.start > o.arrival);
    const firstWait = innerWait ?? operations.find(o => o.start > o.arrival);
    const firstTrip = operations.find(o => o.delivered > o.finish);
    const all = [...pools.values()], largest = all.reduce((a, b) => higher(a, b) >= 0 ? a : b);
    const heavy = all.filter(a => higher(a, largest) === 0);
    const uniform = batches.every(g => g.bits === batches[0].bits && g.route.join('→') === batches[0].route.join('→'))
        && new Set(batches[0].route).size === batches[0].route.length;
    const concurrent = cycle !== undefined || uniform;
    const saturation = cycle ?? (uniform ? largest.work / BigInt(jobs.length) : undefined);
    const longest = largest.station;
    const supplyBound = batches.length === 1 && !batches[0].times && jobs.length > 1 && saturation !== undefined
        && timer.ticks(measured(batches[0].interval, batches[0].unit)) * BigInt(cycle ? 1 : longest.capacity) > saturation;
    // Include each change of ownership and a few interior positions. Never approximate an event time.
    const events = new Set([0n]);
    if (input.inspect !== undefined)
        events.add(input.inspect);
    for (const o of operations) {
        events.add(o.arrival);
        events.add(o.start);
        events.add(o.ready);
        events.add(o.finish);
        events.add(o.delivered);
    }
    const points = [...events].sort(orderTick);
    const marks = new Set(points);
    if (firstWait)
        marks.add((firstWait.arrival + firstWait.start) / 2n);
    const slack = operations.find(o => o.ready < o.finish);
    if (slack)
        marks.add((slack.ready + slack.finish) / 2n);
    if (points.length < 70) {
        for (const o of operations) {
            if (o.delivered > o.finish)
                marks.add((o.delivered + o.finish) / 2n);
        }
        if (points.length < 24)
            for (let i = 1; i < points.length; i++)
                marks.add((points[i] + points[i - 1]) / 2n);
    }
    const timeline = [...marks].sort(orderTick);
    const frame = (t) => timeline.indexOf(t);
    const end = timeline.length - 1;
    return { ...input, jobs, operations, paths, pools, order, first, last, maxWait, firstWait, firstTrip, innerWait, heavy, uniform, concurrent, supplyBound, points, timeline, frame, end };
}
export function position(job, t) {
    if (t < job.release)
        return { job, state: 'future', fraction: 0 };
    if (t >= job.done)
        return { job, state: 'complete', fraction: 1 };
    const visit = job.visits.find(v => v.delivered > t);
    if (t < visit.start)
        return { job, visit, state: 'queue', fraction: 0 };
    if (t < visit.ready)
        return { job, visit, state: 'busy', fraction: numeric(t - visit.start, visit.ready - visit.start) };
    if (t < visit.finish)
        return { job, visit, state: 'hold', fraction: 1 };
    return { job, visit, state: 'moving', fraction: numeric(t - visit.finish, visit.delivered - visit.finish) };
}
export function snapshot(a, at = a.end) {
    const time = a.timeline[at];
    if (time === undefined)
        throw new Error('时刻超出当前流程范围。Choose a frame from 0 to ' + a.end + '.');
    const items = a.jobs.map(j => position(j, time));
    const active = items.filter(i => i.state === 'busy' || i.state === 'hold');
    const moving = items.filter(i => i.state === 'moving');
    const waiting = items.filter(i => i.state === 'queue').sort((x, y) => orderTick(x.visit.arrival, y.visit.arrival) || x.job.index - y.job.index);
    const done = a.order.filter(j => j.done <= time);
    const future = items.filter(i => i.state === 'future');
    const queue = waiting.find(x => x.visit.step > 0) ?? waiting[0];
    const encounters = a.operations.filter(v => v.start === time);
    const traveled = moving.find(i => i.visit?.next !== undefined) ?? moving[0];
    const occupied = new Map(a.stations.map(s => [s.id, {
            active: active.filter(x => x.visit.station === s.id).sort((x, y) => x.visit.lane - y.visit.lane),
            waiting: waiting.filter(x => x.visit.station === s.id),
            used: a.pools.get(s.id).visits.reduce((t, v) => t + maxTick(0n, minTick(time, v.finish) - v.start), 0n),
        }]));
    return { time, at, items, active, moving, waiting, done, future, queue, encounters, traveled, occupied };
}
//# sourceMappingURL=flow-sim.js.map