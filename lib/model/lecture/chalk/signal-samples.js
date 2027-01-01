import { numbers, numeric, pair, pickOnly, rejectNumbers } from './signal-language.js';
import { args, checkColumn, compile, firstSample, frameForSample, indexAt, invalid, rangeForOutput } from './signal-network.js';
import { columns } from './signal-solve.js';
const integer = String.raw `([+\-]?\d+)(?![\d.])`;
const origin = String.raw `(?:从|自|起点(?:是|为|在|=)?|起始(?:下标|索引|位置)(?:是|为|在|=)?|(?:starts?|starting|beginning|begins?)\s+(?:at|from)|from)\s*(?:下标|索引|位置)?\s*(?:n\s*(?:=|为|是|取)?\s*)?` +
    integer + String.raw `\s*(?:开始|算起|起始|起|往后)?`;
const lead = new RegExp('^\\s*[,=:]?\\s*(?:的\\s*)?\\(?\\s*' + origin + '\\s*\\)?\\s*[,]?\\s*', 'i');
const prior = new RegExp(origin + '[,: ]*$', 'i');
const after = new RegExp('^\\s*\\(\\s*' + origin + '\\s*\\)', 'i');
const trailing = new RegExp('^\\s*[,]?\\s*' + origin + '(?=;|$)', 'i');
const joint = new RegExp('(?:两(?:列|组|个|个序列|个信号)|二者|它们|均|都|各|both)\\s*(?:均|都)?\\s*' + origin, 'ig');
const labelled = /(?<![\w])([a-z][a-z0-9_]{0,31})(?!\w)(\s*(?:\[\s*[nk]\s*\]|\(\s*[nk]\s*\)))?/ig;
const connector = /^\s*,?\s*(?:(?:的)?(?:取值|样值|数值|元素|序列|各项|数据|值))?\s*(?:(?:按(?:照)?顺序|按次序|依次|分别|顺次|顺序|逐项|顺着|往后|由左到右|从左到右)\s*)?(?:(?:取值|样值|数值|值)\s*)?(?:(?:分别|依次)\s*)?(?:是|为|取|等于|设为|写作|如下|给出|=|:|values?\s*(?:are|is)?|(?:has|with)\s*(?:values?)?|is|are)?\s*:?\s*/i;
const bare = new RegExp('^(' + numeric + '(?:(?:\\s*,\\s*|\\s+|\\s*和\\s*)' + numeric + ')*)(?![.\\d])');
const bracket = /^([({\[])\s*([+\-.\dEe,\s]+?)\s*([\])}])/;
const closures = { '{': '}', '[': ']', '(': ')' };
const zeroOutside = /(?:其余|其[它他]|剩[下余]|别的|别处|序列外|区间外|范围外|以外|之外|外面)(?:的|所有|各|两端|处|位置|项|点|时刻|时候|地方|元素|序列|下标|索引|时间|样值|数值|部分|值|都|全|一律|全都|均|也|默认为|补|取|填|设|等于|是|为|按|看作|视作|当作|\s|=){0,18}(?:0(?:\.0+)?(?![\d.])|零)|(?:all )?(?:other|remaining|unlisted)\s+(?:samples|values|entries|terms)(?:\s+are)?\s+(?:zero|0)(?!\d|\.\d)|(?:zero|0)\s+(?:otherwise|elsewhere|outside)|(?:elsewhere|otherwise)\s*(?:=|is|are)?\s*0(?!\d|\.\d)/giu;
export const sequenceTopic = /(?:[a-z]\s*[\[(]\s*[nk]\s*[\])]|序列|信号).{0,24}(?:从|自|起点|依次|分别|按顺序|starts? at|starting at|(?:在|当|at)\s*[nk]\s*=\s*[+\-]?\d+\s*[,和与])/i;
export const queryIndex = /(?:\by\s*(?:\[\s*[+\-]?\d+\s*\]|\(\s*[+\-]?\d+\s*\))|\bn\s*(?:=|为|是|取|改成|改为|换成|调到|设为)\s*[+\-]?\d+)/i;
export const sampleGuess = /不(?:该|应该|会)?(?:等于|是|对)|不应该|不是|我(?:原来|本来|还)?(?:算|猜|觉得|以为)|难道|!=|≠|why (?:not|isn.t|is|doesn.t)|I (?:get|got|thought|expected)|shouldn.t/i;
/** Only a proposed value in an explicit comparison can be ignored. Numerical
 * constraints, two different targets and ambiguous offsets remain errors. */
