import { coaxCue, idlerCue, prefix } from './linkage-words.js';
const toothEnd = /^\s*[- ]?\s*(?:齿(?!轮油)|齒|teeth\b|tooth\b)/i;
const toothStart = prefix('齿数|齿轮数为|\\bz\\s*\\d*|teeth|tooth count');
const join = /^\s*(?:齿|teeth|t)?\s*(?:,|和|与|及|比|:|→|->|、|\/|and|then)\s*$/i;
export const isTeeth = (n) => toothEnd.test(n.right) || toothStart.test(n.left);
const letter = (i) => i < 26 ? String.fromCharCode(65 + i) : 'G' + (i + 1);
export function gearName(i, avoid) {
    while (avoid.has(letter(i)))
        i++;
    return letter(i);
}
export function identifier(n) {
    const before = n.left.match(/(?:^|[^a-z])([a-z])(?:\s*(?:轮|齿轮|齿数|为|是|的|有|取|=|:|改为|换成|改成|with|has|to)){0,5}\s*$/i)?.[1];
    const after = n.right.match(/^\s*(?:齿|[- ]?tooth|teeth)(?:的|的齿轮|齿轮|轮| gear)?\s*([a-z])(?![a-z])/i)?.[1];
    if (after)
        return after.toUpperCase();
    return before && !/^[mznr]$/i.test(before) ? before.toUpperCase() : undefined;
}
function list(w) {
    const free = w.free;
    const marked = new Set(free.filter(isTeeth));
    function alongside(a, b) { return join.test(w.raw.slice(a.end, b.index)); }
    for (let i = free.length - 2; i >= 0; i--) {
        const a = free[i], b = free[i + 1];
        if (marked.has(b) && alongside(a, b))
            marked.add(a);
    }
    for (let i = 1; i < free.length; i++) {
        const a = free[i - 1], b = free[i];
        if (marked.has(a) && alongside(a, b))
            marked.add(b);
    }
    return free.filter(n => marked.has(n));
}
function namedCoax(s) {
    const pairs = [];
    const links = /(?:^|[^a-z])([a-z])(?:齿轮|轮)?\s*(?:[和与跟、,]|and|is coaxial with)\s*([a-z])(?:齿轮|轮)?\s*(?:固定在|是|are|share|on)?\s*(?:一根轴|同轴|同一根轴|共轴|coaxial|the same shaft|a shaft|a common shaft)/gi;
    for (const m of s.matchAll(links))
        pairs.push([m[1].toUpperCase(), m[2].toUpperCase()]);
    return pairs;
}
/** Gear count and pitch size are distinct. Tooth counts alone determine speed
 * ratios but never imply millimetres. A named shared shaft starts another plane. */
