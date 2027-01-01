import { exampleAtAnswer } from './chalk/answer-example.js';
import { loadAtAnswer } from './chalk/circuit-answer-load.js';
import { switchAtAnswer } from './chalk/circuit-answer-switch.js';
import { orderBeats } from './order.js';
import { stepActions, stepKey } from './types.js';
/** 画面按举手帧回溯，播放顺序仍然由 anchor 决定。新答复只能引用生成它以前就存在的段。 */
export function boardThrough(segments, cursor, before = Infinity) {
    const limits = new Map();
    const byId = new Map(segments.map(s => [s.id, s]));
    let root = 0;
    let at = cursor;
    let position = cursor;
    while (at) {
        const s = byId.get(at.segmentId);
        if (!s || s.dropped || s.seq >= before || limits.has(s.id) || !s.steps[at.step]) {
            // 找不到原帧时，绝不能改用插入位置的同名图。
            position = undefined;
            break;
        }
        limits.set(s.id, at.step);
        if (s.kind === 'lesson') {
            root = s.seq;
            break;
        }
        if (s.frame) {
            before = s.seq;
            position = at = s.frame;
        }
        else if (s.anchor) {
            const [parent, index] = s.anchor.split(':');
            at = { segmentId: parent, step: Number(index) };
        }
        else
            break;
    }
    // 回到正文仍要看得到前面纠正过的地方。插话可能嵌在另一段回答里，不能按备课序号猜。
    const fixed = new Set();
    if (position && segments.some(s => s.correction && !s.dropped)) {
        const key = stepKey(position.segmentId, position.step);
        const beats = orderBeats(segments, new Map(), new Set());
        const stop = beats.findIndex(beat => beat.key === key);
        for (const { segment: s } of beats.slice(0, Math.max(0, stop))) {
            if (s.correction && s.seq < before && !limits.has(s.id))
                fixed.add(s.id);
        }
    }
    // 先取讲到的正文，再沿回答的锚点从外往里重放。答疑里借来的图，返回正文就自动复原。
    const played = segments.flatMap(s => {
        if (s.dropped)
            return [];
        if (fixed.has(s.id)) {
            // 留下划掉的内容、更正里新写的东西和对它的操作，不留下试调正文里那张图的条件。
            const own = new Set(s.steps.flatMap(stepActions).flatMap(a => 'id' in a ? [a.id] : []));
            // 同拍的配图、板书和标记可能分属两张图。逐个筛，保留原话和步号，圈问 s2:3:v 仍能找回原图。
            const keep = (a) => a && (a.type === 'cross' || 'id' in a || ('target' in a && own.has(a.target))) ? a : undefined;
            const steps = s.steps.map(line => ({ ...line, do: keep(line.do), beside: keep(line.beside), accent: keep(line.accent) }));
            return [{ ...s, steps }];
        }
        const last = limits.get(s.id) ?? (s.kind === 'lesson' && s.seq < root ? s.steps.length - 1 : -1);
        return last < 0 ? [] : [{ ...s, steps: s.steps.slice(0, last + 1) }];
    }).sort((a, b) => a.seq - b.seq);
    for (const answer of played) {
        if (!answer.instant)
            continue;
        const move = switchAtAnswer(played, answer) ?? loadAtAnswer(played, answer) ?? exampleAtAnswer(played, answer);
        // The slices above own their step arrays. Keep the saved segment and its question untouched.
        if (move)
            answer.steps[0] = { ...answer.steps[0], do: move };
    }
    return played;
}
//# sourceMappingURL=board-through.js.map