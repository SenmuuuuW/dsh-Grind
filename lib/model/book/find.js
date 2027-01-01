/** 估一个字有多宽：汉字算一份，字母、数字和半角标点算半份。 */
export const wide = (ch) => (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60\u3000-\u303f“”‘’—…]/.test(ch) ? 1 : /[iljtf.,;:'|! ]/.test(ch) ? 0.3 : /[A-Zmw%@]/.test(ch) ? 0.72 : 0.52);
export function charsOf({ y, h, runs }, line) {
    const out = [];
    for (const [x, w, text] of runs) {
        const letters = Array.from(text);
        const sum = letters.reduce((all, ch) => all + wide(ch), 0) || 1;
        let at = x;
        for (const ch of letters) {
            const own = (wide(ch) / sum) * w;
            out.push({ line, at: out.length, ch, x: at, y, w: own, h });
            at += own;
        }
    }
    return out;
}
const SAME = { '“': '"', '”': '"', '「': '"', '」': '"', '‘': "'", '’': "'", '，': ',', '。': '.', '；': ';', '：': ':', '？': '?', '！': '!', '（': '(', '）': ')', '－': '-', '−': '-', '–': '-', '—': '-', '～': '~' };
/** 照抄时常有出入的地方不计较：空格、大小写、全角半角的标点。 */
const plain = (ch) => {
    if (/\s/.test(ch))
        return '';
    const half = /[\uff01-\uff5e]/.test(ch) ? String.fromCharCode(ch.charCodeAt(0) - 0xfee0) : ch;
    return (SAME[ch] ?? SAME[half] ?? half).toLowerCase();
};
/** 隔多宽算另一格：占页宽的几分之几，比两个词中间的空白宽。 */
export const COLUMN_GAP = 0.012;
/** 同一行挨着的几个字，合成一个框。隔着列缝的各自圈。 */
export function boxesFrom(chars) {
    const out = [];
    for (const { line, at, x, y, w, h } of chars) {
        const last = out.at(-1);
        if (last && last.line === line && at <= last.at + 2 && x - last.box.x - last.box.w <= COLUMN_GAP) {
            last.box.w = x + w - last.box.x;
            last.at = at;
        }
        else
            out.push({ line, at, box: { x, y, w, h } });
    }
    return out.map(({ box }) => box);
}
/** 这句话在这一页上是哪几个字。找不到就是 null。 */
export function findChars({ lines }, snippet) {
    // 记住原话里连写的数字。摘录「12 34」能跨列，「1234」不能拿两格拼。
    let needle = '';
    const joined = [];
    let afterNumber = false;
    for (const ch of snippet) {
        const next = plain(ch);
        const numeric = /[\d.,]/.test(next);
        if (afterNumber && numeric)
            joined.push(needle.length);
        afterNumber = numeric;
        needle += next;
    }
    if (needle === '')
        return null;
    const chars = lines.flatMap(charsOf);
    let hay = '';
    const owner = [];
    // indexOf 按 UTF-16 编号，生僻字的两个位置都归原来那个字。
    chars.forEach(({ ch }, i) => { hay += plain(ch); while (owner.length < hay.length)
        owner.push(i); });
    for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) {
        const split = joined.some((index) => {
            const a = chars[owner[at + index - 1]];
            const b = chars[owner[at + index]];
            // PDF 有时把同行相隔很远的两格读成两行。正常换行的文字仍能连起来找。
            return b.x - a.x - a.w > COLUMN_GAP && (a.line === b.line || Math.abs(a.y - b.y) < Math.min(a.h, b.h) / 2);
        });
        if (!split)
            return chars.slice(owner[at], owner[at + needle.length - 1] + 1);
    }
    return null;
}
/** 这句话在这一页上的几个框，跨行就有好几个。没有这句话是 null；有，可是不知道印在哪，就是空的。 */
export function findOnPage(page, snippet) {
    const found = findChars(page, snippet);
    return found && boxesFrom(found.filter(({ line }) => !page.lines[line].loose));
}
/** 这一页的字都不知道印在哪：上白板时摆整页，不滑、不圈。 */
export const adrift = ({ lines }) => lines.length > 0 && lines.every(({ loose }) => loose);
/** 圈住的几个字的编号：`p3:0-5` 是第 3 行的第 0 到第 5 个字，都从 0 数起。 */
export function spotsFrom(chars) {
    const out = [];
    for (const { line, at } of chars) {
        const last = out.at(-1);
        if (last && last.line === line && at <= last.to + 2)
            last.to = Math.max(last.to, at);
        else
            out.push({ line, from: at, to: at });
    }
    return out.map(({ line, from, to }) => `p${line}:${from}-${to}`);
}
/** 图和表的标题：「图 2-1 …」「表 3-1 …」「Figure 4 …」。 */
const CAPTION = /^\s*(图|表|fig(?:ure)?\.?|table)\s*[\d０-９一二三四五六七八九十]/i;
const textOf = (line) => lineText(line).trim();
/** 圈的这一块是哪张图、哪张表：标题就挨在它上面或者下面，也可能一起圈进来了。 */
export function captionOf({ lines }, area) {
    const off = ({ y, h }) => Math.max(0, area.y - (y + h), y - (area.y + area.h));
    const beside = ({ runs }) => { const own = runs.filter(([, , text]) => text.trim() !== ''); return Math.min(...own.map(([x]) => x)) < area.x + area.w && Math.max(...own.map(([x, w]) => x + w)) > area.x; };
    const near = lines.filter((line) => !line.loose && CAPTION.test(textOf(line)) && beside(line) && off(line) < 0.06).sort((a, b) => off(a) - off(b))[0];
    return near && textOf(near);
}
/** 说的是一张图的标题：图多半在它上面。 */
export const overFigure = (snippet) => /^\s*(图|fig)/i.test(snippet) && CAPTION.test(snippet);
/** 只抄了标题的后半截，也是在说那张图：看它印在哪一行上。 */
export function onFigure(page, snippet) {
    const first = findChars(page, snippet)?.[0];
    return overFigure(snippet) || (first !== undefined && overFigure(textOf(page.lines[first.line])));
}
/** 一行的字。中间隔着一段空白的（表格的两格、公式和它的编号）空开，免得几个数粘成一个。 */
export const lineText = ({ runs }) => runs.map(([x, , text], i) => {
    const before = runs[i - 1];
    return `${before && x - before[0] - before[1] > COLUMN_GAP && !/\s$/.test(before[2]) ? '   ' : ''}${text}`;
}).join('');
/** 一页的字，一行一行的。 */
export const pageText = ({ lines }) => lines.map(lineText).join('\n');
//# sourceMappingURL=find.js.map