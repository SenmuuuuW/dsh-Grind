export const limit = 79;
export function validValue(v) {
    return typeof v === 'number' ? Number.isFinite(v) :
        typeof v === 'string' && !!v.trim() && v === v.trim() && Array.from(v).length <= 32 && !/[\p{Cc}\p{Cf}]/u.test(v);
}
export function check(scene) {
    const [main, ...events] = scene.parts;
    if (main?.kind !== 'lane' || !['both', 'stack', 'queue'].includes(String(main.mode)) || typeof main.mode !== 'string')
        return ['第一项用 lane，mode 选 stack、queue 或 both。Start with a lane and its mode.'];
    const errors = [];
    if (events.length > limit)
        errors.push('最多 79 步。Use up to 79 operations.');
    if (scene.at !== undefined && (!Number.isInteger(scene.at) || scene.at < 0 || scene.at > events.length))
        errors.push('步数超出已有操作。Choose a step in this history.');
    if (new Set(scene.parts.map(p => p.id)).size !== scene.parts.length)
        errors.push('操作编号重复。Use distinct operation IDs.');
    for (const p of scene.parts) {
        const bad = Object.keys(p).filter(k => p[k] !== undefined && !['id', 'kind', p === main ? 'mode' : p.kind === 'put' ? 'value' : ''].includes(k));
        if (bad.length)
            errors.push(p.id + ' 不支持字段 / unsupported: ' + bad.join(', '));
        if (p === main)
            continue;
        if (p.kind === 'put') {
            if (!validValue(p.value))
                errors.push(p.id + ' 需要一个数或 1–32 字的名字。Give a finite number or a short label.');
        }
        else if (p.kind !== 'take' && p.kind !== 'peek')
            errors.push(p.id + ' 只能放入、取出或查看。Use put, take or peek.');
    }
    return errors;
}
/** Read only the requested prefix. No lookup of the next item on an idle frame. */
export function frame(scene, hidden = false) {
    const mode = scene.parts[0].mode;
    const lanes = [];
    if (mode !== 'queue')
        lanes.push({ kind: 'stack', items: [], removed: [] });
    if (mode !== 'stack')
        lanes.push({ kind: 'queue', items: [], removed: [] });
    const order = [];
    const until = scene.at ?? scene.parts.length - 1;
    const at = hidden && until > 0 && scene.parts[until].kind !== 'put' ? until - 1 : until;
    for (const op of scene.parts.slice(1, at + 1)) {
        if (op.kind === 'put') {
            const item = { id: op.id, no: order.length + 1, text: String(op.value) };
            order.push(item);
            for (const l of lanes) {
                l.items.push(item);
                l.result = undefined;
            }
        }
        else
            for (const l of lanes) {
                const stack = l.kind === 'stack';
                if (op.kind === 'peek')
                    l.result = l.items.at(stack ? -1 : 0);
                else {
                    l.result = stack ? l.items.pop() : l.items.shift();
                    if (l.result)
                        l.removed.push(l.result);
                }
            }
    }
    if (hidden)
        for (const l of lanes)
            l.result = undefined;
    return { at, event: at && !hidden ? scene.parts[at] : undefined, lanes, order };
}
export function explain(f, zh) {
    const { event, lanes } = f;
    if (!event)
        return zh ? '还没放入元素。编号按放入顺序记。' : 'Empty. Numbers record arrival order.';
    const both = lanes.length === 2, stack = lanes[0].kind === 'stack';
    if (event.kind === 'put') {
        if (both)
            return zh ? '新来的都放在右边，编号记下先后。' : 'Both add on the right. Numbers record arrival order.';
        return stack ? (zh ? '新来的放在栈顶，后放的靠近出口。' : 'Add at the top, next to the exit.') :
            (zh ? '新来的排在队尾，前面的人不用让位。' : 'Add at the rear, behind the earlier arrivals.');
    }
    if (!lanes[0].result)
        return zh ? '已经空了。这次没有可返回的元素，内容不变。' : 'Empty. Nothing to return and no change.';
    const reason = both ? (zh ? '栈从放入的同一端看，队列从另一端看。' : 'The stack reads from the entry end. The queue reads from the opposite end.') :
        stack ? (zh ? '栈顶是最后放入且还在的那一项。' : 'The top is the newest remaining item.') :
            (zh ? '队首是最早放入且还在的那一项。' : 'The front is the oldest remaining item.');
    if (event.kind === 'peek')
        return reason + (zh ? '这次只看，没取走。' : ' Looking leaves both the order and count unchanged.');
    if (both) {
        const a = lanes[0].result, b = lanes[1].result;
        if (a.text === b.text && a.id !== b.id)
            return zh ? '名字一样，编号不同。栈取最近放的，队列取等得最久的。' :
                'Same label, different arrivals. The stack takes the newest, the queue the oldest.';
        return zh ? '栈从入口取最近放的，队列从另一端取等得最久的。' :
            'The stack takes the newest from the entry end. The queue takes the oldest from the other end.';
    }
    return reason;
}
export const itemLabel = (item) => '#' + item.no + ' ' + item.text;
function prediction(f, zh) {
    if (!f.event || f.event.kind === 'put')
        return;
    const [a, b] = f.lanes;
    const reason = explain(f, zh);
    if (b)
        return {
            label: zh ? '两个出口的编号' : 'Arrival numbers at the exits',
            choices: zh ? ['相同', '不同', '都为空'] : ['Same', 'Different', 'Both empty'],
            value: !a.result ? 2 : a.result.id === b.result?.id ? 0 : 1, reason
        };
    return {
        label: a.kind === 'stack' ? (zh ? '栈顶编号' : 'Top arrival number') : (zh ? '队首编号' : 'Front arrival number'),
        value: a.result?.no ?? 0, unit: zh ? '（空填 0）' : '(0 for empty)', reason
    };
}
export function study(scene, zh) {
    const f = frame(scene), caption = explain(f, zh);
    const empty = zh ? '空' : 'empty';
    const facts = f.lanes.flatMap(l => {
        const label = l.kind === 'stack' ? (zh ? '栈底到栈顶' : 'Bottom to top') : (zh ? '队首到队尾' : 'Front to rear');
        const text = label + ' · ' + (l.items.map(itemLabel).join(' → ') || empty);
        const action = f.event?.kind === 'peek' ? (zh ? '查看' : 'peek') : (zh ? '取出' : 'took');
        return [text, ...(f.event && f.event.kind !== 'put' ? [action + ' ' + (l.result ? itemLabel(l.result) : empty)] : [])];
    });
    return { facts: [...facts, caption], end: scene.parts.length - 1, caption, prediction: prediction(f, zh) };
}
export function create(ops, used = []) {
    const ids = new Set(used.map(p => p.id));
    let n = 1;
    return ops.map(op => {
        while (ids.has('op' + n))
            n++;
        return { id: 'op' + n++, ...op };
    });
}
/** Insert immediately after the visible step, leaving later events in their original order. */
export function insert(scene, ops) {
    const at = scene.at ?? scene.parts.length - 1;
    const future = scene.parts.slice(at + 1);
    const add = create(ops, scene.parts);
    return { type: 'revise', target: scene.id, add: [...add, ...future], drop: future.map(p => p.id), at: at + ops.length, focus: [] };
}
/** Swap arrival positions without touching the times of removals or any bound values. */
export function swap(scene, a, b) {
    const at = scene.at ?? scene.parts.length - 1;
    const index = (id) => scene.parts.findIndex(p => p.id === id && p.kind === 'put');
    const i = index(a), j = index(b);
    if (i <= 0 || j <= 0 || i === j || Math.max(i, j) > at)
        return;
    const parts = [...scene.parts];
    parts[i] = scene.parts[j];
    parts[j] = scene.parts[i];
    const add = parts.slice(Math.min(i, j));
    return { type: 'revise', target: scene.id, drop: add.map(p => p.id), add, at, focus: [a, b] };
}
//# sourceMappingURL=linear-core.js.map