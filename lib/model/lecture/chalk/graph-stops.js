import { narrativeBreaks, routeWords, timeWords } from './graph-route-speech.js';
export const routeText = (s) => timeWords(narrativeBreaks(s)).normalize('NFC').replace(/[“”「」『』]/g, '"')
    .replace(/[（）：，；−]/g, c => ({ '（': '(', '）': ')', '：': ':', '，': ',', '；': ';', '−': '-' }[c]))
    .replace(/<->|[⟷⇄⇆⇋]/g, '↔').replace(/->|[➝⟶⟹➜⇒]/g, '→').replace(/<-/g, '←')
    .replace(/[—–─－‑]/g, '-').replace(/[ \t]+/g, ' ').trim();
export const routeUnit = String.raw `(?:公里|千米|米|分钟|小时|毫秒|秒|天|元|km\b|ms\b|minutes?\b|mins?\b|hours?\b|hr\b|s\b|m\b)`;
const number = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
const quantity = String.raw `${number}\s*${routeUnit}?`;
const charge = String.raw `(?:的)?(?:路程|距离|票价|代价|边权|权重|权值|权|车程|时长|时间|用时|耗时|耗费|花费|花|共需|需要|只需|需|要|用|takes?|costs?|in|with weight|weight)?\s*(?:分别|一共|均|都|各)?\s*(?:需要|需|为|是|用时|耗时|要|用|is|为)?\s*[:=]?\s*`;
const costs = new RegExp(String.raw `(?:^|(?<=[^\d\s])|(?<=\d)(?=[^\d.]))\s*[(]?\s*${charge}(${quantity}(?:\s*(?:、|和|及|与|and)\s*${quantity})*)\s*[)]?$`, 'iu');
const words = /\s*(?:、|(?<![共中])和(?!平|谐|路|街|桥|站)|以及|及|与|跟|\band\b)\s*/iu;
const symbol = /↔|←|→|(?<!\s)-(?=[^\d\s])|(?<=\s)-(?=\s)/;
const transit = /(?:分别|同时|都|均|也|还)?(?:可以|能够|可|能|有车|有公交)?(?:直接|直接坐车|坐车|乘车)?(?:直达到|直达|开往|开到|通往|通向|发往|连到|连接到|连向|指向|到达|抵达|驶往|通到|去往|到|至|有车到|可达)|\b(?:to|serves?|reaches?|connects? to)\b/iu;
const either = /双向(?:通道|通路|道路|线路|通行|通车|可达|直达|相连|连接|行驶|边|路|的)?|互(?:通|连|相(?:可达|直达|通行|连接|相连))|往返|无向(?:边|的)?|\b(?:two[- ]way|bidirectional)\b/iu;
const oneWay = /(?:只能|仅限|仅)?单(?:向(?:通道|通路|道路|线路|通行|通车|直达|可达|行驶|边|的)?|行(?:道)?)|有向(?:边|的)?|\bone[- ]way\b/iu;
export function orientation(s) {
    if (either.test(s))
        return false;
    if (oneWay.test(s))
        return true;
    return undefined;
}
export function stopName(s) {
    const n = s.trim();
    if (/^"[^"\n]{1,40}"$/u.test(n))
        return n.slice(1, -1);
    if (!/^(?:[\p{L}\p{N}_·]{1,22}|(?=[^,;]{0,22}\p{Script=Han})[\p{L}\p{N}_·]+(?: [\p{L}\p{N}_·]+){1,3}|[A-Z][A-Za-z\d]*(?: [A-Z][A-Za-z\d]*){1,4})$/u.test(n))
        return;
    // Ambiguous endpoints must be quoted. Do not quietly turn a negation,
    // an unknown, a condition, or the question itself into another station.
    if (/\d\s*(?:天|次|美元|英里|时|分|秒|日|元|年|小时|分钟|公里|千米|米)$|或许|并非|没准|不能|假若|只可能|可能|通道|通路|谁|哪|和原来|暂定|路线从|直线距离|有几|几条|几站|最晚|路过|后到|直接|无法|也许|原本|使用|增加|添加|再加|加一条|\d分$|\d元$|或是|或|从|不|没|禁止|未知|大约|大概|至少|最多|每隔|大于|小于|分别|同时|怎么|什么|为何|为什么|哪里|哪个|几个|多少|几分|多久|最短|最快|起点|终点|起始|再到|到|直达|经过|途经|途径|边权|分钟|小时|公里|耗时|最少|需要|行驶|出发(?!区|厅|口|层|站)|换乘|公交|先猜|假如|如果|一段|这条|一条|一站|下一|应该|是否|能否|可以|例如|比如|一共|都是|只有|再从|再走|再去|加上|删|改成|改为|通往|方向|分别|相连|或者|有车|有路|一共有|还有|[吗呢？]/u.test(n))
        return;
    if (/^(?:从|由|沿|则|问|换|请|求|连|到|往|再|也|各|都有|共有|共计|这|那|原来|其他|给定|要|是|为|另一|已经|有向|无向|能从|路径|有个|耗|用时|走|假设|我们|图中|先|按|然后|而|有一|对比|计算|其中|最后|权重|到达)/u.test(n))
        return;
    if (/(?:需要|能够|有|能|可以|共|还|只|后|再|的|为|是|也|分别|约|给|要|坐|乘|都|均|用|只需|代价|距离|时间|了|公里|相距|权重|指向|时长|只要|直接|设为|相邻)$/u.test(n))
        return;
    return n;
}
export function quotedStops(list) {
    const result = (/^"[^"\n]+"$/.test(list) ? [list] : list.split(words)).map(stopName);
    return result.length && result.every((s) => !!s) ? result : undefined;
}
/** Remove the *whole* suffix. In particular the 2 in 航站楼T2 is not a weight. */
export function costTail(raw) {
    const text = raw.trim();
    const m = text.match(costs);
    if (!m)
        return { body: text, values: [] };
    const k = m.index, tail = text.slice(k);
    if (k && /(?:到|至|直达|→|←|↔|\bto)\s*$/iu.test(text.slice(0, k)))
        return { body: text, values: [] };
    if (k && !/^\s|^\(|^[=:为是]|^(?:的)?(?:分别|各|都|均|权|边权|起价|要|需要|时长|费|只需|需|用|花|路程|距离|耗时|车程|票价|时间|代价)/.test(tail) &&
        !new RegExp(routeUnit, 'i').test(tail))
        return { body: text, values: [] };
    return { body: text.slice(0, k).trim(), values: [...m[1].matchAll(new RegExp(number, 'gi'))].map(i => Number(i[0])) };
}
export function segment(raw, source, global, at) {
    const mode = orientation(raw);
    if (either.test(raw) && oneWay.test(raw))
        return;
    let text = routeWords(raw).replace(/(单向|双向)(?:直达|可达)(?=\s*[^,;。\d\s)])/u, '$1到').replace(/(?:之间)?(?:也)?有(?:一条|一班)?(双向|单向)(?:直达)?(?:公交车?|班车|线路|直达线|车)/u, '$1').replace(either, ' ').replace(oneWay, ' ').replace(/\(\s*\)/g, '').trim()
        .replace(/^(?:接下来|另外|还有|另有|同时|而|然后|接着|并且|其中|并|再|还有一条|另有一条)\s*/u, '')
        .replace(/^(?:有|一条)?(?:通道|通路|道路|路段|线路)(?:为|是)?\s*(?=从|由)/u, '')
        .replace(/^(?:公交车?|巴士|班车|地铁|列车|车子|我们?)?\s*(?:从|由|\bfrom\b)\s*/iu, '')
        .replace(/\s*(?:出发|发车|起步)\s*(?=到|再到|经过|至|往|可|能|直达|开往|开到|通往|指向)/u, '')
        .replace(/^(?:先|再|继续|可|还可|还能|也能|也可|能)\s*(?=到|直达|开到|开往|抵达)/u, '')
        .replace(/(?:之间)?(?:有一条路|相连|有车|通车|相接|连通|连接|相通|有直达车|之间)(?=\s*(?:$|\d|需|耗|用|花|票价|距离|权|车程))/u, '');
    text = text.replace(/^(\d+(?:\.\d+)?\s*(?:分钟|秒|小时|公里|元))(?:后)?\s*((?:到|抵达|开到|直达).+)$/u, '$2 $1');
    const { body, values } = costTail(text);
    text = body.replace(/\s*(?:之间|之间的|分别|分别为|这两站|两个站|有车|可|可以|能|都|都可|都能)$/u, '').trim();
    const sep = symbol.exec(text) ?? transit.exec(text);
    const split = sep ? text.slice(0, sep.index).trim().replace(/(?:分别|均|都|也|还|可|可分别|都能|之间|可以|能|也可|都有车|有公交车|有车)$/u, '') : '';
    const tail = sep ? text.slice(sep.index + sep[0].length).trim() : '';
    const paired = !sep && mode === false || !sep && /相连|相接|通车|相通|连通|连接|有一条路/.test(raw);
    const pair = paired ? quotedStops(text) : undefined;
    if (paired && (pair?.length !== 2 || mode === true) || !sep && !paired)
        return;
    const from = pair ? [pair[0]] : split ? quotedStops(split) : source ? [source] : undefined;
    const to = pair ? [pair[1]] : tail ? quotedStops(tail) : undefined;
    if (!from || !to || !split && !paired && /[↔←→-]/.test(sep?.[0] ?? ''))
        return;
    // A numeric stop suffix must stay distinct from a following number: e.g.
    // “剧场T21分钟” could mean T2 in 1 minute or T in 21. Ask for spacing.
    if (values.length && to.some(n => n.length > 1 && /[A-Za-z]$/.test(n) && Math.abs(values[0]) >= 10 && raw.includes(n + values[0])))
        return;
    const direction = sep?.[0];
    const arrow = direction === '→' || direction === '←';
    if (arrow && mode === false || direction === '↔' && mode === true)
        return;
    const directed = mode ?? (arrow ? true : direction === '↔' || paired ? false : global ?? direction !== '-');
    const both = from.length > 1 && to.length > 1;
    const pairedList = both && /分别/.test(raw) && from.length === to.length;
    const every = both && /都能|都可以|均可|全都/.test(raw);
    if (both && (pairedList === every))
        return;
    const n = every ? from.length * to.length : Math.max(from.length, to.length);
    if (n > 78)
        return;
    if (values.some(x => !Number.isFinite(x)) || values.length && values.length !== n && !(values.length === 1 && /各|均|都|each/i.test(raw)))
        return;
    const links = [];
    for (let i = 0; i < n; i++) {
        const a = from[every ? Math.floor(i / to.length) : i] ?? from[0], b = to[every ? i % to.length : i] ?? to[0];
        links.push({ a: direction === '←' ? b : a, b: direction === '←' ? a : b, directed, at, weight: values[i] ?? values[0] });
    }
    return { links, root: from[0], last: to.at(-1) };
}
//# sourceMappingURL=graph-stops.js.map