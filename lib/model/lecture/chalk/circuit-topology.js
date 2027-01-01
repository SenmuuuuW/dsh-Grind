function isBundle(v) { return Array.isArray(v.members) && typeof v.series === 'boolean'; }
/** Compile arbitrary nestings to the same named terminals used for hand edits.
 * Only names created here are internal nodes; equivalent resistance is never a replacement for the branches. */
function wire(root, a, b, except) {
    const out = [], names = new Set([...except, a, b]);
    let serial = 0;
    function next() {
        let name;
        do {
            name = serial < 14 ? String.fromCharCode(65 + serial) : 'N' + serial;
            serial++;
        } while (names.has(name));
        names.add(name);
        return name;
    }
    function join(child, x, y) {
        if (!isBundle(child)) {
            out.push({ ...child, a: x, b: y });
            return;
        }
        let left = x;
        child.members.forEach((item, i) => {
            const right = child.series && i < child.members.length - 1 ? next() : y;
            join(item, left, right);
            if (child.series)
                left = right;
        });
    }
    join(root, a, b);
    return out;
}
export const parallel = /并联|并接|并在|并上|并(?=\s*[(\dR])|并一个|并一只|分流|并成|∥|\/\/|parallel\b/i;
export const series = /串联|串接|串在|串上|串(?=\s*[(\dR])|串入|串个|串一个|串只|串成|分压器|串一个|series\b|voltage divider/i;
const both = /并联|并接|并在|并上|并(?=\s*[(\dR])|并一个|并一只|并成|∥|\/\/|parallel\b|串联|串接|串在|串上|串(?=\s*[(\dR])|串入|串个|串一个|串只|串成|series\b/gi;
const group = (s, members) => ({ series: s, members });
const branchCount = /(?<![A-Za-z0-9.])(两|二|三|四|五|六|七|八|\d+)\s*(?:条|个)?(?:并联(?:的)?)?(?:分支|支路|路|branches)/i;
function counted(text, n) {
    const count = text.match(branchCount)?.[1];
    return !count || (Number(count) || ' 一二三四五六七八'.indexOf(count.replace('两', '二'))) === n;
}
// Locate a series boundary *between* loads. “先接 R，再接并联的…”
// describes a group downstream of R, not three resistors across the supply.
// A bare list or “再把它们全都并联” does not specify such a boundary.
const stage = /(?:再|然后|接着|随后|之后|后面|后边|后)\s*(?:再\s*)?(?:接(?:入|上|着)?|连(?:接|上|着)?|经过|通过|是|有)|(?:后面|后边)(?=\s*[两二三四五六七八\d]\s*条)/;
const bank = /(?:并联|并接|∥|\/\/|一(?:条|路).{0,24}另(?:一)?(?:条|路))/;
const lead = /(?:先|正极|(?:电源|电池)(?:的)?(?:接|连)|经过|流过|串|接着|feeds?|through|first|in series)/i;
/** Parentheses and explicit R identifiers remove ambiguity in a mixed network.
 * No electrical precedence is silently assigned to a plain juxtaposition. */
function expression(text, rs) {
    const words = text.match(/[rR](?:\d+|in|out|f|g|L|s|a|b)(?![a-zA-Z0-9])|\+|∥|\/\/|[()]/g) ?? [];
    const keys = words.filter(x => /^r/i.test(x));
    if (keys.length < rs.length)
        return;
    const index = words.lastIndexOf(keys[keys.length - rs.length]);
    if (index < 0)
        return;
    let start = index;
    while (words[start - 1] === '(')
        start--;
    const tokens = words.slice(start);
    if (!tokens.some(k => ['∥', '+', '//'].includes(k)))
        return;
    let i = 0;
    const used = new Set();
    function parse() {
        const members = [];
        let op;
        while (i < tokens.length) {
            const token = tokens[i++];
            if (token === '(') {
                const child = parse();
                if (!child || tokens[i++] !== ')')
                    return;
                members.push(child);
            }
            else {
                const p = rs.find(r => r.id.toLowerCase() === token.toLowerCase());
                if (!p || used.has(p.id))
                    return;
                used.add(p.id);
                members.push(p);
            }
            if (i === tokens.length || tokens[i] === ')')
                return group(op ?? true, members);
            const sign = tokens[i++];
            if (!['+', '∥', '//'].includes(sign))
                return;
            if (op !== undefined && op !== (sign === '+'))
                return;
            op = sign === '+';
        }
        return;
    }
    const parsed = parse();
    if (i === tokens.length && used.size === rs.length)
        return parsed;
}
function infer(text, rs, g) {
    if (rs.length === 1)
        return group(true, rs);
    const t = text.replace(/串并联|并串联/g, '   ');
    const byId = expression(t, rs);
    if (byId)
        return byId;
    // “Pass through R first, then split into branches” puts R on the
    // common leg even if the speaker never uses the word "series".
    const fork = /(?:分(?:成|为|作)|分出|分叉(?:为|成)?|分两路|分开(?:成|为)|分流到|splits? into|branches into)/i;
    const split = t.search(fork);
    const loads = g.filter(x => x.unit === 'Ω');
    if (split >= 0 && rs.length >= 2 && loads.length === rs.length) {
        const before = loads.filter(r => r.start < split);
        const after = loads.slice(before.length);
        if (before.length && after.length) {
            const initial = t.slice(0, split), branches = t.slice(split);
            if (before.length !== 1 || after.length < 2 || parallel.test(initial) ||
                !lead.test(initial) ||
                !/(?:并联|各自|分支|支路|分两路|分(?:成|为)\s*(?:两|二|三|四|\d+)\s*(?:条|个)?路|parallel|branches)/i.test(branches) ||
                series.test(branches) || fork.test(branches.replace(fork, '')))
                return;
            if (!counted(branches, after.length))
                return;
            return group(true, [rs[0], group(false, rs.slice(1))]);
        }
    }
    let order = rs;
    const positions = loads.map(x => x.start);
    const refs = [...t.matchAll(/(?<![a-zA-Z0-9])[rR](?:\d+|in|out|f|g|L|s|a|b)(?![a-zA-Z0-9])/g)]
        .filter(x => x.index >= (loads.at(-1)?.end ?? 0));
    const hits = refs.map(m => rs.find(x => x.id.toLowerCase() === m[0].toLowerCase()));
    if (hits.length === rs.length && hits.every(Boolean) && new Set(hits).size === hits.length) {
        order = hits;
        refs.forEach((v, i) => { positions[i] = v.index; });
    }
    if (order.length >= 3 && positions.length === order.length) {
        // Restrict the group to the given components. A question about sharing
        // current or quoting one branch later does not define the circuit.
        for (const i of [1, order.length - 1]) {
            const start = positions[i - 1], end = positions[i];
            const between = t.slice(start, end);
            const match = between.match(stage) ?? (i === 1 ? between.match(branchCount) : null);
            if (match?.index === undefined)
                continue;
            const at = start + match.index;
            const left = t.slice(0, at), right = t.slice(at);
            if (!lead.test(left) || /都|全部|一起|这几[个只]|它们/.test(t.slice(at, end)) || /(?:全部|全都|都|一起)\s*(?:接成)?并联/.test(right))
                continue;
            const first = i === 1;
            const groupText = first ? right : left, common = first ? left : right;
            if (!bank.test(groupText) && !branchCount.test(groupText))
                continue;
            if (series.test(groupText) || bank.test(common) || !counted(groupText, order.length - 1))
                return;
            const members = first ? [order[0], group(false, order.slice(1))] :
                [group(false, order.slice(0, -1)), order.at(-1)];
            return group(true, members);
        }
    }
    const p = parallel.test(t), s = series.test(t);
    if (p !== s)
        return group(s, rs);
    if (!p || rs.length < 3)
        return;
    // An unambiguous pair of operations, such as "R1 and R2 in parallel,
    // then in series with R3" or "R1 串联 (R2 与 R3 并联)".
    const ops = [...t.matchAll(both)].map(m => ({ series: m[0] === '串' || series.test(m[0]), before: positions.filter(v => v < m.index).length, pos: m.index }));
    if (ops.length !== 2 || ops[0].series === ops[1].series)
        return;
    const [u, v] = ops;
    const n = rs.length;
    if (u.before > 1 && u.before < n && (v.before === u.before || v.before === n)) {
        return group(v.series, [group(u.series, order.slice(0, u.before)), ...order.slice(u.before)]);
    }
    if (u.before === 1 && v.before >= 1 && v.before <= n) {
        const english = /\b(in|with)\b/i.test(t);
        if (english && v.before === 2 && !/\(|pair|branch|combination|group/i.test(t.slice(u.pos, v.pos)))
            return;
        return group(u.series, [order[0], group(v.series, order.slice(1))]);
    }
    if (u.before === 0 && v.before === n - 1 && v.before > 1)
        return group(v.series, [group(u.series, order.slice(0, n - 1)), order[n - 1]]);
    return;
}
export function layoutRs(text, rs, g, a = 'P', b = '0') {
    const root = infer(text, rs, g);
    if (!root)
        throw Error('请说明哪些电阻串联、哪些并联，或写出每个元件两端的节点。 / Name the series and parallel groups or give both terminals of each part.');
    return wire(root, a, b, ['0', 'P']);
}
export function bridge(rs) {
    if (rs.length !== 4 && rs.length !== 5)
        throw Error('请给出四个桥臂和中间支路的接法 / specify the four arms and the middle branch');
    return rs.map((p, i) => ({ ...p, a: ['P', 'A', 'P', 'B', 'A'][i], b: ['A', '0', 'B', '0', 'B'][i] }));
}
//# sourceMappingURL=circuit-topology.js.map