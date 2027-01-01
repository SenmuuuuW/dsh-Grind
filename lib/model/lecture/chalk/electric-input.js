const decimal = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const rx = (s, flags = 'gi') => new RegExp(s.replaceAll('NUM', '(' + decimal + ')'), flags);
const distance = '(mm|cm|m|米|厘米|毫米|公分|centimet(?:er|re)s?|met(?:er|re)s?)(?![a-zA-Z/^²])';
const scale = (u) => /^(?:cm|厘米|公分|centim)/i.test(u) ? .01 : /^(?:mm|毫米)/i.test(u) ? .001 : 1;
const digits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function electricText(raw) {
    return raw.replace(/[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, v => '^' + [...v].map(c => c === '⁻' ? '-' : c === '⁺' ? '+' : digits.indexOf(c)).join(''))
        .normalize('NFKC').replace(/[–−]/g, '-').replace(/\\(?:times|cdot)(?![a-zA-Z])/g, '×')
        .replace(/\\(?:text|mathrm)\{([^{}]+)\}/g, '$1').replace(/\$|\\[,;! ]/g, '')
        .replace(/(\d)\s*[×x*·]\s*10\s*\^\s*\{?\s*([+-]?\d+)\s*\}?/g, '$1e$2')
        .replace(/(\d)\s*(?:纳库(?:仑)?|纳C)/g, '$1 nC').replace(/(\d)\s*微库(?:仑)?/g, '$1 μC')
        .replace(/(\d)\s*库(?:仑)?(?!常)/g, '$1 C')
        .replace(/正\s*(?=\d)/g, '+').replace(/负\s*(?=\d)/g, '-').replace(/([+-])\s+(?=\d)/g, '$1')
        .replace(/原点\s*[(]0\s*,\s*0[)]/g, '原点');
}
const span = (m) => ({ start: m.index, end: m.index + m[0].length });
const units = { p: .001, n: 1, μ: 1e3, u: 1e3, m: 1e6, '': 1e9 };
function amounts(s) {
    return [...s.matchAll(rx('NUM\\s*(p|n|μ|u|m)?C(?![a-zA-Z])'))].map(m => ({
        ...span(m), q: Number(m[1]) * units[(m[2] ?? '').toLowerCase()]
    }));
}
const key = /(?:\bk(?:_?e)?\b|库仑常(?:数|量)|静电(?:力)?常(?:数|量)|coulomb(?:'s)? constant)\s*(?:k\s*)?(?:改成|改为|换成|取值|取|为|是|近似|约|=|≈|:|is|of|to|\s)*(?=[+-]?[\d.])/gi;
function constant(s) {
    const ks = [...s.matchAll(key)];
    if (!ks.length)
        return /(?:\bk(?:_?e)?\b|库仑常(?:量|数))\s*(?:=|取|为|≈)\s*\S/i.test(s) ? null : undefined;
    const vals = ks.map(m => {
        const raw = s.slice(m.index + m[0].length);
        const value = rx('^NUM', 'i').exec(raw)?.[0];
        if (!value || /^\s*(?:[×*^·]|\\(?:times|cdot|ast|multiply|x)|[eE](?![a-zA-Z])|x\s*10)/.test(raw.slice(value.length)))
            return NaN;
        return Number(value);
    });
    return vals.every(v => v === vals[0] && v > 0 && v <= 1e12) ? vals[0] : null;
}
/** Only the constant explicitly introduced so far. Null denotes conflicting or malformed givens. */
export function statedCoulomb(raw) { return constant(electricText(raw)); }
function locations(s, assumedAxis) {
    const points = [];
    const common = rx('(?:坐标单位|单位|单位统一|coordinates? in|units?)\\s*(?:为|是|:|用|are|in)?\\s*' + distance, 'i').exec(s)?.[1];
    const unit = '(?:' + distance + ')?';
    const tuple = rx('\\(\\s*NUM\\s*' + unit + '\\s*,\\s*NUM\\s*' + unit + '\\s*\\)\\s*' + unit);
    const pairs = [...s.matchAll(tuple)];
    const dimensioned = pairs.some(m => m[2] || m[4] || m[5]);
    for (const m of pairs) {
        const unit = m[5] ?? common ?? (dimensioned ? undefined : 'm');
        const ux = m[2] ?? unit, uy = m[4] ?? unit;
        if (!ux && Number(m[1]) || !uy && Number(m[3]))
            return;
        points.push({ ...span(m), x: Number(m[1]) * scale(ux ?? ''), y: Number(m[3]) * scale(uy ?? '') });
    }
    const taken = (at) => points.some(p => at >= p.start && at < p.end);
    for (const m of s.matchAll(/原点|坐标零点|\borigin\b/gi))
        if (!taken(m.index))
            points.push({ ...span(m), x: 0, y: 0 });
    const axis = /(?:沿|在)?\s*y\s*(?:轴|[- ]axis|=)/i.test(s) ? 'y' : assumedAxis ?? 'x';
    for (const m of s.matchAll(rx('([xy])(?:_?\\{?(?:\\d+|[pP])\\}?)?\\s*(?:坐标)?\\s*(?:=|为|是|:|等于|at)\\s*NUM\\s*(?:' + distance + ')?'))) {
        if (taken(m.index))
            continue;
        const value = Number(m[2]), unit = m[3] ?? common;
        if (!unit && value)
            return;
        const a = m[1].toLowerCase();
        points.push({ ...span(m), x: 0, y: 0, [a]: value * scale(unit ?? ''), axis: a });
    }
    // A length only specifies a coordinate on a stated axis. A bare separation
    // or radius is not the position of either source.
    if (assumedAxis || /[xy]\s*(?:轴|[- ]axis|=)|坐标|数轴|原点|origin/i.test(s)) {
        for (const m of s.matchAll(rx('NUM\\s*' + distance))) {
            if (taken(m.index) || /(?:相距|距离|距|间隔|半径|apart|distance|radius)\s*$/i.test(s.slice(0, m.index)))
                continue;
            points.push({ ...span(m), x: 0, y: 0, [axis]: Number(m[1]) * scale(m[2]), axis });
        }
    }
    points.sort((a, b) => a.start - b.start);
    return points;
}
function probeIndex(s, ps, cs) {
    if (ps.length === 1)
        return 0;
    const scores = ps.map((p, i) => {
        const before = s.slice(0, p.start), after = s.slice(p.end);
        const named = /(?:测点|观察点|观测点|考察点|探针|求|测量|\bP|probe|point P|field|find|evaluate)\s*(?:点|处|在|位于|放在|的|at|is|is at|[:=,])*\s*$/i.test(before);
        const field = /^\s*(?:的|处|位置|这里|那里|位置上|处所受)?(?:的|处)?(?:合|总|净)?(?:电场|场强)|^\s*(?:is )?(?:the )?(?:probe|observation point)\b/i.test(after);
        const list = ps.filter(a => a !== p);
        let penalty = 0;
        for (const [j, c] of cs.entries()) {
            const a = list[j], between = s.slice(Math.min(a.end, c.end), Math.max(a.start, c.start));
            if (p.start > Math.min(a.start, c.start) && p.start < Math.max(a.start, c.start))
                penalty += 250;
            if (/[。;!?]/.test(between))
                penalty += 60;
            if (/[,、]/.test(between))
                penalty += 6;
            if (/(?:在|位于|处|放|at|located)/i.test(between) && between.length < 22)
                penalty -= 6;
            penalty += Math.min(20, between.length);
        }
        return { i, n: (named || field ? 200 : 0) - penalty };
    }).sort((a, b) => b.n - a.n);
    return scores[0].n === scores[1].n ? -1 : scores[0].i;
}
export function electricParts(raw) {
    const s = electricText(raw);
    if (s.length > 2000 || /磁场|洛[仑伦]兹|屏蔽|导体|介电|电介质|试探电荷|分布电荷|无限长|[xyz]\s*轴负向为正|medium|magnetic|test charge|dielectric|conductor/i.test(s))
        return;
    const cs = amounts(s), k = constant(s);
    if (!cs.length || cs.length > 10 || k === null)
        return;
    const count = /(十|[一两二三四五六七八九]|\d+)\s*(?:个|颗)?(?:个)?点电荷/.exec(s)?.[1]?.replace('两', '二');
    if (count && (Number(count) || '〇一二三四五六七八九十'.indexOf(count)) !== cs.length)
        return;
    const ps = locations(s);
    if (!ps || ps.length !== cs.length + 1)
        return;
    const i = probeIndex(s, ps, cs);
    if (i < 0)
        return;
    const p = ps[i], sources = ps.filter(x => x !== p);
    const parts = cs.map((c, j) => ({ kind: 'charge', id: 'Q' + (j + 1), q: c.q, x: sources[j].x, y: sources[j].y }));
    return [...parts, { kind: 'probe', id: 'P', x: p.x, y: p.y, ...(k === undefined ? {} : { k }) }];
}
const changing = /改|换|变成|变为|去掉|拿走|撤掉|移|挪|调|再加|添加|改成|move|remove|replace|change|add|instead|(?:观察点|测点|探针|[xy]\s*=).{0,24}(?:呢|如何|[?？])/i;
export function electricEdit(s, prev) {
    return prev?.domain === 'motion' && prev.parts.some(p => p.kind === 'probe') && changing.test(s);
}
export function electricChange(raw, prev) {
    const probe = prev.parts.find(p => p.kind === 'probe'), src = prev.parts.filter(p => p.kind === 'charge');
    const axis = src.length && src.every(a => a.y === probe.y) ? 'x' : src.length && src.every(a => a.x === probe.x) ? 'y' : undefined;
    const s = electricText(raw), ps = locations(s, axis), cs = amounts(s), k = constant(s);
    if (!ps || ps.length > 1 || cs.length > 2 || k === null)
        return;
    const base = { type: 'revise', target: prev.id, compare: true };
    const p = ps[0], probeFocus = probe.stage === 1 ? prev.focus : [probe.id];
    if (/再加|添加|增加|add/i.test(s) && p && cs.length === 1) {
        let i = 1;
        while (prev.parts.some(a => a.id === 'Q' + i))
            i++;
        const id = 'Q' + i;
        return { ...base, add: [{ id, kind: 'charge', q: cs[0].q, x: p.x, y: p.y }], focus: [id] };
    }
    if (k !== undefined && !p && !cs.length)
        return { ...base, set: [{ id: probe.id, k }], focus: probeFocus };
    if (k !== undefined)
        return;
    const ordinal = /第\s*([一二三四五六七八九十]|\d+)\s*(?:个|颗|粒)?/.exec(s)?.[1];
    const matches = src.filter(v => s.match(/[A-Za-z][A-Za-z0-9_]*/g)?.some(name => name.toLowerCase() === v.id.toLowerCase()));
    if (matches.length > 1)
        return;
    let source = matches[0] ?? (ordinal ? src[(Number(ordinal) || '〇一二三四五六七八九十'.indexOf(ordinal)) - 1] : undefined);
    const measure = /观察点|测点|观测点|探针|probe|\bP\b/i.test(s);
    const old = cs[0] && cs[0].start < (s.search(changing));
    if (!source && !measure && (old || cs.length === 2)) {
        const hit = src.filter(a => a.q === cs[0].q);
        if (hit.length === 1)
            source = hit[0];
        else
            return;
    }
    if (!source && !measure && /电荷|charge/i.test(s) && src.length === 1)
        source = src[0];
    if (!source && (ordinal || /电荷|charge/i.test(s) && !measure || cs.length))
        return;
    if (source && /去掉|移除|移走|撤掉|拿走|remove|drop/i.test(s))
        return { ...base, drop: [source.id], focus: probe.stage === 1 ? src.filter(a => a !== source).slice(0, 1).map(a => a.id) : [probe.id] };
    const target = source ?? probe;
    const amount = source && cs.length && (!old || cs.length === 2) ? cs.at(-1)?.q : undefined;
    if (!p && amount === undefined)
        return;
    return { ...base, set: [{ id: target.id, ...(amount === undefined ? {} : { q: amount }),
                ...(p ? { ...(p.axis === 'y' ? {} : { x: p.x }), ...(p.axis === 'x' ? {} : { y: p.y }) } : {}) }], focus: source ? [target.id] : probeFocus };
}
//# sourceMappingURL=electric-input.js.map