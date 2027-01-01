/** An uncommitted part lives only for the same active tutor and the same
 * board. Editing it is optional. Nothing is ever appended until the entire
 * rebuilt submission passes the usual board, language and answer checks. */
import { pending } from '../../model/lecture/pending.js';
import { MAX_STEPS } from '../../model/lecture/schema.js';
import { unwrap } from './tool-spec.js';
function fields(raw) { return raw !== null && typeof raw === 'object' && !Array.isArray(raw); }
const keyPattern = /^(d[1-9]\d*):([1-9](?:,[1-9])*)?$/;
const stale = 'Rejected edit. Recheck the current question and send the full part. No pending answer has been cleared.';
const lifetime = 5 * 60 * 1000;
const stamp = ({ lecture: l, segments }) => JSON.stringify([
    l.sessionId, l.createdAt, l.renewed, l.handCount, l.cursor, l.from, l.heardTo,
    pending({ lecture: l, segments }).ids,
    segments.map(s => [s.id, s.createdAt, s.anchor, s.dropped, s.repliedAt, s.owed, s.guesses]),
]);
function draftOf(raw) {
    if (!fields(raw) || typeof raw.title !== 'string' || !['lesson', 'answer'].includes(String(raw.kind)))
        return;
    const steps = unwrap(raw.steps);
    if (!Array.isArray(steps) || !steps.length || steps.length > MAX_STEPS.lesson)
        return;
    const packet = { ...raw, steps };
    try {
        if (JSON.stringify(packet).length <= 80000)
            return structuredClone(packet);
    }
    catch { /* Invalid non-JSON arguments get the original error. */ }
    return;
}
export class LocalDrafts {
    #drafts = new WeakMap();
    #number = 0;
    clear(tutor) { this.#drafts.delete(tutor); }
    /** "d8:2,4" replaces steps 2 and 4. "d8:" edits the title/card only. */
    read(tutor, raw, current) {
        if (!fields(raw) || raw.repair === undefined) {
            this.clear(tutor);
            return { args: raw, edits: 0 };
        }
        const draft = this.#drafts.get(tutor);
        const { repair, kind, title, steps, ...other } = raw;
        const match = typeof repair === 'string' ? keyPattern.exec(repair) : null;
        if (!match || !draft || repair !== draft.ticket || draft.expires < Date.now() || kind !== draft.value.kind)
            throw new Error(stale);
        const changes = unwrap(steps);
        const positions = match[2]?.split(',').map(Number) ?? [];
        const original = draft.value;
        if (!Array.isArray(changes) || changes.length !== positions.length ||
            new Set(positions).size !== positions.length || positions.some(n => n > original.steps.length))
            throw new Error('Edit only the listed positions, once each. One complete replacement step per position.');
        for (const key of Object.keys(other)) {
            if (!['card', 'wonder', 'notes'].includes(key) && JSON.stringify(other[key]) !== JSON.stringify(original[key]))
                throw new Error(stale);
        }
        const view = current(original);
        if (draft.board !== view.lecture.sessionId || stamp(view) !== draft.stamp) {
            this.clear(tutor);
            throw new Error(stale);
        }
        const replaced = original.steps.slice();
        positions.forEach((n, i) => { replaced[n - 1] = changes[i]; });
        this.clear(tutor);
        return { args: { ...original, ...other, title, steps: replaced }, edits: draft.edits + 1 };
    }
    remember(tutor, raw, current, error, edits) {
        // A corrected step may expose another error. Preserve that correction
        // once, without exhausting the normal full-submission checks.
        if (edits >= 2)
            return error;
        if (!(error instanceof Error) || !error.message.startsWith('rejected, nothing was shown'))
            return error;
        const value = draftOf(raw);
        if (!value)
            return error;
        let view;
        try {
            view = current(value);
        }
        catch {
            return error;
        }
        const ticket = 'd' + (++this.#number);
        const lines = [...new Set([...error.message.matchAll(/^- step ([1-9])\b/gm)].map(m => m[1]))];
        if (!lines.length && !/card|title|wonder|notes/.test(error.message))
            return error;
        const repair = ticket + ':' + lines.join(',');
        this.#drafts.set(tutor, { edits, ticket: repair, board: view.lecture.sessionId, stamp: stamp(view), value, expires: Date.now() + lifetime });
        const fragment = lines.length ? 'the complete replacement {say,do?} steps, one per listed position in order' : 'an empty array for a header-only fix';
        const advice = 'To keep the other steps, call whiteboard_teach with the same kind, title, repair:"' + repair +
            '", and steps containing ' + fragment + '. Include corrected card/wonder/notes only if needed. For a new length, send the whole part without repair.';
        return new Error(error.message.replace('Fix and send the whole part again:', 'Fix the items below:') + '\n' + advice);
    }
}
//# sourceMappingURL=rejected.js.map