import { check, create, explain, frame, insert, itemLabel, limit, study, swap } from './linear-core.js';
import { labels, modeOf, ordinal, read, score } from './linear-read.js';
const short = (zh, cn, en) => ({ steps: [], why: zh ? cn : en });
const incomplete = (zh) => short(zh, '请给出依次放入的名字或数字，以及在哪一步取出或查看。', 'Give the arrivals in order, and when to remove or inspect an item.');
const tooMany = (zh) => short(zh, '这张图最多放 79 步操作，请把长序列分开。', 'Split the sequence into at most 79 operations per drawing.');
const general = /^(?:怎么|如何|什么是|讲讲|请讲|解释|数据结构|想了解|对比|区别|初学|为什么)|有何|什么|怎么|为什么|不同|区别|概念|定义|关系|顺序|先进先出|后进先出|操作|原理|(?:^|\W)(?:stack|queue|fifo|lifo)s?\b/i;
function say(scene, zh) {
    const f = frame(scene);
    const values = f.lanes.map(l => l.result ? itemLabel(l.result) : '');
    if (!f.event || !values[0] || f.event.kind === 'put')
        return explain(f, zh);
    const result = f.lanes.map((l, i) => (l.kind === 'stack' ? (zh ? '栈' : 'Stack') : (zh ? '队列' : 'Queue')) + ' ' + values[i]).join(zh ? '，' : ', ');
    return result + (zh ? '。' : '. ') + explain(f, zh);
}
function modeName(mode, zh) {
    return mode === 'both' ? (zh ? '栈和队列' : 'a stack and a queue') : mode === 'stack' ? (zh ? '栈' : 'a stack') : (zh ? '队列' : 'a queue');
}
function changed(scene, r) {
    const parts = scene.parts.filter(p => !r.drop?.includes(p.id)).map(p => ({ ...p, ...r.set?.find(c => c.id === p.id) }));
    return { ...scene, parts: parts.concat(r.add ?? []), at: r.at ?? scene.at, guess: undefined };
}
function edit(q, s) {
    const { zh, text: t } = q;
    const f = frame(s);
    function action(r, cn, en) {
        const next = changed(s, r);
        return { steps: [{ say: (zh ? cn : en) + say(next, zh), do: r }] };
    }
    const step = t.match(/(?:回到|退回|倒回|跳到)\s*第?\s*([零一二三四五六七八九十两\d]+)\s*步|(?:back to|rewind to|go to)\s+step\s+(\d+)/i);
    if (step || /^(?:退一步|退回一步|撤销上一步|上一步|undo|step back)[。.!]?$/i.test(t.trim())) {
        const at = step ? ordinal(step[1] ?? step[2]) : f.at - 1;
        if (!(at >= 0 && at <= f.at))
            return short(zh, '这里只能退到已经做过的一步。', 'Choose a step you have already reached.');
        return action({ type: 'revise', target: s.id, at, focus: [] }, '回到第 ' + at + ' 步。', 'Back at step ' + at + '. ');
    }
    const by = (name) => { const hits = f.order.filter(e => e.text === name); return hits.length === 1 ? hits[0] : undefined; };
    const numbered = [...t.matchAll(/第\s*([零一二三四五六七八九十两\d]+)\s*(?:个|项|次放入)?|#(\d+)/g)].map(m => ordinal(m[1] ?? m[2]));
    if (/互换|调换|对调|交换|换一下(?:顺序|位置)|\bswap\b/i.test(t)) {
        const pair = t.match(/(?:把|让|将|交换|对调|调换|互换|swap)?\s*([\p{L}\p{N}_.+-]+?)\s*(?:和|与|、|跟|\band\b|\bwith\b)\s*([\p{L}\p{N}_.+-]+?)(?=互换|调换|交换|对调|换一下|位置|[?？。,，! ]|$)/iu);
        const second = numbered.length === 1 ? t.match(/(?:和|与|、|跟)\s*([零一二三四五六七八九十两\d]+)\s*(?:个|项)/)?.[1] : undefined;
        const a = numbered.length ? f.order[numbered[0] - 1] : pair ? by(pair[1]) : undefined;
        const b = numbered.length ? f.order[(numbered[1] ?? ordinal(second ?? '')) - 1] : pair ? by(pair[2]) : undefined;
        const r = a && b && swap(s, a.id, b.id);
        if (!r)
            return short(zh, '请指出两个不同的放入编号。同名时用 #1、#2 区分。', 'Give two distinct arrival numbers. Use #1 and #2 for repeated labels.');
        return action(r, '只交换这两次放入的顺序，取出的时机不动。', 'Swap those arrivals and keep the removal times. ');
    }
    if (/改成|改为|换成|换为|替换成|\b(?:change|replace)\b/i.test(t)) {
        const change = t.match(/(?:把|将|让|change |replace )?(.+?)(?:改成|改为|换成|换为|替换成| to | with )\s*([^?？。;；!]+?)(?:呢|会怎样)?[?？。!]*$/i);
        if (!change)
            return incomplete(zh);
        const vals = labels(change[2]);
        if (!vals)
            return incomplete(zh);
        const name = change[1].replace(/^.*(?:把|将|让|change |replace )/i, '').trim();
        const one = numbered.length ? f.order[numbered[0] - 1] : by(name);
        const all = /顺序|序列|order|sequence/i.test(name) && vals.length === f.order.length;
        const set = all ? f.order.map((p, i) => ({ id: p.id, value: vals[i] })) : one && vals.length === 1 ? [{ id: one.id, value: vals[0] }] : [];
        if (!set.length)
            return incomplete(zh);
        return action({ type: 'revise', target: s.id, set, focus: set.map(x => x.id), at: f.at }, '按改后的输入重新走到这一步。', 'Replay to this step with the revised input. ');
    }
}
function build(q, mode, ops, example, old, reset = false) {
    const { zh } = q;
    const steps = [];
    let current = old;
    if ((reset ? 0 : (old?.parts.length ?? 1) - 1) + ops.length > limit)
        return tooMany(zh);
    // Each speech beat exposes only the operations already explained. The final group
    // can play several steps in the shared scrubber without adding extra prompts.
    do {
        const first = !steps.length;
        let n = 1;
        if (steps.length === 4)
            n = ops.length;
        else if (ops[0]?.kind === 'put')
            while (ops[n]?.kind === 'put')
                n++;
        const group = ops.splice(0, n);
        let move;
        if (!current) {
            move = { type: 'chalk', domain: 'linear', id: q.id, parts: [{ kind: 'lane', mode, id: 'lane' }, ...create(group)], at: group.length, ...(example ? { example } : {}) };
            current = move;
        }
        else {
            const lane = current.parts[0];
            move = first && reset ? { type: 'revise', target: current.id, drop: current.parts.slice(1).map(p => p.id), set: [{ id: lane.id, mode }], add: create(group, [lane]), at: group.length, focus: [] } : insert(current, group);
            current = changed(current, move);
        }
        const prefix = first && example ? (zh ? '举个例子，把 A、B、C 按顺序放进' + modeName(mode, true) + '。' : 'For example, put A, B and C into ' + modeName(mode, false) + ' in that order. ') : '';
        const words = group.length > 1 && group[0].kind !== 'put' ? (zh ? '按原顺序继续。' : 'Continue in order. ') : '';
        steps.push({ do: move, say: prefix + words + say(current, zh) });
    } while (ops.length);
    return { steps };
}
function plan(q) {
    if (!score(q))
        return;
    const { text, zh } = q;
    const old = q.previous?.domain === 'linear' ? q.previous : undefined;
    if (old) {
        const revision = edit(q, old);
        if (revision)
            return revision;
    }
    const oldMode = old?.parts[0]?.mode;
    const mode = oldMode ?? modeOf(text) ?? modeOf(q.context);
    if (!mode)
        return;
    const size = old ? frame(old).lanes[0].items.length : 0;
    let r = read(text, size);
    if (!old && q.context && q.context !== text && modeOf(q.context) && !r.ops.length && !r.error) {
        const fromContext = read(q.context);
        if (fromContext.ops.length || fromContext.error || fromContext.explicitEmpty)
            r = fromContext;
    }
    if (r.error === 'limit')
        return tooMany(zh);
    if (r.error === 'unsupported')
        return short(zh, '栈和队列共用同一串操作，不含容量、优先级或条件分支。', 'Use the same events for both lanes, without capacity, priorities or branches.');
    if (r.error)
        return incomplete(zh);
    const { ops } = r;
    if (!ops.length && !r.explicitEmpty) {
        if (old || /[0-9]|[、=]|["“「]|(?:放入|放进|压入|入栈|入队)\s*[A-Za-z]/.test(text))
            return incomplete(zh);
        if (!general.test(text) && !modeOf(text))
            return;
        return build(q, mode, [...['A', 'B', 'C'].map(value => ({ kind: 'put', value })), { kind: 'take' }], true);
    }
    const reset = !!old && (!!r.explicitEmpty || /从头|重新|换一组|重来|start over|from scratch/i.test(text) ||
        old.example === true && ops.filter(o => o.kind === 'put').length > 1 && !/再放|继续|接着|another|continue/i.test(text.split(/[,，。;]/)[0]));
    if (!old && !r.explicitEmpty && ops[0]?.kind !== 'put') {
        if (!/\d|次|一个|哪|哪个|谁|几|[()（）]/.test(text) && general.test(text))
            return build(q, mode, [...['A', 'B', 'C'].map(value => ({ kind: 'put', value })), { kind: ops[0]?.kind ?? 'peek' }], true);
        return short(zh, '要从空容器开始，还是已经放入了元素？', 'State whether it starts empty or give the initial arrivals.');
    }
    return build(q, mode, ops, false, old, reset);
}
/** A teacher may be midway through the ordered sequence. Do not require future operations. */
export function conflict(q, actual) {
    if (actual.domain !== 'linear' || !score(q))
        return;
    const planned = plan(q);
    if (!planned?.steps.length)
        return;
    let wanted = q.previous?.domain === 'linear' ? q.previous : undefined;
    for (const { do: a } of planned.steps) {
        if (a.type === 'chalk') {
            if (a.example)
                return;
            wanted = a;
        }
        else if (wanted)
            wanted = changed(wanted, a);
    }
    if (!wanted)
        return;
    if (wanted.parts[0]?.mode !== actual.parts[0]?.mode && wanted.parts[0]?.mode !== 'both')
        return q.zh ? '请沿用题目中的容器。' : 'Keep the requested container.';
    const n = Math.min(wanted.at ?? wanted.parts.length - 1, actual.at ?? actual.parts.length - 1);
    for (let i = 1; i <= n; i++) {
        const p = wanted.parts[i], a = actual.parts[i];
        if (!p || !a)
            continue;
        if (p.kind !== a.kind || p.kind === 'put' && !String(p.value).startsWith('$') && String(p.value) !== String(a.value))
            return q.zh ? '第 ' + i + ' 步和原题的操作或元素不符。' : 'Step ' + i + ' changes the original operation or value.';
    }
}
export const engine = { domain: 'linear', check, study, conflict, score, plan,
    guide: 'linear: one {id:"lane",kind:"lane",mode:"both"|"stack"|"queue"} then ordered {id:"a",kind:"put",value:"甲"} (number or name), {id:"b",kind:"take"} or {id:"c",kind:"peek"} (inspect only). at:0 starts empty, at:n completes n events. Both lanes share arrivals. Add events with revise.add and advance at. Change arrivals by id with revise.set. At take/peek only, guess asks whether arrival IDs match (both), or which ID exits (single, 0 if empty). No priority or capacity limits.' };
//# sourceMappingURL=linear.js.map