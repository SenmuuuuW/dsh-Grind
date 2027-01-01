/** Punctuation in spoken Chinese does double duty: a comma can separate
 * clauses, the names of two destinations, or the two costs in the same list.
 * Join it only within a stated list, before looking for the next origin. */
const stops = String.raw `(?:"[^",;\n]{1,40}"|[\p{L}\d_·]{1,22})`;
const move = String.raw `(?:到达|到|直达|至|通往|开往|驶往|去往|去|[→↔])`;
const marker = String.raw `(?:分别|依次|各自|各|均|都)\s*(?:需要|只要|只需|要|需|是|用|用时|用去|耗时|花|花费|花了|要花|为|得|收取)?\s*(?:为|是)?\s*`;
const digits = String.raw `(?:\d+(?:\.\d+)?|\.\d+)`;
const atEnd = String.raw `(?=\s*[,;。！？!?、\n]|$)`;
export const parallelTrip = new RegExp(move + String.raw `[^:;。！？\n]{1,60}?[、,，和及与跟][^:;。！？\n]{1,60}?${marker}${digits}`, 'iu');
/** Avoid assigning minutes to scores, currency, or arbitrary numbers. */
export function timeWords(s) {
    if (!/分钟|时长|用时|耗时|多久|车程|通行时间|最快|几分|所需时间|通道|通行|车站|地铁|公交|单行道/u.test(s) || /计分|评分|分值|得分|比分|考分|分数|打分|积分/u.test(s))
        return s;
    return s.replace(/(\d\s*)分(?=\s*(?:$|[;，,；。?？、!！）)\n]|和\s*\d|与\s*\d))/gu, '$1分钟');
}
export function travelClauses(input, units) {
    const cost = String.raw `${digits}\s*(?:${units})`;
    const amount = String.raw `${digits}\s*(?:${units})?`;
    const destinations = new RegExp(String.raw `(${move}\s*${stops}(?:\s*,\s*${stops}){1,10})(?=\s*,?\s*${marker}${digits})`, 'giu');
    const prices = new RegExp(String.raw `(${marker}${amount}(?:\s*[,、]\s*${amount}){1,10})${atEnd}`, 'giu');
    const single = new RegExp(String.raw `,\s*(?=${cost}${atEnd})`, 'giu');
    const describes = new RegExp(move, 'u'), priced = new RegExp(cost, 'iu');
    return input.replace(/(^|[,;。])\s*((?:(?:有向|无向|加权|带权|单向|双向|公交|地铁|园区|路线|线路|学校|校园))+(?:图|通道|通路|道路|网络|边|路)?):\s*(?=\d)/gu, '$1$2;')
        .replace(destinations, item => {
        // Do not turn two clauses with their own travel verbs into one list.
        if (item.split(',').slice(1).some(value => describes.test(value)))
            return item;
        return item.replaceAll(',', '、');
    }).replace(prices, item => item.replaceAll(',', '、'))
        .replace(single, (_, at, text) => {
        const prior = text.slice(Math.max(0, at - 100), at).split(/[,;。?!！？\n]/u).at(-1) ?? '';
        if (!describes.test(prior) || priced.test(prior))
            return ',';
        return ' ';
    })
        .replace(/,\s*(?=(?:各自|分别|依次|都|均|各)?\s*(?:(?:还|只)?要|需|花|用|用去|耗时|用时|需要|花费|车程|时长|通行时间)\s*(?:为|是|:)?\s*\d)/gu, ' ');
}
// Keep this list lexical, so an unrecognized clause isn't silently thrown
// away just because it contains “通道” or “图”.
const caption = /(?:从左向右|这样的|单行道|图结构|有向|无向|有权|加权|带权|权重|直达|方向|若干|下面|下列|上面|以下|允许|位置|地点|场馆|景点|站点|之间|已知|另有|还有|给定|设有|设置|假设|现有|现将|存在|如下|这样|表示|网络|地图|图论|校园|校内|园区|社区|学校|道路|路线|路径|线路|通路|通道|通行|通车|单向|单行|双向|路段|连线|用时|耗时|时长|时间|分钟|公里|单位|标注|说明|分别|[在这里内中某个组批些张几有共各每所只全均都是的为可能按作含带走站图边权秒计条段份路零一二三四五六七八九十两\d\s()])/gu;
export function travelHeader(s) {
    if (/到|去|至|[→←↔]|也许|不一定|不通|禁止|不能|不是|没有|可能|或者/.test(s))
        return false;
    if (/^在[\p{Script=Han}A-Za-z\d]{1,12}(?:里|内|中)$/u.test(s))
        return true;
    if (!/通道|通路|单行|单向|双向|图结构|路线|路段|线路|园区|校园|通行|地图/.test(s))
        return false;
    // Direction-only preambles can describe what the network carries.
    // Reject numbers, individual endpoints, conditions and changes of direction.
    if (/^(?!.*(?:从|由|往|朝|除|不|未|没|可能|或|若|另|双向.*单向|单向.*双向|改|增|减|第|条))[^\d,;:→←↔]{1,24}?(?:走的|使用的|经过的|采用的|用的|通道|路线|道路|线路)(?:都|全|一律|均)(?:为|是)(?:单向|单行|双向)(?:通道|通路|道路|线路|路|的|通行)?$/u.test(s))
        return true;
    const text = s.replace(/^(?:在)?[\p{Script=Han}\dA-Za-z]{1,12}?(?:里|中|内)(?=有|设|只|下|各|每|所|均|共|全)/u, '')
        .replace(/^(?!.*(?:不|没|除|或|可能|假如|方向相反|双向.*单向|单向.*双向))[\p{Script=Han}]{1,12}?(?:的|还有|设有|共有|有)(?=若干|几条|通道|通路|单向|双向)/u, '');
    return text.length <= 100 && !text.replace(caption, '');
}
/** Prefixes such as “一条从…” describe the segment, not the stop. */
export function routeWords(s) {
    return s.replace(/^(?:(?:其中|另有|还有|又有|另)?(?:一|第[一二三四五六七八九十\d]+)条(?:单向|双向)?(?:通道|通路|边|路段|路)?(?:是|为)?\s*)(?=从|由)/u, prefix => prefix.match(/单向|双向/u)?.[0] ?? '')
        .replace(/^(?:从|由)?(?:这条|这段|一条|另有一条)?((?:单向|双向|单行的?)通[路道])(?:有|包括|分别为|分别是|是|为|仅限|只能)?\s*(?=从|由)/u, '$1')
        .replace(/(?:的)?(单向|双向)(?:的)?(?:通道|通路|道路|线路|路段)(?=从|由|[\s,;]|$|只?需|要|花|用|耗时|分别|均|各)/gu, '$1')
        .replace(/(?:的)?(?:通道|通路|路段|路程)(?=(?:只|还)?(?:需|要|花|用|耗时|用时|时长|分别|均|各))/gu, '')
        .replace(/(?:依次|各自)(?=\s*(?:要|为|是|需|耗时|用时|花|用|\d))/gu, '分别')
        .replace(/(?:还要|只要|得|用去|需要用|需用|还需|要花|需要花|一共要|花了)(?=\s*\d)/gu, '需');
}
/** A Chinese parenthetical dash after a completed clause is punctuation.
 * Keep actual dash-separated vertices (including A——B) intact. */
