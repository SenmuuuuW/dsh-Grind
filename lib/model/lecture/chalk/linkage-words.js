export const gearCue = /\d\s*齿|\d[- ]?tooth|\d\s*teeth|齿轮|齿数|轮系|齿比|[惰过]轮|同轴轮|啮合|节圆|主动轮|从动轮|gear(?:s|\b)|\bidler\b|pitch circle/i;
export const sliderCue = /曲柄.{0,8}(?:滑块|活塞|连杆机构)|滑块.{0,8}曲柄|连杆.{0,8}(?:滑块|导轨)|slider[- ]?crank|crank[- ]?slider|piston.{0,12}crank/i;
export const fourCue = /平面[四4]杆|[四4](?:连|连杆)?杆(?:机构|运动)?|曲柄摇杆|摇杆机构|双摇杆|双曲柄|铰链[四4]杆|平行四边形机构|four[- ]?bar|crank[- ]?rocker|double rocker/i;
export const rodCue = /曲柄|连杆(?:机构|运动|轨迹|曲线)|铰链机构|连杆.{0,8}(?:死点|中点|轨迹)|摇杆.{0,8}死点|平面机构|连杆组|\blinkage[s]?\b|\bcrank\b|\bcoupler curve\b/i;
export const markerCue = /中点|跟踪点|示踪点|标记点|连杆.{0,10}(?:一点|轨迹|曲线)|coupler curve|midpoint|marker|tracer point/i;
export const idlerCue = /惰轮|过渡轮|中间轮|idler/i;
export const coaxCue = /同轴|共轴|复合齿轮|复合轮系|二级减速|双联齿轮|coaxial|same shaft|share(?:s|d)? (?:a|one|the) shaft|compound gear/i;
const other = /牙齿|齿科|龋齿|牙列|换牙|牙痛|变速箱维修|自行车链条|弧齿|伞[形齿]轮|动力学仿真|齿轮油|生活齿轮|齿轮箱故障|行星轨道|音乐节拍|时间齿轮|游戏手柄|游戏摇杆|鼠标|手动挡|换挡|齿轮比喻|gear oil|crankshaft failure|gamepad|joystick|landing gear|gear shift/i;
export const unsupported = /行星轮|行星齿轮|行星轮系|内啮合|内齿轮|内齿圈|斜齿|齿条|蜗[轮杆]|锥齿|柔轮|谐波减速|凸轮|齿隙|渐开线|扭矩|承载|弯曲应力|弹性变形|加速度|planetary|epicyclic|internal gear|ring gear|rack.and.pinion|bevel gear|helical|worm gear|torque|acceleration/i;
const action = /换[个为成]|再转|继续转|换个装法|换一种装法|标记点|中点|另一个交点|改变|滑块速度|转快|改[了成为到]|改.{0,15}\d|\d\s*齿|移[到动]|调到|变[成为]|提高到|翻倍|反过来|反转|反向|另一支|改看|滑块位移|滑块位置|顺时针|逆时针|输[入出]角|模数|切换|加(?:一个|上|入|个)|插入|删掉|拿掉|去掉|增加|移除|齿数|惰轮|中间轮|同轴|啮合|转速|转到|转过|曲柄|连杆|行程|死点|偏置|导轨|轨迹|另一(?:支|种)|转向|改成|滑块|摇杆|[a-z]\s*=|teeth|change|now|turns?|module|angular velocity|opposite branch|rotate|idler|swap|remove|insert|add |reverse|dead cent|speed|offset|trace|position/i;
export const follow = (q) => q.previous?.domain === 'linkage' && action.test(q.text);
export const relevant = (s) => gearCue.test(s) || fourCue.test(s) || rodCue.test(s) || sliderCue.test(s);
export function score(q) {
    const s = q.text, c = q.context;
    if (other.test(s) || /不(?:画|要图|用图)|只要文字|only the definition|no drawing/i.test(s))
        return 0;
    if (follow(q))
        return 5;
    if (relevant(s))
        return unsupported.test(s) ? 1 : /\d/.test(s) || fourCue.test(s) || sliderCue.test(s) ? 5 : 4;
    if (!other.test(c) && relevant(c) && action.test(s))
        return 3;
    return 0;
}
export function question(q) {
    const s = q.text, c = q.context;
    if (follow(q) || !relevant(c) || other.test(c))
        return s;
    if (c.includes(s))
        return c;
    const dimensions = /(?:半径|曲柄(?:长|臂|半径|\s*[a-z]{1,2})?|连杆|摇杆|机架|crank|rod|coupler|rocker|\b(?:oa|ab|bc|cd|ad)\b)(?:长度?|半径| radius| length)?\s*(?:为|是|=|of|is)?\s*[-+.\d]/i;
    const supplement = hasData(c) && ((rodCue.test(c) || sliderCue.test(c) || fourCue.test(c)) && /(?:角|导轨|偏置|转速|向上|向下|angle|rail|offset|rpm)/i.test(s) &&
        !dimensions.test(s) && !gearCue.test(s) ||
        gearCue.test(c) && !/[0-9]\s*(?:齿|teeth|tooth)|齿数|节圆|[zZ]\d/.test(s) && !/曲柄|连杆/.test(s));
    if (!relevant(s) || !hasData(s) && hasData(c) || supplement)
        return c + '，' + s;
    return s;
}
function count(s) {
    const [left, right] = s.replace(/^负/, '').replaceAll('两', '二').split('点');
    const digit = (x) => '零一二三四五六七八九'.indexOf(x);
    let value = 0, part = 0;
    for (const c of left) {
        const place = c === '千' ? 1000 : c === '百' ? 100 : c === '十' ? 10 : 0;
        if (place) {
            value += (part || 1) * place;
            part = 0;
        }
        else
            part = part * 10 + digit(c);
    }
    return String((s.startsWith('负') ? -1 : 1) * (value + Number(part + '.' + [...right ?? ''].map(digit).join(''))));
}
export function normalize(s) {
    return s.normalize('NFKC').replace(/[−–]/g, '-').replace(/[，、]/g, ',').replace(/\\(?:mathrm|text)|[{}$]/g, '')
        .replace(/\\pi\b/gi, 'π').replace(/\\(?:circ|degree)\b/gi, '°').replace(/°\s*度/g, '°')
        .replace(/(负?[零一二两三四五六七八九十百千]+(?:点[零一二三四五六七八九]+)?)(?=\s*(?:齿(?!轮)|毫米|厘米|米|度|圈|转(?:每|\/)|mm|cm))/g, count)
        .replace(/毫米|millimet(?:er|re)s?/gi, 'mm').replace(/厘米|公分|centimet(?:er|re)s?/gi, 'cm')
        .replace(/米|\bmet(?:er|re)s?\b/gi, 'm').replace(/度(?!数|比|量|的|为)/g, (a, k, v) => /\d\s*$/.test(v.slice(0, k)) ? '°' : a)
        .replace(/每(?:1|一)?分(?:钟)?\s*(?:转动?|旋转)?\s*([+\-]?\d+(?:\.\d+)?)\s*[转圈]/g, '$1 rpm')
        .replace(/每(?:1|一)?秒\s*(?:转动?|旋转)?\s*([+\-]?\d+(?:\.\d+)?)\s*[转圈]/g, '$1 rps').replace(/转\s*(?:每|\/)\s*(?:分钟|分|min)/gi, ' rpm')
        .replace(/(转速|主动轮?转速|速度|转角|角度|输入角|初始角|角速度|半径|齿数|模数|杆长|轴距|偏距|偏心距|偏置|长|改成|改为|变成|转到)\s*(?:为|是)?\s*(负?[零一二两三四五六七八九十百千]+)(?![个道章节])/g, (_, key, v) => key + count(v))
        .replace(/\b([zn])_(\d+)\b/gi, '$1$2').replace(/\s+/g, ' ').trim();
}
export const hasData = (s) => /\d/.test(normalize(s).replace(/4(?:连杆|杆机构)|4[- ]bar/gi, ''));
export function numberValue(raw) {
    const [a, b = '1'] = raw.replace(/\s/g, '').split('/');
    return Number(a) / Number(b);
}
export const binding = '\\s*(?:(?:分别|依次|取|有|的|为|是|等于|约|达到|调到|调至|移动到|提高到|增加到|改(?:到|成|为)?|变(?:到|成|为)|换(?:成|为)|转到|转过|:|=|of\\b|is\\b|has\\b|to\\b|at\\b|now\\b|with\\b)\\s*)*';
export function prefix(key) { return new RegExp('(?:' + key + ')' + binding + '$', 'i'); }
export class Words {
    raw;
    zh;
    numbers = [];
    unit;
    constructor(text, zh) {
        const s = this.raw = normalize(text);
        this.zh = zh;
        for (const m of s.matchAll(/[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*\d+(?:\.\d+)?)?/g)) {
            const raw = m[0], index = m.index, end = index + raw.length;
            const left = s.slice(0, index), right = s.slice(end);
            if (/(?:\b[zn]|[齿轴]\s*(?:轮)?编号)\s*$/i.test(left) && /^\s*(?:=|:|为|有|的|是多少|\?|,|$)/.test(right))
                continue;
            if (raw === '4' && /^(?:杆机构|连杆|[- ]bar)/i.test(right))
                continue;
            if (/第\s*$/.test(left) && /^(?:个|只|轮|级|号)/.test(right))
                continue;
            if (/\bgear\s*$/i.test(left) && /^\s*(?:has|is|,|:|with|and|to)\b/i.test(right))
                continue;
            if (/^\s*(?:号轮|号齿轮|号轴)/.test(right))
                continue;
            const v = numberValue(raw);
            if (!Number.isFinite(v))
                this.fail('题中的数需要是有限值。', 'All inputs must be finite.');
            this.numbers.push({ v, raw, index, end, left: left.slice(-100), right: right.slice(0, 90), used: false });
        }
        const units = new Set(this.numbers.flatMap(v => {
            const m = v.right.match(/^\s*(?:mm|cm|dm|m|inches?|ft|µm|μm)(?![a-z])/i);
            return m ? [m[0].trim().toLowerCase().replace(/^inch(?:es)?/, 'in')] : [];
        }));
        if (units.size > 1)
            this.fail('连杆、偏置和节圆先换成同一单位，数值不要改题。', 'Convert the original lengths and offsets to a common unit.');
        this.unit = [...units][0] ?? '';
    }
    fail(cn, en) { throw Error(this.zh ? cn : en); }
    get free() { return this.numbers.filter(n => !n.used); }
    take(n) { n.used = true; return n.v; }
    find(key, suffix) {
        const re = prefix(key);
        return this.numbers.find(n => !n.used && (re.test(n.left) || suffix?.test(n.right)));
    }
    read(key, suffix) {
        const n = this.find(key, suffix);
        if (n)
            return this.take(n);
    }
    need(v, key) {
        if (v === undefined)
            this.fail(`还缺 ${key}。补上再按原题计算。`, `Specify ${key} before calculating the mechanism.`);
        return v;
    }
    done() {
        if (this.free.length)
            this.fail('还有数字没能对应到齿轮、杆长、转速或角度。请说明它属于哪一件。', 'A number is not bound to a gear, link, speed or angle. Identify its part.');
    }
}
export function driver(w) {
    const s = w.raw, result = {};
    const ccw = /逆时针|反时针|\bccw\b|counter[- ]?clockwise|anticlockwise/i;
    const cw = /顺时针|\bcw\b|(?<!counter)(?<!anti)\bclockwise/i;
    const specified = s.replace(/(?:顺时针|逆时针|clockwise|counterclockwise)\s*(?:吗|么|还是|or\b)/gi, '');
    const reverse = cw.test(specified) && !ccw.test(specified);
    const speed = w.free.find(n => /^\s*(?:rpm\b|r\s*\/\s*min|转每分|转每秒|转\/秒|rps\b|rev(?:olutions?)?\s*(?:\/|per)\s*min)/i.test(n.right) ||
        prefix('(?:输入|主动|初始)?转速|\\bn\\s*\\d*|speed|rpm').test(n.left));
    const omega = w.free.find(n => /^\s*(?:[×*]?\s*π\s*)?rad\s*\/\s*s/i.test(n.right));
    if (speed || omega) {
        const v = (speed ?? omega);
        let rpm = w.take(v);
        if (omega === v)
            rpm *= 30 * (/^\s*[×*]?\s*π/i.test(v.right) ? 1 : 1 / Math.PI);
        if (/^\s*(?:转每秒|转\/秒|rps\b)/i.test(v.right))
            rpm *= 60;
        if (ccw.test(specified) && rpm < 0)
            w.fail('逆时针为正，负转速和题中方向矛盾。', 'Negative rpm conflicts with counterclockwise motion.');
        result.rpm = reverse ? -Math.abs(rpm) : rpm;
    }
    else if (reverse || ccw.test(specified))
        result.cw = reverse;
    const angles = w.free.filter(n => /^\s*(?:°|degrees?\b|deg\b|(?:[×*]?\s*π\s*)?rad\b)/i.test(n.right) ||
        prefix('转角|角度|初始角|输入角|θ|转到|转过|angle').test(n.left));
    for (const n of angles) {
        if (/(?:连杆|摇杆|曲柄)[^,。]{0,5}(?:与|和|相对|跟)[^,。]{0,10}(?:成|夹角|所夹|呈|角度)\s*(?:为|是|=)?\s*$|(?:连杆角|摇杆角|夹角|coupler angle|rocker angle)\s*(?:为|是|=)?\s*$/i.test(n.left))
            w.fail('两杆夹角不能直接当输入角。请给曲柄相对水平正方向的角度。', 'An included angle is not the drive angle. Supply the input angle to the positive x-axis.');
        if (/(?:导轨|滑道|滑轨|rail|bearing|方位角|倾角)[^,。]{0,13}$/i.test(n.left))
            continue;
        const sweep = /(?:转过|旋转了?|再转|扫过|turns? (?:through )?|rotates? (?:by )?|sweep)\s*$/i.test(n.left);
        const key = sweep ? 'sweep' : 'start';
        if (result[key] !== undefined)
            continue;
        const factor = /^\s*(?:[×*]?\s*π\s*)?rad/i.test(n.right) ? /^\s*[×*]?\s*π/.test(n.right) ? 180 : 180 / Math.PI : 1;
        const angle = w.take(n) * factor;
        if (sweep && angle < 0) {
            result.cw = true;
            result.sweep = -angle;
        }
        else
            result[key] = angle;
    }
    const turns = w.free.find(n => /^\s*(?:圈|转(?!速|入|\/|每)|turns?\b|revolutions?\b)/i.test(n.right));
    if (turns && result.sweep === undefined)
        result.sweep = 360 * w.take(turns);
    return result;
}
//# sourceMappingURL=linkage-words.js.map