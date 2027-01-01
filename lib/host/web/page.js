const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '·', copy: '©', times: '×', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', rarr: '→', larr: '←', le: '≤', ge: '≥', ne: '≠', minus: '−', deg: '°', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', theta: 'θ' };
const decode = (text) => text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name) => {
    if (!name.startsWith('#'))
        return NAMED[name] ?? NAMED[name.toLowerCase()] ?? whole;
    const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 31 && code < 0x110000 && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : ' ';
});
const tidy = (text) => text.replace(/[\p{Cc}\u200b-\u200f\ufeff]/gu, ' ').replace(/\s+/g, ' ').trim();
/** 别处拿来的一小段字：`&amp;` 换回来，多的空白去掉。 */
export const wordsOf = (text) => tidy(decode(text));
/** 空格子多的表，两头会剩一串竖线。一个个数过去，不用正则：几千个空格子能把正则卡死。 */
function trimBars(text) {
    let [from, to] = [0, text.length];
    while (from < to && ' |'.includes(text[from]))
        from += 1;
    while (to > from && ' |'.includes(text[to - 1]))
        to -= 1;
    return text.slice(from, to);
}
const MUTE = /^(script|style|noscript|svg|template|iframe|object|select|button)$/;
const ASIDE = /^(nav|footer|aside)$/;
const BLOCK = /^(address|article|aside|blockquote|body|br|caption|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|html|li|main|nav|ol|p|pre|section|summary|table|tbody|thead|tfoot|tr|ul)$/;
/** 一个标签写到哪为止，引号里的「>」不算。太长或者引号没配对的，就到下一个「>」。 */
const LONGEST = 8000;
function tagEnd(html, from) {
    let quote = '';
    for (let i = from; i < Math.min(html.length, from + LONGEST); i += 1) {
        const one = html[i];
        if (quote) {
            if (one === quote)
                quote = '';
        }
        else if (one === '"' || one === "'")
            quote = one;
        else if (one === '>')
            return i;
    }
    return html.indexOf('>', from);
}
/** 从头到尾扫一遍，不回头：别人的网页写得再怪，也不会把 DSH 卡住。 */
function scan(html, onWords, onTag) {
    const open = new Set();
    for (let at = 0; at < html.length;) {
        const next = html.indexOf('<', at);
        if (next !== at)
            onWords(html.slice(at, next < 0 ? undefined : next));
        if (next < 0)
            return;
        at = next;
        if (html.startsWith('<!--', at)) {
            const end = html.indexOf('-->', at + 4);
            if (end < 0)
                return;
            at = end + 3;
            continue;
        }
        const head = /^<(\/?)([a-z][a-z\d-]*)/i.exec(html.slice(at, at + 40));
        if (!head && !/^<[!?]/.test(html.slice(at, at + 2))) {
            onWords('<');
            at += 1;
            continue;
        }
        const end = tagEnd(html, at + (head?.[0].length ?? 2));
        if (end < 0)
            return;
        const attributes = html.slice(at + (head?.[0].length ?? 2), end);
        at = end + 1;
        if (!head)
            continue;
        const name = head[2].toLowerCase();
        if (!MUTE.test(name)) {
            onTag({ name, close: head[1] === '/', attributes });
            continue;
        }
        if (head[1] || attributes.endsWith('/') || open.has(name))
            continue;
        // 不要的一整块跳过去。没写结束的，就只当没有这个标签
        const until = new RegExp(`</${name}`, 'gi');
        until.lastIndex = at;
        const found = until.exec(html);
        if (found)
            at = found.index;
        else
            open.add(name);
    }
}
function walk(html, whole) {
    const rows = [];
    const links = [];
    let title = '';
    let line = '';
    let level;
    let aside = 0;
    let naming = false;
    let link;
    let inCell = false;
    const flush = () => {
        const text = trimBars(tidy(line));
        line = '';
        if (/[\p{L}\p{N}]/u.test(text))
            rows.push(level === undefined ? { text } : { text, level });
    };
    scan(html, (words) => {
        if (naming) {
            title += words;
            return;
        }
        if (link)
            link.text += words;
        if (whole || aside === 0)
            line += words;
    }, ({ name, close, attributes }) => {
        if (name === 'title') {
            naming = !close && title === '';
            return;
        }
        if (name === 'a') {
            if (link) {
                const text = tidy(decode(link.text));
                if (text)
                    links.push({ text, href: link.href });
            }
            const href = close ? undefined : /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
            link = href ? { href: decode(href[1] ?? href[2] ?? href[3] ?? '').trim(), text: '' } : undefined;
            return;
        }
        // 格子里分了几段的，还算同一格
        if (name === 'td' || name === 'th') {
            if (close)
                line += ' | ';
            inCell = !close;
            return;
        }
        if (BLOCK.test(name)) {
            if (inCell && !/^(tr|table|tbody)$/.test(name))
                line += name === 'li' && !close ? ' · ' : ' ';
            else {
                flush();
                if (name === 'li' && !close)
                    line = '· ';
            }
        }
        if (ASIDE.test(name))
            aside = Math.max(0, aside + (close ? -1 : 1));
        const heading = /^h([1-4])$/.exec(name)?.[1];
        if (heading && !inCell)
            level = close ? undefined : Math.min(3, Number(heading));
        if (name === 'tr' || name === 'table')
            inCell = false;
    });
    flush();
    return { title: tidy(decode(title)), rows: rows.map((row) => ({ ...row, text: tidy(decode(row.text)) })).filter(({ text }) => text !== ''), links };
}
export const sizeOf = (rows) => rows.reduce((sum, { text }) => sum + text.length, 0);
/** 少于这么多字，就当没读到东西：多半靠脚本才显示，或者只有一张图。 */
export const THIN = 400;
/** 去掉导航以后几乎不剩什么，说明这个网站把正文也写在导航里，那就全要。 */
export function pageOf(html) {
    const main = walk(html, false);
    return sizeOf(main.rows) >= THIN ? main : walk(html, true);
}
/** DeepSeek 抓回来的正文是 Markdown，也可能就是一段段字。 */
export function plainPage(text, title) {
    const links = [];
    const rows = text.split(/\r?\n/).flatMap((raw) => {
        if (/^[\s:|-]*$/.test(raw))
            return [];
        const clean = trimBars(tidy(raw.replace(/!\[[^[\]]{0,300}\]\([^()]{0,2000}\)/g, ' ').replace(/\[([^[\]]{1,300})\]\(([^()]{1,2000})\)/g, (_, words, to) => { links.push({ text: tidy(words), href: to.trim().split(/\s/)[0].replace(/^<|>$/g, '') }); return words; })
            .replace(/(\*\*|__|`)/g, '')));
        const heading = /^(#{1,4})\s+(.+)$/.exec(clean);
        if (heading)
            return [{ text: heading[2], level: Math.min(3, heading[1].length) }];
        const said = clean.replace(/^[-*+]\s+/, '· ');
        return /[\p{L}\p{N}]/u.test(said) ? [{ text: said }] : [];
    });
    return { title, rows, links };
}
//# sourceMappingURL=page.js.map