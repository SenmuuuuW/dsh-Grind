import { limit, validValue } from './linear-core.js';
const unrelated = /优先队列|双端队列|单调(?:栈|队列)|循环队列|阻塞队列|消息队列|任务队列|调度队列|调用栈|栈帧|堆栈内存|栈溢出|拓扑排序|广度优先|深度优先|\b(?:priority|circular|message|task|blocking|monotonic)\s+(?:queue|stack)|\b(?:deque|stack overflow|stack frame|call stack|bfs|dfs)\b/i;
const stack = /(?<!客|技|全|仓|货|电|技术|软件|前端|后端|协议|网络)栈(?!道|桥|板)|后进先出|先进后出|\b(?:stacks?|lifo)\b/i;
const queue = /队列|先进先出|\b(?:queues?|fifo)\b/i;
const edits = /(?:再|继续|依次|接着|先)放(?![下在开弃])|放[进入]|放(?=[\p{L}\p{N}])|[进出压入]栈|[进出入]队|取[走出]|拿[走出]|弹出|对调|交换|互换|调换|换一下|改成|换成|下一[个项]|栈顶|队首|队头|看[一下看]|回到第|\b(?:put|insert|remove|add|take|push|pop|enqueue|dequeue|swap|peek|next|undo|change)\b/iu;
const clue = /入栈|进栈|出栈|压栈|入队|出队|\b(?:push|enqueue|dequeue|pop|peek)\s*\(/i;
export function modeOf(t) {
    const a = stack.test(t), b = queue.test(t);
    if (a || b)
        return a && b ? 'both' : a ? 'stack' : 'queue';
    const s = /(?:\bpush|\bpop)\s*\(/i.test(t), q = /[入出]队|\b(?:enqueue|dequeue)\b/i.test(t);
    return s && q ? 'both' : s ? 'stack' : q ? 'queue' : undefined;
}
export function score(q) {
    const t = q.text.trim();
    if (!t || t.length > 2400 || unrelated.test(t) || /技术栈|全栈|协议栈|栈道|客栈|full.stack|tech stack/i.test(t))
        return 0;
    if (q.previous?.domain === 'linear' && edits.test(t))
        return 5;
    const mode = modeOf(t);
    if (mode === 'both' || clue.test(t) && mode)
        return 4;
    if (mode && (/队列|栈|先进先出|后进先出|先进后出|\b(?:fifo|lifo|enqueue|dequeue)\b/i.test(t) ||
        /^(?:a |the )?(?:stack|queue)s?[?.!]?$/i.test(t) || /\b(?:what|why|explain|learn|understand|data structure|peek|top|pop|front|push|remove|enqueue|dequeue|empty|insert|items?|order|put)\b/i.test(t)))
        return 3;
    return !unrelated.test(q.context) && modeOf(q.context) && edits.test(t) ? 3 : 0;
}
const digits = '零一二三四五六七八九';
export function ordinal(value) {
    value = value.replace('两', '二');
    if (/^\d+$/.test(value))
        return Number(value);
    if (value.includes('十')) {
        const [a, b] = value.split('十');
        if (value.split('十').length > 2 || a && digits.indexOf(a) < 1 || b && digits.indexOf(b) < 1)
            return NaN;
        return (a ? digits.indexOf(a) : 1) * 10 + (b ? digits.indexOf(b) : 0);
    }
    return value.length === 1 ? digits.indexOf(value) : NaN;
}
const put = /入栈|进栈|压栈|入队|进队|放入|放进(?:去|来)?|放(?=[\sA-Za-z0-9])|(?<=先|再|接着|依次)放(?!的|着|下|开|在|到|置|手|弃|慢|好|过)|塞进(?:去)?|加入|添加|压入|追加|\b(?:push|enqueue|put(?: in)?|insert|append|add)\b/i;
const take = /出栈|出队|弹出(?:来)?|取走|拿走|取出(?:来)?|拿出(?:来)?|(?:取|拿|出)(?=[一两二三四五六七八九十0-9个完])|\b(?:pop|dequeue|remove|take(?: out)?)\b/i;
const peek = /只看(?:一眼|一下)?|查看|看(?:一下|看)(?:栈顶|队首|队头)|读(?:栈顶|队首|队头)|下一个(?:各自?|分别)?(?:还|会|将)?(?:取到|取出|拿到|拿出|返回)?|下[一1]项|(?:栈顶|队首|队头)(?=是(?:谁|什么|哪个|多少)|分别是)|\b(?:peek|inspect|what(?:'s| is) next|next (?:one|item|out))\b/i;
const verbs = new RegExp([peek, put, take].map(r => '(' + r.source + ')').join('|'), 'gi');
const early = /^(?:先|先后|依次|分别|按顺序|顺序|连续|再|接着|然后|之后|最后|并|和|与|各|把|将|我|我们|如果|接下来|让|同时|两边|两种|两个|都|往|给|从|向|在|里|的|把|到|一个|一个个|最初|开始|一开始|空|个|栈|队列|那|那我|再来|放的|元素|数据结构|有|[:：,\s])+/u;
const concept = /为什么|怎么|一样|有什么(?:区别|不同)|怎么理解|区别|不同|顺序|怎么(?:用|工作)|规则|含义|定义|是什么|\b(?:why|difference|different|mean|order|explain|how)\b/i;
/** A label is data, never a JavaScript expression. Preserve leading zeros and repeated values. */
export function labels(raw) {
    const s = raw.trim().replace(/^[([【:：\s]+|[\])】\s]+$/g, '');
    if (!s || /(?:\.\.|…|等(?:等|元素)?$|到第|依次|分别|先后|顺序|之后|接着|然后|为什么|有什么|怎么|会怎样|如何|取出|拿出|栈顶|队列|入队|出队|依旧|例如|除非|容量|下一个|放入|放进|几次|\d\s*(?:个|次)|[一二三四五六七八九十两]个(?:元素|数字|数)?$|\b(?:twice|times|then|next|items?|values?|when|before|after|until|what|how|into|from|inside|queue|stack)\b)/i.test(s))
        return;
    const joined = /[、,]/.test(s) ? s.replace(/(?<=[\p{L}\p{N}])(?:和|与|及)(?=[\p{L}\p{N}]+$)/u, ',') : s;
    const items = joined.replace(/\s+(?:and|then)\s+/gi, ',').replace(/([A-Za-z0-9])(?:和|与|及)(?=[A-Za-z0-9])/g, '$1,')
        .split(/[,\s、]+/).map(x => x.replace(/^["'“‘「]|["'”’」]$/g, ''));
    if (!items.length || items.some(v => !validValue(v) || !/^[\p{L}\p{N}_+.\-·]+$/u.test(v) || !/[A-Za-z0-9\p{L}]/u.test(v)))
        return;
    return items.map(s => Number.isFinite(+s) && String(+s) === s ? +s : s);
}
const fail = (error) => ({ ops: [], error });
const clean = (s) => s
    .replace(/^\s*(?:[:：]|了|的(?:是)?|一?个\s*(?=[A-Za-z\p{L}])|元素|数字|数值|values?\b|items?\b|the items?\b)\s*/iu, '')
    .replace(/(?:\b(?:in order|in sequence|one by one|respectively)|(?:分别|依次|全部)?(?:到|进|入)(?:空)?(?:栈|队列)(?:和队列|和栈)?(?:里|中)?|\b(?:into|onto|to|in|on) (?:the |a |both )?(?:stack|queue|both)(?: and (?:the )?(?:stack|queue))?)(?=$|\W)/gi, '')
    .replace(/(?:[,，、\s]*(?:再|各|先|接着|然后|随后|之后|以后|后|又|最后|并|再来|接下来|分别|依次|取完|and|then|next|now|also|finally|each)\s*)*[,，、\s]*$/i, '')
    .replace(/^[,\s]+/g, '').trim();
/** Parse a small, ordered set of spoken operations. A question about the next item is a read. */
export function read(text, size = 0) {
    if (/(?:出栈|入栈|压栈|入队|出队)(?:和|与|、)(?:出栈|入栈|压栈|入队|出队)(?:的)?(?:区别|操作|有什么|是|怎么|规则|顺序)/.test(text) && !/[0-9]/.test(text))
        return { ops: [] };
    if (text.length > 2400)
        return fail('limit');
    if (/(?:[入出压进]栈|\b(?:push|pop)\b)/i.test(text) && /(?:[入出进]队|\b(?:enqueue|dequeue)\b)/i.test(text) && !/(?:同时|一起|同一|一样|相同|分别|same (?:items|sequence))/i.test(text))
        return fail('unsupported');
    if (/容量|上限|最多只能|有界|栈满|队满|溢出|条件是|如果.{0,10}则|capacity|bounded|overflow|underflow unless/i.test(text))
        return fail('unsupported');
    const explicitEmpty = /空(?:栈|队列|的)|一开始为空|初始为空|empty (?:stack|queue)|start empty/i.test(text);
    let s = text.normalize('NFKC').replace(/−/g, '-').replace(/\s+/g, ' ')
        .replace(/(?:栈和队列|栈与队列|队列和栈|两边)都?(?:是)?(?:把东西)?先存起来/g, '')
        .replace(/(?:只看(?:一眼|一下)?|查看)(?:栈顶和队首|栈顶|队首|队头)?[, ]?(?:不(?:要)?(?:取出|取走|拿走|弹出))?/g, '查看')
        .replace(/下一个(?:各自?|分别)?(?:还|会|将)?(?:取到|取出|拿到|拿出|返回)?(?:的)?(?:什[么麽]|哪[一]?个|谁|多少)?/g, '下一个')
        .replace(/(?:不要|不必|不能|没有|(?<!分)别|不)(?:再)?(?:取走|取出|拿走|拿出|弹出|出队|出栈)/g, '')
        .replace(/从(?:空)?(?:栈|队列)(?:中|里)?(?:分别|各)?(?=取出|拿出)/g, '')
        .replace(/(?:取出|拿出)(?=来的顺序|顺序(?:会|为何|有|不同)|来的规则)/g, '')
        .replace(/(?:入栈|入队)(?:和|与|、)(?:出栈|出队)(?=的?(?:规则|顺序|操作|区别|含义|是什么)|$)/g, '')
        .replace(/[;。！？?!]|\.(?=\s|$)/g, ';');
    // Keep pre-verbal lists ("将 7、8、7 依次压栈") in the same parser as "push(7)".
    s = s.replace(/(?:把|将|^|[;:])\s*([^;:]{1,180}?)\s*(?:按顺序|依次|先后|分别)?\s*(?:入栈|压栈|进栈|入队|进队|放入(?:栈|队列)(?:和队列)?|压入栈)(?=[,; ]|$)/g, (all, raw) => {
        if (put.test(raw) || take.test(raw) || peek.test(raw))
            return all;
        const list = raw.replace(early, '');
        return labels(list) ? ';放入 ' + list + ';' : all;
    });
    s = s.replace(/(?:全部|全都|都|依次)(?:取出|拿出|弹出|出栈|出队)(?:来)?|取完|取光|清空|\b(?:pop|dequeue|remove|take out) (?:all|everything)\b/gi, '取出全部')
        .replace(/\b(?:start(?:ing)? with|initially (?:contains?|has))\b|初始(?:元素|内容)?(?:为|是)|(?<!操作)(?:顺序|序列)(?:是|为)(?!\s*(?:push|enqueue|入队|入栈|放入))|输入(?=[A-Za-z0-9\s])|已有(?=[\s\dA-Za-z])/gi, '放入 ')
        .replace(/(?:栈顶(?:和|与|、)队首|队首(?:和|与|、)栈顶)(?=(?:各|分别)?是)/g, '查看')
        .replace(/(?:放进去|放入|压入|加入|入队|入栈|压栈)\s*(?:的)?(?:数字|元素|数值)?(?:依次为|依次是|分别是|分别为|依次|分别)/g, '放入 ');
    const ops = [];
    let undecided = false;
    for (const clause of s.split(';')) {
        const matches = [...clause.matchAll(verbs)];
        for (const [i, m] of matches.entries()) {
            const start = m.index + m[0].length;
            const tail = clause.slice(start, matches[i + 1]?.index);
            const param = clean(tail);
            if (m[1]) {
                if (!/^(?:.{0,8}初始化|.*(?:是|有)(?:什么|何)意思)/.test(param))
                    ops.push({ kind: 'peek' });
            }
            else if (m[2]) {
                const arg = param.split(/[,]\s*(?:问|那么|会|请问|哪个|谁|最先|第一个|最后|先|这时|此时|两边|它们|现在|各|what|which|who|how)/i)[0];
                const values = labels(arg);
                if (!values) {
                    if (!param || concept.test(param) || /^(?:东西|元素|数据|相同的元素)$/.test(param)) {
                        undecided = true;
                        continue;
                    }
                    return fail('missing');
                }
                for (const value of values)
                    ops.push({ kind: 'put', value });
                size += values.length;
            }
            else {
                if (/^(?:来)?(?:的)?(?:顺序|规则|过程|含义|方式|操作|有什么区别)/.test(param) || /^(?:来)?的(?:先后|时候)/.test(param))
                    continue;
                const n = param.match(/^(?:\(\s*)?(\d+|[一二两三四五六七八九十]+)\s*(?:\)|次|项|个|件|张|块|times?\b|$)/i);
                const count = /^全部/.test(param) ? size : n ? ordinal(n[1]) : /^twice\b/i.test(param) ? 2 : /^(?:three times|thrice)\b/i.test(param) ? 3 : 1;
                if (!Number.isInteger(count) || count < 0 || count > limit || ops.length + count > limit)
                    return fail('limit');
                if (!n && /^\s*\(?[+\-\d]/.test(param) || /^(?:一次|1次|一个)?又/.test(param))
                    return fail('unsupported');
                for (let j = 0; j < count; j++)
                    ops.push({ kind: 'take' });
                size = Math.max(0, size - count);
            }
            if (ops.length > limit)
                return fail('limit');
        }
    }
    if (undecided && concept.test(text) && !/[A-Z0-9、]|枚|件|个(?:元素|数字)/.test(text) && !ops.some(op => op.kind === 'put'))
        return { ops: [] };
    if (undecided && (ops.length || /\d/.test(text)))
        return fail('missing');
    if (ops.length && ops.at(-1)?.kind === 'put' && /最先(?:出来|拿到|出来的)|谁先(?:出来|走)|哪一个先(?:出来|走)|(?:先|会)取到(?:谁|什么)|what comes out first/i.test(s))
        ops.push({ kind: 'peek' });
    return { ops, explicitEmpty };
}
//# sourceMappingURL=linear-read.js.map