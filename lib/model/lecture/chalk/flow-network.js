import { fail } from './flow-input.js';
import { lengths, packetSizes, question, rates, speeds, stageTimes } from './flow-read.js';
import { arrivalFields, givenCount, routes, timing } from './flow-describe.js';
const repeat = (l, n, per, key) => {
    if (l.length === n)
        return l;
    if (per && l.length === 1)
        return Array(n).fill(l[0]);
    fail(key + ' 请给出每条链路各自的值，若相同请写明“每跳”。Give a value per link or explicitly use “each”.');
};
const missing = '存储转发还需要包数、每包长度、逐跳速率和传播时延。Supply packet count, size, each link rate and propagation delay.';
const ignore = /忽略传播|传播(?:延迟|时延)?(?:可忽略|不计|为零)|不(?:计|考虑)传播|(?:no|zero|ignore|neglect|without) propagation|propagation.{0,16}negligible/i;
const each = /每(?:跳|条|段|个链路|一跳|一条|一段)|同样|相同|各(?:跳|链路|段)|都|均|each|per hop|per link|all links|both links/i;
function linkNames(raw, n, zh) {
    const list = routes(raw);
    if (list.length === 1) {
        const route = list[0].names;
        if (route.length === n + 1)
            return route.slice(1).map((name, i) => route[i] + '→' + name);
        if (route.length === n)
            return route;
        fail('沿途节点数与链路数不匹配。Check the route and link count.');
    }
    if (list.length > 1)
        fail('多条数据路径请逐批给出站点引用和路径。Name the links and specify each packet route.');
    const arrows = [...raw.matchAll(/([A-Za-z]\d*|[甲乙丙丁])\s*(?:到|至)\s*([A-Za-z]\d*|[甲乙丙丁])/g)];
    if (arrows.length === n)
        return arrows.map(r => r[1] + '→' + r[2]);
    return Array.from({ length: n }, (_, i) => (zh ? '链路 ' : 'Link ') + (i + 1));
}
export function packets(raw, zh) {
    const tx = rates(raw), packages = packetSizes(raw), metres = lengths(raw), speed = speeds(raw);
    const t = timing(raw, true);
    if (!tx.length || !packages.length)
        fail(missing);
    if (packages.length > 1 || t.service.length || t.transfer.length || t.clock.length)
        fail('请把不同包长、额外处理站和各自路径分批写清。Separate different packet sizes, processing times and routes.');
    const expected = raw.match(/(?<!第|\d)(\d+)\s*(?:条|段|个|-)?\s*(?:链路|跳|links?\b|hops?\b)/i);
    const span = raw.match(/(?<!第|\d)(\d+)\s*(?:条|段).{0,24}?(?:链路|线路)/);
    const route = routes(raw);
    const implied = route.length === 1 && route[0].names.length > tx.length ? route[0].names.length - 1 : 0;
    const n = expected ? Number(expected[1]) : span ? Number(span[1]) : Math.max(tx.length, metres.length, stageTimes(t.prop).length, implied);
    if (n > 20 || n < 1)
        fail('链路数量请用 1 到 20 的整数。Use 1–20 links.');
    const names = linkNames(raw, n, zh);
    const clauses = raw.split(/[，。；;?!？]|,(?!\s*\d)/);
    const distributed = (matcher) => clauses.some(s => each.test(s) && matcher(s)
        && !/第\s*\d+\s*(?:条|跳|段|个链路)|(?:first|second|third) (?:hop|link)/i.test(s));
    const allRates = distributed(s => rates(s).length > 0) || /\d+\s*(?:条|段)\s*\d+(?:\.\d+)?\s*(?:[GMk]?b(?:ps|\/s)|兆[比位]).{0,5}链路/i.test(raw);
    const ratesPerHop = repeat(tx, n, allRates, '速率');
    const base = stageTimes(t.prop)[0]?.unit ?? 'ms';
    const fields = arrivalFields(t, base), count = givenCount(raw, fields.arrivals, true);
    if (count === undefined)
        fail(missing);
    let delays = stageTimes(t.prop);
    const justSend = /(?:传输时延|发送时延|串行化时间|serialization delay|transmission delay)/i.test(raw) && n === 1 && count === 1
        && !/端到端|到达|传播|收到|total|end.to.end|propagation/i.test(raw);
    if (metres.length || speed.length) {
        if (delays.length || ignore.test(raw))
            fail('已给出传播时间和距离条件，请明确采用哪组。Give delay directly or use distance and speed.');
    }
    else {
        if (ignore.test(raw) && delays.some(d => d.value !== 0))
            fail('题目同时要求忽略传播又给了非零延时。Conflicting propagation conditions.');
        if (!delays.length && (ignore.test(raw) || justSend))
            delays = names.map(() => ({ value: 0, unit: base }));
        if (delays.length === 1 && n > 1 && distributed(s => timing(s, true).prop.length > 0))
            delays = Array(n).fill(delays[0]);
        if (delays.length !== n)
            fail(missing);
    }
    const spans = metres.length || speed.length ? repeat(metres, n, distributed(s => lengths(s).length > 0), '距离') : undefined;
    const velocities = spans ? repeat(speed, n, true, '传播速度') : undefined;
    const stations = names.map((name, i) => {
        const d = delays[i];
        return { id: 's' + (i + 1), kind: 'station', name, rate: ratesPerHop[i], unit: d?.unit ?? base,
            ...d ? { delay: d.value } : { distance: spans[i], speed: velocities[i] } };
    });
    const load = { id: 'g1', kind: 'batch', count, route: stations.map(s => s.id), ...packages[0], ...fields, ask: question(raw) };
    return { parts: [...stations, load], justSend };
}
//# sourceMappingURL=flow-network.js.map