export function gears(w, drive) {
    const s = w.raw, mod = w.read('模数(?:\\s*m)?|module|\\bm\\b');
    const count = w.free.find(n => /^\s*(?:只|个|组|枚)\s*(?:直齿|外啮合)?齿轮(?!数)|^\s*(?:spur )?gears\b/i.test(n.right));
    if (count)
        w.take(count);
    const teeth = list(w);
    const radii = w.free.filter(n => /(?:节圆|分度圆)(?:半径|直径)\s*(?:分别|为|是|=)*\s*$|pitch (?:radius|diameter) (?:of )?$/i.test(n.left));
    if (radii.length === 1) {
        const i = w.free.indexOf(radii[0]);
        for (const n of w.free.slice(i + 1))
            if (/^\s*(?:mm|cm|m)?\s*(?:,|和|与|and)\s*$/i.test(s.slice(radii.at(-1).end, n.index)))
                radii.push(n);
    }
    if (teeth.length === 0 && radii.length === 0)
        w.fail('先给每个轮的齿数或节圆半径，才能按原题传动。', 'Specify the tooth counts or pitch radii.');
    if (teeth.length && radii.length)
        w.fail('同时给了部分齿数和节圆。请说明各自所属的轮。', 'Match the tooth counts and pitch sizes to named gears.');
    if (!teeth.length && mod !== undefined)
        w.fail('单给节圆半径不需要假设齿数。请补齿数或去掉模数。', 'Specify teeth for the supplied module.');
    const dims = teeth.length ? teeth : radii;
    if (count && count.v !== dims.length)
        w.fail('齿轮数量和提供的尺寸数没有对齐。', 'The number of gear sizes must match the gear count.');
    if (dims.length < 2 && /(?:带动|传动比|从动|啮合|drives?|mesh|ratio)/i.test(s))
        w.fail('还缺另一只轮的齿数或节圆半径。', 'Give the driven gear’s tooth count or pitch radius.');
    if (dims.length > 20)
        w.fail('请把轮系分成不超过 20 个齿轮的小组。', 'Split the train into at most 20 gears per drawing.');
    let records = dims.map((n, i) => {
        const text = s.slice(i ? dims[i - 1].end : 0, n.index);
        const tail = s.slice(n.end, dims[i + 1]?.index ?? s.length);
        const role = /(?:从动轮|从动齿轮|driven)(?:[a-z]|齿数|的|轮|有|是|为| |:)*$/i.test(text) ? 'output' :
            /(?:主动轮|主动齿轮|driver)(?:[a-z]|齿数|的|轮|有|是|为| |:)*$/i.test(text) ? 'input' :
                /(?:惰轮|中间轮|idler)(?:[a-z]|齿数|的|轮|有|是|为| |:)*$/i.test(text) ||
                    /^\s*(?:齿|[- ]?tooth|teeth)(?:的)?\s*(?:惰轮|中间轮|idler)/i.test(tail) ? 'idler' : '';
        const diameter = /(?:直径|diameter)/i.test(n.left.match(/(?:节圆|分度圆|pitch)[^节分]{0,30}$/i)?.[0] ?? '');
        const size = w.take(n) / (teeth.length || !diameter ? 1 : 2);
        return { n, size, role, label: identifier(n), text };
    });
    if (records.length === 2 && records[0].role === 'output' && records[1].role === 'input')
        records = records.reverse();
    if (records.length === 3 && records[2].role === 'idler' && /(中间|之间|加入|通过|插入|through|between|via)/i.test(s))
        records = [records[0], records[2], records[1]];
    if (idlerCue.test(s) && records.length < 3)
        w.fail('还缺惰轮或首尾轮的尺寸。', 'Identify the idler and both endpoint gears.');
    const labels = new Set();
    for (const [i, r] of records.entries()) {
        if (!r.label || labels.has(r.label))
            r.label = gearName(i, labels);
        labels.add(r.label);
    }
    const taggedSpeed = w.numbers.find(n => n.used && (/^\s*(?:rpm|r\s*\/\s*min|转每秒|转\/秒|rps|rad\s*\/\s*s)\b/i.test(n.right) ||
        /(?:转速|\bn\s*\d+|speed)\s*(?:为|是|=|is)?\s*$/i.test(n.left)));
    const context = taggedSpeed?.left ?? '';
    const index = context.match(/\bn\s*(\d+)\s*(?:为|是|=|is)?\s*$/i)?.[1];
    const code = context.match(/(?:^|[^a-z])([a-z])(?:轮|齿轮)?(?:\s*(?:转速|逆时针|顺时针|的|是|为|按|以|旋转|转动|spins?|rotates?|at|ccw|cw|speed|is|=))*\s*$/i)?.[1]?.toUpperCase();
    const input = index ? Number(index) - 1 : code ? records.findIndex(r => r.label === code) : -1;
    if (input > 0) {
        if (records.some(r => r.role === 'input') && records[input]?.role !== 'input' || input !== records.length - 1)
            w.fail('转速标在中间轮或从动轮上。请明确输入轴和所求轴。', 'Identify the input and requested shafts before reversing the train.');
        records.reverse();
    }
    const pairs = namedCoax(s);
    let coaxial = false;
    const result = records.map((r, i) => {
        const p = { id: r.label, kind: 'gear', ...teeth.length ? { teeth: r.size } : { r: r.size } };
        if (!i) {
            Object.assign(p, drive);
            if (mod !== undefined)
                p.module = mod;
            return p;
        }
        const parent = records[i - 1].label;
        const named = pairs.some(pair => pair.includes(parent) && pair.includes(r.label));
        const same = named || (!pairs.length && (/(?:同轴|共轴|coaxial|same shaft)[^,。]{0,22}$/i.test(r.text) && !/(?:再带动|啮合|驱动|meshes|drives)/i.test(r.text) ||
            records.length === 2 && coaxCue.test(s)));
        p.of = parent;
        p.link = same ? 'coax' : 'mesh';
        if (same)
            coaxial = true;
        return p;
    });
    if (coaxCue.test(s) && !coaxial) {
        if (records.length === 4 && /(?:复合|两级|二级|双联|compound|two.stage)/i.test(s) && !pairs.length)
            result[2].link = 'coax';
        else
            w.fail('请指出哪两轮同轴，哪两轮啮合。', 'Identify the gears on the same shaft and the meshing pairs.');
    }
    if (pairs.some(pair => !result.some(p => p.link === 'coax' && pair.includes(p.id) && pair.includes(String(p.of)))))
        w.fail('同轴关系没有对上，请按传动顺序列出齿轮。', 'List gears in drive order with each coaxial pair adjacent.');
    if (w.unit)
        result[0].unit = w.unit;
    return result;
}
//# sourceMappingURL=linkage-gears.js.map