import { direction, extent, invitation, label, mask, number, scalar } from './exchange-read.js';
import { eq, fail } from './exchange-number.js';
export function trimName(raw) {
    return raw.replace(/^(?:(?:每|本|上)(?:个)?(?:期|步|月|年|周|轮|天|次)|从|若|把|由|已知|其中|期初|起初|初始|开始|最初|期末|一开始|原先|现在|且|而|和|状态|节点|迁移率|转移率|人口迁移|通勤)+/, '')
        .replace(/(?:初始人口|初始数量|初始人数|初始|原本|原先|期初|开始|每期|每月|每年|每周|每轮|每天|的车|的居民|的比例|的概率)$/, '').trim();
}
const head = String.raw `(?<![a-zA-Z_.\d])`;
const end = String.raw `(?=$|[.,。?？!！;:\s]|或|和|再|并|其余|而|剩|每|之后|时|有|且|对应)`;
const chunk = String.raw `(?:每(?:个)?(?:期|月|年|轮|周|步|天|次))?(?:仍)?(?:有|将|把|的|中有|存在|留有|每天都有|中的)?\s*`;
const objects = String.raw `\s*(?:的)?(?:人(?:口)?|车(?:辆)?|居民|物资|份额|概率|量|个体|资金|乘客|总量|单位|辆车|物品|学生)?\s*`;
export function arrows(raw) {
    const result = [], spans = [];
    const rules = [
        [new RegExp(String.raw `${head}(${label})\s*(?:向|给)\s*(${label})\s*(?:转出|迁出|转移|移出|送出|流出)${invitation}(${number})(?![\d%]|[.]\d)`, "gi"), 1, 2, 3],
        [new RegExp(String.raw `${head}(${label})\s*${direction}\s*(${label})${invitation}(${number})(?![\d%]|[.]\d)`, 'gi'), 1, 2, 3],
        [new RegExp(String.raw `${head}(${label})\s*${chunk}(${number})${objects}${direction}\s*(${label})${end}`, 'gi'), 1, 3, 2],
        [new RegExp(String.raw `${head}(${label})\s+(?:sends?|passes?|transfers?|moves?|gives?)\s+(${number})(?:\s+of its \w+)?\s+to\s+(${label})\b`, 'gi'), 1, 3, 2],
        [new RegExp(String.raw `${head}(${number})\s+of\s+(${label})\s+(?:move|moves|migrate|switch|switches|go|goes|passes|flows)\s+to\s+(${label})\b`, 'gi'), 2, 3, 1],
        [new RegExp(String.raw `${head}(${number})${objects}(?:由|从)\s*(${label})\s*${direction}\s*(${label})${end}`, 'gi'), 2, 3, 1],
    ];
    for (const [re, i, j, k] of [rules[0], rules[1], rules[3], rules[4], rules[2], rules[5]]) {
        for (const m of mask(raw, spans).matchAll(re)) {
            const span = extent(m);
            const from = trimName(m[i]), to = trimName(m[j]);
            if (!from || !to)
                continue;
            const rate = scalar(m[k]);
            if (rate.n < 0n || rate.n > rate.d)
                fail(from + ' → ' + to + ' 比例要在 0 与 1 之间。Use probabilities between 0 and 1.');
            if (spans.some(x => x.a < span.b && span.a < x.b))
                continue;
            result.push({ from, to, rate, span });
            spans.push(span);
        }
    }
    // A share immediately after a comma can continue a list with the same source.
    for (const m of [...result]) {
        let cursor = m.span.b;
        const continuation = new RegExp(String.raw `^\s*(?:,|和|另有|以及|另)\s*(${number})${objects}${direction}\s*(${label})${end}`, 'i');
        for (let k = 0; k < 7; k++) {
            const n = raw.slice(cursor).match(continuation);
            if (!n)
                break;
            const span = { a: cursor, b: cursor + n[0].length };
            if (spans.some(x => x.a < span.b && span.a < x.b))
                break;
            spans.push(span);
            result.push({ from: m.from, to: trimName(n[2]), rate: scalar(n[1]), span });
            cursor = span.b;
        }
    }
    return { edges: result.sort((a, b) => a.span.a - b.span.a), spans };
}
const stopName = /^(?:总计|共有|合计|一共|总数|这是|有|第|共|共计|总|比例|年|期|月|每|of|in|for|after|at|probability|P|initial|steps?|periods?|years?|months?)$/i;
const quantifier = String.raw `(?:原有|最初有|原来有|已有|初始有|初始是|起初有|期初有|原来|开始有|初始|有|为|:|=|has|starts with|contains)?`;
export function assignments(raw, known) {
    const entries = new Map(), spans = [];
    const re = new RegExp(String.raw `${head}(${label})\s*${quantifier}\s*(${number})(?![\d%]|[.]\d)`, 'gi');
    for (const m of raw.matchAll(re)) {
        const span = extent(m);
        let name = trimName(m[1]);
        const previous = raw.slice(0, span.a);
        if (/^\d+$/.test(name) && !/[=:]/.test(m[0]))
            continue;
        if (!name || /^(?:共|合计|总|共计|一共|平均|第)/.test(name) || /(?:第|后|共|有)\s*$/.test(previous) && /^\d+$/.test(name))
            continue;
        if (known.length && !known.includes(name)) {
            const possible = known.filter(n => name.endsWith(n));
            if (possible.length === 1)
                name = possible[0];
            else if (stopName.test(name))
                continue;
        }
        else if (stopName.test(name) && !known.includes(name))
            continue;
        const q = scalar(m[2]);
        if (entries.has(name) && !eq(entries.get(name), q))
            fail(name + ' 的初值给了两个数。Conflicting initial amounts.');
        entries.set(name, q);
        spans.push(span);
    }
    return { entries, spans };
}
export function pointMass(text) {
    const start = text.match(/初始(?:在)?状态\s*(?:为|是|=)?\s*([A-Za-z_][\w-]*|\d{1,3})(?=[,.。;\s]|$)/)
        ?? text.match(new RegExp(String.raw `(?:初始(?:状态)?|开始|最初|起初|初值|起点|起始(?:状态)?)\s*(?:都|全|全部)?\s*(?:在|为|位于|是|从)\s*(${label})${end}`, 'i'))
        ?? text.match(new RegExp(String.raw `\b(?:start|starting|starts|initially)(?:\s+all)?\s+(?:in|at|from)\s+(${label})\b`, 'i'));
    if (start)
        return { name: trimName(start[1]), span: extent(start) };
}
export function targetName(text, names) {
    const namesByLength = names.toSorted((a, b) => b.length - a.length);
    for (const n of namesByLength) {
        const escaped = n.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
        const f = new RegExp(String.raw `(?:^|[^a-zA-Z\d_])${escaped}\s*(?:里|中|上)?(?:的)?(?:还|会|应|将|剩|有|是|为|占|多少|概率|比例|数量|人口|人数|状态|的变化)`);
        if (f.test(text) || new RegExp(String.raw `(?:多少(?:人在)?|还有多少|求|问|看|when in|at|in|of)\s*${escaped}(?![a-zA-Z\d_])`, 'i').test(text))
            return n;
    }
}
//# sourceMappingURL=exchange-names.js.map