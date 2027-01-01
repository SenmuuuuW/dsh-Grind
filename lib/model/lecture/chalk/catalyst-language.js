import { close, domain } from './catalyst-state.js';
export const plain = (s) => s.normalize('NFC')
    .replace(/[−–—]/g, '-').replaceAll('＝', '=').replaceAll('（', '(').replaceAll('）', ')')
    .replace(/[，；]/g, ',').replaceAll('：', ':').replaceAll('∶', ':').replaceAll('％', '%').replaceAll('．', '.')
    .replaceAll('⁻¹', '^-1').replaceAll('₊', '+').replaceAll('₋', '-').replaceAll('₁', '1').replaceAll('₂', '2')
    .replace(/k_\{([^{}]+)\}/gi, 'k$1').replace(/\\(?:rightleftharpoons|leftrightharpoons|leftrightarrow)/g, '⇌')
    .replace(/\^\{(-?1)\}/g, '^$1').replaceAll('$', '').trim();
const arrow = String.raw `(?:⇌|↔|⇄|⇋|⟷|<[-=]+>|←→)`;
const reversible = new RegExp(arrow);
const taboo = /米氏|米曼|米-曼|米歇|抑制剂|竞争性抑制|Michaelis|Lineweaver|Vmax|活性位点|酶活测|催化剂中毒|酶切|酶联|实验(?:方案|方法|步骤|操作|条件|配方)|加多少|用量|制备|浓度梯度|培养|工程菌|合成步骤|如何合成|操作方法|纯化|筛选|配制|发酵|蛋白表达|设计突变|制剂|催化剂市场|经济|产业|增长引擎|社会|心理|oxidation state|protocol|assay|synthesis procedure|purification|mutagenesis|dosage|economic|enzyme inhibition|不要图|不用图|不要画|no (?:diagram|graph|picture)/i;
const topic = /催化剂|催化作用|生物催化|自由能.{0,15}(?:被酶|催化)|催化(?:加速|使|让|反应|效率|加快|前后|能|为什么|会|后|对|路径|过程|机理|机制)|^酶(?:的)?(?:作用(?:机制|原理)?|如何起作用|如何工作)[?？]?$|酶.{0,16}(?:产物.{0,5}(?:多|少|比例)|催化|加快|加速|更快|变快|平衡|活化能|势垒|自由能|反应速率)|活化能|反应(?:进程|坐标|路径|势垒)|过渡态|正逆(?:反应)?.{0,6}速率常数|双向一级|可逆一级|^催化$|\bcataly(?:sis|sts?|tic|[zs]\w*)\b|\b(?:activation (?:energy|barrier)|transition state|reaction coordinate|reversible first.order|how (?:do|does) (?:an )?enzymes? work|enzymes?.{0,58}(?:speed|faster|favors?|equilibrium|free energy|barrier|accelerat\w*))\b/i;
const edit = /(?:改|换|变成|变为|调|如果|假如).{0,10}(?:[#A-Za-z0-9]|催化|反应|时间|自由能|速率|产物|底物|两边)|过了|时候|初始|一开始|起初|换成|逆向|正向|反过来|反方向|两个方向|两边|平衡|回到|几秒|为什么[?？]?$|看.{0,3}时间|倍|势垒|重新|[0-9]\s*(?:ms\b|s\b|秒|分|小时|h\b)|k[_+\-frb1]|K\s*=|change|set|instead|reverse|forward|initial|equilibrium|time|now|factor|barrier/i;
export const isCatalysis = (s) => topic.test(s) || reversible.test(s) && /速率|可逆|平衡常数|催化|k[_+\-frb1]|rate|equilibrium/i.test(s);
const barriers = /活化(?:能|自由能)|峰顶|能垒|势垒|过渡态|正逆|两(?:边|个方向)|平衡常数|(?:两端|起点|终点|催化|酶).{0,18}自由能|activation|barrier|transition state|equilibrium constant|free energy/i;
/** A baseline is a legitimate model in its own right. A comparison of the
 * two uncatalysed rates ("four times slower") is not a catalyst multiplier. */
export function routeMode(s) {
    const compare = /未催化.{0,40}催化后|催化后.{0,40}未催化|催化前后|加(?:与|和)不加|有无(?:酶|催化)|(?:with and without|with vs\.? without)/i.test(s);
    if (!compare && /(?:无|未|没有|不用|不加|不放|未加|没加|去掉|撤掉|不考虑|不使用|移除|不引入|先不加)(?:任何|入)?(?:催化|酶)|什么都不加|uncataly[sz]ed|without (?:a |the )?(?:catalyst|enzyme)|no (?:catalyst|enzyme)/i.test(s))
        return 'off';
    if (compare || /催化|酶|\bcataly|enzyme/i.test(s))
        return 'on';
}
export function score(q) {
    const s = plain(q.text);
    if (!s || s.length > 1200 || taboo.test(s))
        return 0;
    if (/偶联|串联反应|反应网络|耦联|多步反应|coupled reaction|successive reactions/i.test(s))
        return 0;
    if (q.previous?.domain === domain && (routeMode(s) || edit.test(s) || isCatalysis(s) || barriers.test(s)))
        return 6;
    if (isCatalysis(s))
        return barriers.test(s) ? 5 : 4;
    if (isCatalysis(q.context.slice(-700)) && /同温|势垒|平衡|产物|正逆|反应|起点|终点|[kK][_+\-frb1]|比例|倍|催化|底物|速率|能量|加速|equilibrium|barrier|faster/i.test(s))
        return 3;
    return 0;
}
const raw = String.raw;
const decimal = raw `[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?`;
const connect = raw `\s*(?:(?:再|现在)?(?:改成|改为|改到|换成|换到|设成|设为|调成|调至|调到|变为|变成|等于|取值为|取|为|是|设|到|to|is|are|=|:|≈)\s*)?`;
const timeUnit = raw `(?:milliseconds?|minutes?|seconds?|hours?|msecs?|secs?|mins?|hrs?|min|ms|s|h|毫秒|秒钟?|分钟?|小时)`;
const rateUnit = raw `(?:/\s*(${timeUnit})|(?:每|per)\s*(${timeUnit})|(${timeUnit})\s*\^?\s*-\s*1)`;
const unitOf = (s) => {
    if (!s)
        return;
    if (/毫|^ms|^milli/i.test(s))
        return 'ms';
    if (/分|^min/i.test(s))
        return 'min';
    return /时|^h/i.test(s) ? 'h' : 's';
};
const oneUnit = (m, i) => unitOf(m[i] ?? m[i + 1] ?? m[i + 2]);
const read = (s, pattern, flags = 'i') => new RegExp(pattern, flags).exec(s);
const first = (s, p) => read(s, p)?.[1];
const number = (value) => value === undefined ? undefined : Number(value);
const esc = (s) => s.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
function fail(zh, a, b) { throw Error(zh ? a : b); }
function names(s, zh) {
    if (!reversible.test(s)) {
        if (/→|->|⟶/.test(s))
            fail(zh, '箭头只指向一边。这里需要说明是可逆的两状态转化。', 'Use a reversible arrow for this two-state comparison.');
        const pair = read(s, raw `(?:反应|可逆转化)(?:物)?从\s*([a-z][a-z\d_-]*)\s*(?:变成|变为|变到|到|转成|转化为)\s*([a-z][a-z\d_-]*)`);
        return pair ? { from: pair[1], to: pair[2] } : undefined;
    }
    if (read(s, raw `[+\d]\s*[\p{L}]+\s*${arrow}|${arrow}\s*(?:\d+|[\p{L}]+\s*\+)`, 'u'))
        fail(zh, '这里限单分子、两状态的可逆反应。', 'Use a single two-state conversion.');
    if (read(s, raw `(?:[a-z\d]\s*\+|\d)\s*[a-z]+\s*${arrow}|${arrow}\s*(?:\d|[a-z]+\s*\+)|${arrow}.*${arrow}`))
        fail(zh, '这里比较一个分子在两种状态间的可逆转化，只能放 1 个反应物和 1 个产物。', 'Use one reversible conversion with one species on each side.');
    const pair = read(s, raw `([a-z][a-z\d_′'-]*)\s*${arrow}\s*([a-z][a-z\d_′'-]*)`)
        ?? read(s, raw `([\p{Script=Han}]{1,15})\s*${arrow}\s*([\p{Script=Han}]{1,15})`, 'u');
    if (!pair)
        fail(zh, '请给出 2 个简短名称，例如 A ⇌ B。', 'Provide two short names such as A ⇌ B.');
    const from = pair[1].replace(/^.*(?:反应(?!物)|催化|考虑|比较|给定|假设|已知|可逆|对|在)(?=.)/, '');
    const to = pair[2].replace(/(?<=.)(?:的|中|时|可逆|反应|加催化|加入|催化|如果|正向|平衡|所需).*$/, '');
    return { from, to };
}
function rates(s, v, zh) {
    const units = new Set();
    const bind = (key, value, u) => {
        if (v[key] !== undefined && !close(v[key], Number(value)))
            fail(zh, '同一方向给了 2 个不同的速率常数。', 'Two different rate constants for one direction.');
        v[key] = Number(value);
        if (u)
            units.add(u);
    };
    const K = first(s, raw `(?:平衡常数(?:\s*K)?|equilibrium constant(?:\s*K)?)${connect}(${decimal})`)
        ?? read(s, raw `(?<![A-Za-z])K(?:_?eq)?\s*(?:=|:|为|改为|改成|取)\s*(${decimal})`, '')?.[1];
    if (K !== undefined)
        v.K = Number(K);
    const ratio = read(s, raw `(?:正[逆反向应和、与 ]*(?:速率常数|速率|常数)(?:之比|比)?|k_?f\s*[:/]\s*k_?r)${connect}(${decimal})\s*[:比]\s*(${decimal})`);
    if (ratio && /速率常数|k_?f/i.test(ratio[0])) {
        const K = Number(ratio[1]) / Number(ratio[2]);
        if (K <= 0 || Number(ratio[1]) <= 0 || v.K !== undefined && !close(v.K, K))
            fail(zh, '正逆速率常数比要大于 0，且等于 K。', 'The ratio of positive rate constants must be K.');
        v.K = K;
        s = s.replace(ratio[0], ',');
    }
    if (ratio && !/速率常数|k_?f/i.test(ratio[0]))
        fail(zh, '某一刻的正逆速率比不是速率常数比。请分别给出速率常数。', 'A ratio of fluxes is not a ratio of rate constants.');
    const both = read(s, raw `(?:正(?:向|反应)?(?:速率常数|速度常数|速率系数)?[、,和与及/或 ]*逆(?:向|反应)?(?:的)?(?:速率常数|速度常数|速率系数)|k_?f\s*(?:和|与|、|,|and)\s*k_?r|(?:forward and reverse )?rate constants)\s*(?:分别)?${connect}(${decimal})\s*(?:${rateUnit})?\s*(?:和|与|及|,|、|and|/)\s*(${decimal})\s*(?:${rateUnit})?`);
    if (both) {
        bind('kf', both[1], oneUnit(both, 2));
        bind('kr', both[5], oneUnit(both, 6));
        s = s.replace(both[0], ',');
    }
    for (const dir of ['kf', 'kr']) {
        const token = dir === 'kf' ? raw `(?:正向?|前向)(?:反应)?(?:的)?\s*(?:速率常数|速度常数|速率系数|k(?![_a-z+\-]))|forward (?:rate(?: constant)?|constant)` :
            raw `(?:逆向?|反向|反向的)(?:反应)?(?:的)?\s*(?:速率常数|速度常数|速率系数|k(?![_a-z+\-]))|(?:reverse|backward) (?:rate(?: constant)?|constant)`;
        const key = dir === 'kf' ? raw `(?:forward|f|正|\+1?|1)` : raw `(?:reverse|back|b|r|逆|-\s*1|-(?!\d)|2)`;
        const rx = new RegExp(raw `(?:${token}|(?<![a-z])k\s*_?\s*${key})${connect}(${decimal})\s*(?:${rateUnit})?`, 'ig');
        for (const m of s.matchAll(rx))
            bind(dir, m[1], oneUnit(m, 2));
    }
    if (units.size > 1)
        fail(zh, '请把正逆速率常数都写成同一时间单位。', 'Use the same time unit for the two rates.');
    v.unit = [...units][0];
    if (/(?:提高了|增加了|增大了)\s*[\d.]+\s*倍/.test(s))
        fail(zh, '请说清楚加速后是原来的几倍。', 'State the final multiplier.');
    const mult = [...s.matchAll(new RegExp(raw `(${decimal})\s*(?:倍|[- ]?fold\b|[x×](?![a-z0-9]))`, 'ig'))].map(m => Number(m[1]));
    if (mult.length > 1 && new Set(mult).size > 1)
        fail(zh, '同温同一反应的正逆速率常数需要乘同一个倍数。', 'Use one common multiplier at fixed temperature.');
    const factor = mult[0] ?? number(first(s, raw `(?:因子|倍数|倍率|同时乘以|共同乘以|同时乘|都乘以?|均乘以?|乘以|加速至|factor(?: of)?|[×]|(?<![a-z])m\s*=)${connect}(${decimal})`))
        ?? (/\bdoubles?\b/i.test(s) ? 2 : /\btriples?\b/i.test(s) ? 3 : undefined);
    const word = /([一二三四五六七八九十两])倍/.exec(s)?.[1];
    const spoken = word === '两' ? 2 : word ? '一二三四五六七八九十'.indexOf(word) + 1 : undefined;
    if (spoken !== undefined && factor !== undefined && factor !== spoken)
        fail(zh, '请标明同一个催化倍数。', 'Use one common multiplier.');
    if (spoken !== undefined || factor !== undefined)
        v.factor = spoken ?? factor;
}
function start(s, v, old, zh) {
    const a = esc(v.from ?? old?.from ?? 'A'), b = esc(v.to ?? old?.to ?? 'B');
    const initial = raw `(?:t\s*=\s*0\s*时|初态|初始(?:时|状态|比例|占比|时刻)?|起初|最初|一开始|开始时?|起始|最开始|初值|最先|initial(?:ly)?|starts?(?:ing)? with|at t\s*=\s*0)`;
    const add = (x) => {
        if (v.initial !== undefined && !close(v.initial, x))
            fail(zh, '两边初始占比要合计 100%。', 'Initial proportions must sum to 100%.');
        v.initial = x;
    };
    for (const [name, product] of [[a, false], [b, true]]) {
        const id = product ? '(?:' + name + '|产物|生成物|product)' : '(?:' + name + '|反应物|底物|reactant)';
        if (read(s, raw `(?:${initial}\s*(?:为|是|有)?\s*(?:全是|全部是|全为|只有|仅有|只含有?|都为|纯|only|all|pure)\s*${id}(?![a-z])|${initial}\s*${id}\s*(?:占)?\s*100\s*%)`))
            add(product ? 1 : 0);
        const share = raw `(?:的)?(?:物质的量)?(?:分数|比例|含量|占比|百分比|占|fraction|proportion)?`;
        const match = read(s, raw `(?:${initial}\s*${id}\s*${share}|${id}\s*(?:(?:is|was)\s*)?${initial}\s*${share}|${id}\s*(?:_?0|\(\s*0\s*\))|${initial}\s*(?:fraction of|proportion of)\s*${id})${connect}(${decimal})\s*(%)?`)
            ?? read(s, raw `${initial}\s*(${decimal})\s*(%)\s*${id}(?![a-z])`);
        if (match) {
            const fraction = Number(match[1]) / (match[2] ? 100 : 1);
            add(product ? fraction : 1 - fraction);
        }
    }
    const two = read(s, raw `${initial}\s*(${a}|${b})\s*(?:占比|占|比例)?${connect}(${decimal})\s*%\s*(?:和|,|且|与|、|and)\s*(${a}|${b})\s*(?:占比|占|比例)?${connect}(${decimal})\s*%`);
    if (two) {
        if (two[1] === two[3] || !close(Number(two[2]) + Number(two[4]), 100))
            fail(zh, '初始两侧要各给 1 次并且合计为 100%。', 'Initial proportions must sum to 100%.');
        add(Number(two[two[1].toLowerCase() === (v.to ?? old?.to ?? 'B').toLowerCase() ? 2 : 4]) / 100);
    }
    const pair = read(s, raw `${initial}\s*${a}\s*[:/]\s*${b}${connect}(${decimal})\s*[:/]\s*(${decimal})`);
    if (pair) {
        if (Number(pair[1]) < 0 || Number(pair[2]) < 0 || Number(pair[1]) + Number(pair[2]) === 0)
            fail(zh, '初始两侧的份数不能为负，且不能同时为 0。', 'Initial amounts are nonnegative with a positive total.');
        add(Number(pair[2]) / (Number(pair[1]) + Number(pair[2])));
    }
}
function when(s, v, zh) {
    const times = [...s.matchAll(new RegExp(raw `(?<![\d./])(${decimal})\s*(${timeUnit})(?![a-z]|\s*(?:\^|-1|⁻))`, 'gi'))];
    const durations = times.filter(m => !/(?:每|per)\s*$/i.test(s.slice(0, m.index)) && (times.length === 1 || Number(m[1]) !== 0));
    if (durations.length > 1 && new Set(durations.map(m => m[1] + m[2])).size > 1)
        fail(zh, '请指定一个观察终点，图中可拖回更早的时刻。', 'Specify one end time. Earlier instants are accessible via the time slider.');
    const explicit = first(s, raw `(?:观察时长|观察时间|时长|时间|观察到|(?<![A-Za-z])t\s*(?:=|:|改为|改成|调到)|duration|time)${connect}(${decimal})`);
    v.time = number(durations[0]?.[1] ?? explicit);
    v.clock = unitOf(durations[0]?.[2]);
}
function energies(s, v, zh) {
    if (/ΔG°\s*=\s*0(?=,|$|。|[?？])/i.test(s) && !/\d\s*(?:k?J|千焦|焦耳)/i.test(s))
        return;
    if (!/\d\s*(?:k?J\s*\/\s*mol|千焦|焦耳)|(?:自由能|势垒|峰顶|ΔG[°‡]?)\s*(?:为|是|等于|取|=|:)\s*[-.\d]+\s*(?=,|$)/i.test(s))
        return;
    const left = number(first(s, raw `(?:反应物(?:的)?(?:相对)?(?:自由能|能级|高度)?|起点|reactant(?: level)?|left level)${connect}(${decimal})`));
    const right = number(first(s, raw `(?:产物(?:的)?(?:相对)?(?:自由能|能级|高度)?|终点|product(?: level)?|right level)${connect}(${decimal})`));
    const peak = number(first(s, raw `(?:(?:未催化|无催化剂?|催化前)(?:的)?(?:峰顶|峰值|过渡态)(?:的)?(?:自由能|能级|高度)?|uncataly[sz]ed peak)${connect}(${decimal})`));
    const via = number(first(s, raw `(?:(?<![未无])(?:有催化剂?|催化后|催化)(?:的)?(?:峰顶|峰值|过渡态)(?:的)?(?:自由能|能级|高度)?|(?<!un)cataly[sz]ed peak)${connect}(${decimal})`));
    const unit = /kJ\s*\/\s*mol/i.test(s) ? 'kJ/mol' : /J\s*\/\s*mol/i.test(s) ? 'J/mol' : undefined;
    if (left === undefined || right === undefined || peak === undefined || via === undefined || !unit || unit === 'kJ/mol' && /(?<!k)J\s*\/\s*mol/i.test(s))
        fail(zh, '定量自由能图需要两端和两个峰顶的相对自由能，统一用 kJ/mol 或 J/mol。不能直接把活化能 Ea 当作自由能。', 'Give both endpoints and both peak free energies in a single unit, kJ/mol or J/mol. Do not substitute Arrhenius activation energy.');
    v.profile = { left, right, peak, via, unit };
}
export function numeric(v) {
    return !!v.profile || [v.kf, v.kr, v.factor, v.initial, v.K, v.time].some(x => x !== undefined);
}
export function parse(s, zh, old) {
    const v = { ...names(s, zh) };
    if (/\d\s*\/\s*[+\-]?\d/.test(s))
        fail(zh, '请把分数写成小数，初始份数比用冒号隔开。', 'Use decimal rates and a colon between initial amounts.');
    if (/(?:只|仅|单独)(?:把|让|使|催化|改变|加快|增加|加速)?(?:正|逆)(?:反应|向)[^，,。]{0,16}\d|(?:正|逆)(?:向|反应)(?:速率常数)?不变[^?？。]*(?:倍|×)|(?:倍|×)[^?？。]*(?:正|逆)(?:向|反应)(?:速率常数)?不变|only (?:the )?(?:forward|reverse).*?\d/i.test(s))
        fail(zh, '同温下只改一个方向的速率常数会改变平衡常数。请给共同加速倍数。', 'Changing only one rate constant would change K. Supply a common multiplier.');
    if (/(?:\d|\.)\s*(?:℃|°\s*[CF]|K\b)|(?:温度|T\s*=)\s*\d/.test(s))
        fail(zh, '这张图只比较同温下的路径，不计算温度的影响。请使用该温度下的正逆速率常数。', 'This comparison takes the two rate constants at one temperature, not a temperature model.');
    if (/(?:\d|\.)\s*(?:mmol|mol(?!\s*[-⁻])|μM\b|mM\b|M\b)|[升降]温|改变温度|不可逆反应|irreversible|vary(?:ing)? temperature/.test(s))
        fail(zh, '这里固定温度，总量归一为 1。请给可逆一级反应的初始比例。', 'This fixed-temperature, reversible model takes initial fractions.');
    rates(s, v, zh);
    start(s, v, old, zh);
    when(s, v, zh);
    energies(s, v, zh);
    if (/(?:正逆|正向和逆向|正、逆)(?:反应)?(?:的)?(?:速率常数|速率系数)\s*(?:为|是|等于|分别为|取|=)\s*\d/.test(s) &&
        v.K === undefined && (!v.kf || !v.kr))
        fail(zh, '需要标明两边各自的速率常数。', 'Give the forward and reverse rate constants separately.');
    if (v.time !== undefined && v.clock && !v.unit && !old?.unit && (v.kf || v.kr))
        fail(zh, '已给实际时间，正逆速率常数也要标单位，例如每秒或每分钟。', 'Supply the rate unit before using a physical clock.');
    if (/从右|反过来|看逆|逆向(?:看|势垒|能垒)|逆反应呢|反方向|backward|reverse direction|reverse barrier/i.test(s))
        v.side = 'reverse';
    else if (/从左|看正|正向看|正反应呢|forward direction|forward barrier/i.test(s))
        v.side = 'forward';
    else if (/同时看|都看|两个方向|正逆都|both directions/i.test(s))
        v.side = 'both';
    if (/产物(?:的)?(?:自由能)?(?:更低|较低|低于)|标准(?:吉布斯)?自由能(?:变化)?为负|ΔG°\s*<\s*0|lower product|product.*lower/i.test(s))
        v.order = 'down';
    if (/产物(?:的)?(?:自由能)?(?:更高|较高|高于)|标准(?:吉布斯)?自由能(?:变化)?为正|ΔG°\s*>\s*0|higher product|product.*higher/i.test(s))
        v.order = 'up';
    if (/两端等高|产物与反应物等高|ΔG°\s*=\s*0|same endpoint levels/i.test(s))
        v.order = 'same';
    if (/(?:催化|因子|倍率)[^。?,]{0,7}(?:翻倍|加倍)/.test(s))
        v.factor = 2;
    if (v.factor !== undefined) {
        const joint = /(?:共同|同时|都|两个方向|正逆都|both rates|common).{0,16}(?:倍|因子|乘|×|factor|fold|double|triple)|(?:倍数|倍率|multiplier)/i.test(s);
        if (routeMode(s) === 'off' || /(?:快|慢|相差)\s*[\d.一二两三四五六七八九十]+\s*倍/u.test(s) && !joint ||
            !joint && !old?.cat && routeMode(s) !== 'on')
            fail(zh, '请区分两个方向的速率常数比和催化时的共同倍数。', 'Distinguish a forward/reverse ratio from a common catalyst multiplier.');
    }
    if (/\d\s*(?:天|周|days?\b|weeks?\b)|[一二三四五六七八九十两](?:秒|分钟|小时)/i.test(s) && v.time === undefined)
        fail(zh, '请用数字标明观察时刻，可用毫秒、秒、分钟或小时。', 'Give a numeric time in ms, s, min or h.');
    if (!numeric(v) && /\d/.test(s.replace(/(?:1\s*[:比]\s*1|1\s*阶|第\s*1\s*步|ΔG°\s*[=<>]\s*0)/g, '')))
        fail(zh, '还有数字未对应上。请标清正逆速率常数、共同倍数、初始占比或时间。', 'Label each number as a rate, common multiplier, initial fraction or time.');
    if (s.includes('%') && v.initial === undefined && !/平衡|最终|at equilibrium/i.test(s))
        fail(zh, '这个百分数指哪一边的初始占比？', 'Which initial fraction does the percentage describe?');
    return v;
}
//# sourceMappingURL=catalyst-language.js.map