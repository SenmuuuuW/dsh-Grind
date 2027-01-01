import { letters } from './solid-space.js';
const objects = /旋转体|圆盘法|垫圈法|绕\s*\$?[xy]\$?\s*轴(?:旋转|转)|solids? of revolution|(?:disk|disc|washer) method|正方体|立方体|长方体|直四棱柱|球体|球面|球心|圆[柱锥]|圆管|底板|轴套|套筒|方块|矩形块|机械制图|工程制图|机械装配|零件装配|装配图|爆炸图|第一角法|三视图|剖视图|通孔|盲孔|空间几何|立体几何|剖切平面|体对角线|半径.{0,20}的?球|球.{0,15}截[面圆]|截[面圆].{0,15}球|\b(?:cube|cuboid|cylinder|cone|sphere|rectangular prism|orthographic|first.angle|sectional views?|section (?:plane|view)|cutting plane|solid geometry|exploded view|mechanical assembly|bushing|blind hole|through hole)\b/i;
const outside = /静电|高斯面|导体球|势能|抛体|自由落体|万有引力|向心力|球面坐标|二次曲面|滚动|力矩|质心|气缸|弹簧|抛出|摆球|高斯定律|球形电容|压强|浮力|热传导|地球|月球|星球|圆柱坐标|圆柱电容|electr|gravit|pressure|centripetal|projectile|cylindrical coordinates|spherical coordinates/i;
const talking = /不要.{0,8}(?:图|演示|动画)|不用画|不[看用]图|只要文字|just the definition|without a diagram|no diagram/i;
const action = /修改|改成|换[为成]|改[为到]|增大|缩小|切[开展换]|切面|沿|截面|截圆|剖[开切面]|孔径|孔深|钻孔|通孔|盲孔|三视图|装回|拆开|复位|换成|半径|直径|高度|长宽高|移[到动]|加一个|再[加叠添]|装回|合上|section|slice|bore|projection|radius|diameter|height|width|change|move|cut |add |stack |explode|assemble/i;
export const viewCue = /三视图|正投影|工程制图|机械制图|第一角法|主视图|俯视图|左视图|orthographic|three.views?|first.angle|front view|top view/i;
export const sliceCue = /截[面圆痕]|切[开出面过片]|一刀|剖[面开视切]|斜切|水平切|竖直切|横切|纵切|平面.{0,12}截|截取|section|slice|cut(?:ting)?\b/i;
export const sleeveCue = /轴套|套筒|圆管|管套|轴孔配合|轴与孔|轴和孔|孔轴配合|bushing|sleeve|tube\b|shaft and bore/i;
export const holeCue = /孔|钻|bore\b|(?:blind |through )?hole\b/i;
export const moveCue = /爆炸图|拆[开卸]|分解装配|拉开|explode|take apart|disassemble/i;
export const follow = (q) => q.previous?.domain === 'solid' && action.test(q.text);
export function score(q) {
    const s = q.text.trim(), c = q.context;
    if (talking.test(s) || outside.test(s))
        return 0;
    if (follow(q))
        return 5;
    if (objects.test(s))
        return viewCue.test(s) || sliceCue.test(s) || holeCue.test(s) || /\d/.test(s) ? 5 : 3;
    if (!outside.test(c) && objects.test(c) && (action.test(s) || /轮廓|尺寸|装配|棱|底面|空间形状|法向量/.test(s)))
        return 3;
    return 0;
}
export function question(q) {
    const s = q.text, c = q.context;
    if (follow(q) || !objects.test(c) || outside.test(c))
        return s;
    if (!objects.test(s) || !hasInput(s) && hasInput(c))
        return c.includes(s) ? c : c + '，' + s;
    return s;
}
export const hasInput = (s) => /\d/.test(normalize(s));
function chinese(s) {
    const [left, right] = s.replace(/^负/, '').replaceAll('两', '二').split('点');
    const digit = (v) => '零一二三四五六七八九'.indexOf(v);
    let n = 0, last = 0;
    for (const c of left) {
        const k = c === '百' ? 100 : c === '十' ? 10 : 0;
        if (k) {
            n += (last || 1) * k;
            last = 0;
        }
        else
            last = last * 10 + digit(c);
    }
    return String((s.startsWith('负') ? -1 : 1) * (n + last + Number('0.' + [...right ?? ''].map(digit).join(''))));
}
export function normalize(text) {
    return text.normalize('NFKC').toLowerCase().replace(/\\(?:times|cdot)|✕|×|⋅/g, '*')
        .replace(/(?:真?3[- ]?d(?![a-z])|二维|三维|三视图中的第[123]视图)/gi, '')
        .replace(/((?:边长|棱长|高度?|长度?|宽度?|半径|直径|内径|外径|厚度?|深度?|孔径|球心|轴线|改[成为到]|移[到至])\s*[为是]?\s*)(负?[零一二两三四五六七八九十百]+(?:点[零一二三四五六七八九]+)?)(?![个道章年])/g, (_, a, v) => a + chinese(v))
        .replace(/\\(?:left|right|,|\s)|[{}$]/g, '').replace(/[−–]/g, '-')
        .replace(/毫米|millimet(?:er|re)s?/g, 'mm').replace(/厘米|公分|centimet(?:er|re)s?/g, 'cm')
        .replace(/微米|micromet(?:er|re)s?/g, 'μm').replace(/分米/g, 'dm')
        .replace(/米|\bmet(?:er|re)s?\b/g, 'm').replace(/英寸|inches/g, 'in')
        .replace(/φ|⌀|直徑/g, 'ø').replace(/([0-9])\s*x\s*(?=[0-9])/g, '$1*').replace(/\s+/g, ' ').trim();
}
export const number = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:\\s*/\\s*\\d+(?:\\.\\d+)?)?';
export const measure = '(?:mm|cm|μm|dm|km|nm|ft|in(?![a-z])|m(?![a-z]))';
export const equal = '\\s*(?:(?:为|是|有|等于|取值|设[成为]|换[成为]|变[成为]|改[到成为]|移到|移动到|调整到|改|取|=|:|to\\b|of\\b|is\\b|now\\b|equals\\b)\\s*)*';
export const regexp = (s) => new RegExp(s, 'i');
export const signed = (s) => {
    const [a, b = '1'] = s.split('/');
    return Number(a) / Number(b);
};
export function named(t, prefix) {
    return t.match(regexp('(?:' + prefix + ')' + equal + '(' + number + ')'))?.[1];
}
export class Reading {
    used = new Set();
    unit;
    raw;
    zh;
    constructor(raw, zh) {
        this.raw = raw;
        this.zh = zh;
        const list = new Set([...raw.matchAll(new RegExp('(?:\\d|\\))\\s*(' + measure + ')(?![a-z])', 'g'))].map(m => m[1]));
        if (list.size > 1)
            this.reject('题里有不同长度单位，先统一到同一个单位。', 'Use one length unit throughout.');
        this.unit = [...list][0] ?? '';
        if (/°|deg(?:rees?)?|\d[.]?\d*\s*(?:rad\b|英尺|尺|里|yard|inch\b|mil\b|μg|kg|磅|斤|平方|立方)/i.test(raw))
            this.reject('切面角度请改用法向量，长度请用明确的一种单位。', 'Use a plane normal and lengths in one supported unit.');
    }
    reject(chinese, english) { throw Error(this.zh ? chinese : english); }
    keep(s) {
        const n = signed(s);
        if (!Number.isFinite(n))
            this.reject('需要有限的尺寸或位置。', 'Use finite dimensions and positions.');
        this.used.add(n);
        return n;
    }
    get(s, key) {
        const value = named(s, key);
        return value === undefined ? undefined : this.keep(value);
    }
    require(n, key) {
        if (n === undefined)
            this.reject(`还缺 ${key}，先补齐再搭实体。`, `Specify ${key} to construct the solid.`);
        return n;
    }
    point(s) {
        const n = '\\s*(' + number + ')\\s*' + measure + '?\\s*', m = s.match(regexp('[\\[(]' + n + '[,，]' + n + '[,，]' + n + '[\\])]'));
        if (m)
            return [this.keep(m[1]), this.keep(m[2]), this.keep(m[3])];
    }
    done() {
        const values = [...this.raw.matchAll(new RegExp(number, 'g'))].map(m => signed(m[0]));
        if (values.some(v => !this.used.has(v)))
            this.reject('有数字还对不上具体的尺寸、位置或切面。请保留原题，标明它对应哪一项。', 'Some numbers are not bound to a dimension, position or plane. Identify them without changing the original values.');
    }
}
export function triples(r, s) {
    const n = '(' + number + ')\\s*' + measure + '?';
    const m = s.match(regexp(n + '\\s*(?:\\*|by)\\s*' + n + '\\s*(?:\\*|by)\\s*' + n)) ??
        s.match(regexp('(?:长宽高|长[、,]宽[、,]高|dimensions)\\s*(?:分别|依次)?' + equal + n + '[,、 ]+' + n + '[,、 ]+' + n));
    return m ? { w: r.keep(m[1]), d: r.keep(m[2]), h: r.keep(m[3]) } : {};
}
export function radius(r, s) {
    const radial = r.get(s, '半径|半徑|radius\\b|\\br\\b|\\br(?=[+\\-\\d])');
    const diameter = r.get(s, '(?<![内外])直径|孔径|轴径|diameter\\b|ø|\\bd\\b');
    if (radial !== undefined && diameter !== undefined && Math.abs(2 * radial - diameter) > 1e-10)
        r.reject('半径和直径不一致。', 'Radius and diameter disagree.');
    return radial ?? (diameter === undefined ? undefined : diameter / 2);
}
export function oriented(s) {
    const a = s.match(/(?:沿|平行于?|朝向|轴向|轴线|along|parallel to|axis)\s*(?:为|是|the |:|=)?\s*([xyz])(?:\s*轴|\b|方向)/i);
    return a?.[1] ?? s.match(/([xyz])\s*(?:轴向|方向的?轴|[- ]axis)/i)?.[1];
}
export function centre(r, s, p) {
    const m = s.match(/(?:中心|球心|立方体心|中点|位于|放在|cent(?:er|re)(?:ed)?|located)\s*(?:在|为|是|位于|坐标|=|:|at|is)?\s*[[\(][^\])]+[\])]/i);
    const q = m ? r.point(m[0]) : undefined;
    if (q)
        for (const i of [0, 1, 2])
            p[letters[i]] = q[i];
}
//# sourceMappingURL=solid-words.js.map