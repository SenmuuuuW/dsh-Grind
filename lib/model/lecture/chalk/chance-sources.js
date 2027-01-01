import { complement, fail, literal, mass, read, sum, values } from './chance-mass.js';
import { askFrom, namedCols, regex, requests, withoutFormulas } from './chance-read.js';
const need = '分两次选择时，需要知道每组的入选概率及组内构成。先选组与混合后再抽不同。Give each source probability and its contents. Selecting a group first differs from pooling.';
const label = '[甲乙丙丁戊己庚辛壬癸A-Z]';
const suffix = '盒|箱|袋|桶|筒|篮|罐|包|组';
const colors = '红|蓝|白|黑|绿|黄|紫|橙|red|white|blue|green|black|yellow|purple|orange';
const stocks = String.raw `(?:\d+)\s*(?:个|枚|颗|只|粒)?\s*(?:${colors})(?:色)?\s*(?:球|balls?)?|(?:${colors})(?:色)?\s*(?:球|balls?)\s*(?:共|有|为|:|=)?\s*(?:\d+)(?:颗|枚|只|个|粒)?`;
const grouping = regex(String.raw `(${label})\s*(?:号)?(?:${suffix})(?:子)?|\b(?:box|bag|urn)\s+([a-z])\b`, 'gi');
const priorText = String.raw `(?:\d+(?:\.\d+)?\s*%|\d+\s*\/\s*\d+|0?\.\d+)`;
function sourceRates(clean, groups) {
    const given = [...clean.matchAll(regex(priorText))];
    if (/[\d%]/.test(clean.replace(regex(priorText), '')))
        fail(need);
    const equal = /等概率|等可能|均匀|各半|机会相同|同样可能|uniform|equal(?:ly)? (?:probable|likely|probabilit|chance)/i.test(clean);
    if (equal && !given.length)
        return groups.map(() => mass(1n, BigInt(groups.length)));
    if (groups.length === 2 && given.length === 1 && /各(?:占|为)?\s*50%/.test(clean))
        return groups.map(() => mass(1n, 2n));
    if (equal || given.length > groups.length || given.length < groups.length - 1)
        fail(need);
    const labels = '(' + groups.join('|') + ')';
    const before = regex(labels + '(?:' + suffix + ')?(?:子)?\\s*(?:的?(?:先验)?概率|的?机会|占比|的?份额|被选中|被选|的?比例|为|是|有|占|=|:|is|has|with|at|of|\\s){0,9}$', 'i');
    const after = regex('^\\s*(?:的?概率|的?机会|选中|选择|挑|取|选|抽中|拿到|选到|for |of )+\\s*(?:bag |box )?' + labels, 'i');
    const assigned = new Map(), ordered = [];
    for (const [i, m] of given.entries()) {
        const prev = given[i - 1];
        const left = clean.slice(prev ? prev.index + prev[0].length : 0, m.index);
        const right = clean.slice(m.index + m[0].length, given[i + 1]?.index);
        const src = right.match(after)?.[1] ?? (/分别|依次|respectively/i.test(left) ? undefined : left.match(before)?.[1]);
        const value = read(m[0], 'prior');
        ordered.push(value);
        if (src) {
            const which = groups.indexOf(src);
            if (which < 0 || assigned.has(which))
                fail(need);
            assigned.set(which, value);
        }
    }
    if (!assigned.size && given.length === groups.length)
        return ordered;
    if (assigned.size !== given.length)
        fail(need);
    return groups.map((_, i) => assigned.get(i) ?? complement(sum(ordered)));
}
export function twoStage(raw, forms, zh) {
    if (!/球|balls?\b|(?:红|蓝|白|黑|绿|黄|紫|橙)/i.test(raw) || !/袋|盒|篮|桶|箱|罐|bags?|boxes?|urns?/i.test(raw))
        return;
    if (!/选择?|挑|抽(?:取|中)?1(?:只|个)?(?:袋|盒|箱)|各半|等可能|各占|先从|choose|pick|select|chosen/i.test(raw))
        return;
    if (/混合|一共混|放在一起|放回|连续|依次|至少|至多|第[12]次|2(?:个|颗)球|pooled|at least|replacement/i.test(raw))
        fail(need);
    const s = withoutFormulas(raw, forms);
    const data = [...s.matchAll(regex(stocks))];
    if (data.length < 2)
        return;
    const before = s.slice(0, data.at(-1).index);
    const headings = [...before.matchAll(grouping)];
    const allHeadings = s.match(regex(String.raw `((?:${label}\s*[,和与及]?\s*){2,8})(?:\d+|两|三|四)?(?:个|只)?(?:${suffix})(?:子)?`, ''));
    const labels = [...new Set(headings.map(m => m[1] ?? m[2]))];
    const combined = labels.length < 2 && !!allHeadings;
    const groups = combined ? [...allHeadings[1].matchAll(regex(label, 'g'))].map(m => m[0]) : labels;
    if (groups.length < 2 || groups.length > 12 || data.length % groups.length !== 0)
        fail(need);
    const cells = data.length / groups.length;
    const table = groups.map(() => new Map()), colNames = new Set();
    for (const [i, m] of data.entries()) {
        const header = headings.filter(h => h.index < m.index).at(-1);
        const key = header && (header[1] ?? header[2]);
        const k = combined ? Math.floor(i / cells) : groups.findIndex(g => g === key);
        const row = table[k] ?? fail(need);
        const color = m[0].match(regex(colors, 'i'))[0].toLowerCase();
        if (row.has(color))
            fail(need);
        row.set(color, read(m[0].match(/\d+/)[0], color, 'count'));
        colNames.add(color);
    }
    const cols = [...colNames];
    if (table.some(r => r.size !== cols.length))
        fail(need);
    const last = data.at(-1);
    const tail = s.slice(last.index + last[0].length);
    const clean = s.replace(regex(stocks), '')
        .replace(regex(String.raw `${groups.length}(?:个|只)?(?:盒|篮|袋|箱|罐|桶|包|组|bags|boxes|urns)`), '')
        .replace(/1(?:[只个枚颗粒]?(?:[盒箱袋球罐篮桶包]|bag|box|ball|urn)|[只个颗枚粒])/gi, '');
    const priors = sourceRates(clean, groups);
    const names = groups.map(g => zh ? g + (s.match(/[袋盒箱篮桶罐]/)?.[0] ?? '组') : 'Box ' + g);
    const parts = [...namedCols(cols.map(c => zh ? c + '球' : c)),
        ...groups.map((_, i) => ({ id: 'r' + (i + 1), kind: 'row', name: names[i], prior: literal(priors[i]), units: values(cols.map(c => table[i].get(c))) }))];
    if (forms.length > 1 || forms[0]?.supply)
        fail(need);
    let ask;
    if (forms[0])
        ask = askFrom(forms[0], requests(parts));
    else {
        const earlier = [...tail.matchAll(regex(priorText))].at(-1);
        const question = earlier ? tail.slice(earlier.index + earlier[0].length) : tail;
        if (/不是|不为|不属于|非红|非蓝|没有取到|not |other than/i.test(question))
            fail(need);
        const inferred = question.split(/(?:来自|出自|来自于|属于|是从|选中|选的|来自于|from )/i).at(-1);
        const candidates = groups.map((g, i) => regex('(?:^|[^a-z])' + g + '(?![a-z])', 'i').test(inferred) ? i : -1).filter(i => i >= 0);
        const query = question.match(regex(colors, 'i'))?.[0]?.toLowerCase();
        if (candidates.length > 1 || !query || !cols.includes(query))
            fail(need);
        const id = 'c' + (cols.indexOf(query) + 1);
        if (!candidates.length && /来自|出自|属于|选的|from /i.test(question))
            fail(need);
        ask = { kind: 'ask', id: 'question', ...candidates.length ? { target: 'r' + (candidates[0] + 1), given: id } : { target: id } };
    }
    return { parts: [...parts, ask], intro: zh ? '先选容器，每个容器里的球只和自己的总数比。' : 'Choose the container first. Divide each colour count by that container’s total.' };
}
//# sourceMappingURL=chance-sources.js.map