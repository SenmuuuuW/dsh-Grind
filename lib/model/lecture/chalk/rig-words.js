import { text } from './rig-geo.js';
export const topic = /力矩(?!阵)|力臂|力偶|支[承座]?反力|矩心|简支[梁杆]|悬臂[梁杆]|铰支座|(?:钢索|斜拉索|绳索)张力|滚动支座|均布(?:荷载|载荷)|分布(?:荷载|载荷)|杠杆(?:原理|平衡|支点)|刚体[的静]*平衡|取矩|静力学|斜拉索|moments? of (?:a |the )?forces?|moment arms?|torques?\b|(?:support|beam) reactions?|simply supported|cantilever(?:ed)?|uniformly distributed loads?|force couple|lever arm|\bstatics\b|rigid.body equilibrium/i;
export const beamWords = /梁|[杠轻直刚细]杆|水平杆|杆长|杆端|杆上|力臂|支点|挂点|转轴|(?:beam|rod|lever|pivot)\b/i;
const contrary = /电机|电磁|电动机|转动惯量|惯性矩|转矩常数|齿轮|磁场|三相|二极管|摩擦锥|(\bdipole|motor|gear|inertia|magnetic)\b|偶极|扭矩扳手校准/i;
const specific = /(\d|[abcf])\s*(?:k?n|牛|千牛|m|cm|mm|kg|厘米|米|毫米|度|°)\b|(?:\d|[abcf])\s*(?:k?n|牛|千牛|m|cm|mm|kg|厘米|米|毫米|度|°)(?![a-z])|[（(]\s*[-+]?\d+[.,，]/i;
export const changeCues = /改[为到成]?|换[到成为]?|移[动到至]?|变[为成]?|再加|再挂|再施加|去掉|删|撤去|如果|要是|设成|绕|取矩|关于|矩心|转轴|支点|再算|分量|垂距|谁的力臂|加大|减小|翻倍|反[向过来]|看第|换个点|move|change|what if|about|increase|replace|remove|add |double|reverse|component|switch|pivot/i;
export const clean = (s) => s.normalize('NFKC').replace(/[−﹣–]/g, '-').replace(/[，、]/g, ',').replace(/[。；]/g, ';')
    .replace(/\\(?:times|cdot)/g, '·').replace(/\\(?:mathrm|text)\{([^{}]+)\}/g, '$1')
    .replace(/\^\{?\\circ\}?/g, '°').replace(/[\\$]/g, '').replace(/\s+/g, ' ').trim();
export function follow(q) {
    if (q.previous?.domain !== 'rig' || contrary.test(q.text))
        return false;
    if (/(?:另一|新)题|new (?:exercise|problem)|另外一[根个]/i.test(q.text))
        return false;
    return changeCues.test(q.text) || /^(?:F\d+|P\d+|Q\d*|T|k|角度|长度|力|方向|大小)\s*[=为取]/i.test(q.text);
}
export function original(q) {
    const text = clean(q.text), context = clean(q.context);
    if (specific.test(text))
        return text;
    if (specific.test(context) && (topic.test(context) || beamWords.test(context)))
        return context + '; ' + text;
    return topic.test(text) || beamWords.test(text) ? text : context + '; ' + text;
}
export function score(q) {
    const s = clean(q.text);
    if (contrary.test(s))
        return 0;
    if (topic.test(s))
        return 5;
    // The midpoint of a beam is a load location, not a request to construct a midpoint.
    if (beamWords.test(s) && /(?:铰[接支]|支座|固定端|固定在|吊索|拉索|hinge|fixed end|support|cable)/i.test(s)
        && /(?:悬挂|挂重|反力|张力|拉力|载荷|荷载|tension|reaction|load|force)/i.test(s))
        return 5;
    if (follow(q))
        return 4;
    if (/弹簧|spring/i.test(s) && /挂点|锚点|支座|杆端|两端坐标|anchored|anchor/i.test(s))
        return 4;
    if (beamWords.test(s) && /施[力加]|载荷|荷载|集中力|反力|支承|绳|受力|平衡|挂重|上下|[0-9]\s*(k?N|牛|千牛|kg)|force|reaction|loaded|tension/i.test(s))
        return 4;
    if (topic.test(q.context) && !contrary.test(q.context) &&
        (!s || /这[个根]?(点|力|梁|杆)|垂距|平衡|向[下上]|支座|荷载|力的方向|重力|张力|作用[线点]|拉力|转动|载荷|怎么求|为什么|calculate|anchor|show|beam|load|force|rotation|clockwise/i.test(s) || specific.test(s)))
        return 3;
    return 0;
}
export const number = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const dist = String.raw `毫米|厘米|公分|米|(?:milli|centi)?met(?:er|re)s?|mm|cm|m`;
const unitF = String.raw `千牛顿?|牛顿?|(?:kilo)?newtons?|kN|N`;
const unitW = String.raw `千克|公斤|kilograms?|kg`;
const separator = String.raw `(?:[/／]|每|per)`;
const unitG = String.raw `(?:${unitF})\s*${separator}\s*(?:${unitW})|(?:米|m)\s*/\s*(?:秒|s)\s*(?:\^?2|平方)`;
const suffix = String.raw `(?:${unitG})|(?:${unitF})\s*${separator}\s*(?:${dist})|(?:${unitF})\s*(?:[·⋅*×]\s*)?(?:${dist})|${unitF}|${unitW}|${dist}|°|度|degrees?|deg`;
const measures = new RegExp(`(${number})\\s*(${suffix})(?![a-z])`, 'gi');
export function lengthUnit(u) {
    if (/^(?:cm|centi|公分|厘米)/i.test(u))
        return 'cm';
    if (/^(?:mm|milli|毫米)/i.test(u))
        return 'mm';
    return 'm';
}
export const distanceScale = (u) => u === 'mm' ? 0.001 : u === 'cm' ? 0.01 : 1;
const forceUnit = (u) => /^(?:k|千牛)/i.test(u) ? 'kN' : 'N';
export const forceScale = (u) => u === 'kN' ? 1000 : 1;
export function scan(s) {
    const data = [];
    for (const m of s.matchAll(measures)) {
        const u = m[2].replace(/\s/g, ''), v = Number(m[1]), start = m.index, end = start + m[0].length;
        let dim = 'distance', si = v, unit = u;
        if (new RegExp(`^(?:${unitG})$`, 'i').test(u))
            dim = 'gravity';
        else if (/^(?:千克|公斤|kg|kilogram)/i.test(u))
            dim = 'mass';
        else if (/^(?:度|°|deg)/i.test(u))
            dim = 'angle';
        else if (/^(?:千?牛|k?n|kilonewton)/i.test(u)) {
            const f = forceUnit(u), tail = u.replace(new RegExp(`^(?:${unitF})`, 'i'), '');
            si *= forceScale(f);
            unit = f;
            if (tail) {
                const len = lengthUnit(tail.replace(/^(?:\/|每|per|[·⋅*×])/i, ''));
                if (/^(?:\/|每|per)/i.test(tail)) {
                    dim = 'intensity';
                    si /= distanceScale(len);
                }
                else {
                    dim = 'moment';
                    si *= distanceScale(len);
                }
                unit += (dim === 'intensity' ? '/' : '·') + len;
            }
            else
                dim = 'force';
        }
        else {
            unit = lengthUnit(u);
            si *= distanceScale(unit);
        }
        data.push({ dim, v, unit, si, start, end, raw: m[0] });
    }
    return data;
}
function clause(s, p, direction) {
    const a = direction === 1 ? s.slice(p) : s.slice(0, p);
    return direction === 1 ? a.split(/[,;!?]/)[0] : a.split(/[,;!?]/).at(-1);
}
export const before = (s, m) => clause(s, m.start, -1);
export const after = (s, m) => clause(s, m.end, 1);
export const near = (s, m) => before(s, m) + ' ' + m.raw + ' ' + after(s, m);
export const fromRight = /距(?:离)?\s*(?:右|B\b)|由右|从\s*(?:右|B\b)|离右|右(?:端|侧)往左|from (?:the )?(?:right|B\b)/i;
export const mid = /中点|中间|正中|跨中|杆心|中心|mid(?:span|point)|halfway|cent(?:re|er)/i;
export const left = /左(?:侧|边|端|半)|A\s*端|^A点|left|at A\b/i;
export const right = /右(?:侧|边|端|半)|B\s*端|^B点|自由端|末端|最右|杆端|另一端|远端|right|tip|at B\b|free end|at (?:the )?(?:end|other end)/i;
export const up = /向上|朝上|往上|上方[向拉拽]|上拉|右上|左上|up(?:ward)?s?\b|above/i;
export const down = /向下|朝下|往下|下压|右下|左下|竖直下|吊|悬挂|挂[了在有]|挂\s*\d|重物|重力|挂重|下拉|down(?:ward)?s?\b|below|hang|weight/i;
export const toLeft = /向左|朝左|左上|左下|leftward|points? left|to the left/i;
export const toRight = /向右|朝右|右上|右下|rightward|points? right|to the right/i;
export const cw = /(?:^|[^逆])顺时针|(?<!counter[- ]?)(?:clockwise|\bcw\b)/i;
export const ccw = /逆时针|counter[- ]?clockwise|anticlockwise|\bccw\b/i;
export const inputError = (zh, a, b) => { throw Error(text(zh)(a, b)); };
export function dir(s, a, zh, gravity = false, tilt = 0, allow = false) {
    const x = toLeft.test(s), dn = down.test(s), inverted = up.test(s);
    if (a !== undefined) {
        const d = dn && a >= 0 && a <= 90 ? -a : a;
        const relative = /杆[的身]?(?:方[向]|的轴线)?\s*(?:成|夹角|的夹角)|与杆|相对杆|with the (?:rod|beam)|to the (?:rod|beam)/i.test(s);
        if (!dn && !inverted && !x && relative && !allow && !/逆时针|正方向/.test(s))
            inputError(zh, '请指明力在杆的哪一侧，才能确定力矩正负。', 'Say which side of the rod the force points to fix the sign.');
        return (relative ? tilt : 0) + (x && Math.abs(d) <= 90 ? 180 - d : d);
    }
    if (/沿(?:着)?杆(?:的方向|方向)?|平行于?杆|parallel to the (?:rod|beam)/i.test(s))
        return tilt + (x ? 180 : 0);
    if (/垂直[于与]?杆|perpendicular to the (?:rod|beam)/i.test(s))
        return tilt + (dn ? -90 : 90);
    if (inverted && !dn)
        return 90;
    if (dn && !inverted)
        return -90;
    if (x)
        return 180;
    if (toRight.test(s))
        return 0;
    if (gravity)
        return -90;
    return inputError(zh, '缺少力的方向，请说明指向或相对水平正向的角度。', 'Specify a force direction or its angle from +x.');
}
export function fresh(parts, prefix) {
    for (let i = 1;; i++)
        if (!parts.some(p => p.id === prefix + i))
            return prefix + i;
}
export const point = (id, x, y) => ({ id, kind: 'point', x, y });
export const beam = (from, to, id = 'AB') => ({ id, kind: 'beam', from, to });
export function line(q, parts, settings = {}, example = false) {
    return { id: q.id, type: 'chalk', domain: 'rig', parts: [{ id: 'ref', kind: 'setup', ...settings }, ...parts], ...(example ? { example: true } : {}) };
}
//# sourceMappingURL=rig-words.js.map