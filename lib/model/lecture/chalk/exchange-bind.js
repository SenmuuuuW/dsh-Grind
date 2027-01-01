import { amountsMissing, directionsMissing } from './exchange-topic.js';
import { arrows, assignments, pointMass, targetName } from './exchange-names.js';
import { extent, mask, matrix, normal, periods, scalar, starting, stateNames } from './exchange-read.js';
import { eq, fail, literal, ONE, plus, sub, ZERO } from './exchange-number.js';
export const longQuestion = /平稳|稳态|收敛|长期|久了|最后稳定|能稳定|会稳定|稳定下来|周期性|周期分布|极限分布|最终趋|stationary|steady.state|eventually|long.run|converg|periodic|limiting/i;
const largest = /最多|最大|哪(?:个|一)?(?:状态|处|边|区|里).*(?:多|高)|most likely|largest|greatest|which.*(?:larger|more|higher)/i;
export function intent(raw) { return longQuestion.test(raw) ? 'limit' : largest.test(raw) ? 'largest' : 'value'; }
const sharing = /通勤|迁(?:移|往|入|出)|人口|来往|流动|转出|搬家|岛|城市|居民|数量|人数|辆|单位|货物|commut|population|migrat|vehicles|cars|towns?|islands?/i;
const rotating = /轮流|周期性|周期链|交替|轮换|两边交换|来回变|periodic|alternat/i;
const dimension = /(\d+)\s*(?:个|座|种|处|片|所|-)?\s*(?:状态|城市|城|池子|水池|车站|区域|地区|岛屿|岛|states?\b|cities|pools?\b|towns?\b|islands?\b)/i;
const fixed = /全部留下|留在原地不动|都不(?:转|迁|动)|没有(?:转移|往来|迁移)|no transfers?|absorbing states only/i;
function demo(raw, zh, n, names, steps, unit) {
    const count = sharing.test(raw), regular = rotating.test(raw);
    const size = n ?? names?.length ?? (count || regular ? 2 : 3);
    if (size < 2 || size > 8 || names && names.length !== size)
        fail('请给 2 到 8 个不同状态。Choose 2–8 distinct states.');
    const answer = intent(raw);
    const places = zh ? ['北岸', '南岸', '东岸', '西岸', '新港', '旧港', '上游', '下游'] : ['North', 'South', 'East', 'West', 'New Port', 'Old Port', 'Upper', 'Lower'];
    const pools = Array.from({ length: size }, (_, i) => ({ id: 'p' + (i + 1), kind: 'pool',
        name: names?.[i] ?? (count ? places[i] : String.fromCharCode(65 + i)),
        amount: count ? (i === 0 ? 80 : i === 1 ? 20 : 0) : i === 0 ? 1 : 0 }));
    const e = [];
    for (let i = 0; i < size; i++) {
        const j = (i + 1) % size;
        e.push({ id: 'e' + (i + 1) + '_' + (j + 1), kind: 'move', from: pools[i].id, to: pools[j].id, rate: regular ? 1 : i === 0 ? .25 : i === 1 ? .1 : .4 });
    }
    if (!regular && size > 2)
        e.push({ id: 'e1_3', kind: 'move', from: 'p1', to: 'p3', rate: .15 });
    const run = { id: 'time', kind: 'run', steps: steps ?? (regular ? 2 * size : 8), mode: count ? 'count' : 'probability',
        ask: answer, target: pools[0].id, unit: unit ?? (count ? 'day' : 'step') };
    return { parts: [...pools, ...e, run], example: true, statedNames: !!names, givenSteps: steps !== undefined };
}
function moves(edges, names, m) {
    const values = m ?? names.map(() => names.map(() => ZERO));
    const seen = new Set();
    for (const e of edges) {
        const i = names.indexOf(e.from), j = names.indexOf(e.to), pair = i + ':' + j;
        if (i < 0 || j < 0)
            fail('有连线指向题外的状态。A transfer names an unknown state.');
        if ((m || seen.has(pair)) && !eq(e.rate, values[i][j]))
            fail('同一方向的比例互相矛盾。Conflicting rates on the same transfer.');
        seen.add(pair);
        values[i][j] = e.rate;
    }
    const parts = [];
    values.forEach((row, i) => {
        if (seen.has(i + ':' + i) && !eq(plus(row), ONE))
            fail(names[i] + ' 的转出和留下的比例之和应为 1。Explicit self-transitions require a complete row.');
        row.forEach((rate, j) => {
            if (i !== j && (rate.n !== 0n || seen.has(i + ':' + j)))
                parts.push({ id: 'e' + (i + 1) + '_' + (j + 1), kind: 'move', from: 'p' + (i + 1), to: 'p' + (j + 1), rate: literal(rate) });
        });
    });
    return parts;
}
function suggestNames(raw, n) {
    const alpha = /\bA\b/.test(raw);
    const first = /状态\s*0\b|state\s+0\b/i.test(raw) ? 0 : 1;
    return Array.from({ length: n }, (_, i) => alpha ? String.fromCharCode(65 + i) : String(first + i));
}
function measureOf(text) {
    const found = [...text.matchAll(/(?<![A-Za-z])\d+(?:\.\d+)?\s*(亿人|万人|千人|人次|人(?!口)|[万千亿]?辆(?:车)?|[千亿万]?元|吨|份|[千亿万](?!分)|kg\b|people\b|persons?\b|bikes?\b|cars?\b|commuters?\b|vehicles?\b)/gi)];
    const labels = found.map(m => {
        const s = m[1].replace(/辆车$/, '辆');
        return /^[万千亿]$/.test(s) && /人口|人份|人数|居民/.test(text) ? s + '人' : s;
    });
    if (new Set(labels).size > 1)
        fail('请将初始数量和总量写成同一单位。Use the same units for each quantity and the total.');
    return labels[0];
}
export function bind(q) {
    const raw = normal(q.text);
    const m = matrix(raw), v = starting(raw), span = periods(raw), dim = raw.match(dimension);
    const size = dim ? Number(dim[1]) : undefined;
    if (size !== undefined && (size < 2 || size > 8))
        fail('目前一张图可画 2 到 8 个状态。Use 2–8 states.');
    const left = mask(raw, [...span.spans, ...m ? [m.span] : [], ...v ? [v.span] : [], ...dim ? [extent(dim)] : []]);
    const total = left.match(/(?:合计|总共|一共|共有|总(?:人口|人数|量|数)|共享|共)(?:有|为|是|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:人|辆|份)?/);
    const evenly = left.match(/(?:各有|各自有|each has)\s*(\d+(?:\.\d+)?)\s*(?:人|辆|份)?/i);
    const start = pointMass(left);
    const named = stateNames(mask(left, start ? [start.span] : []));
    const respectively = left.match(/(?:分别有|各有|分别为)\s*(\d+(?:\.\d+)?)\s*(?:人|辆|个)?\s*(?:和|与|,)\s*(\d+(?:\.\d+)?)\s*(?:人|辆|个)?/);
    const clauses = mask(left, [...named ? [named.span] : [], ...start ? [start.span] : [], ...respectively ? [extent(respectively)] : [], ...total ? [extent(total)] : [], ...evenly ? [extent(evenly)] : []]);
    const links = arrows(clauses);
    const candidates = [...new Set(links.edges.flatMap(e => [e.from, e.to]))];
    const remaining = mask(clauses, links.spans);
    const targetCode = remaining.match(/(?:在|到|求|看)\s*(?:状态)?\s*(\d{1,2})\s*(?:的概率|的比例|占多少|是多少|有多少)/);
    const others = targetCode ? mask(remaining, [extent(targetCode)]) : remaining;
    const { entries, spans } = assignments(others, named?.names ?? candidates);
    const rest = mask(others, spans);
    const unknown = rest.replace(/举1个|第?\s*0\s*(?:期初|时刻)|讲1下|1个例子|1次|第1个|共\s*1\s*(?:个)?分布/g, '');
    if (!m && !v && !start && !respectively && !total && !evenly && !entries.size && !links.edges.length && !/[\d%→]/.test(unknown)) {
        if (/分别有|初始位置|初始分布是|给定数|原题|这张表|上面的|如图|已知|given the|as shown|above/i.test(unknown))
            fail(amountsMissing);
        return demo(raw, q.zh, size, named?.names, span.count, span.unit);
    }
    if (!m && !links.edges.length && !fixed.test(raw))
        fail(directionsMissing);
    if (/[\d%→]/.test(unknown) && !/^(\s*(?:初始|状态|第|第几|在)?\s*\d+\s*(?:的概率|多少|中|吗|问号)?\s*[?？.,，。;]*)+$/.test(unknown))
        fail('有数值或转移方向没有对应上。请分开写初值和每条边，像 A→B 25%。Some quantities or directions could not be assigned.');
    const labels = [...new Set([...entries.keys(), ...candidates])];
    const names = named?.names ?? (labels.length ? labels : suggestNames(raw, m?.m.length ?? 0));
    if (names.length < 2 || names.length > 8 || new Set(names).size !== names.length || size !== undefined && names.length !== size || m && names.length !== m.m.length)
        fail('状态名、数量和矩阵行数要一一对应。State names and dimensions disagree.');
    if (total && entries.size === names.length - 1 && names.some(n => !entries.has(n))) {
        const absent = names.find(n => !entries.has(n));
        const remainder = sub(scalar(total[1]), plus([...entries.values()]));
        if (remainder.n < 0n)
            fail('已给的初值超过总量。Initial amounts exceed the total.');
        entries.set(absent, remainder);
    }
    if (entries.size && v || start && (v || entries.size) || respectively && (entries.size || start || v) || evenly && (entries.size || start || v || respectively))
        fail('初值请只给一组。Specify the initial distribution once.');
    if (start && !names.includes(start.name))
        fail('起始状态没有对应上，请写明状态顺序。Specify the state order.');
    const list = v?.values ?? (evenly ? names.map(() => scalar(evenly[1])) : respectively ? [scalar(respectively[1]), scalar(respectively[2])] : start ? names.map(n => n === start.name ? ONE : ZERO) : entries.size ? names.map(n => entries.get(n)) : undefined);
    const ask = intent(raw);
    if (!list && (ask !== 'limit' || span.count !== undefined))
        fail(amountsMissing);
    if (list && (names.length !== list.length || list.some(v => v === undefined) || entries.size && entries.size !== names.length))
        fail(amountsMissing);
    if (total && (!list || !eq(scalar(total[1]), plus(list))))
        fail('初始量加起来应等于给出的总量。Check the stated total against the initial amounts.');
    const probability = !list || !!start || /初始概率|初始分布|概率分布|initial distribution|initial probability/i.test(raw) ||
        !!list && !sharing.test(raw) && eq(plus(list), ONE);
    const pools = names.map((name, i) => ({ kind: 'pool', id: 'p' + (i + 1), name, ...list ? { amount: literal(list[i]) } : {} }));
    const parts = moves(links.edges, names, m?.m);
    const target = targetCode?.[1] ?? targetName(rest, names);
    if (target && !names.includes(target))
        fail('请明确状态顺序和待求状态。Specify the state order and the state to inspect.');
    const measure = probability ? undefined : measureOf(mask(left, links.spans));
    const run = { id: 'time', kind: 'run', ...measure ? { measure } : {}, mode: probability ? 'probability' : 'count', ask,
        target: pools[target ? names.indexOf(target) : 0].id,
        steps: !list ? 0 : span.count ?? (ask === 'limit' ? 8 : 1), ...span.unit ? { unit: span.unit } : {} };
    return { parts: [...pools, ...parts, run], statedNames: !!named || !!labels.length, givenSteps: span.count !== undefined, column: m?.column ?? false };
}
//# sourceMappingURL=exchange-bind.js.map