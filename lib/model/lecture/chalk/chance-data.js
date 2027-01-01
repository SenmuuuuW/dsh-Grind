import { fail, literal, parse, sub, sum } from './chance-mass.js';
import { askFrom, blank, namedCols, namedRows, number, parseVector, regex, requests, split, withoutFormulas } from './chance-read.js';
export const more = '还有数字或条件没有对应上。请逐项指明数据和所求事件。Some of the supplied conditions are not accounted for.';
const unclear = '请明确求哪一个事件，以及已知的条件。Name the target event and the condition.';
const numeric = (s) => /\d|%/.test(s.replace(/(?:第\d+问|[12]个事件|[12]种分类|[12]次分类|每次取1个|取出?1个|1个样本|1件|1次)\s*/g, ''));
export function namedQuestion(parts, phrase, forms, fallback) {
    const ids = requests(parts);
    if (forms.length === 1 && !forms[0].supply)
        return askFrom(forms[0], ids);
    if (forms.length)
        fail(unclear);
    const terms = phrase.replace(/(已知|给定|只看|假定|在|抽到|观察到|得知)(?:随机|1个|1件|是|为|了|的)*|(?:其中)?(是|为|属于)/g, '$1');
    const found = ids.map(r => ({ name: r.name, pos: terms.indexOf(r.name) })).filter(r => r.pos >= 0).sort((a, b) => a.pos - b.pos)
        .filter((r, _, l) => !l.some(x => x.name !== r.name && x.pos <= r.pos && x.pos + x.name.length >= r.pos + r.name.length));
    if (found.length === 2) {
        const [a, b] = found;
        const bridge = terms.slice(a.pos + a.name.length, b.pos);
        const op = /独立|independent/i.test(terms) ? 'independent' : /且|并且|同时|交集|∩|both/.test(terms) ? 'joint'
            : /或|并集|∪|\bor\b/.test(bridge) ? 'union' : 'conditional';
        const reverse = /[|]|given\b|若|给定|已知|条件是|conditioning on/i.test(bridge);
        return askFrom({ x: reverse ? a.name : b.name, y: reverse ? b.name : a.name, op }, ids);
    }
    if (found.length === 1)
        return askFrom({ op: 'event', x: found[0].name }, ids);
    if (fallback && !found.length)
        return askFrom(fallback, ids);
    fail(unclear);
}
export function sample(raw, forms, zh) {
    const text = withoutFormulas(raw, forms);
    const omega = text.match(/(?:Ω|样本空间|全集|样本点|sample space|outcomes?)\s*(?:为|是|有|包括|=|:|is)?\s*[\[{]([^{}\[\]]+)[}\]]/i);
    if (!omega)
        return;
    const names = split(omega[1]);
    if (!names.length || names.length > 64)
        fail('样本点需 1–64 个。Use 1–64 outcomes.');
    let rest = blank(text, omega.index, omega.index + omega[0].length);
    const weights = rest.match(/(权重|频数|概率|probabilities|weights?|counts?)\s*(?:分别)?\s*(?:为|是|:|=|are)?\s*[\[{]([^{}\[\]]+)[}\]]/i);
    const style = !weights ? 'uniform' : /频数|count/i.test(weights[1]) ? 'count' : /概率|probab/i.test(weights[1]) ? 'prob' : 'weight';
    const values = weights ? parseVector(weights[2]) : [];
    if (weights) {
        if (values.length !== names.length || style === 'count' && weights[2].includes('%'))
            fail('每个点需要一个对应的值，频数必须为整数。Give one value per point. Use integers for counts.');
        rest = blank(rest, weights.index, weights.index + weights[0].length);
    }
    else if (!/等可能|等概率|均匀|随机等|随机抽|uniform|equally likely|equiprobable|fair/i.test(rest) || /不等|不均匀|非均匀|非等|不一定|unequal|not (?:fair|uniform|equally)/i.test(rest))
        fail('只知道结果有哪些，还不知道它们是否等可能。请给出权重或说明等可能。State the weights or equal likelihood.');
    const parts = names.map((name, i) => ({ id: 'p' + (i + 1), name, kind: 'point', ...style === 'uniform' ? {} : { [style]: literal(values[i]) } }));
    let events = 0;
    for (const m of rest.matchAll(/(?:事件|event\b)?\s*([\p{L}_][\p{L}\p{N}_-]{0,31})\s*(?:=|:|为)\s*[\[{]([^{}\[\]]*)[}\]]/giu)) {
        const members = split(m[2]).map(s => parts.find(p => p.kind === 'point' && p.name === s)?.id ?? fail(s + ' 不在样本空间。Unknown outcome.'));
        parts.push({ kind: 'event', id: 'e' + (++events), name: m[1].replace(/^(?:令|设|并设|事件)/, ''), members });
        rest = blank(rest, m.index, m.index + m[0].length);
    }
    if (numeric(rest))
        fail(more);
    const e = parts.filter(p => p.kind === 'event');
    const fallback = e.length === 1 ? { x: String(e[0].name), op: 'event' } : undefined;
    const ask = namedQuestion(parts, rest, forms, fallback);
    if (!forms.length && !events && ask.op !== 'event')
        fail(unclear);
    return { parts: [...parts, ask], intro: zh ? '每个格子对应一个样本点。' : 'Each cell corresponds to one outcome.' };
}
export function matrix(raw, forms) {
    const text = withoutFormulas(raw, forms);
    const tab = text.match(/\[\s*(?:\[[^\[\]]+\](?:\s*[,;]\s*)?)+\s*\]/);
    if (!tab)
        return;
    const table = [...tab[0].matchAll(/\[([^\[\]]+)\]/g)].map(m => parseVector(m[1]));
    let rest = blank(text, tab.index, tab.index + tab[0].length);
    const names = (what) => {
        const m = rest.match(what);
        if (!m)
            fail('交叉表需要行名和列名，例如 行[甲,乙] 列[红,蓝]。Supply row and column labels.');
        rest = blank(rest, m.index, m.index + m[0].length);
        return split(m[1]);
    };
    const rows = names(/(?:行(?:名|标签)?|row(?: labels)?s?)\s*(?:=|是|为|:)?\s*[\[{]([^{}\[\]]+)[}\]]/i);
    const cols = names(/(?:列(?:名|标签)?|col(?:umn)?(?: labels)?s?)\s*(?:=|是|为|:)?\s*[\[{]([^{}\[\]]+)[}\]]/i);
    if (table.length !== rows.length || table.some(r => r.length !== cols.length))
        fail('数据行列数和名称数不同。Table dimensions do not match labels.');
    const prob = /联合概率|概率表|joint (?:probabilities|distribution|probability)/i.test(rest) || tab[0].includes('%');
    if (/权重|给定行|各行概率|行内概率|条件概率表|within row/i.test(rest) || prob && /频数|counts/i.test(rest))
        fail('请说明给的是频数还是联合概率。Use joint probabilities or observed counts.');
    if (numeric(rest))
        fail(more);
    const parts = [...namedCols(cols), ...namedRows(rows, table, prob)];
    return { parts: [...parts, namedQuestion(parts, rest, forms)] };
}
export function confusion(raw, zh) {
    if (!/\b(?:TP|FP|FN|TN)\s*[:=]?\s*\d/i.test(raw))
        return;
    const counts = new Map();
    let rest = raw;
    for (const m of raw.matchAll(regex(String.raw `(TP|FP|FN|TN)\s*[:=]?\s*(${number})`))) {
        const id = m[1].toUpperCase();
        if (counts.has(id) || m[2].includes('%'))
            fail('请给出 4 个不同的频数。Supply four distinct counts.');
        counts.set(id, parse(m[2]));
        rest = blank(rest, m.index, m.index + m[0].length);
    }
    if (counts.size !== 4 || numeric(rest))
        fail('混淆矩阵需要 TP、FP、FN、TN 四个频数。Provide TP, FP, FN and TN.');
    const all = /准确率|accuracy/i.test(rest), recall = /召回率|查全率|recall/i.test(rest), precision = /精确率|精准率|查准率|precision/i.test(rest);
    if (all && recall || all && precision || !recall && !precision && !all)
        fail('先选精确率、召回率或准确率。Choose precision, recall or accuracy.');
    const parts = [...namedCols(zh ? ['预测为正', '预测为负'] : ['Predicted +', 'Predicted –']),
        ...namedRows(zh ? ['实际为正', '实际为负'] : ['Actual +', 'Actual –'], [['TP', 'FN'], ['FP', 'TN']].map(r => r.map(k => counts.get(k))), false)];
    parts.push({ kind: 'event', id: 'ok', name: zh ? '预测正确' : 'Correct', members: ['r1:c1', 'r2:c2'] });
    parts.push({ id: 'question', kind: 'ask', ...all ? { target: 'ok' } : recall && !precision ? { target: 'c1', given: 'r1' } : { target: 'r1', given: 'c1' } });
    return { parts, intro: zh ? '行按实际类别排，列按预测类别排。' : 'Rows show actual classes, columns predicted classes.' };
}
const colors = '红|蓝|白|黑|绿|黄|紫|橙|red|white|blue|green|black|yellow|purple|orange';
export function balls(raw, forms, zh) {
    if (!/球|balls?\b/i.test(raw) || !/抽|取|摸|概率|随机|given|probability|draw/i.test(raw))
        return;
    if (/放回|连续|依次|抽[出取]?[2-9]|至少|至多|先选|先抽|再抽|第二|依赖|independent|without replacement|replace|first choose|then draw|at least/i.test(raw))
        fail('这一步只算一次从同一总体抽取。分次抽取请明确给出分支。Only a single draw from a pooled population is specified here.');
    const text = withoutFormulas(raw, forms);
    const groups = [...text.matchAll(/([甲乙丙丁戊己庚辛壬癸A-Z])\s*(?:袋|箱|盒|组|筒|桶|罐|篮)/g)];
    const byColor = regex(String.raw `(?:${number})\s*(?:个|枚|颗|只|粒)?\s*(?:是|为)?\s*(?:${colors})(?:色)?\s*(?:球|balls?)?|(?:${colors})(?:色)?\s*(?:球|balls?)\s*(?:共|有|为|:|=)?\s*(?:${number})(?:颗|枚|只|个)?`);
    const command = text.match(/随机(?:地)?(?:抽|摸|取)|(?:摸|取|抽)(?:取|出|到|得)?\s*1\s*(?:个|枚|球|颗|只|粒)|(?:摸出|抽出|抽到|取出|取到)|\bdraw\b/i);
    const inventory = text.slice(0, command?.index);
    const data = [...inventory.matchAll(byColor)];
    if (!data.length)
        return;
    const rows = new Map(), cols = new Set();
    let rest = text, stop = 0;
    for (const m of data) {
        const header = groups.filter(g => g.index < m.index).at(-1)?.[0] ?? '';
        const col = m[0].match(regex(colors, 'i'))[0].toLowerCase();
        const value = parse(m[0].match(regex(number, 'i'))[0]);
        const name = zh ? col + '球' : col;
        if (!rows.has(header))
            rows.set(header, new Map());
        if (rows.get(header).has(name) || m[0].includes('%'))
            fail(more);
        rows.get(header).set(name, value);
        cols.add(name);
        stop = m.index + m[0].length;
        rest = blank(rest, m.index, stop);
    }
    const total = rest.slice(0, stop).match(/(\d+)\s*(?:(?:个|颗|粒|枚|只)?球|balls?\b)/i);
    if (total) {
        const other = sub(parse(total[1]), sum([...rows.values()].flatMap(row => [...row.values()])));
        if (other.n < 0n || other.n > 0n && (data.length !== 1 || rows.size !== 1))
            fail('各类数量和总数不一致。The given counts disagree with the total.');
        if (other.n > 0n) {
            const name = zh ? '其他球' : 'Other';
            cols.add(name);
            [...rows.values()][0].set(name, other);
        }
        rest = blank(rest, total.index, total.index + total[0].length);
    }
    else if (data.length === 1 && !/只有|全是|均为|only|all balls/i.test(text))
        fail('还要知道一共有多少球。Supply the total number of balls.');
    const labels = [...cols];
    if (numeric(rest.replace(/1(?:个)?(?:口袋|袋子|袋|盒子|盒|箱子|箱)/g, '').replace(/(?:抽|取|摸)(?:取|出)?\s*1\s*(?:个|颗|枚|只|球|粒|次)/g, '')) || [...rows.values()].some(r => r.size !== cols.size))
        fail(more);
    if (rows.size > 1 && !/混在|混合|放在一起|合在一起|混到|合并|所有球|一共|总共|同一|频数表|合起来|mixed|pool|combined/i.test(text))
        fail('多个袋子要说明先选袋还是把球混合后抽。Specify whether bags are sampled first or their contents pooled.');
    const parts = rows.size === 1 ? labels.map((name, i) => ({ id: 'p' + (i + 1), name, kind: 'point', count: literal([...rows.values()][0].get(name)) }))
        : [...namedCols(labels), ...namedRows([...rows.keys()], [...rows.values()].map(r => labels.map(l => r.get(l))), false)];
    const tail = rest.slice(stop);
    const ask = namedQuestion(parts, tail, forms);
    if (!forms.length && /不是|非|没有|不属于|\bnot\b/i.test(tail)) {
        if (ask.op !== 'event')
            fail(more);
        ask.not = true;
    }
    return { parts: [...parts, { ...ask, unit: zh ? '个' : 'balls' }] };
}
//# sourceMappingURL=chance-data.js.map