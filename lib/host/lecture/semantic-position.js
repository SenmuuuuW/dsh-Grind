/** The public tool accepts a cue. Saved lessons and the player only see an exact
 * frame, resolved against the drawing *after* the edits in that same step. */
import { frameOf } from '../../model/lecture/chalk/graph-run.js';
import { traversalFrame } from '../../model/lecture/seen.js';
import { frameAt } from '../../model/lecture/chalk/moment.js';
import { inspect, revise } from '../../model/lecture/chalk/state.js';
const row = (x) => typeof x === 'object' && !!x && !Array.isArray(x);
export function takeCues(input, cues) {
    if (!row(input) || !Array.isArray(input.steps))
        return input;
    const steps = input.steps.map((step, i) => {
        if (!row(step) || !row(step.do))
            return step;
        const a = step.do;
        if ((a.type !== 'revise' && a.type !== 'chalk') || (typeof a.at !== 'string' && typeof a.at !== 'number') || String(a.at).length > 32)
            return step;
        const board = a.type === 'chalk' ? a.id : a.target;
        if (typeof board !== 'string')
            return step;
        const name = String(a.at).trim().toLowerCase(), count = /^(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?|秒)?$/.exec(name);
        cues.set(i, { name, board, type: a.type, value: count ? Number(count[1]) : undefined });
        // 0 is only a probe for validation. bindCue is mandatory before use.
        return { ...step, do: { ...a, at: 0 } };
    });
    return { ...input, steps };
}
function ordinal(name, say) {
    const n = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'].indexOf(name);
    if (!/访问顺序|标记顺序|依次访问|遍历顺序|visit(?:ed|ing)? (?:in )?order|order of visit/i.test(say) ||
        /出队|出栈|轮次|第.{1,5}[步帧]|dequeue|frame|iteration/i.test(say))
        return;
    if (n > 0)
        return n;
}
function position({ name, value }, say, drawing, last) {
    if (value !== undefined)
        return frameAt(drawing, value, last);
    if (name === 'start')
        return 0;
    if (name === 'end' && last > 0)
        return last;
    if (drawing.domain !== 'graph')
        return;
    const run = frameOf(drawing, true), at = traversalFrame(run, name, ordinal(name, say));
    // The last discovery can still leave work in the queue. A stated end
    // of traversal needs the drained queue, not the enqueue animation.
    if (at !== undefined && name.startsWith('visit:') && /走完了|走不动了|遍历完|没有新点|再也没有新|搜索结束|search (?:ends|is over)|traversal (?:ends|is complete)/i.test(say) &&
        !/还没|尚未|未必|没走完|队列|入队|入栈|刚访问|[?？]|queue|stack|not (?:yet|finished)/i.test(say) &&
        run.trace[at].order.length === run.trace.at(-1).order.length)
        return run.trace.length - 1;
    return at;
}
export function bindCue(a, known, cue, say) {
    if (cue.type !== a.type || cue.board !== (a.type === 'chalk' ? a.id : a.target))
        return;
    const prior = a.type === 'revise' ? known.get(a.target) : undefined;
    const snapshot = a.type === 'chalk' ? inspect(a) : prior?.type === 'chalk' ? revise(prior, a) : undefined;
    if (!snapshot?.ok)
        return;
    return position(cue, say, snapshot.resolved, snapshot.study.end ?? 0);
}
//# sourceMappingURL=semantic-position.js.map