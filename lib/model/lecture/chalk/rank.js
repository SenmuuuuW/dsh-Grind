import { engines } from './registry.js';
/** Use context to resolve ties, never to turn a weak association into a drawing. */
export function candidates(query) {
    const items = [];
    for (const engine of engines) {
        try {
            const score = engine.score(query);
            if (Number.isFinite(score) && score >= 2)
                items.push({ engine, score });
        }
        catch { /* A recognizer must never be able to interrupt the lesson. */ }
    }
    return items.sort((a, b) => b.score - a.score || Number(query.previous?.domain === b.engine.domain) - Number(query.previous?.domain === a.engine.domain));
}
export function choose(q) {
    const [best, other] = candidates(q);
    if (!best || !other || best.score > other.score || best.engine.domain === q.previous?.domain)
        return best;
    // A complete original question has priority over a broad chapter heading.
    const [one, two] = candidates({ ...q, context: '' });
    return one && (!two || one.score > two.score) ? one : undefined;
}
//# sourceMappingURL=rank.js.map