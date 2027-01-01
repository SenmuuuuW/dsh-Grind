import { complement, eq, fail, literal, one, read, sum } from './chance-mass.js';
import { askFrom, blank, escape, namedCols, number, regex, requests, split, withoutFormulas } from './chance-read.js';
import { binarySources } from './chance-symbol.js';
import { more } from './chance-data.js';
const unclear = '请逐组列出来源占比、组内发生率和所求事件。Give the prior of each source, its conditional rate and the question.';
const match = (s, words) => s.match(regex(String.raw `(?:${words})\s*(?:的?(?:为|是|占|:|=|约|达|有|of|is|are|at|=))?\s*(${number})`, 'i'));
const unique = (a) => [...new Set(a)];
function remove(s, m) {
    return blank(s, m.index, m.index + m[0].length);
}
const countWords = /(?:有|共|其中|随机抽(?:到|取)?|检查|测试|抽取|拿到|取出|抽中|选中|发现|拿出|生产|拿|取|抽|选|是|为|有)?1(?:个|件|张|枚|只)(?:样本|球|物件|产品)?|[1-9](?:条产线|条生产线|座工厂|台机器|台设备|家工厂|家厂|个仓库|组来源)|[二三四五六七八九两]个来源/g;
const quality = /(?:次品|瑕疵|故障|不良|坏品|损坏|缺陷|不合格|残次|报废|有问题|defect|fault|bad unit)/i;
const mislabel = /(?:假警|误报|误判|虚警|误报警|假报警|false (?:alarm|positive)|FPR\b)/i;
function alarm(raw, forms, zh) {
    if (!mislabel.test(raw))
        return;
    let rest = withoutFormulas(raw, forms).replace(countWords, ' ');
    const find = (words) => {
        const m = match(rest, words);
        if (!m)
            return;
        rest = remove(rest, m);
        return read(m[1], 'rate');
    };
    const baseAfter = rest.match(regex(String.raw `(${number})\s*(?:的?(?:物件|商品|产品|邮件|数据包|消息))?\s*(?:是|为|属于|are|is)\s*(?:异常|故障|垃圾邮件|次品|坏品|spam|defective)`, 'i'));
    if (baseAfter)
        rest = remove(rest, baseAfter);
    const prior = baseAfter ? read(baseAfter[1], 'rate') : find('(?:先验|基准|基础|基|次品|瑕疵|故障|不良|缺陷|不合格|损坏|异常|垃圾邮件|坏品|报废|失效)(?:概率|比例|占比|率|概率为|率为|的概率|的比例|的占比)?|base rate|prior(?: probability)?|(?:fault|defect)(?: probability| rate)|rate of defects');
    const yes = find('(?:正确)?(?:检出|命中|真报|真警|正确报警|召回|识别|查全|报警成功|识别成功)(?:概率|率|的概率|比例)?|(?:true positive|detection|hit) rate|recall|sensitivity|TPR');
    const no = find('(?:假警|误报|误判|虚警|误报警|假报警)(?:概率|率|的概率|比例)?|false (?:alarm|positive)(?: probability| rate)?|FPR');
    const missed = find('(?:漏检|漏报|漏判)(?:概率|率|的概率|比例)?|miss rate|false negative rate');
    if (!prior || !no || !!yes === !!missed || /[\d%]/.test(rest))
        fail(unclear);
    const source = /垃圾邮件|spam/i.test(raw) ? zh ? '垃圾邮件' : 'Spam' : quality.test(raw) ? zh ? raw.match(quality)[0] : 'Defect' : zh ? '异常' : 'Event';
    const observed = zh ? '报警' : 'Alarm';
    const parts = binarySources(source, observed, prior, yes ?? complement(missed), no, zh);
    const lastNumbers = [...raw.matchAll(regex(number))];
    const boundary = lastNumbers.at(-1);
    const question = boundary ? raw.slice(boundary.index + boundary[0].length) : rest;
    const x = /没有(?:发生)?(?:异常|故障)|没故障|正常|合格品|非次品|是误报|误报的概率|false (?:alarm|positive)\??$|normal\b/i.test(question) ? '¬' + source : source;
    const y = /未报警|没有报警|没报警|不报警|未报|没有触发|no alarm|alarm is off/i.test(question) ? '¬' + observed : observed;
    let fallback = { x, y, op: 'conditional' };
    if (/总报警率|报警(?:的)?(?:总)?概率|发生报警的比例|全概率|overall alarm|chance of (?:an|the) alarm/i.test(question))
        fallback = { x: y, op: 'event' };
    if (/同时|并且|且报警|both|and (?:an )?alarm/i.test(question))
        fallback = { x, y, op: 'joint' };
    if (forms.length > 1 || forms.some(f => f.supply))
        fail(unclear);
    return { parts: [...parts, askFrom(forms[0] ?? fallback, requests(parts))],
        intro: zh ? '先区分真正异常和其他情况，报警在这两类里都可能发生。'
            : 'Separate the underlying classes first. Both can trigger an alarm.' };
}
const suffix = '号?生产线|号?产线|号?机器|号?机|号?设备|号?线|车间|仓库|工厂|箱子|袋子|供应商|公司|商店|商家|渠道|厂|仓|箱|袋|盒|组|类|厂商|库|桶|包';
const labelPat = String.raw `(?:[甲乙丙丁戊己庚辛壬癸]|(?<![a-zA-Z])[A-Z](?![a-zA-Z]))(?:${suffix})?`;
const rateWords = '次品率|残次品率|不合格率|合格率|瑕疵率|不良率|故障率|坏品率|损坏率|缺陷率|超时率|延误率|延迟率|成功率|发生率|退货率|命中率|通过率|误码率|误差率|红球(?:的)?(?:占比|比例|概率|率)|红色(?:的)?(?:占比|比例|概率)|defect(?:ive)? rates?|failure rates?|success rates?|pass rates?|delay rates?|late rates?|red ball proportions?';
const shares = '比例|占|产量|产能|供货|制造|生产|提供|分布|来源|先验|份额|权重|选取|选中|选到|抽到|抽中|取自|任选|来自|shares?|suppl(?:y|ies)|provides?|prior|produce|make|account|come from|of (?:all|the) (?:products|items)';
const genericLabel = '(?:分组|源名|来源|类别|组名|sources?|groups?|labels?)';
function readRates(s) {
    const vals = [...s.matchAll(regex(number))];
    return vals.map(m => ({ start: m.index, end: m.index + m[0].length, p: read(m[0], 'rate') }));
}
function label(raw, zh) {
    const match = raw.match(regex(rateWords, 'i'))?.[0];
    if (!match)
        return zh ? '发生' : 'Event';
    if (!zh)
        return /delay|late/i.test(match) ? 'Late' : /pass/i.test(match) ? 'Pass' : /success/i.test(match) ? 'Success' : /failure/i.test(match) ? 'Failure' : 'Defect';
    return match.replace(/(?:的)?(?:占比|比例|概率|率)$/, '') || '发生';
}
function sources(s, zh) {
    const explicit = s.match(regex(String.raw `${genericLabel}\s*[:=为]?\s*[\[{]([^{}\[\]]+)[}\]]`, 'i'));
    if (explicit)
        s = remove(s, explicit);
    const rates = readRates(s);
    if (rates.length < 4 || rates.length % 2)
        return;
    const count = rates.length / 2;
    const names = explicit ? split(explicit[1]) : unique([...s.slice(0, rates.at(-1).start).matchAll(regex(labelPat, 'g'))]
        .map(m => m[0])).filter((name, i, all) => all.findIndex(t => t[0] === name[0]) === i);
    if (names.length !== count || count > 12)
        return;
    const last = rates.at(-1).end;
    const words = [...s.slice(0, last).matchAll(regex(rateWords))];
    const isShare = regex(shares, 'i');
    if (!words.length || !isShare.test(s.slice(0, last)))
        return;
    const priors = [], hits = [];
    // Ordered vectors (p1 ... pk, h1 ... hk) or alternating (p1,h1),(p2,h2) only.
    if (words.length === 1 && words[0].index > rates[count - 1].start && words[0].index < rates[count].start) {
        priors.push(...rates.slice(0, count).map(r => r.p));
        const namesInSecond = s.slice(rates[count - 1].end, rates[count].start);
        const stripped = (name) => name.replace(regex('(?:' + suffix + ')$', ''), '');
        const ordering = explicit ? [] : [...namesInSecond.matchAll(regex(labelPat, 'g'))].map(m => stripped(m[0]));
        if (ordering.length) {
            if (ordering.length !== count || new Set(ordering).size !== count || names.some(n => !ordering.includes(stripped(n))))
                fail(unclear);
            for (const name of names)
                hits.push(rates[count + ordering.indexOf(stripped(name))].p);
        }
        else
            hits.push(...rates.slice(count).map(r => r.p));
    }
    else if (words.length === count) {
        for (let i = 0; i < count; i++) {
            const start = i === 0 ? 0 : rates[2 * i - 1].end;
            const a = rates[2 * i], b = rates[2 * i + 1], word = words[i].index;
            if (word < start || word >= b.start)
                fail(unclear);
            if (!explicit && !s.slice(start, b.start).includes(names[i]))
                fail(unclear);
            priors.push(word > a.start ? a.p : b.p);
            hits.push(word > a.start ? b.p : a.p);
        }
    }
    else
        return;
    return { names, priors, hits, found: label(s, zh), tail: s.slice(last) };
}
function chooseSource(names, tail) {
    const clean = (s) => s.replace(regex('(?:' + suffix + ')$', ''), '');
    const exact = names.filter(name => tail.includes(name));
    if (exact.length === 1)
        return exact[0];
    const partial = names.filter(name => clean(name) && regex('(?:来自|属于|产自|出自|是|为|from |by |^|[^a-zA-Z])' + escape(clean(name)) + '(?![a-zA-Z])', 'i').test(tail));
    return partial.length === 1 ? partial[0] : undefined;
}
function opinion(s, k, zh) {
    if (!zh)
        return /(?:non.?defect|without defect|good unit|not faulty|no failure|not late|on time)/i.test(s);
    return /次品|故障|不良|坏品|受损|缺陷|不合格|误码|瑕疵|损坏/.test(k) ? /合格品|良品|无故障|没故障|无瑕疵|非次品|非不良|非故障|正常|没有缺陷/.test(s.replace(/不合格品/g, '')) :
        k === '合格' ? /不合格|次品|不良|坏品/.test(s) : k === '成功' ? /失败|未成功/.test(s) : /未延误|准时|不超时|没有延迟/.test(s);
}
export function tree(raw, forms, zh) {
    const alert = alarm(raw, forms, zh);
    if (alert)
        return alert;
    if (!/%/.test(raw) && /(?:球|balls?\b)/i.test(raw) && /\d+\s*(?:个|枚|颗|粒|只)\s*(?:红|白|黑|蓝|绿|黄|紫|橙)/.test(raw))
        return;
    const text = withoutFormulas(raw, forms).replace(countWords, ' ');
    if (!regex(rateWords, 'i').test(text) || !regex(shares, 'i').test(text))
        return;
    const parsed = sources(text, zh);
    if (!parsed)
        fail(unclear);
    const { names, priors, hits, found, tail } = parsed;
    if (!eq(sum(priors), one))
        fail('各来源概率之和必须为 1。The given source probabilities must sum to 1.');
    if (forms.length > 1 || forms.some(f => f.supply))
        fail(more);
    const parts = [...namedCols([found, (zh ? '非' : 'Not ') + found]),
        ...names.map((name, i) => ({ kind: 'row', id: 'r' + (i + 1), name, prior: literal(priors[i]), hit: literal(hits[i]) }))];
    const source = chooseSource(names, tail);
    const event = (opinion(tail, found, zh) ? '¬' : '') + found;
    if (!source && /来源|哪家|来自|属于|哪个|given|from|by [A-Z]\b/i.test(tail) && !forms.length)
        fail(unclear);
    const q = forms[0] ?? (source ? { x: source, y: event, op: /同时|并且|且|both|and (?:a|is)/i.test(tail) ? 'joint' : 'conditional' } : { x: event, op: 'event' });
    return { parts: [...parts, askFrom(q, requests(parts))],
        intro: zh ? '先把各来源分开，再看每一组里出现 ' + found + ' 的比例。' : 'First split the sources, then compare the conditional rates within each.' };
}
//# sourceMappingURL=chance-tree.js.map