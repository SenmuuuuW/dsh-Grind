/**
 * 把公式念成话：`x^2` → 「x 的平方」，`(1, 0)` → 「1，0」。标点只停顿，不念名字：不说「逗号」「括号」。
 *
 * 字幕上写的是公式，配音要念的是话，这里从前一个得出后一个。每个记号念什么在 `signs.ts`，看上下文换念法在 `reword.ts`。
 * 不认得的命令念它的名字，不会报错，也不会把反斜杠念出来：悄悄跳过的话，听的人不知道少了一块。
 * 纯函数，不依赖 KaTeX、React 和宿主。
 */
import { COMMANDS, healed, nearest } from './heal.js';
import { joinTex } from './numbers.js';
import { reworded } from './reword.js';
import { arrowOf, bigOf, callable, coverOf, given, heavy, inChinese, intervalOf, isCapital, joined, measureOf, mixed, multiplied, placesOf, powerOf, rowsOf, similarOf, simple, sizeOf, tidy, times } from './phrase.js';
import { ARROWS, CAPS, DOTS, EXTREMES, FUNCTIONS, GREEK, INTEGRALS, LIMITS, MEASURES, NAMES, OPENERS, OPERATORS, RELATIONS, SIGNS, SUMS, UNSEEN, WRAPPERS } from './signs.js';
import { isSkipped, tokensOf, WORDS } from './tokens.js';
import { asTex } from './typed.js';
import { unitsInTex } from './units.js';
/** 直接打出来的 X̄、ŷ。拼音的 ā 是另外的字，不算。 */
const DRAWN = { '\u0302': '\\hat', '\u0303': '\\tilde', '\u0304': '\\bar', '\u0305': '\\bar', '\u0307': '\\dot', '\u0308': '\\ddot' };
export const CAPPED = /(?<![a-zA-Z])(?:[a-zA-Zα-ωΑ-Ω][\u0302-\u0305\u0307\u0308]|[ŷŶȳȲẑẐẋẊẍẌẏẎ])/g;
const MARKS = /^(?:[\^_'²³°])$/;
/** 上标里这几样不是「几次方」。 */
const SPECIAL = /^(?:\\circ|\\degree|\\top|\\intercal|T|\*|\\ast|\\star|\\dagger|\\dag|H|c|C|\\complement|\\perp|\\bot|\\ominus|⊖|\\pm|\(.+\)|\[.+\])$/;
class Reader {
    tokens;
    lang;
    /** 导师这一段在说什么。 */
    about;
    #at = 0;
    /** 现在在哪几层括号里，每一层见没见过「满足」那一竖。 */
    #inside = [];
    constructor(tokens, lang, about) { this.tokens = tokens; this.lang = lang; this.about = about; }
    get zh() { return this.lang === 0; }
    say([zh, en]) { return this.zh ? zh : en; }
    peek(ahead = 0) { return this.tokens[this.#at + ahead]; }
    /** 读到 `stop` 说停为止，停在那个记号前面。 */
    list(stop) {
        const out = [];
        for (let token = this.peek(); token !== undefined && !stop(token); token = this.peek()) {
            const base = this.ratio() ?? this.atom();
            if (base)
                out.push(this.scripts(base));
        }
        return out;
    }
    /** 写成一行的分数：`3/2` →「2 分之 3」。前后还连着别的（`x^3/2`、`1/2x`、`1/2/3`），说不准分母到哪，照旧念「除以」。 */
    ratio() {
        const [before, top, slash, bottom, after] = [-1, 0, 1, 2, 3].map((i) => this.peek(i));
        // `t_{\\alpha/2}`、`x^{n/2}`：花括号里就这么一个，分母到哪很清楚
        if (this.zh && slash === '/' && before === '{' && after === '}' && [top, bottom].every((one) => /^(?:\d+|[a-zA-Z])$|^\\(?:alpha|beta|gamma|pi|theta)$/.test(one ?? ''))) {
            this.#at += 3;
            return { kind: 'ratio', say: `${bottom} 分之 ${top}`.replace('\\pi', '派').replace(/\\/g, '') };
        }
        if (!this.zh || slash !== '/' || !/^\d+$/.test(top) || !/^\d+$/.test(bottom ?? '') || /^(\/|÷|\\div)$/.test(before ?? ''))
            return undefined;
        const ends = after === undefined || /^([)\]},，;&=]|\\\\)$/.test(after) || after in SIGNS || after in RELATIONS || (after in OPERATORS && !/^(\/|÷|\\div)$/.test(after)) || (isSkipped(after) && after !== '{');
        if (!ends)
            return undefined;
        this.#at += 3;
        return { kind: 'ratio', say: `${bottom} 分之 ${top}`, items: [{ kind: 'num', say: top }, { kind: 'op', say: '除以' }, { kind: 'num', say: bottom }] };
    }
    /** `{…}` 里的，或者单独一个记号。 */
    group() {
        if (this.peek() !== '{') {
            const one = this.atom();
            return one ? [one] : [];
        }
        this.#at += 1;
        const items = this.list((token) => token === '}');
        this.#at += 1;
        return items;
    }
    /** 下一组原样是什么，不往前走。 */
    glimpse() {
        if (this.peek() !== '{')
            return this.peek() ?? '';
        let [out, depth] = ['', 0];
        for (let i = this.#at; i < this.tokens.length; i += 1) {
            const token = this.tokens[i];
            depth += token === '{' ? 1 : token === '}' ? -1 : 0;
            if (depth === 0)
                break;
            if (!isSkipped(token))
                out += token;
        }
        return out;
    }
    atom() {
        const token = this.peek();
        if (token === undefined)
            return undefined;
        if (token === '{')
            return { kind: 'text', ...this.wrap(this.group()) };
        this.#at += 1;
        const words = WORDS.exec(token);
        if (words) {
            const name = words[1].trim();
            if (!/^\\text/.test(token) || /^\s*[({]/.test(this.peek() ?? '')) {
                const found = MEASURES[name];
                if (found)
                    return this.measure(found) ?? { kind: 'text', say: name };
            }
            return { kind: 'text', say: name.replace(/[_^]/g, ' ') };
        }
        // Δt 是一个东西，不是 Δ 乘 t
        if (token === '\\Delta' || token === '\\partial') {
            const of = /^[a-zA-Z]$/.test(this.peek() ?? '') ? this.peek() : undefined;
            if (of)
                this.#at += 1;
            return { kind: 'var', say: `${this.say(NAMES[token])}${of ? ` ${of}` : ''}` };
        }
        if (/^\d/.test(token))
            return { kind: 'num', say: token };
        if (token === '−')
            return { kind: 'sign', say: '-' };
        if (token in SIGNS)
            return { kind: 'sign', say: token };
        // `\not=`、`\not\subset`：少念一个「不」，意思就反了
        if (token === '\\not' && (this.peek() ?? '') in RELATIONS) {
            const [zh, en] = RELATIONS[this.tokens[this.#at++]];
            return { kind: 'rel', say: this.zh ? `不${zh}` : en === 'equals' ? 'is not equal to' : en.startsWith('is ') ? en.replace('is ', 'is not ') : `not ${en}` };
        }
        if (token === '\\sim')
            return { kind: 'rel', say: this.say(similarOf(this.peek(-2), this.peek(), this.peek(1), this.about)) };
        if (/^(?:\||\\mid|\\vert|:)$/.test(token)) {
            const bar = this.bar(token);
            if (bar)
                return bar;
        }
        if (token in RELATIONS)
            return { kind: 'rel', say: this.say(RELATIONS[token]) };
        if (token in OPERATORS)
            return { kind: 'op', say: this.say(OPERATORS[token]) };
        if (token === '\\nabla' && this.peek() === '_') {
            this.#at += 1;
            const by = this.compose(this.group());
            return { kind: 'big', say: this.zh ? `对 ${by} 求梯度，` : `the gradient with respect to ${by} of` };
        }
        if (token in MEASURES || token === '\\nabla') {
            const found = this.measure(MEASURES[token] ?? NAMES[token]);
            if (found)
                return found;
        }
        if (token in EXTREMES)
            return this.extreme(token);
        if (token in NAMES)
            return { kind: 'var', say: this.say(NAMES[token]) };
        if (token in ARROWS)
            return { kind: 'text', say: this.say(ARROWS[token][this.tokens.some((one) => /[Ａ-Ｚ]/.test(one)) ? 0 : 1]) };
        if (token in FUNCTIONS)
            return { kind: 'func', say: FUNCTIONS[token] };
        if (/^[,，;；、]$/.test(token) || (token === '.' && this.peek() !== undefined))
            return { kind: 'comma', say: this.zh ? '，' : ',' };
        if (DOTS.has(token))
            return { kind: 'dots', say: this.zh ? '一直到' : 'and so on to' };
        if (token in LIMITS || token in SUMS || token in INTEGRALS) {
            const { low, high } = this.limits();
            return { kind: 'big', ...bigOf(token, low, high, this.zh) };
        }
        if (GREEK.test(token))
            return { kind: 'var', say: token.slice(1) };
        if (/^\\x[a-zA-Z]+$|^\\givesunder$/.test(token))
            return this.arrow(token);
        if (/^\\(?:under|over)brace$/.test(token))
            return this.braced(token);
        if (UNSEEN.test(token)) {
            this.group();
            if (/^\\(rule|colorbox)$/.test(token))
                this.group();
            return undefined;
        }
        if (WRAPPERS.test(token))
            return { kind: 'var', ...this.wrap(this.group()), ...(/bb$/.test(token) ? { fence: 'space' } : {}) };
        if (token in CAPS)
            return this.capped(this.say(CAPS[token]), token);
        if (/^\\[dtcs]?frac$/.test(token))
            return this.fraction();
        if (token === '\\sqrt')
            return this.root();
        if (token === '\\begin')
            return this.table();
        if (token in OPENERS)
            return this.enclosed(token);
        if (isSkipped(token) || /^(?:[$()[\]{}^_|.`"]|\\[^a-zA-Z%$#&]|\\r(?:angle|floor|ceil|vert|Vert|brace|brack|ang)|\\end|\\not|\\prime)$/.test(token))
            return undefined;
        if (token === '!') {
            if (this.peek() === '!') {
                this.#at += 1;
                return { kind: 'text', say: this.zh ? '的双阶乘' : 'double factorial' };
            }
            return { kind: 'text', say: this.zh ? '的阶乘' : 'factorial' };
        }
        // 打错一个字母的 `\\tims` 当成 `\\times`；真不认得的命令，念它的名字
        if (token.startsWith('\\')) {
            const right = COMMANDS.has(token.slice(1)) ? undefined : nearest(token.slice(1));
            if (right) {
                this.tokens[this.#at -= 1] = `\\${right}`;
                return this.atom();
            }
            return { kind: 'text', say: token.slice(1) };
        }
        return { kind: /[a-zA-ZＡ-Ｚａ-ｚ]/.test(token) ? 'var' : 'text', say: token };
    }
    /** 一竖、一个冒号：概率里是「已知」，集合里是「满足」，后面带着上下限的是代入，单独在两个数中间是「整除」。成对的竖线返回 undefined。 */
    bar(token) {
        // 增广矩阵中间的那一竖，隔开就行
        if (token !== ':' && /增广|并排写|augmented/i.test(this.about) && !this.closes(token))
            return { kind: 'comma', say: this.zh ? '，' : ',' };
        const here = this.#inside.at(-1);
        const before = this.peek(-2);
        const first = here !== undefined && !here.split && before !== here.open;
        if (token !== ':' && /^[_^]$/.test(this.peek() ?? ''))
            return this.evaluated();
        if (here && /^\\(?:\{|lbrace)$/.test(here.open) && first) {
            here.split = true;
            return { kind: 'rel', say: this.say(RELATIONS['\\suchthat']) };
        }
        if (token === ':')
            return undefined;
        if (token !== '\\mid' && this.closes(token))
            return undefined;
        if (token === '\\mid' && !(here && /^[([]$/.test(here.open) && !/整除|divisib/i.test(this.about)) && !/概率|条件|分布|给定|probab|condition/i.test(this.about) && !isCapital(before ?? ''))
            return { kind: 'rel', say: this.say(RELATIONS['\\divides']) };
        if (!here && /^[a-z\d]$/.test(before ?? '') && /^(?:[a-z]|\d+)$/.test(this.peek() ?? '') && !/概率|条件|分布|probab/i.test(this.about))
            return { kind: 'rel', say: this.say(RELATIONS['\\divides']) };
        // 「P A，给定 B」：停一下，才听得出给定的是后面那个
        return first || token === '\\mid' ? { kind: 'comma', say: this.zh ? '，给定' : ' given' } : { kind: 'text', say: '' };
    }
    /** 从这里往后，还在同一层的时候，有没有另一半。先看再读：没有另一半的括号读完再退回来，几十个就停不下来了。 */
    closes(ends) {
        for (let [i, depth] = [this.#at, 0]; i < this.tokens.length; i += 1) {
            const token = this.tokens[i];
            if (depth === 0 && (typeof ends === 'string' ? token === ends : ends(token)))
                return typeof ends !== 'string' || i > this.#at;
            depth += /^(?:[([{]|\\(?:\{|lbrace|langle|lang|lfloor|lceil))$/.test(token) ? 1 : /^(?:[)\]}]|\\(?:\}|rbrace|rangle|rang|rfloor|rceil))$/.test(token) ? -1 : 0;
            if (depth < 0)
                return false;
        }
        return false;
    }
    /** `F(x)|_a^b`、`f'|_{x=0}`。 */
    evaluated() {
        const { low, high } = this.limits();
        const say = this.zh ? (high ? `，从 ${low} 到 ${high} 代入，` : `，在 ${low} 处，`) : high ? `, evaluated from ${low} to ${high},` : `, at ${low},`;
        return { kind: 'text', say };
    }
    limits() {
        let [low, high] = ['', ''];
        while (/^([_^]|\\(no)?limits)$/.test(this.peek() ?? '')) {
            const mark = this.peek();
            this.#at += 1;
            if (mark === '_')
                low = this.compose(this.group());
            else if (mark === '^')
                high = this.compose(this.group());
        }
        return { low, high };
    }
    wrap(items) { return { say: this.compose(items), items }; }
    /** `\\bar X` →「X 拔」。盖着一整个式子的，说一声「整体」；盖着几个字母的多半是线段 AB、三位数 abc，不念。讲逻辑的时候那一横是「非」。 */
    capped(cap, token) {
        const items = this.group();
        return { kind: 'var', say: coverOf(this.compose(items), items, cap, token, this.tokens.join(''), this.zh, this.about), items };
    }
    enclosed(open) {
        const close = OPENERS[open];
        const from = this.#at;
        // `(0, 1]` 两边的括号可以不一样
        const ends = (token) => token === close || (/^[([]$/.test(open) && /^[)\]]$/.test(token));
        // 没有另一半，就当它不在，后面照常念
        if (!this.closes(ends))
            return { kind: 'text', say: '' };
        this.#inside.push({ open, split: false });
        const items = this.list(ends);
        const { split } = this.#inside.pop();
        const shut = this.tokens[this.#at++] ?? close;
        const said = this.compose(items);
        // `f(\cdot)`、`\|\cdot\|` 里的点是空着的位子
        const inner = items.length === 1 && items[0].kind === 'op' ? (this.zh ? '点' : 'dot') : said;
        const [zh, whole] = [this.zh, mixed(items) ? '，整体' : ' '];
        const pair = items.filter((one) => one.kind === 'comma').length === 1 && !given(items) && items[0].kind !== 'num';
        if (/^(?:\||\\l?vert)$/.test(open))
            return { kind: 'text', say: sizeOf(inner, items, this.tokens[from] ?? '', this.tokens, zh, this.about) };
        if (/^\\(?:\||[lV]Vert|Vert)$/.test(open))
            return { kind: 'text', say: zh ? `${inner} 的${/范数/.test(this.about) ? '范数' : '长度'}` : `the ${/\bnorm/i.test(this.about) ? 'norm' : 'length'} of ${inner}`, fence: inner };
        if (/floor$/.test(open))
            return { kind: 'text', say: zh ? `${inner}${whole}向下取整` : `${inner}, rounded down,` };
        if (/ceil$/.test(open))
            return { kind: 'text', say: zh ? `${inner}${whole}向上取整` : `${inner}, rounded up,` };
        if (/^\\lang/.test(open)) {
            if (pair)
                return { kind: 'text', say: zh ? `${inner.replace('，', ' 和 ')} 的内积` : `the inner product of ${inner.replace(',', ' and')}` };
            if (items.length > 0 && !items.some((one) => one.kind === 'comma'))
                return { kind: 'text', say: /群|生成|group|generat/i.test(this.about) ? (zh ? `${inner} 生成的` : `generated by ${inner}`) : zh ? `${inner}${whole}的平均值` : `the average of ${inner}` };
        }
        // 化学里方括号是浓度
        if (open === '[' && /^[Ａ-Ｚａ-ｚ\d 正负positvenga]+$/.test(inner) && /[Ａ-Ｚ]/.test(inner) && !/^\d*[+\-−]$/.test(this.peek() === '^' ? this.tokens.slice(this.#at + 1, this.#at + 5).join('').replace(/[{}]/g, '') : ''))
            return { kind: 'text', say: zh ? `${inner} 的浓度` : `the concentration of ${inner}` };
        if (split)
            return { kind: 'text', say: zh ? `集合，${inner}，` : `the set of ${inner},` };
        if (/^\\(?:\{|lbrace)$/.test(open))
            return { kind: 'group', say: inner, items, open, shut };
        return { kind: open === '[' ? 'square' : 'group', say: inner, items, open, shut };
    }
    fraction() {
        const [top, bottom] = [this.group(), this.group()];
        const [n, d] = [this.compose(top), this.compose(bottom)];
        if (/^(d|partial|偏) /.test(n) && /^(d|partial|偏) /.test(d))
            return { kind: 'text', say: this.zh ? `${n} 比 ${d}` : `${n} by ${d}` };
        if (this.zh && simple(top) && simple(bottom) && /^\S+$/.test(d))
            return { kind: 'text', say: `${d} 分之 ${n}` };
        if (![top, bottom].some((part) => mixed(part) || part.some((one) => mixed(one.items ?? []))))
            return { kind: 'text', say: this.zh ? `${n} 除以 ${d}` : `${n} over ${d}` };
        return { kind: 'text', say: this.zh ? `分子是 ${n}，分母是 ${d}，` : `${n}, all over ${d},` };
    }
    root() {
        let order = '';
        if (this.peek() === '[') {
            this.#at += 1;
            order = this.compose(this.list((token) => token === ']'));
            this.#at += 1;
        }
        const items = this.group();
        const inner = this.compose(items);
        // 根号管到哪，停一下才听得出来
        const end = mixed(items) ? (this.zh ? '，' : ',') : '';
        if (order !== '' && order !== '2')
            return { kind: 'text', say: this.zh ? `${inner}${end && '，整体'} 的 ${order} 次方根` : `the ${order === '3' ? 'cube' : `${order}th`} root of ${inner}${end}` };
        return { kind: 'text', open: 'root', say: this.zh ? `根号${simple(items) ? '' : '下'} ${inner}${end}` : `the square root of ${inner}${end}` };
    }
    /** 「A 的行列式」「X 和 Y 的协方差」：先念后面跟着的那一个。后面没有东西就只念名字。 */
    measure(name) {
        const next = this.peek();
        if (next === undefined || next in RELATIONS || next in OPERATORS || next in SIGNS || MARKS.test(next) || isSkipped(next) && next !== '{' && !/^\\(?:,|;|!|:| )$/.test(next) || /^(?:[,，;；.)\]}!]|\\\}|\\r[a-zA-Z]+)$/.test(next))
            return undefined;
        while (/^\\[,;:! ]$/.test(this.peek() ?? ''))
            this.#at += 1;
        const items = [];
        const take = () => { const one = this.atom(); if (one)
            items.push(this.scripts(one)); return one !== undefined; };
        const first = this.peek() ?? '';
        if (!take())
            return undefined;
        while (isCapital(first) && isCapital(this.peek() ?? ''))
            take();
        if (/^[a-zA-Z]$|^\\(?:var)?ph?[a-z]+$/.test(first) && this.peek() === '(')
            take();
        return { kind: 'text', say: measureOf(this.compose(items), items, name, this.zh) };
    }
    extreme(token) {
        const name = EXTREMES[token];
        const { low } = this.limits();
        if (low)
            return { kind: 'big', say: this.zh ? `对 ${low} 取${name[0]}，` : `${name[1]} over ${low} of` };
        return this.measure([name[0], `${name[1]} of`]) ?? { kind: 'text', say: /^\\(?:max|min)$/.test(token) ? token.slice(1) : this.say(name) };
    }
    /** 箭头上面写着字的：`X_n \xrightarrow{P} X` 是依概率收敛，化学里是反应条件。 */
    arrow(token) {
        let below = '';
        if (this.peek() === '[') {
            this.#at += 1;
            below = this.compose(this.list((one) => one === ']'));
            this.#at += 1;
        }
        const raw = this.glimpse().replace(/\\(?:text|mathrm|mathbb|mathcal|mathbf)|[{}\s]/g, '');
        const label = [this.compose(this.group()), below].filter(Boolean).join(this.zh ? '、' : ', ');
        return { kind: 'rel', say: arrowOf(token, raw, label, this.zh) };
    }
    /** `\underbrace{a + \cdots + a}_{n}`：下面标的字也要说。 */
    braced(token) {
        const items = this.group();
        const { low, high } = this.limits();
        const [note, inner] = [token === '\\underbrace' ? low : high, this.compose(items)];
        return { kind: 'text', say: note ? (this.zh ? `${inner}，标着 ${note}，` : `${inner}, marked ${note},`) : inner, items };
    }
    /** 矩阵和竖着写的向量。 */
    table() {
        const [name, zh] = [this.environment(), this.zh];
        if (/array/.test(name) && this.peek() === '{')
            this.group();
        const rows = [[]];
        for (let token = this.peek(); token !== undefined && token !== '\\end'; token = this.peek()) {
            if (token === '&')
                this.#at += 1;
            else if (token === '\\\\') {
                this.#at += 1;
                rows.push([]);
            }
            else {
                const cell = this.compose(this.list((next) => next === '&' || next === '\\\\' || next === '\\end'));
                if (cell)
                    rows.at(-1).push(cell);
            }
        }
        this.#at += 1;
        this.environment();
        return { kind: 'text', say: rowsOf(name, rows, zh, this.tokens) };
    }
    environment() {
        const name = this.glimpse();
        if (this.peek() !== '{')
            return '';
        while (this.peek() !== undefined && this.peek() !== '}')
            this.#at += 1;
        this.#at += 1;
        return name;
    }
    scripts(base) {
        let [low, high] = ['', undefined];
        let [primes, long] = [0, false];
        for (let mark = this.peek(); mark !== undefined && MARKS.test(mark); mark = this.peek()) {
            this.#at += 1;
            const raw = mark === '^' ? this.glimpse() : '';
            if (mark === "'")
                primes += 1;
            else if (mark === '_') {
                const items = this.group();
                long = items.some(({ kind }, i) => i > 0 && (kind === 'sign' || kind === 'op'));
                low = this.compose(items);
            }
            else if (/^(?:\\prime|')+$/.test(raw)) {
                primes += raw.match(/\\prime|'/g).length;
                this.group();
            }
            else if (mark === '^' && SPECIAL.test(raw)) {
                this.group();
                high = raw;
            }
            else
                high = mark === '^' ? this.compose(this.group()) : { '²': '2', '³': '3', '°': '\\circ' }[mark];
        }
        if (!low && high === undefined && primes === 0)
            return base;
        const { zh } = this;
        let { say } = base;
        if (base.fence && base.fence !== 'space') {
            if (low)
                say = zh ? `${base.fence} 的 ${low} 范数` : `the ${low} norm of ${base.fence}`;
        }
        else if (base.kind === 'square' && low && high !== undefined)
            return { ...base, kind: 'text', say: zh ? `${say}，从 ${low} 到 ${high} 代入，` : `${say}, evaluated from ${low} to ${high},` };
        // 热力学里 `(\\partial U/\\partial V)_T`：下标是保持不变的那个
        else if (low && base.kind === 'group' && /^偏 .* 比 偏 |^偏 .* 比偏 |^partial .* by partial /.test(say))
            say = zh ? `${say}，保持 ${low} 不变，` : `${say} at constant ${low},`;
        // `x_{n+1}` 和 `x_n + 1` 听起来得不一样
        else if (low)
            say = base.kind === 'func' ? (zh ? `${say} 以 ${low} 为底` : `${say} base ${low}`) : long ? (zh ? `${say} 下标 ${low}，` : `${say} sub ${low},`) : `${say}${zh || /^\d/.test(low) ? ' ' : ' sub '}${placesOf(low, zh, this.about)}`;
        if (primes > 0)
            say += `${base.kind === 'group' && (base.items?.length ?? 0) > 1 ? (zh ? '，整体' : ', all') : ''}${Array(primes).fill(zh ? ' 撇' : ' prime').join('')}`;
        if (high !== undefined)
            say = powerOf(base, say, high, { zh, about: this.about, next: this.peek(), read: (tex) => this.reading(tex) });
        return { ...base, kind: base.kind === 'func' ? 'func' : 'text', say, items: [{ kind: 'text', say }], ...(base.open === '(' && base.items ? { within: base.items } : {}) };
    }
    reading(tex) { const inner = new Reader(tokensOf(tex), this.lang, this.about); return inner.compose(inner.list(() => false)); }
    /** 一串连起来念。减号在最前面、或者跟在别的运算后面，念「负」。 */
    compose(items) {
        let out = '';
        let operand = false;
        /** 中文先说条件，后说「的极限」，所以要等到等号前面才补上。 */
        let tail = '';
        const settle = () => { if (tail)
            out = `${out.replace(/，\s*$/, ' ')}${tail}`; tail = ''; };
        for (let i = 0; i < items.length; i += 1) {
            const item = items[i];
            const { kind, items: inside = [] } = item;
            const [before, next] = [items[i - 1], items[i + 1]];
            if (kind === 'comma' && before?.kind === 'dots')
                continue;
            if (kind === 'comma') {
                settle();
                out = out.trimEnd() + `${item.say} `;
                operand = false;
                continue;
            }
            if (kind === 'rel')
                settle();
            let { say } = item;
            const span = intervalOf(item, before, this.zh, this.about);
            // `x \to 0`：变量走向一个数，是「趋近于」；`A \to B` 还是「到」
            if (this.zh && kind === 'rel' && say === '到' && before && before.kind !== 'num' && /[a-z]|的/.test(before.say) && (next?.kind === 'sign' || /^(\d|无穷大)/.test(next?.say ?? '')))
                say = '趋近于';
            if (item.open === 'root' && next?.kind === 'rel')
                say = say.replace(/[，,]$/, '');
            if (kind === 'sign')
                say = this.say(SIGNS[say][operand && i < items.length - 1 ? 'two' : 'one']);
            else if (span)
                say = span;
            else if (item.open === '\\{' && /^(不?属于|(not )?in)$/.test(before?.say ?? ''))
                say = this.zh ? `集合 ${say}` : `the set ${say}`;
            else if (kind === 'square' && operand)
                say = this.zh ? `${mixed(inside) ? '，' : ''}${say}${(mixed(inside) || given(inside)) && next ? '，' : ''}` : `of ${say}`;
            else if (kind === 'group' && (mixed(inside) || (this.zh && heavy(inside) && (i > 0 || next !== undefined))))
                say = this.zh ? `${i > 0 ? '，' : ''}${times(before) || multiplied(before, inside) ? '乘 ' : ''}${say}${i < items.length - 1 ? '，' : ''}` : item.open === '\\{' ? say : `${callable(before) ? 'of ' : 'the quantity '}${say}${i < items.length - 1 ? ',' : ''}`;
            else if (kind === 'group' && !this.zh && callable(before))
                say = `of ${say}${given(inside) && next ? ',' : ''}`;
            else if (kind === 'group' && given(inside) && next)
                say = `${say}，`;
            else if (kind === 'num' && this.zh && next?.kind !== 'rel' && /^[a-zA-ZＡ-Ｚ](?![a-zA-Z])/.test(next?.say ?? '') && (next.kind === 'var' || next.items))
                say = inChinese(say);
            else if (kind === 'dots' && (next === undefined || next.kind === 'rel'))
                say = this.zh ? '等等' : 'and so on';
            else if (kind === 'dots' && next && (next.kind === 'sign' || next.kind === 'op') && items[i + 2]) {
                // 「1 加 2，一直加到 n」：省略号后面的加号不是「正」
                say = this.zh ? `一直${next.kind === 'sign' ? SIGNS[next.say].two[0] : next.say}到` : `and so on, ${next.kind === 'sign' ? SIGNS[next.say].two[1] : next.say}`;
                out = `${out.replace(/(?:加|减|乘|plus|minus|times) $/, '').trimEnd()}${this.zh ? '，' : ', '}`;
                i += 1;
            }
            else if (/^(的(双)?阶乘|(double )?factorial)$/.test(say) && before?.kind === 'group' && mixed(before.items ?? []) && this.zh)
                say = `整体${say}`;
            say = joined(item, before, next, say, this.zh);
            // `(n-1)d`：括号后面直接跟着的是相乘
            if (this.zh && before?.kind === 'group' && mixed(before.items ?? []) && (kind === 'var' || kind === 'num' || (kind === 'text' && inside.length > 0)) && !/^(?:d |偏)/.test(say) && !(say === 'd' && next?.kind === 'var') && before.open !== '\\{')
                say = `乘 ${say}`;
            if (item.tail)
                tail = item.tail;
            out += `${say} `;
            operand = kind !== 'sign' && kind !== 'op' && kind !== 'rel' && kind !== 'big' && kind !== 'dots';
        }
        settle();
        return tidy(out);
    }
}
/** 一条公式念出来是什么。`tex` 不带 $。`about`：导师这一段说的话，说不准的时候看它在讲什么。 */
export function readTex(source, zh, about = '') {
    // `\frac12` 是二分之一，不是 12
    const tex = asTex(healed(source)).replace(/(\\[dtc]?frac)\s*(\d)/g, '$1{$2}').replace(/(\\[dtc]?frac\{\d\})\s*(\d)/g, '$1{$2}');
    const whole = joinTex(tex);
    const written = reworded(zh ? unitsInTex(whole) : whole, zh, about).replace(CAPPED, (one) => { const [letter, cap] = one.normalize('NFD'); return `${DRAWN[cap]}{${letter}}`; });
    const reader = new Reader(tokensOf(written), zh ? 0 : 1, about);
    return reader.compose(reader.list(() => false)).replace(/[，,；;]$/, '');
}
//# sourceMappingURL=aloud.js.map