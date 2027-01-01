import { facts } from './state.js';
/** No future steps. Include topology, variable names and reported units so a follow-up can reuse the exact construction. */
export function summary(scene) {
    const focus = scene.focus?.length ? ' focus=' + scene.focus.join(',') : '';
    const at = scene.at === undefined ? '' : ' at=' + scene.at;
    const params = scene.vars?.map(k => k.name + '=' + k.value + (k.unit ?? '')).join(', ');
    const list = scene.parts.map(part => {
        const { id, kind, ...fields } = part;
        const items = Object.entries(fields).map(([k, v]) => k + '=' + JSON.stringify(v));
        return id + ' ' + kind + (items.length ? ' ' + items.join(' ') : '');
    });
    // Keep every id for future edits, even for unusually large input tables.
    const text = list.join(' | ');
    const objects = text.length > 2400 ? scene.parts.map(p => p.id + ' ' + p.kind).join(', ') + ' (full values omitted)' : text;
    return [scene.domain + (scene.example ? ' example' : '') + at + focus + (scene.track ? ' track=' + scene.track : ''), params, objects, facts(scene, false)].filter(Boolean).join(' / ');
}
//# sourceMappingURL=describe.js.map