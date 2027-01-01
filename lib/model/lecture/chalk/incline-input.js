import { fail, near } from './incline-model.js';
export function clean(text) {
    return text.normalize('NFKC').replace(/[‐‑−–—]/g, '-').replace(/[，、]/g, ',').replace(/[；。]/g, ';')
        .replace(/\\(?:mu|theta|alpha|beta|pi|sin|cos|tan)\b/g, s => ({
        '\\mu': 'μ', '\\theta': 'θ', '\\alpha': 'α', '\\beta': 'β', '\\pi': 'π',
    }[s] ?? s.slice(1)))
        .replace(/\\frac\{([^{}]{1,20})\}\{([^{}]{1,20})\}/g, '$1/$2')
        .replace(/\\?sqrt\s*[{(]([.\d]+)[})]/gi, '√$1').replace(/根号(?:下)?三/g, '√3').replace(/根号(?:下)?/g, '√')
        .replace(/\\circ\b|\^?∘/g, '°').replace(/\^°/g, '°')
        .replaceAll('$', '').replaceAll('_', '').replace(/[{}]/g, '').replace(/[µ𝜇]/g, 'μ')
        .replace(/[×·]/g, '*').replace(/(?:\\,|\\;|\\!|\\quad|\\cdot|\\mathrm|\\text)/g, ' ')
        .replace(/\bmu(?=[kdsm]?(?:\b|[^\w]))/gi, 'μ')
        .replaceAll('为零', '为0').replace(/[\t ]+/g, ' ').trim();
}
export const avoid = /无需(?:画|图)|不(?:用|要|必|需要)(?:画|图|绘制)|只(?:讲文字|要文字)|no (?:diagram|graph)|without (?:a )?(?:picture|diagram)/i;
const incline = /斜面|斜坡|斜板|沿坡|坡角|倾角|上坡|下坡|\b(?:incline[ds]?|ramp|slope)\b/i;
const up = /上滑(?!块|轮)|(?:初速(?:度)?|v0).{0,16}(?:朝上|向上)|滑块上升|沿.{0,10}上升|沿.{0,10}上冲|滑上|滑向上|冲上|滑往上|上冲|上行|上坡|上抛|上推|上移|向上(?:滑|冲|运动|滚|抛|起|的初速)|往上|朝上|沿.+?向上|向斜面上|滑到最高|上去|推上|冲到|uphill|\bup(?:wards?)?\b.{0,32}\b(?:incline|slope|ramp)|(?:launch|throw|slide|slid|move|push)\w*.{0,20}\bup\b/i;
const down = /下滑|滑下|滑向下|向下(?:滑|运动|的初速)|下行|下坡|沿.+?向下|往下|朝下|滑回|下去|downhill|down(?:wards?)?\b.{0,24}(?:incline|slope|ramp)|(?:slide|slid|move|slip)\w*.{0,18}\bdown\b/i;
const rest = /由静止|从静止|静止(?:开始|释放|松手|放开|出发)|初始静止|初始时?静止|原来静止|静放|从斜面.{0,6}释放|静置|轻放|放手后|无初速|(?:from|initially at) rest|released at rest|placed on/i;
const dynamics = /最高(?:点|处|位置)|来回|返回|滑回|滑动后|掉头|转向|折返|减速|反向运动|能否静止|保持静止|会不会滑|是否下滑|滑不滑|滑下来|静摩擦.{0,4}上限|即将滑|临界角|摩擦角|上升阶段|上升过程|停住|停下|速度(?:为|变为|减为|降到)0|(?:回到|滑到)出发|返回原|turning point|slide back|remain at rest|slip back|come[s]? to rest|revers(?:e|es|al)|highest point|static friction limit/i;
const exception = /滚动|滚下|滚上|转动惯量|绳|滑轮|弹簧|小车上|两(?:个|块|物)|叠放|多个物体|传送带|运动的斜面|斜面(?:自身|本身|水平移动|也在)|电场|磁场|碰撞|摩擦生热|空气阻力|牵引|持续推|匀力|恒力|推力|拉力|施加|外力|火车|平抛|斜抛|抛物线|坡度截距|直线斜率|斜率|滑雪跳台|弹性势能|变力|复合斜面|rolling|rolls?\b|pulley|string|spring|sloping line|external force|force of|tension|pushing|conveyor|projectile|frictionless pulley/i;
const topic = /斜面|斜坡|斜板|\binclined? plane\b|\bramp\b/i;
const adjust = /只给|只知道|只有|不知道|如果|假如|若|只改|改|换|变成|变为|取为|变陡|变缓|调|设为|拿掉|去掉|再看|呢|翻倍|减半|改成|这时|看看|只看|回到|此时|变大|变小|增大|减小|提高|变光滑|假设|instead|what if|halve|double|increase|change|make|set|switch|at the|now|suppose/i;
const condition = /板子|陡|缓|摩擦|倾角|角度|坡度|初速|质量|光滑|粗糙|重力加速度|速度|最高点|上滑|下滑|回滑|回到|停下|运动|抛出|静止|角|速度|时刻|μ|[°θβα]|(?<![a-z])(?:v0?|m|g|t)\s*(?:[=:取为改是换]|变)|(?:kg|m\s*\/\s*s|N\s*\/\s*kg)\b|秒|angle|friction|coefficient|mass|speed|ramp|incline|slides?|return|degrees?|velocity/i;
const instruction = /速度.{0,5}0|上滑阶段|下滑阶段|最高点|最高处|停止瞬间|刚停|到顶|回滑|返回时|下滑时|上滑时|上滑途中|回到起点|turning point|highest point|sliding (?:up|down)/i;
function excluded(text) {
    return exception.test(text.replace(/(?:推力|拉力|外力)(?:撤去|撤销|去掉)(?:后|以后)?/g, '').replace(/(?:不计|忽略|没有|无)(?:任何|其他|[一切的])?(?:外力|推力|拉力|空气阻力|绳重)/g, '')
        .replace(/(?:撤去|去掉|撤销)(?:原有的?)?(?:推力|拉力|外力)(?!.*(?:推力|拉力|外力))/g, ''));
}
function relates(text) {
    if (/保持静止|物体静止|滑块静止|静止在|静止的|处于静止|静止平衡|at rest on/i.test(text) &&
        !/能否|能不能|是否|怎么|刚好|即将|会不会|最高|停止|上滑(?!块)|下滑|滑回|临界|变化|之后|释放|will|slide|highest/i.test(text))
        return false;
    return up.test(text) || down.test(text) || dynamics.test(text) || rest.test(text) && /摩擦|释放|滑|friction/i.test(text);
}
export function follow(q) {
    const s = clean(q.text);
    if (!s || String(q.previous?.domain) !== 'incline' || avoid.test(s) || excluded(s) || s.length > 640)
        return false;
    return condition.test(s) && (adjust.test(s) || instruction.test(s) && !/\d/.test(s) ||
        /^(?:μ|sin|cos|tan|θ|α|β|v0|初速|质量|g|角度|倾角|斜面角|摩擦因|动摩擦|静摩擦|[mt]\s*=)/i.test(s));
}
export function pick(q) {
    const text = clean(q.text);
    if (!text || text.length > 1100 || avoid.test(text) || excluded(text))
        return;
    if (follow(q))
        return { text, score: 7 };
    const context = clean(q.context);
    const join = context.includes(text) ? context : text.includes(context) ? text : context + ' ' + text;
    const direct = incline.test(text) && relates(text);
    if (direct) {
        if (!/\d|[°θμβα]/.test(text) && topic.test(context) && /\d/.test(context) && join.length <= 1100 && !excluded(join))
            return { text: join, score: 5 };
        return { text, score: 6 };
    }
    if (topic.test(context) && !excluded(join) && join.length <= 1100 && (relates(text) || condition.test(text) && relates(context)))
        return { text: join, score: 5 };
    return;
}
const decimal = String.raw `(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const piece = String.raw `(?:√\s*)?${decimal}`;
const value = String.raw `([+-]?\s*${piece}(?:\s*/\s*${piece})?)(?![\d.]\d)`;
const pre = String.raw `\s*(?:约为|至少为|=|:|为|是|取|等于|用|分别为|变成|改为|改成|变为|设为|调到|换成|换为|改到|减到|增至|提高到|设|to|of|is|are|be|equals)?\s*`;
function rx(expression, flags = 'ig') { return new RegExp(expression, flags); }
function amount(raw) {
    const text = raw.replace(/\s/g, '');
    const [n, d = '1'] = text.replace(/^[+-]/, '').split('/');
    const piece = (s) => s.startsWith('√') ? Math.sqrt(+s.slice(1)) : +s;
    const v = (text.startsWith('-') ? -1 : 1) * piece(n) / piece(d);
    if (!Number.isFinite(v))
        fail('请给出有限的数值 / finite quantities required');
    return v;
}
const kinetic = String.raw `(?:动摩擦(?:因数|系数)?|滑动摩擦(?:因数|系数)?|μ\s*(?:k|d|动)|(?:kinetic|dynamic|sliding)(?: friction)?(?: coefficient)?|coefficient of (?:kinetic|sliding) friction)`;
const stat = String.raw `(?:静摩擦(?:因数|系数)?|最大静摩擦(?:因数|系数)|μ\s*(?:s|静)|static(?: friction)?(?: coefficient)?|coefficient of static friction)`;
export function input(raw) {
    let s = clean(raw);
    if (/(?:经过|用时|历时|用)\s*[\d.]+\s*(?:s|秒)(?:时间)?(?:才|恰好|正好)?(?:减速到零|达到|到达|停下|停住|停止)|(?:停下|停住|到顶)(?:后|之后)\s*[\d.]+\s*(?:s|秒)/i.test(s))
        fail('观察时间从出发算。已知到顶用时或到顶后的用时，请先分清时间原点 / specify time since launch');
    if (/(?:动|静)?摩擦力(?:为|是|约为|=|的大小(?:是|为)?)\s*[.\d]+\s*(?:N|牛)/i.test(s))
        fail('请用摩擦因数，不能把力当成无量纲因数 / use a friction coefficient, not force');
    const plane = { id: 'slope', kind: 'plane' }, block = { id: 'A', kind: 'block', on: 'slope' };
    const put = (p, k, v) => {
        const old = p[k];
        if (old !== undefined && !near(v, Number(old)))
            fail(`${k} 给了两个不同的值 / conflicting values for ${k}`);
        p[k] = v;
    };
    const smooth = /光滑|忽略摩擦|不计摩擦|无摩擦|frictionless|smooth (?:incline|ramp|plane)/i.test(s) && !/不光滑|不是光滑|非光滑/.test(s);
    const matchFriction = /(?:动|静)(?:摩擦(?:因数|系数)?)?(?:和|及|与|,)(?:动|静)摩擦(?:因数|系数)?(?:均为|都为|相同|一样|相等)|动静(?:摩擦(?:因数|系数)?)?(?:相同|一样|相等)|静动(?:摩擦(?:因数|系数)?)?(?:相同|一样|相等)|最大静摩擦力?(?:等于|取|=|与)滑动摩擦力?|μ\s*(?:s|静)\s*(?:恰好|刚好)?(?:=|等于|取成|取)\s*μ\s*(?:k|d|动)|μ\s*(?:k|d|动)\s*(?:=|等于)\s*μ\s*(?:s|静)|μ\s*[ks动静]\s*(?:与|和)\s*μ\s*[ks动静]\s*(?:相同|相等|一样)|same (?:static and kinetic|kinetic and static)/i.test(s);
    s = s.replace(/(?:初始?|竖直)?速度为零|初速度为0(?![\d.])/g, '初速=0')
        .replace(/(?:^|[^\w])v\s*0(?!\s*(?:=|:|取|为|是|改|换|变|\d))\b/gi, '初速')
        .replace(/(μ\s*[ks动静])\s*=\s*(μ\s*[ks动静])/gi, '$2');
    s = s.replace(rx(String.raw `(sin|cos|tan)\s*\(?\s*(?:[θαβ]|theta|alpha|角|坡角|倾角|(?:\(?(${decimal})\s*°?\)?))?\s*\)?${pre}${value}`), (_m, key, degrees, r) => {
        if (degrees !== undefined)
            put(plane, 'angle', +degrees);
        put(plane, key.toLowerCase(), amount(r));
        return ' ';
    });
    s = s.replace(rx(String.raw `(?:θ|α|β|倾角|角度|坡角|angle)${pre}(?:arctan|atan)\s*\(\s*${value}\s*\)`), (_m, r) => { put(plane, 'tan', amount(r)); return ' '; });
    s = s.replace(rx(String.raw `(?:坡度|坡比|高(?:度)?(?:与|:|比)底(?:边|长)?)${pre}${value}\s*:\s*${value}`), (_m, a, b) => { put(plane, 'tan', amount(a) / amount(b)); return ' '; });
    s = s.replace(rx(String.raw `(?:θ|α|β|倾角|坡角|角度|angle|angle of inclination)${pre}${value}\s*(?:°|度|degrees?)?(?!\s*[/a-zπ])`), (_m, a) => { put(plane, 'angle', amount(a)); return ' '; });
    s = s.replace(rx(String.raw `${value}\s*(?:°|度|degrees?)`), (_m, a) => { put(plane, 'angle', amount(a)); return ' '; });
    s = s.replace(rx(String.raw `(?:(?:质量|[mM])${pre})?${value}\s*(kg|千克|公斤|克|g)(?![a-z/])`), (_m, v, u) => { put(block, 'm', amount(v) * (/^(?:g|克)$/i.test(u) ? .001 : 1)); return ' '; });
    s = s.replace(/(?:m\s*\/\s*s\s*(?:\^?2|\/s)|m\s*\*?\s*s\s*\^?-2|米每二次方秒|米每秒(?:的)?平方|米\/秒\^?2|N\s*\/\s*kg|牛(?:顿)?每千克|牛\/千克)/gi, '@acc');
    s = s.replace(rx(String.raw `(?:重力加速度|(?<![a-z])g|gravity|gravity acceleration)${pre}${value}(?:\s*@acc)?`), (_m, v) => { put(plane, 'g', amount(v)); return ' '; });
    s = s.replace(rx(String.raw `(?:(?:初速(?:度)?|速度|v0?|initial (?:speed|velocity))${pre})?${value}\s*(km\s*\/\s*h|cm\s*\/\s*s|m\s*\/\s*s|m\s*\*?\s*s\s*\^?-1|米每秒|米\/秒)(?![a-z\d])`), (_m, v, u) => { put(block, 'speed', amount(v) * (/^cm/i.test(u) ? .01 : /^km/i.test(u) ? 1 / 3.6 : 1)); return ' '; });
    s = s.replace(rx(String.raw `(?:初速(?:度)?|(?<![a-z])v0|initial (?:speed|velocity))${pre}${value}(?!\s*[a-z])`), (_m, v) => { put(block, 'speed', amount(v)); return ' '; });
    s = s.replace(rx(String.raw `(?:(?:时刻|时间|(?<![a-z])t|after|at|经过|过)${pre})?${value}\s*(ms|毫秒|秒|seconds?|s)(?![a-z])`), (_m, v, u) => { put(block, 'time', amount(v) * (/^m|毫/.test(u) ? .001 : 1)); return ' '; });
    s = s.replace(rx(String.raw `μ\s*([ks动静])\s*(?:,|和|与|及|and)\s*μ\s*([ks动静])\s*(?:分别|依次)?${pre}${value}\s*(?:和|与|及|,|and)\s*${value}`), (_m, a, b, x, y) => {
        put(plane, /[k动]/i.test(a) ? 'mu' : 'static', amount(x));
        put(plane, /[k动]/i.test(b) ? 'mu' : 'static', amount(y));
        return ' ';
    });
    s = s.replace(rx(String.raw `(动|静)(?:摩擦(?:因数|系数)?)?\s*(?:,|和|与|及|、)\s*(动|静)摩擦(?:因数|系数)?(?:分别|依次)?${pre}${value}\s*(?:和|与|及|,)\s*${value}`), (_m, a, b, x, y) => {
        put(plane, a === '动' ? 'mu' : 'static', amount(x));
        put(plane, b === '动' ? 'mu' : 'static', amount(y));
        return ' ';
    });
    s = s.replace(rx(String.raw `(?:动|静)(?:摩擦(?:因数|系数)?)?(?:和|及|与|,)(?:动|静)摩擦(?:因数|系数)?(?:均为|都为)\s*${value}`), (_m, v) => { put(plane, 'mu', amount(v)); put(plane, 'static', amount(v)); return ' '; });
    for (const [key, expr] of [['mu', kinetic], ['static', stat]]) {
        s = s.replace(rx(expr + pre + value), (_m, v) => { put(plane, key, amount(v)); return ' '; });
    }
    let unspecified = false;
    s = s.replace(rx(String.raw `(?:摩擦因数|摩擦系数|μ|coefficient of friction|friction coefficient)${pre}${value}`), (_m, v) => { put(plane, 'mu', amount(v)); unspecified = true; return ' '; });
    if (smooth) {
        put(plane, 'mu', 0);
        put(plane, 'static', 0);
    }
    if (matchFriction && (plane.mu !== undefined || plane.static !== undefined)) {
        const v = Number(plane.mu ?? plane.static);
        put(plane, 'mu', v);
        put(plane, 'static', v);
    }
    const state = rest.test(raw) ? 'rest' : up.test(raw) ? 'up' : down.test(raw) &&
        !/最高|回来|返回|滑回|又|到顶|折返|掉头|turning|back/i.test(raw) ? 'down' : undefined;
    if (state)
        block.state = state;
    if (block.speed === 0 || block.speed === undefined && /即将滑|静摩擦上限|保持静止|刚好静止|临界角|是否下滑|是否静止|能否静止|会不会滑|会不会下滑|会下滑|会不会动|滑不滑|remain at rest|will it slide/i.test(raw) &&
        !/最高|上滑(?!块)|返回|回滑|回来|uphill|turning point|back/i.test(raw))
        block.state = 'rest';
    if (block.state === 'up' && /(?:然后|随后|之后|上滑后|停下后|到顶后|最高点后)(?:又|再|开始)?(?:沿(?:原)?斜面)?(?:滑回|下滑|滑下)|(?:再|又)(?:滑回|下滑|滑下来)|滑回原处时|已知.{0,4}滑回|then slides back/i.test(raw) &&
        !/能否|能不能|会不会|是否|如果|假设|若|would|will|if\b/i.test(raw))
        block.returns = true;
    if (block.state === 'up' && /停在最高[点处](?:不动|不再)|停下后不再下滑/.test(raw) &&
        !/能否|能不能|会不会|是否|如果|假设/.test(raw))
        block.returns = false;
    if (/[\d√π]|@acc/.test(s.replace(/速度(?:刚好|刚|恰好)?(?:为|变为|变成|降为|降至|降到|减到|减为|等于)\s*0(?![\d.])/g, ' ')))
        fail('有数字的含义没认准，请分别写明角度、摩擦因数、质量、初速、g 和时刻 / label each value and unit');
    const givens = Object.keys(plane).length > (smooth ? 4 : 2) || Object.keys(block).some(k => ['time', 'speed', 'm'].includes(k));
    return { plane, block, smooth, givens, matchFriction, unspecified };
}
//# sourceMappingURL=incline-input.js.map