export function narrativeBreaks(s) {
    return s.replace(/(?:(?:走法|方法|路线|路径|选择|方案|办法|可能|情况|结果|原因|结论|区别|答案|换乘|直达|方向|接下来|也就是说|换句话说|分别是|一共是|分别为)|(?:\d+|[一二两三四五六七八九十]+)(?:条|种|个|趟|段|种走法|种方法|条路|条路径|条路线|分钟|小时|秒|元|公里))\s*[—–]{1,2}(?=[^—–])/gu, part => part.replace(/[—–]+$/u, '，'));
}
/** Only no-cost transfers can be omitted by a plain shortest path. */
export const freeTransfer = /^(?:换乘|换车|转车|中转)(?:时)?(?:不(?:用|需|要|花|耗费|计|算|另计|额外给|额外花)(?:要|再|额外|任何|等候|等待|花|计算)?时间|不耗时|无需等待|不用等|时间(?:为|是|算)?\s*0\s*(?:分钟|秒)?)$/u;
export const sameDirection = /^(?:(?:这些|所有|每一|每|各|上述)?(?:班车|趟车|车|线路|路段|道路|班次))?(?:都|全|一律|均)?只(?:能)?(?:按|沿|照)(?:照)?(?:上述|以上|上面|前面|所述|说|给定|给出|列出|标出|箭头|所写|写|所说|标明)的?方向(?:开|走|行驶|通行|运行|发车)$/u;
export const serviceCount = /^(?:一共|总共|仅有|只有|只有这|就这|就|有|这|共)([一二三四五六七八九两]|\d+)(?:趟|班)(?:公交车?|车|班车|巴士|列车)$/u;
//# sourceMappingURL=graph-route-speech.js.map