export function requestedIndex(input, proposed) {
    const targets = [];
    const take = (_, v) => { targets.push(+v); return ' '; };
    let tail = input
        .replace(/\by\s*(?:\[\s*([+\-]?\d+)\s*\]|\(\s*([+\-]?\d+)\s*\))/ig, (_, a, b) => take(_, a ?? b))
        .replace(new RegExp('\\bn\\s*(?:=|为|是|取|改成|改为|换成|调到|设为)\\s*' + integer, 'ig'), take);
    const n = pickOnly(targets, '输出下标 n');
    if (n !== undefined && /(?:为何|为什么|怎么|why\b)/i.test(tail)) {
        tail = tail.replace(new RegExp('(?:为何|为什么|怎么|why(?: is)?)\\s*(?:就|只|会|就只)?(?:是|等于|取|=|equal to)\\s*' + numeric + '(?![.\\d])', 'i'), ' ');
    }
    if (n !== undefined && sampleGuess.test(tail)) {
        const compare = String.raw `(?:不(?:该|应该|会)?(?:等于|是|为|得到|算成|取)|难道是|应该是|我(?:本来|原来|还)?(?:算出来|算出|算到|算得|以为|猜|觉得)(?:的)?(?:值)?(?:是|为|等于|得到|=)?|!=|≠|not(?:\s+equal to)?|(?:why\s+)?(?:isn.t|shouldn.t)(?:\s+it)?(?:\s+(?:be|equal to))?|I (?:get|got|expected|thought)(?:\s+(?:it was|it would be|was|is))?)`;
        tail = tail.replace(new RegExp(compare + '\\s*(' + numeric + ')(?![.\\d])', 'i'), (_, v) => {
            proposed?.(+v);
            return ' ';
        });
    }
    rejectNumbers(tail);
    return n;
}
function assertExtension(s) {
    if (/\.{2,}|⋯|无限|周期|循环|圆周|互相关|非零延拓|镜像|非零初始|对称延拓|zero.order hold|periodic|infinite|circular|correlation/i.test(s))
        invalid('请给出两列完整有限序列，范围外取 0 / finite zero-extended sequences required');
}
/** Parallel index and value lists describe an input. Consume the indices here
 * so an input's n=... can never be mistaken for the requested output index.
 * A seq stores a single start and unit stride, so reject gaps and reordering. */
