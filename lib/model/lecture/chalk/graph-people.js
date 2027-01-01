const relation = /相识|认识|朋友|好友|熟人|见过|相熟/u;
const generic = /两人|俩人|两个人|两位|俩个人|他们|她们|他俩|她俩|这俩|某两|任意两/;
const shared = /(?:共同|同一个|同一位|同一个人|同一名).{0,5}(?:朋友|同学|熟人|好友|认识的人)/;
export const sharedFriend = (s) => generic.test(s) && shared.test(s) &&
    !/有向图|单向|关注|单方面|追随|[\p{L}\d]{1,10}[与和跟、][\p{L}\d]{1,10}(?=都有|有共同|有同|两人|两位|是朋友|他们|这俩)/u.test(s);
const setting = /^(?:在)?[\p{Script=Han}]{0,9}?(?:班级|班|团|社群|公司|小组|组|队|群|俱乐部|部门|学校|校园|宿舍|社区|社团|工作室|实验室|协会|公寓|小区|家庭|村|村子|楼|聚会|舞会|圈子|比赛|活动)(?:里|中|内|上)\s*(?=[^，。；！？]{1,20}(?:和|与|跟|认识))/u;
const possible = /是否|会不会|有没有|可能|应该|如果|或许|也许|大概|好像|假如|未必|不一定|一定会|一定能|一定是|不确定|或者|不见得|猜|假若|听说|也许|没准|似乎|是不是|算不算|难道|要是|会是|想要|以后|打算|未曾说|能不能|[吗么呢？?]/u;
const namedClaim = /(?:[与和跟][^，。；！？]{1,18}|[\p{L}\d_]{2,16}(?:并不|没有|不是|是)?)(?:朋友|认识|相识)|认识[\p{L}]/u;
const oneWay = /单向|有向图|有向边|单方面|关注|粉丝|追随|暗恋|发消息|通讯录|订阅|只认识|只和|拉黑/u;
const prompt = /^(?:请|问|从|以|按|写出|画出|看看|接着|用|求|做|找).{0,28}?(?:邻接(?:表|矩阵)|连通|[BD]FS|遍历|最短路|顶点的度)|^(?:邻接(?:表|矩阵)|[BD]FS)/iu;
const prefix = /^(?:(?:我说|我举(?:个|一个)?例子|举(?:个|一个)?例子|举例(?:来说)?|例如|比如(?:说)?|譬如|我们(?:假设|设想|来看)|假设|已知|设想|再比如|比方说|考虑|在这里|这里|图中|其中|再看|假定|起初|首先|另外|然后|还(?:有)?|而且|同时|并且|接下来|接着|但是|不过|以及|而|但|再|那么|设|让|把)\s*)+/u;
const nameDivider = /\s*(?:和|跟|与|、|以及)\s*/u;
const aside = /^(?:我|我们|你|你们|她|她们|他|他们|它|它们|谁|大家|对方|另一个人|有些人|所有人|其他人|其他|同学|朋友|人|人人|每个人|两人|三人|这两人|俩人|彼此|互相|直接|间接|有人|别人|可能|是|非|谁都|并|不|都|没有|假设|认识|先|再|图|图论|图结构|边|关系|某人|某个点|任意|举例)$/u;
const grammar = /[\s的了过把从往到和跟与或都能不没这那谁吗呢再让并]|我们|大家|其中|朋友|同学|就算|熟人|认识|相识|联系|假如|直接|通过|举例|一个|两个|别人|介绍|之间|前者|后者|发生|顶点|节点|不知|知道|如果|现在|正在|关系|因此|所以|他们|相互|互相|彼此|图结构|证据|^若是|^我说|^下面|^接着|^任意|(?:暂时|互|依旧|又|已经|才|未必|肯定)$/u;
const normalized = (s) => s.trim().replace(/^[“"「『]|[”"」』]$/gu, '').trim();
function person(s, known) {
    const n = normalized(s);
    if (known.includes(n))
        return n;
    if (!/^[\p{L}][\p{L}\d_·-]{0,15}$/u.test(n) || grammar.test(n) || aside.test(n))
        return;
    return n;
}
const introduction = /(?:人(?:物)?|同学|朋友|成员|顶点|结点|节点|名字|姓名)(?:有|叫|包括|分别(?:叫|是|为)|为|是)?\s*[，,:：]\s*([^。;；？！?\n]{1,180})/u;
const roster = /(?:^|[，,:：。；;])\s*(?:先|再|我们|请)?(?:把|将|让|用|取|选择|假设)?\s*([^，,:：。；;？?\n]{1,140}?)\s*(?:分别)?(?:当成|当作|作为|看作|看成|代表|表示|是|这|当|做)\s*(?:[零一二三四五六七八九十两\d]+[个位名]?)?(?:人物?|同学|成员|顶点|节点|结点|点)/u;
function declared(s, known) {
    const raw = roster.exec(s)?.[1] ?? introduction.exec(s)?.[1]?.split(/[，,:：]/u)[0];
    const seq = raw?.replace(/^(?:(?:假设|设|取|先|现在|图中|图上|班里|这里|有|叫|包括|取名|分别是)+)/u, '');
    if (!seq)
        return [];
    const parts = seq.split(nameDivider);
    if (parts.length < 2)
        return [];
    const names = parts.map(n => person(n, known));
    return names.every((n) => !!n) && new Set(names).size === names.length ? names : [];
}
const negative = /不|没|未|非/u;
const suffix = /(?:俩人|二人|两人|俩|两位)?(?:现在|原来|本来|已经|早就|其实|但|也|又|却|还|并|都|才|暂时|依旧|仍然|从来){0,2}(?:并不|并没有|并非|从未|没有|不是|不曾|并不是|不|没|未)?(?:彼此|互相|直接|相互|互为|互|都)?(?:并不|没有|从未|不|未|没)?(?:是|为|成为|算)?(?:好朋友|朋友|好友|熟人|相熟|认识|相识|见过面?)(?:了|的)?$/u;
const knows = /(?:也|还|却|并|才|又|早就|暂时|已经|从来|依旧|仍然){0,2}(?:从未|并不|没有|不|没|未)?(?:直接)?认识/u;
function splitPair(s, known) {
    const parts = s.split(nameDivider);
    if (parts.length === 2)
        return parts;
    if (parts.length > 2)
        return;
    // Concatenation is valid only when both complete labels are known and
    // exactly one split is possible. Otherwise a full name could be one person.
    const pairs = known.flatMap(a => {
        const b = s.startsWith(a) ? s.slice(a.length).trim() : '';
        return b && known.includes(b) ? [[a, b]] : [];
    });
    if (pairs.length === 1)
        return pairs[0];
}
function readPair(s, known) {
    const of = s.match(/^(.+?)(也是|是|并不是|不是)(.+?)的(?:好朋友|朋友|好友|熟人)$/u);
    if (of)
        return { source: of[1], targets: [of[3]], positive: !negative.test(of[2]) };
    s = s.replace(/之间(有|没有|并没有)(?:朋友|好友)关系$/u, (_, verb) => verb === '有' ? '是朋友' : '不是朋友');
    const end = s.match(suffix);
    if (end) {
        const raw = s.slice(0, end.index).trim();
        // “林也” may be a name, or “林” plus a connective. Prefer a known full name.
        const extended = end[0].startsWith('也') ? splitPair(raw + '也', known) : undefined;
        const pair = extended && known.includes(extended[1]) ? extended : splitPair(raw, known);
        if (!pair || (!negative.test(end[0]) && /见过/.test(end[0])))
            return;
        return { source: pair[0], targets: [pair[1]], positive: !negative.test(end[0]) };
    }
    const direct = s.match(knows);
    if (direct) {
        const source = s.slice(0, direct.index).trim(), tail = s.slice(direct.index + direct[0].length).trim();
        return { source, targets: tail.split(nameDivider), positive: !negative.test(direct[0]) };
    }
}
export function contacts(text, prior = []) {
    if (!relation.test(text) || text.length > 1600)
        return;
    // “认识图结构” is a lesson topic. “认识小林” can be an edge.
    const lesson = /认识(?:一下|一下子)?(?:图结构|图论|图的|数据结构|算法|拓扑|邻接|节点|结点|顶点|点和边|线性|矩阵|链表|树结构|网络|这|它)/u;
    if (lesson.test(text) && !/相识|朋友|熟人|好友/.test(text))
        return;
    const names = declared(text, prior);
    const links = [], absent = [], queries = [];
    const known = () => [...new Set([...prior, ...names])];
    const problem = (error) => ({ names, links: [], absent: [], query: '', error });
    const hypothetical = /如果|假如|要是|假若|除非|倘若|(?:^|[，,。:：])\s*若(?!干)|假设.{0,55}(?:是不是|是否|吗|么|[?？])/u;
    if (hypothetical.test(text) || oneWay.test(text) || /或者|要么|二选一/.test(text)) {
        if (prior.length || namedClaim.test(text))
            return problem('这句话没有确定两个人互相认识，请明确关系和方向。');
        return;
    }
    if (/(?:之前|原来|本来).{0,30}(?:朋友|相识|认识).{0,10}(?:现在|如今).{0,8}(?:不|没|已)/u.test(text))
        return problem('前后关系有变化，请说明要画哪个时间点。');
    // A list delimiter can separate people, or two complete assertions. Keep
    // “小陈、小武相识” together and split “小陈和小武相识、小武认识小文”.
    const clauses = text.split(/[，,;；:：。！!\n]/u).flatMap(line => {
        const chunks = [];
        for (const fragment of line.split('、')) {
            const previous = chunks.at(-1);
            if (previous === undefined || relation.test(previous) && relation.test(fragment))
                chunks.push(fragment);
            else
                chunks[chunks.length - 1] = previous + '、' + fragment;
        }
        return chunks;
    });
    let uncertain = false, cursor = 0;
    for (const clause of clauses) {
        const at = cursor;
        cursor += clause.length + 1;
        const s = clause.trim().replace(prefix, '').replace(setting, '').trim();
        if (!s || lesson.test(s))
            continue;
        if (prompt.test(s) && !relation.test(s)) {
            queries.push(s);
            continue;
        }
        if (!relation.test(s))
            continue;
        if (possible.test(s)) {
            uncertain = true;
            continue;
        }
        const labels = known(), pair = readPair(s, labels);
        if (!pair) {
            if (/(?:并不|不|没|未)?(?:相识|认识|好友|朋友|熟人)$/.test(s) && !/朋友的朋友|不一定|几个|一[个位]|[三四五六七八九十\d][个位人]/.test(s))
                uncertain = true;
            continue;
        }
        const a = person(pair.source, labels);
        const targets = pair.targets.map(t => person(t, labels));
        if (!a || !targets.every((b) => !!b && b !== a)) {
            uncertain = true;
            continue;
        }
        for (const b of targets) {
            for (const n of [a, b])
                if (!names.includes(n))
                    names.push(n);
            const same = (l) => l.a === a && l.b === b || l.a === b && l.b === a;
            const yes = pair.positive ? links : absent, no = pair.positive ? absent : links;
            if (no.some(same))
                return problem('同一对人既说认识也说不认识，请先确认这层关系。');
            if (!yes.some(same))
                yes.push({ a, b, directed: false, at });
        }
    }
    if (!links.length && !absent.length) {
        if (!names.length && sharedFriend(text) && !prior.length)
            return;
        if (uncertain && (prior.length || namedClaim.test(text)))
            return problem('请明确哪两个人互相认识。');
        return;
    }
    if (names.length > 32 || names.length + links.length > 79)
        return problem('请把这组关系分成几张图。');
    return { links, names, absent, query: queries.join('，') };
}
//# sourceMappingURL=graph-people.js.map