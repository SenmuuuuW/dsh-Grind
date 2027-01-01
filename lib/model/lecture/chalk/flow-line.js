import { edgeKey, fail } from './flow-input.js';
import { question, stageTimes } from './flow-read.js';
import { arrivalFields, asynchronous, clocked, givenCount, one, precedingName, routes, stageCount, stationList, timing } from './flow-describe.js';
export const namesFor = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
const stageLabel = (names, name) => names.findIndex(t => t.toLowerCase() === name.toLowerCase());
const moreThanOne = '有多条路线时，请标明每批的件数、各站的用时和经过顺序。Label every batch, count and route, and every station time.';
const insufficient = '请给出各站每件用时、时间单位和任务数。Supply service times with units and the number of items.';
function capacityList(raw, names) {
    const counts = Array(names.length).fill(1);
    const perStage = raw.match(/(?:并行数|工位数|机器数|台数|capacities)(?:依次|分别)?(?:为|是|are)?\s*[:=]?\s*((?:\d+\s*(?:,|、|和|and)\s*)+\d+)/i);
    if (perStage) {
        const ns = perStage[1].match(/\d+/g).map(Number);
        if (ns.length !== names.length)
            fail('每一站都要有对应的并行数。Provide one server count per station.');
        return ns;
    }
    const caps = raw.matchAll(/(\d+)\s*(?:个|台|名|条)?\s*(?:并行(?:机位|工位|机器|服务器|生产线|窗口)?|服务台|窗口|机器|设备|人并行|台并行|并发|(?:parallel\s+)?(?:workers|machines|servers|counters|lanes))|(?:并行数|可同时处理|容量|capacity(?:\s+of)?|servers?)\s*(?:为|是|=|:)?\s*(\d+)/gi);
    for (const m of caps) {
        const value = Number(m[1] ?? m[2]), label = raw.slice(0, m.index).split(/[,;。:!?？\n]/).at(-1).trim();
        if (/第$/.test(label))
            continue;
        if (names.length === 1 || /每(?:个|一)?(?:站|级|工序)|各站|each (?:stage|station)/i.test(label)) {
            counts.fill(value);
            continue;
        }
        const ordinal = label.match(/第\s*(\d+)\s*(?:站|道|个|级)|(?:stage|station)\s*(\d+)/i);
        const name = label.replace(/(?:站|工位|有|配|为|设|采用|用|可|开了|配备|设有|has|uses|with|of| )+$/gi, '');
        const index = ordinal ? Number(ordinal[1] ?? ordinal[2]) - 1 : names.findIndex(t => name.endsWith(t));
        if (index < 0 || index >= names.length)
            fail('请指明哪一站能并行。Name the station with parallel servers.');
        counts[index] = value;
    }
    return counts;
}
function serviceOrder(groups, paths, raw) {
    const stated = stageCount(raw);
    const all = [...new Set(paths.flatMap(p => p.names))];
    let slots = stageTimes(groups);
    if (!slots.length)
        fail(insufficient);
    const labels = groups.flatMap(g => g.values.length === 1 ? [precedingName(g.prefix)] : g.values.map(() => undefined));
    const named = labels.every((x) => !!x) && new Set(labels).size === slots.length;
    if (named && paths.length && labels.some(x => !all.includes(x))) {
        if (paths.length > 1 || slots.length === all.length)
            fail('工时表里的站名和路线对不上。The station labels do not match the route.');
    }
    const size = all.length || stated || slots.length;
    const names = named && labels.length === size ? labels : all.length ? all : stationList(raw, size) ?? namesFor(size);
    if (stated && stated !== size)
        fail('给定工序数和经过的站点对不上。The stage count and route disagree.');
    if (paths.length > 1 && !named)
        fail(moreThanOne);
    if (slots.length === 1 && size > 1 && /每(?:个|一)?(?:站|级|道|环节|工序|阶段)|均|各(?:站|级|自)?(?:用|需|耗时)|each stage|per stage/i.test(raw))
        slots = Array(size).fill(slots[0]);
    if (size !== slots.length)
        fail('每一站都需要用时和单位。There must be one duration per station.');
    if (!paths.length && new Set(names).size !== size)
        fail('不同工位要分开命名。Name each station distinctly.');
    return { slots, names };
}
function pathsFor(paths, names, ids, raw, extra) {
    const route = (p) => p.names.map(s => ids[stageLabel(names, s)] ?? fail('路线中有未知工位。Unknown station.'));
    if (paths.length > 1) {
        const batches = paths.map((p, i) => {
            const source = p.prefix + ' ' + p.suffix;
            const count = givenCount(source, undefined, false);
            const name = source.match(/(第?\d+批|[甲乙丙丁戊己庚辛壬癸]批?|(?:batch|批次)\s*[\w-]+)/i)?.[0];
            if (!count)
                fail(moreThanOne);
            return { kind: 'batch', id: 'g' + (i + 1), name: name ?? 'G' + (i + 1), route: route(p), count, ...extra };
        });
        return batches;
    }
    let count = givenCount(raw, extra.arrivals, false);
    if (!count && question(raw) === 'bottleneck' && /每件|单件|每个任务|per item/i.test(raw))
        count = 1;
    if (count === undefined)
        fail(insufficient);
    return [{ kind: 'batch', id: 'g1', route: paths.length ? route(paths[0]) : ids, count, ...extra }];
}
function transfers(groups, batches, names, ids, raw) {
    if (!groups.length)
        return [];
    const unique = new Map();
    for (const b of batches) {
        const path = b.route;
        path.slice(1).forEach((to, i) => unique.set(edgeKey(path[i], to), [path[i], to]));
    }
    const paths = [...unique.values()];
    let durations = stageTimes(groups);
    if (durations.length === 1 && paths.length > 1 && /每段|相邻|站间|(?:两|2)站之间|均|每次|each transfer|between (?:each|adjacent) /i.test(raw))
        durations = Array(paths.length).fill(durations[0]);
    if (!paths.length)
        fail('站间传递需要至少两个站点。Specify the connected stations.');
    const described = groups.map(g => g.prefix.match(/([A-Za-z0-9_]+|[甲乙丙丁])\s*(?:→|到|至|to)\s*([A-Za-z0-9_]+|[甲乙丙丁])\s*(?:的|站间)?\s*(?:运输|转运|传递|搬运|transfer|travel)\s*(?:时间|用时|要|耗时|为|=)?\s*$/i));
    const named = described.every(Boolean) && described.length === durations.length;
    if (!named && durations.length !== paths.length)
        fail('请给转运时间标上起点和终点。Specify transfer endpoints.');
    return durations.map((t, i) => {
        const [from, to] = named ? [ids[stageLabel(names, described[i][1])], ids[stageLabel(names, described[i][2])]] : paths[i];
        return { id: 'l' + (i + 1), kind: 'link', from, to, delay: t.value, unit: t.unit };
    });
}
export function production(raw) {
    const t = timing(raw, false), paths = routes(raw);
    if (t.prop.length)
        fail('传播时间请和具体链路对应。Provide the associated link rates.');
    const { slots, names } = serviceOrder(t.service, paths, raw);
    const caps = capacityList(raw, names);
    const stations = names.map((name, i) => ({ id: 's' + (i + 1), kind: 'station', name, service: slots[i].value, unit: slots[i].unit, capacity: caps[i] }));
    const ids = stations.map(s => s.id);
    const base = slots[0].unit;
    const extra = arrivalFields(t, base);
    if (t.clock.length || clocked.test(raw) && !asynchronous.test(raw))
        extra.clock = one(t.clock, base) ?? 'slowest';
    else if (/(?:CPU|时钟|指令|计算机组成|处理器|电路|寄存器)/i.test(raw) && !asynchronous.test(raw))
        fail('请说明同步时钟周期，或说明各级完成后立刻交接。Specify clocked or immediate handoff.');
    const batches = pathsFor(paths, names, ids, raw, extra);
    batches[0].ask = question(raw);
    return [...stations, ...transfers(t.transfer, batches, names, ids, raw), ...batches];
}
//# sourceMappingURL=flow-line.js.map