const indexLead = /^\s*,?\s*(?:(?:在|当|at)\s*)?(?:(?:下标|索引)\s*)?([nk])\s*(?:=|取|为|是|等于)\s*/i;
const startIndex = new RegExp('^' + integer);
const moreIndices = new RegExp('^(?:\\s*[,和与]\\s*|\\s+)(?:([nk])\\s*=\\s*)?' + integer, 'i');
function listedIndices(tail) {
    const lead = tail.match(indexLead);
    if (!lead)
        return;
    let offset = lead[0].length;
    const initial = tail.slice(offset).match(startIndex);
    if (!initial)
        invalid('序列下标需要是整数 / integer sample indices required');
    const start = Number(initial[1]);
    offset += initial[0].length;
    let count = 1;
    for (;;) {
        const next = tail.slice(offset).match(moreIndices);
        if (!next)
            break;
        const switched = next[1] && next[1].toLowerCase() !== lead[1].toLowerCase();
        if (switched || Number(next[2]) !== start + count)
            invalid('一列下标需要从小到大逐项加 1，不能跳过、重复或调换 / indices must increase by one');
        count++;
        offset += next[0].length;
    }
    offset += tail.slice(offset).match(/^\s*(?:时候|时|处|上)?\s*/u)[0].length;
    return { start, count, offset };
}
function declarations(text) {
    assertExtension(text);
    const origins = [];
    const shared = (_, a) => { origins.push(+a); return ' '; };
    const s = text.replace(zeroOutside, ' ').replace(joint, shared)
        .replace(new RegExp('(?:起点|起始下标|起始位置)\\s*(?:均|都)\\s*(?:为|是|=)\\s*(?:n\\s*=\\s*)?' + integer, 'ig'), shared)
        .replace(/([a-z])\s*\[n\]\s*(?:与|和|,|and)\s*([a-z])\s*\[n\]\s*,?\s*分别(?:为|是|取)?\s*(\[[+\-.\dEe,\s]+\])\s*(?:与|和|,)\s*(\[[+\-.\dEe,\s]+\])/gi, '$1=$3 $2=$4');
    if (/(?:别处|其余|序列外|区间外|范围外)(?:\s|处|位置|项|均|都|的|值){0,8}(?:为|是|不为|不是|非|取|补|等于|=)/u.test(s))
        invalid('这里只接收序列外取 0 的有限序列 / samples outside the two ranges must be zero');
    const common = pickOnly(origins, '公共起点');
    const rows = [];
    let cursor = 0, unused = '';
    for (const m of s.matchAll(labelled)) {
        const id = m[1];
        if (m.index < cursor || /^(?:n|k|y|is|with|values?|at|from|are|and|for|the|take|or|convolution)$/i.test(id))
            continue;
        let offset = m.index + m[0].length;
        const prefix = s.slice(cursor, m.index), earlier = prefix.match(prior), start = s.slice(offset).match(lead);
        const namedSignal = !!m[2] || /^(?:x|h|a|b|u|v|input|impulse)$/i.test(id);
        const listed = !start && namedSignal ? listedIndices(s.slice(offset)) : undefined;
        offset += start?.[0].length ?? listed?.offset ?? 0;
        const sep = s.slice(offset).match(connector)[0];
        offset += sep.length;
        const literal = s.slice(offset), wrapped = literal.match(bracket);
        if (!wrapped && !namedSignal)
            continue;
        if (!sep && !m[2] && !start && !earlier && !listed)
            continue;
        const ns = wrapped ?? literal.match(bare);
        if (listed && (!ns || !wrapped && !/[^\s,]/.test(sep)))
            invalid(id + ' 的下标后还需要依次给出样值 / missing values for the listed indices');
        if (!ns)
            continue;
        if (wrapped && closures[wrapped[1]] !== wrapped[3])
            invalid('括号不成对 / mismatched delimiters');
        offset += ns[0].length;
        const suffix = s.slice(offset).match(after) ?? s.slice(offset).match(trailing);
        const all = [common, earlier?.[1], start?.[1], listed?.start, suffix?.[1]].filter(v => v !== undefined).map(Number);
        const first = pickOnly(all, id + ' 的起点');
        const values = numbers((wrapped?.[2] ?? ns[1]).replace(/和/g, ','));
        if (listed && listed.count !== values.length)
            invalid(id + ' 有 ' + listed.count + ' 个下标，但给了 ' + values.length + ' 个样值 / each index needs exactly one value');
        rows.push({ id, values, start: first });
        unused += prefix.slice(0, earlier?.index ?? prefix.length) + ' ';
        cursor = offset + (suffix?.[0].length ?? 0);
    }
    unused += s.slice(cursor);
    if (!rows.length) {
        // Keep the earlier unnamed bracket form. A reference such as y[-1] is
        // a query, not a third input or a one-element array.
        unused = unused.replace(/(?<![\w])([({\[])\s*([+\-.\dEe,\s]+?)\s*([\])}])/g, (all, open, raw, close, index) => {
            if (/(?:[xyh]\s*)$/i.test(s.slice(0, index)))
                return all;
            if (closures[open] !== close)
                invalid('括号不成对 / mismatched delimiters');
            rows.push({ id: rows.length ? 'h' : 'x', values: numbers(raw), start: common });
            return ' ';
        });
    }
    if (rows.some(r => r.start !== undefined) && rows.some(r => r.start === undefined))
        invalid('只给了一列的起点，请说明另一列从哪个下标开始 / give both starting indices');
    if (!rows.length && common !== undefined)
        invalid('有起点还需要两列样值 / supply both sequences');
    return { rows, unused };
}
export function convolution(text, zh) {
    const z = pair(zh), { rows, unused } = declarations(text);
    if (/起点|起始|(?:从|自|起于|starting at|from)\s*(?:下标|索引)?\s*n\s*=|(?:下标|索引)\s*(?:从|自)/i.test(unused))
        invalid('请逐列给出首项的下标 / specify the origin of each sequence');
    if (rows.some(r => r.values.length > 128))
        invalid('一列最多可写 128 个样值 / at most 128 samples per input');
    let proposed;
    const n = requestedIndex(unused, v => { proposed = v; });
    const example = !rows.length;
    if (example && (n !== undefined || /\d|[a-z]\s*[\[(]\s*[nk]\s*[\])]\s*(?:=|从|为|是)|序列.{0,6}(?:从|为|是|依次)/i.test(text)))
        invalid('请给出两列序列和各自的起点 / supply the two indexed sequences');
    if (example)
        rows.push({ id: 'x', values: [2, 1, -1, 2] }, { id: 'h', values: [1, 2, -1] });
    if (rows.length !== 2 || rows[0].id.toLowerCase() === rows[1].id.toLowerCase())
        invalid('卷积需要两列不同名称的序列 / supply two distinct sequences');
    if (/^h$/i.test(rows[0].id) && /^x$/i.test(rows[1].id))
        rows.reverse();
    const parts = rows.map(({ id, values, start }) => ({ id, kind: 'seq', values, ...(start === undefined ? {} : { start }) }));
    const [x, h] = [parts[0], parts[1]];
    const output = { id: 'y', kind: 'conv', inputs: [x.id, h.id] };
    const { first, last } = rangeForOutput(output, new Map(parts.map(p => [p.id, p])));
    if (n !== undefined && (n < first || n > last))
        invalid(z('给定两列在 n = ' + n + ' 没有重叠。可移动区间是 ' + first + ' … ' + last + '，两端之外按题设补 0。', 'No overlap at n = ' + n + '. The complete convolution window is ' + first + ' … ' + last + ', zero outside.'));
    const at = n === undefined ? Math.min(last - first, 1) : n - first;
    const note = z(x.id + ' 的首项下标是 ' + firstSample(x) + '，' + h.id + ' 的是 ' + firstSample(h) + '，范围外都取 0。', x.id + ' starts at ' + firstSample(x) + ' and ' + h.id + ' at ' + firstSample(h) + '. Outside these ranges both are zero. ');
    return {
        title: z('离散卷积 · Convolution', 'Discrete convolution'), target: output.id, parts: [...parts, output], example,
        intro: note + z('求 ' + output.id + '[' + (first + at) + ']，配对的两个下标相加要等于 ' + (first + at) + '。', 'For ' + output.id + '[' + (first + at) + '], the paired indices must add to ' + (first + at) + '.'),
        guide: z('把第二列翻转后平移一格，配对也跟着变。', 'Shift the reversed second sequence by one and pair the samples again.'),
        at, then: n === undefined && at < last - first ? at + 1 : undefined, guess: n !== undefined, proposed,
    };
}
/** A column belongs to a specific sample, never to every frame of the animation. */
export function focusProduct(scene, k, j, output) {
    const net = compile({ ...scene, at: 0 });
    const outputs = net.parts.filter(p => p.kind === 'conv' && (output === undefined || p.id === output));
    if (outputs.length !== 1)
        invalid('请指定一个卷积输出 / select a single convolution output');
    const p = outputs[0];
    const [x, h] = args(p);
    checkColumn(net.byId.get(x), net.byId.get(h), k, j);
    return { type: 'revise', target: scene.id, at: frameForSample(scene, k + j), focus: [p.id], set: [{ id: p.id, column: [k, j] }] };
}
export function columnAt(p, n) {
    const pair = p.column;
    if (!Array.isArray(pair))
        return;
    const [k, j] = pair;
    return typeof k === 'number' && typeof j === 'number' && k + j === n ? k : undefined;
}
export function pairCue(text) {
    return /(?:相乘|乘以|配对|对应|成对|乘积|搭配|配上|哪一列|为什么配|[×*]|pair|multipl)/i.test(text) &&
        (text.match(/[a-z]\w*\s*\[\s*[+-]?\d+\s*\]/ig)?.length ?? 0) >= 2 && !/改|换|设为|变成|输入序列|从\s*n\s*=|change|replace/i.test(text);
}
export function spokenProduct(scene, p, s) {
    const inputs = args(p).map(id => id.toLowerCase()), pairs = [];
    const rest = s.replace(/\b([a-z]\w*)\s*\[\s*([+-]?\d+)\s*\]/ig, (token, id, v) => {
        const i = inputs.indexOf(id.toLowerCase());
        if (i < 0)
            return token;
        if (pairs[i] !== undefined)
            invalid('请一次说明一对下标 / choose just one pair');
        pairs[i] = Number(v);
        return ' ';
    });
    const [k, j] = pairs;
    if (k === undefined || j === undefined)
        invalid('请给出两列各自的下标 / give an index for each sequence');
    const n = requestedIndex(rest);
    if (n !== undefined && k + j !== n)
        invalid('这一对下标相加得到 ' + (k + j) + '，对应的输出并非 ' + n + ' / mismatched output index');
    return focusProduct(scene, k, j, p.id);
}
const show = (x) => String(+x.toPrecision(12));
export function describeColumn(t, p, k, zh) {
    const n = indexAt(t), [x, h] = args(p);
    const item = columns(t, p).find(a => a.k === k);
    if (!item)
        invalid('第一列需要取原有样值 / choose an original first input sample');
    const reading = x + '[' + k + '] = ' + show(item.left) + (zh ? '，' : ' and ') + h + '[' + (n - k) + '] = ' + show(item.right);
    if (item.padded)
        return zh ? reading + '。' + h + ' 的这个下标超出了给定范围，补 0，所以这一项的乘积是 0。' :
            reading + '. This index lies outside the given ' + h + ' samples, so it is padded with zero and the product is zero.';
    return zh ? reading + '，下标相加正好是 ' + n + '。这对数相乘得到 ' + show(item.term) + '。' :
        reading + '. Their indices add up to ' + n + '. This pair contributes ' + show(item.term) + '.';
}
export function explainSample(t, p, zh, discussed) {
    const n = indexAt(t), [x, h] = args(p), terms = columns(t, p), value = t.atWire(p.id);
    const target = p.id + '[' + n + ']';
    const nonzero = terms.filter(a => a.term !== 0);
    if (!nonzero.length)
        return zh ? '这一格没有非零乘积，所以 ' + target + ' = 0。' : 'No nonzero products here, so ' + target + ' = 0.';
    const pending = (terms.length <= 3 ? terms : nonzero).filter(a => a.k !== discussed);
    if (!pending.length)
        return zh ? '其余项都为 0，所以 ' + target + ' = ' + show(value) + '。' : 'All remaining terms are zero, so ' + target + ' = ' + show(value) + '.';
    const rest = discussed === undefined ? '' : zh ? '还有 ' : 'Also, ';
    const shown = pending.slice(0, 3).map(({ k, j, term, padded }) => x + '[' + k + '] × ' + h + '[' + j + '] = ' + show(term) + (padded ? (zh ? '（补零）' : ' (padded)') : ''));
    const more = pending.length > shown.length;
    const count = more ? (zh ? '共有 ' + nonzero.length + ' 个非零乘积，' : 'There are ' + nonzero.length + ' nonzero products. ') : '';
    return rest + shown.join(zh ? '，' : ', ') + (zh ? '。' : '. ') + count + (zh ? '把乘积相加得到 ' : 'Adding the products gives ') + target + ' = ' + show(value) + (zh ? '。' : '.');
}
//# sourceMappingURL=signal-samples.js.map