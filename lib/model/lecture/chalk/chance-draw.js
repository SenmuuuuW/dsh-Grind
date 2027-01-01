import { distinct, nameOf } from './chance-shape.js';
import { fail, literal, mul, one, read, sub, sum } from './chance-mass.js';
import { namedCols, number, regex } from './chance-read.js';
/** Each cell counts *ordered labelled pairs*, even when different objects share a colour. */
export function draws(rowsIn, colsIn, spec) {
    const n = rowsIn.length;
    if (!n || n > 12 || n !== colsIn.length || typeof spec.replace !== 'boolean')
        fail('两次抽取需成对的类别，并用 replace 指明是否放回。Pair the first and second outcomes and state replacement.');
    const rows = rowsIn.map(nameOf), cols = colsIn.map(nameOf);
    distinct(rows);
    distinct(cols);
    const stock = rowsIn.map(p => {
        if ([p.joint, p.counts, p.units, p.hit, p.rates, p.prior, p.rest, p.uniform].some(x => x !== undefined))
            fail('两次抽取只给各类存量 stock。Specify stocks, not a separate frequency table.');
        return read(p.stock, p.id + '.stock', 'count');
    });
    const indices = cols.map(c => rowsIn.findIndex(r => r.second === c.id));
    if (indices.includes(-1))
        fail('每个 row.second 要指向对应的第二次抽取列。Map every row to its matching second-draw column.');
    const population = sum(stock);
    if (population.n < (spec.replace ? 1n : 2n))
        fail('剩下的物件不足以抽两次。There are too few objects to draw twice.');
    const atoms = [];
    for (const [i, r] of rows.entries())
        for (const [j, c] of cols.entries()) {
            const src = indices[j];
            const available = stock[src];
            const options = src === i && !spec.replace && available.n > 0n ? sub(available, one) : available;
            atoms.push({ id: r.id + ':' + c.id, part: r.id, row: i, col: j, name: r.name + ' · ' + c.name, mass: mul(stock[i], options) });
        }
    const events = [...rows.map((r, i) => ({ ...r, kind: 'row', mask: atoms.map(t => t.row === i) })),
        ...cols.map((c, j) => ({ ...c, kind: 'col', mask: atoms.map(t => t.col === j) }))];
    return { mode: 'draw', rows, cols, events, branches: [], atoms, draw: { id: spec.id, stock, replace: spec.replace, indices, population } };
}
const need = '要按同一总体连续抽两次，请写清每类有多少、是否放回，以及问哪一次。Give every stock, replacement rule, and which draw is being asked about.';
const shades = '红|蓝|白|黑|绿|黄|紫|橙|red|white|blue|green|black|yellow|purple|orange';
const word = String.raw;
const taken = /抽取?|摸|取出|放回|draw|replace/i;
const twice = /2\s*(?:次|颗|个|只|枚|粒)|第[12]\s*(?:次|颗|个|只|枚|粒)|放回|再(?:抽|取|摸)|二次|两次|twice|two(?:\s+times|\s+balls?)?|second|replacement/i;
function detect(s) {
    const without = /不放回|无放回|不再放回|不放回去|不返回|without replacement|not replaced/i.test(s);
    const withReplacement = /有放回|放回后|每次放回|放回再|放回去再|放回原|取后放回|放回抽|with replacement|and replace/i.test(s.replace(/不放回|无放回|不再放回/g, ''));
    if (without === withReplacement)
        fail(need);
    return withReplacement;
}
function countData(s, tail) {
    const pat = regex(word `(?:${number})\s*(?:个|枚|颗|只|粒)?\s*(?:${shades})(?:色)?\s*(?:球|balls?)?|(?:${shades})(?:色)?\s*(?:球|balls?)\s*(?:共|有|为|:|=)?\s*(?:${number})(?:颗|枚|只|个|粒)?`);
    const matches = [...s.slice(0, tail).matchAll(pat)];
    const names = [], stocks = [];
    for (const m of matches) {
        const shade = m[0].match(regex(shades, 'i'))[0].toLowerCase();
        if (names.includes(shade))
            fail(need);
        names.push(shade);
        stocks.push(read(m[0].match(regex(number, 'i'))[0], shade, 'count'));
    }
    const rest = s.slice(0, tail).replace(pat, '').replace(/(?:1(?:袋|箱|盒|只袋子|个袋子)|\b1 bag\b)/gi, '');
    if (names.length < 2 || /[\d%]|[甲乙丙ABC]袋|分组|不同袋/.test(rest))
        fail(need);
    return { names, stocks };
}
export function orderedDraw(raw, zh) {
    // Spaces around ordinals count as typography, never as additional inventory.
    raw = raw.replace(/第\s*([12])\s*(?=次|颗|个|枚|只|粒)/g, '第$1').replace(/([12])\s+(?=次)/g, '$1');
    if (!taken.test(raw) || !twice.test(raw) || !/球|balls?\b/i.test(raw))
        return;
    if (!/放回|replacement|and replace/i.test(raw))
        return;
    const replacement = detect(raw);
    const intro = raw.match(/(?:有放回|不放回|无放回|放回|连续|依次|先(?:抽|取|摸)|随机(?:抽|摸|取)|抽[取出]?2|摸[取出]?2|(?:draw|sample)\b|with(?:out)? replacement)/i);
    if (!intro)
        fail(need);
    const { names, stocks } = countData(raw, intro.index);
    const body = raw.slice(intro.index);
    const text = body.replace(/(?:^|第)[12](?:次|个|颗|枚|只|粒)|(?:抽取?|摸|取|连抽|抽出|摸出)?2(?:次|个|颗|枚|只|粒)|1(?:次|个|颗|枚|只|粒)|\b[12]\s*balls?\b/g, '');
    if (/[\d%]|[三四五六七八九]次|有偏|有不同权重|没有已知|不均匀|抽完剩|不全是|不都是|至少|至多|恰好|最多|只有|weighted|at least|at most|exactly/i.test(text))
        fail(need);
    const colNames = names.map(n => zh ? '第 2 次 · ' + n + '球' : 'Second · ' + n);
    const parts = [...namedCols(colNames), ...names.map((n, i) => ({ kind: 'row', id: 'r' + (i + 1), second: 'c' + (i + 1),
            name: zh ? '第 1 次 · ' + n + '球' : 'First · ' + n, stock: literal(stocks[i]) })), { kind: 'draw', id: 'bag', replace: replacement }];
    const occurrences = [...body.matchAll(regex(shades))];
    const colors = occurrences.map(m => names.indexOf(m[0].toLowerCase()));
    if (colors.includes(-1) || colors.length > 2)
        fail(need);
    const negative = occurrences.map(m => /(?:不是|不为|未取到|非|不抽到|not(?: a| an)?)\s*$/i.test(body.slice(0, m.index)));
    const conditional = /已知|如果|给定|若|条件下|知道|given|if the first/i.test(body);
    const asks = { kind: 'ask', id: 'question' };
    const first = (i) => 'r' + (i + 1);
    const second = (i) => 'c' + (i + 1);
    const same = /同色|颜色相同|一样(?:的)?颜色|same colou?r/i.test(body), different = /异色|不同色|颜色不同|不同颜色|different colou?rs?/i.test(body);
    if ((same || different) && !colors.length && !conditional) {
        const members = names.flatMap((_, i) => names.flatMap((_, j) => same === (i === j) ? [first(i) + ':' + second(j)] : []));
        parts.push({ kind: 'event', id: 'event', name: same ? zh ? '两次同色' : 'Same colour' : zh ? '两次异色' : 'Different colours', members });
        asks.target = 'event';
    }
    else if (colors.length === 2 && conditional) {
        const order = body.match(/第[12](?:次|颗|个|枚|只|粒)|\b(?:first|second)\b/i);
        const isLater = /2|second/i.test(order?.[0] ?? '');
        const reverse = /given|已知|给定|条件下/i.test(body.slice(occurrences[0].index, occurrences[1].index));
        const a = isLater ? second(colors[0]) : first(colors[0]), b = isLater ? first(colors[1]) : second(colors[1]);
        asks.target = reverse ? a : b;
        asks.given = reverse ? b : a;
        asks.not = !!negative[reverse ? 0 : 1];
        asks.notGiven = !!negative[reverse ? 1 : 0];
    }
    else if (negative.some(Boolean))
        fail(need);
    else if (colors.length === 1 && /都是|均为|全是|both/i.test(body)) {
        asks.target = first(colors[0]);
        asks.given = second(colors[0]);
        asks.op = 'joint';
    }
    else if (colors.length === 2 && !conditional && /先.+(?:再|后)|第1.+第2|first.+second/i.test(body)) {
        asks.target = first(colors[0]);
        asks.given = second(colors[1]);
        asks.op = 'joint';
    }
    else
        fail(need);
    return { parts: [...parts, asks], intro: zh ? '从同一袋里等机会抽 2 次，按先后顺序区分每一种搭配。' : 'Draw uniformly from one bag and count ordered pairs of labelled outcomes.' };
}
//# sourceMappingURL=chance-draw.js.map