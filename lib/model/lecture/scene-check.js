/** 往主图上加的东西摆不摆得下、写没写全。话是说给导师听的。 */
import { cross, freeHands, grown, outside, placesOf, rectOf, tagsOf, wraps } from './scene.js';
import { opened, solidNeeds } from './solid.js';
import { THINGS } from './things.js';
import { fakedWare, pierced, portsOf, WARES } from './ware.js';
const NEEDS = {
    thing: ({ thing, x, y }) => (thing === undefined ? `a thing needs "thing", one of: ${THINGS.join(', ')}` : x === undefined || y === undefined ? 'needs x and y' : null),
    box: ({ text, x, y }) => (!text ? 'a box needs text; write "?" for a blank to fill in later' : x === undefined || y === undefined ? 'needs x and y' : null),
    block: ({ on, x, y }) => (on === undefined && (x === undefined || y === undefined) ? 'the first block needs x and y; later ones hold "on" a hand of another block' : null),
    shape: ({ x, y, r, sides }) => ([x, y, r].some((one) => one === undefined) && [x, y, r].some((one) => one !== undefined) ? 'a shape needs x, y and r, or none of them to wrap all the blocks' : sides !== undefined && sides < 3 ? 'sides must be at least 3; leave it out for a circle' : null),
    line: ({ from, to, x, y, x2, y2 }) => (/^[\w-]+-[a-z-]+$/.test(from ?? to ?? '') && x === undefined && x2 === undefined ? null : (from === undefined && (x === undefined || y === undefined)) || (to === undefined && (x2 === undefined || y2 === undefined)) ? 'a line needs from and to (ids), or x, y, x2 and y2' : null),
    solid: solidNeeds,
    ware: ({ ware, on, x, y }) => (ware === undefined ? `a ware needs "ware", one of: ${WARES.join(', ')}` : on === undefined && (x === undefined || y === undefined) ? 'the first ware needs x and y; the others sit "on" a port of another ware, such as "f-mouth"' : null),
    pipe: ({ from, to }) => (from === undefined || to === undefined ? 'a pipe needs from and to, each a port of a ware, such as "f-mouth"' : null),
    dot: ({ text, x, y, from, to, on }) => (!text ? 'a dot needs text, the letter it goes by' : on !== undefined ? null : (x === undefined || y === undefined) && (from === undefined || to === undefined) ? 'a dot needs x and y, or from and to (ids of two points) with "at" between 0 and 1' : null),
    text: ({ text, by, x, y }) => (!text ? 'text has nothing to write' : by === undefined && (x === undefined || y === undefined) ? 'needs "by" (the id it belongs to) or x and y' : null),
    word: ({ text, note, by }) => (by === undefined ? 'a new word must sit "by" the thing it names; show that thing first' : !text || !note ? 'a new word needs text (the word) and note (one plain sentence for it)' : null),
};
const portNames = (parts, id) => { const ware = parts.find((one) => one.id === id)?.ware; return ware ? portsOf(ware).map((port) => `${id}-${port}`).join(', ') : 'none'; };
/** 这几样东西能不能加到图上。没问题就是空的。 */
export function checkGrow(before, action) {
    const issues = [];
    const { add = [], change = [] } = action;
    const ids = new Set(before.map(({ id }) => id));
    for (const { id } of change)
        if (!ids.has(id))
            issues.push(`"${id}" is not in this scene; it has: ${[...ids].filter((one) => !one.startsWith('~')).join(', ') || 'nothing yet'}`);
    for (const { id, on } of change)
        if (on !== undefined && before.find((part) => part.id === on)?.port === undefined)
            issues.push(`"${id}" cannot move to "${on}": that is no port here; ports: ${before.flatMap((part) => (part.port === undefined || part.of === id ? [] : [part.id])).join(', ') || 'none'}`);
    if (issues.length > 0)
        return issues;
    let now = grown(before, { change, clear: action.clear });
    for (const part of add) {
        const known = new Set(now.map(({ id }) => id));
        const refs = [part.on, part.from, part.to, part.by, part.about].filter((ref) => ref !== undefined);
        const need = fakedWare(part) ? `there is a ready drawing of this: use is "ware" with ware one of ${WARES.join(', ')}` : NEEDS[part.is](part);
        if (ids.has(part.id))
            issues.push(`part id "${part.id}" is already used`);
        else if (wraps(part) && !now.some(({ is }) => is === 'block'))
            issues.push(`part "${part.id}": there are no blocks to wrap; give x, y and r`);
        else if (need !== null)
            issues.push(`part "${part.id}": ${need}`);
        else if (refs.some((ref) => !known.has(ref)))
            issues.push(`part "${part.id}" refers to "${refs.find((ref) => !known.has(ref))}", which is not in the scene yet`);
        else if ((part.is === 'ware' || part.is === 'dot') && part.on !== undefined && now.find(({ id }) => id === part.on)?.port === undefined)
            issues.push(`part "${part.id}" sits on a port, not on a whole ware; ports there: ${portNames(now, part.on)}`);
        else if (part.is !== 'ware' && part.is !== 'dot' && part.on !== undefined && !freeHands(now).some(({ id, hand }) => id === part.on && hand === (part.hand ?? 1)))
            issues.push(`part "${part.id}": hand ${part.hand ?? 1} of "${part.on}" is taken or does not exist; free hands: ${freeHands(now).map(({ id, hand }) => `${id}:${hand}`).join(', ') || 'none'}`);
        const made = need === null ? opened(part) : [part];
        for (const { id } of made)
            ids.add(id);
        now = [...now, ...made];
    }
    if (issues.length > 0)
        return issues;
    const ends = placesOf(now);
    for (const line of add) {
        const through = pierced(line, now, ends);
        if (through !== undefined)
            issues.push(`"${line.id}" goes in at the mouth of "${through}" and out through its bottom; what stands in a vessel is {"is":"ware","ware":"rod","on":"${through}-liquid"} (its "fill" and "liquid" coat the lower part in a colour)`);
    }
    if (action.spread && !now.some(({ is }) => is === 'block'))
        issues.push('spread needs at least one block with free hands');
    issues.push(...clashes(grown(before, action), new Set([...add.map(({ id }) => id), ...change.filter(({ x, y, text, note }) => [x, y, text, note].some((one) => one !== undefined)).map(({ id }) => id)])));
    return issues;
}
/** 字和小画压在一起，或者伸到画布外面。只看这一步加的和动过的。 */
function clashes(parts, fresh) {
    const [places, issues] = [placesOf(parts), []];
    const tags = tagsOf(parts, places);
    const seen = parts.flatMap((part) => {
        const at = tags.get(part.id) ?? places.get(part.id);
        return at && part.is !== 'line' && part.is !== 'shape' && part.is !== 'solid' && part.is !== 'ware' && part.is !== 'pipe' && part.port === undefined && part.id !== `${part.of}-name` ? [{ id: part.id, is: part.is, isNew: fresh.has(part.id) || (part.of !== undefined && fresh.has(part.of)), rect: rectOf(part, at) }] : [];
    });
    for (const [i, a] of seen.entries()) {
        if (a.isNew && a.is !== 'block' && outside(a.rect) > a.rect.w * a.rect.h * 0.04)
            issues.push(`"${a.id}" sticks out of the picture; keep it inside 100 × 70 (it needs about ${Math.ceil(a.rect.w)} × ${Math.ceil(a.rect.h)})`);
        for (const b of seen.slice(i + 1)) {
            if ((!a.isNew && !b.isNew) || (a.is === b.is && (a.is === 'block' || a.is === 'dot')))
                continue;
            if (cross(a.rect, b.rect) > Math.min(a.rect.w * a.rect.h, b.rect.w * b.rect.h) * 0.12)
                issues.push(`"${a.id}" and "${b.id}" overlap; move one of them`);
        }
    }
    return issues.slice(0, 4);
}
//# sourceMappingURL=scene-check.js.map