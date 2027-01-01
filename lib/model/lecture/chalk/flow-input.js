import { clock, decimal, divide, duration, measured, timeUnit, zero } from './flow-time.js';
export const limits = { stations: 20, capacity: 12, visits: 24, jobs: 128, operations: 1800, groups: 12 };
const keys = new Map([
    ['station', ['name', 'unit', 'service', 'capacity', 'rate', 'delay', 'distance', 'speed']],
    ['link', ['from', 'to', 'delay', 'unit']],
    ['batch', ['name', 'route', 'count', 'start', 'interval', 'unit', 'arrivals', 'bits', 'bytes', 'clock', 'ask', 'inspect']],
]);
export function fail(message) { throw new Error(message); }
export function symptom(err) { return err instanceof Error ? err.message : '请核对流程。Check the process.'; }
export const edgeKey = (from, to) => from + '→' + to;
const required = (p, k) => p.id + '.' + k;
function amount(raw, description, positive = false) {
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || positive && raw === 0 || raw > 1e12 || raw > 0 && raw < 1e-12)
        fail(description + (positive ? ' 需要正数。Positive value required.' : ' 需要非负数。Nonnegative value required.') + ' 10⁻¹²…10¹².');
    return raw;
}
function count(raw, description, max) {
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1 || raw > max)
        fail(description + ' 需要 1–' + max + ' 的整数。Use an integer in range.');
    return raw;
}
function displayName(p, fallback) {
    if (p.name === undefined)
        return fallback;
    if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 40)
        fail(p.id + ' 请用 1–40 个字符命名。Names must have 1–40 characters.');
    return p.name.trim();
}
function station(p, base) {
    const name = displayName(p, p.id), unit = timeUnit(p.unit ?? base);
    const capacity = p.capacity === undefined ? 1 : count(p.capacity, required(p, 'capacity'), limits.capacity);
    if ((p.service === undefined) === (p.rate === undefined))
        fail(p.id + ' 只填单件用时 service 或链路速率 rate（Mb/s）之一。Supply exactly one of service time or link rate.');
    const service = p.service === undefined ? undefined : amount(p.service, required(p, 'service'), true);
    const rate = p.rate === undefined ? undefined : amount(p.rate, required(p, 'rate'), true);
    const distance = p.distance === undefined ? undefined : amount(p.distance, required(p, 'distance'));
    const speed = p.speed === undefined ? undefined : amount(p.speed, required(p, 'speed'), true);
    if ((distance === undefined) !== (speed === undefined) || distance !== undefined && p.delay !== undefined)
        fail(p.id + ' 传输后延时只填 delay，或同时给 distance（m）和 speed（m/s）。Specify delay or both distance and speed.');
    if (rate !== undefined && p.delay === undefined && distance === undefined)
        fail(p.id + ' 还缺传播时延。若题目忽略传播，明确写 delay:0。Provide propagation delay, or explicitly use 0 if ignored.');
    const delay = p.delay === undefined ? undefined : amount(p.delay, required(p, 'delay'));
    const transit = distance !== undefined && speed !== undefined ? divide(decimal(distance), decimal(speed)) : measured(delay ?? 0, unit);
    return { id: p.id, name, unit, service, rate, capacity, distance, speed, delay, transit };
}
function transfer(p, names, base) {
    const from = p.from, to = p.to;
    if (typeof from !== 'string' || typeof to !== 'string' || !names.has(from) || !names.has(to))
        fail(p.id + ' 的两端须引用现有站点。Use existing stations for both endpoints.');
    const unit = timeUnit(p.unit ?? base), delay = amount(p.delay, required(p, 'delay'));
    return { id: p.id, from, to, delay, unit, travel: measured(delay, unit) };
}
function batch(p, names, base, order) {
    const unit = timeUnit(p.unit ?? base);
    const route = p.route === undefined ? [...names] : p.route;
    if (!Array.isArray(route) || !route.length || route.length > limits.visits || route.some(x => typeof x !== 'string' || !names.has(x)))
        fail(p.id + ' 按经过顺序给出 1–' + limits.visits + ' 个站点 id。Route entries must be existing station IDs.');
    let times;
    if (p.arrivals !== undefined) {
        if (!Array.isArray(p.arrivals) || p.start !== undefined || p.interval !== undefined || p.count !== undefined && p.arrivals.length !== p.count)
            fail(p.id + ' 到达时间表不能与 start、interval 或矛盾的 count 同用。Use either arrivals or start/interval.');
        times = p.arrivals.map(t => amount(t, required(p, 'arrivals')));
    }
    const n = count(p.count ?? times?.length, required(p, 'count'), limits.jobs);
    const start = amount(p.start ?? 0, required(p, 'start')), interval = amount(p.interval ?? 0, required(p, 'interval'));
    if (p.bytes !== undefined && p.bits !== undefined)
        fail(p.id + ' 包长只填 bytes 或 bits。Specify packet size once.');
    const bytes = p.bytes === undefined ? undefined : count(p.bytes, required(p, 'bytes'), 1e12);
    const bits = bytes !== undefined ? 8 * bytes : p.bits === undefined ? undefined : count(p.bits, required(p, 'bits'), 1e12);
    const ask = p.ask;
    if (ask !== undefined && ask !== 'first' && ask !== 'last' && ask !== 'wait' && ask !== 'bottleneck')
        fail('问题类型选 first、last、wait 或 bottleneck。Unknown prediction target.');
    const inspect = p.inspect === undefined ? undefined : amount(p.inspect, required(p, 'inspect'));
    const cycle = p.clock === 'slowest' ? 'slowest' : p.clock === undefined ? undefined : amount(p.clock, required(p, 'clock'), true);
    return { id: p.id, name: displayName(p, p.id), unit, route: route, order, count: n, start, interval, times, bytes, bits, ask: ask, cycle, inspect };
}
export function assemble(scene) {
    const source = scene.parts.filter(p => p.kind === 'station'), loads = scene.parts.filter(p => p.kind === 'batch');
    if (!source.length || source.length > limits.stations)
        fail('请给出 1–20 个 station。Supply 1–20 stations.');
    if (!loads.length || loads.length > limits.groups)
        fail('请给出 1–12 个 batch，写明件数和经过的站点。Supply 1–12 batches with counts and routes.');
    const ids = new Set();
    for (const p of scene.parts) {
        const fields = keys.get(p.kind);
        if (!fields)
            fail(p.id + ' 请用 station、link 或 batch。Unknown process part.');
        if (ids.has(p.id))
            fail(p.id + ' 出现重复标识。Duplicate ID.');
        ids.add(p.id);
        const extra = Object.keys(p).filter(k => k !== 'id' && k !== 'kind' && !fields.includes(k));
        if (extra.length)
            fail(p.id + ' 不支持字段 ' + extra.join(', ') + '. Supported fields: ' + fields.join(', ') + '.');
    }
    const network = source.some(p => p.rate !== undefined);
    const unit = timeUnit(source.find(p => p.unit !== undefined)?.unit ?? scene.parts.find(p => p.unit !== undefined)?.unit ?? (network ? 'ms' : 's'));
    const stations = source.map(p => station(p, unit));
    const names = new Set(stations.map(s => s.id));
    if (new Set(stations.map(s => s.name)).size !== stations.length)
        fail('站点不能同名。请给每一站单独命名。Give each station a distinct name.');
    const indexed = new Map(stations.map(s => [s.id, s]));
    const batches = loads.map((p, i) => batch(p, names, unit, i));
    if (new Set(batches.map(g => g.name)).size !== batches.length)
        fail('请给各批次分别命名。Use distinct batch names.');
    if (batches.reduce((s, g) => s + g.count, 0) > limits.jobs || batches.reduce((s, g) => s + g.count * g.route.length, 0) > limits.operations)
        fail('这张图最多 128 件、1800 次处理。At most 128 items and 1800 operations per board.');
    const links = new Map();
    for (const p of scene.parts.filter(p => p.kind === 'link')) {
        const edge = transfer(p, names, unit), key = edgeKey(edge.from, edge.to);
        if (links.has(key))
            fail(key + ' 这段传输时间重复。Specify a transfer only once.');
        if (indexed.get(edge.from).transit.n && edge.travel.n)
            fail(key + ' 起点已经写了延时，不能重复计算。Avoid duplicate post-service delays.');
        links.set(key, edge);
    }
    const traversed = new Set(), rates = new Map(), times = [];
    let q;
    let cycle, inspect;
    for (const g of batches) {
        if (g.ask !== undefined && q !== undefined && g.ask !== q)
            fail('一张图只问一个预测问题。Use the same prediction target.');
        q = g.ask ?? q;
        if (g.inspect !== undefined) {
            if (inspect)
                fail('一次只查看一个指定时刻。Use a single observation time.');
            inspect = measured(g.inspect, g.unit);
            times.push(inspect);
        }
        const usesRate = g.route.some(s => indexed.get(s).rate !== undefined);
        if (usesRate !== (g.bits !== undefined))
            fail(g.id + (usesRate ? ' 经过链路，请给出每包 bytes 或 bits。Supply packet length.' : ' 未经过按速率发送的链路，请不要填包长。Packet sizes require a rate.'));
        times.push(measured(g.start, g.unit), measured(g.interval, g.unit), ...(g.times ?? []).map(t => measured(t, g.unit)));
        for (const [i, id] of g.route.entries()) {
            const s = indexed.get(id), next = g.route[i + 1];
            if (next)
                traversed.add(edgeKey(id, next));
            const d = s.service !== undefined ? measured(s.service, s.unit) : duration(g.bits, s.rate);
            rates.set(edgeKey(g.id, id), d);
            times.push(d);
        }
        if (g.cycle !== undefined) {
            if (batches.length !== 1 || network || links.size || stations.some(s => s.capacity !== 1 || s.transit.n !== 0n) || new Set(g.route).size !== g.route.length)
                fail('同步流水只支持单批、不重复的单工位路径，不叠加单独传输。Clocked mode requires one simple route with single servers and no transfers.');
            const longest = g.route.map(id => rates.get(edgeKey(g.id, id))).reduce((a, b) => a.n * b.d >= b.n * a.d ? a : b, zero);
            cycle = g.cycle === 'slowest' ? longest : measured(g.cycle, g.unit);
            if (cycle.n * longest.d < longest.n * cycle.d)
                fail('时钟短于最慢一级，不能保证采到正确结果。The period is shorter than the slowest stage.');
            times.push(cycle);
        }
    }
    for (const key of links.keys())
        if (!traversed.has(key))
            fail(key + ' 没有批次经过，请核对 route。A link must belong to at least one route.');
    const transfers = [...links.values()];
    const timer = clock([unit, ...stations.map(s => s.unit), ...batches.map(g => g.unit), ...transfers.map(t => t.unit)], [...times, ...stations.map(s => s.transit), ...transfers.map(t => t.travel)]);
    return { stations, batches, indexed, network, links, unit, timer, rates, inspect: inspect ? timer.ticks(inspect) : undefined, ask: q ?? 'last', cycle: cycle ? timer.ticks(cycle) : undefined };
}
//# sourceMappingURL=flow-input.js.map