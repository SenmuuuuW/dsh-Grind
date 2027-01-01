/** 旧课只有一只举起的手。后来每次发问各有一个号，兼容字段只显示最近一次。 */
export function handsOf({ hands, raised, asked, question, point, mends }) {
    return hands ?? (raised ? [{ id: 'q1', asked, question, point, mends }] : []);
}
/** 对每次回应只销它回答的那笔。旧记录没有 replyTo，按当时能知道的先后顺序还原。 */
export function pendingParts(segments) {
    const written = [], promises = [];
    const sorted = segments.filter(s => !s.dropped).sort((a, b) => a.seq - b.seq);
    const cleared = new Set();
    const legacy = sorted.filter(s => s.kind === 'answer' && !s.instant && s.replyTo === undefined);
    for (const s of sorted) {
        if (s.kind !== 'answer')
            continue;
        if (s.instant) {
            const id = s.anchor?.split(':')[0];
            if (id)
                cleared.add(id);
        }
        else
            for (const id of s.replyTo ?? [])
                cleared.add(id);
    }
    for (const s of sorted) {
        if (cleared.has(s.id))
            continue;
        const more = s.kind === 'answer' && s.more && !s.instant;
        if (!more && typeof s.reply !== 'string')
            continue;
        const after = more ? s.seq : s.repliedAfter ?? s.seq;
        // 早期版本把点评放在下一段开头。现在的自答总记 owed，不能被备好的新段消掉。
        if (!more && !s.owed && sorted.some(p => p.seq > after && p.kind === 'lesson'))
            continue;
        const at = legacy.findIndex(p => p.seq > after && !p.question && !p.circled);
        if (at >= 0) {
            legacy.splice(at, 1);
            continue;
        }
        if (more)
            promises.push(s);
        else
            written.push(s);
    }
    return { written, promises };
}
export function pending(view) {
    const { written, promises } = pendingParts(view.segments);
    const hands = handsOf(view.lecture);
    return { hands, written, promises, ids: [...hands, ...written, ...promises].map(item => item.id) };
}
export function pendingLine(view) {
    const { hands, written, promises, ids } = pending(view);
    if (!ids.length)
        return '';
    const entries = [
        ...hands.map(h => `${h.id} ${JSON.stringify(h.question ?? h.asked?.words ?? 'raised hand')}${h.point ? ` (point ${h.point})` : ''}${h.edit ? ' (edited ' + h.edit.target + ' is already attached to the first answer step, explain this copy)' : ''}`),
        ...written.map(s => `${s.id} written answer`), ...promises.map(s => `${s.id} promised continuation`),
    ];
    return ` Pending: ${entries.slice(0, 16).join('; ')}. Set replyTo to exactly the IDs answered together, e.g. ${JSON.stringify(ids.slice(0, 1))}.`;
}
//# sourceMappingURL=pending.js.map