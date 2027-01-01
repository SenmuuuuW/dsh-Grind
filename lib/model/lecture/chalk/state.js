/** Declarative construction and replay. A patch either produces a complete new drawing or has no effect. */
import { readable } from './readable.js';
import { fieldPattern, idPattern } from './names.js';
import { timed } from './moment.js';
import { engineOf } from './registry.js';
const bad = (...issues) => ({ ok: false, issues });
const unique = (keys) => new Set(keys).size === keys.length;
const scalar = (v) => (typeof v === 'string' && v.length <= 256) || typeof v === 'boolean' || Number.isFinite(v);
const valid = (v) => v === undefined || scalar(v) ||
    Array.isArray(v) && v.length <= 128 && v.every(a => typeof a === typeof v[0] && (typeof a === 'string' ? a.length <= 96 : Number.isFinite(a)));
/** 数和算式混着写的一串，全当算式。别的画法不认，照旧退回。 */
const mixed = (v) => Array.isArray(v) && v.some(a => typeof a !== typeof v[0]) && v.every(a => typeof a === 'string' || Number.isFinite(a));
function evened(p) {
    return Object.values(p).some(mixed) ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, mixed(v) ? v.map(String) : v])) : p;
}
function fields(p) {
    const names = Object.keys(p);
    return names.length <= 32 && names.every(k => fieldPattern.test(k) && valid(p[k])) && idPattern.test(p.id);
}
function checkVars(vars) {
    if (vars.length > 16 || !unique(vars.map(k => k.name)))
        return ['Give each of up to 16 parameters a different name'];
    return vars.flatMap(({ name, min, max, value, step }) => idPattern.test(name) && [min, max, value, step, max - min].every(Number.isFinite) &&
        min < max && value >= min && value <= max && step > 0 ? [] : [name + ' needs finite min < max, a positive step and the actual value inside this range']);
}
export const binding = (field) => typeof field === 'string' && field.startsWith('$') && idPattern.test(field.slice(1)) ? field.slice(1) : undefined;
/** Only a complete $name in a property binds. Expressions are the responsibility of the relevant calculator. */
function resolve(scene) {
    const values = new Map(scene.vars?.map(k => [k.name, k.value]));
    const parts = scene.parts.map(p => {
        const out = { ...p };
        for (const field of Object.keys(p)) {
            if (field === 'id' || field === 'kind')
                continue;
            const name = binding(p[field]);
            if (!name)
                continue;
            const v = values.get(name);
            if (v === undefined)
                throw new Error(p.id + '.' + field + ' references unknown parameter $' + name);
            out[field] = v;
        }
        return engineOf(scene.domain)?.fill?.(out) ?? out;
    });
    return { ...scene, parts };
}
function goodAnswer(p) {
    return Number.isFinite(p.value) && (!p.choices || (Number.isInteger(p.value) && p.value >= 0 && p.value < p.choices.length));
}
export function inspect(given, zh = true) {
    const scene = given.domain === 'kit' && given.parts.some(p => Object.values(p).some(mixed)) ? { ...given, parts: given.parts.map(evened) } : given;
    try {
        const engine = engineOf(scene.domain);
        if (!engine)
            return bad('Unsupported chalk domain');
        if (!scene.parts.length || scene.parts.length > 80 || scene.parts.some(p => !fields(p) || !p.kind || !idPattern.test(p.kind)))
            return bad('Use 1 to 80 objects with short ids and kinds, finite numbers and flat fields');
        const names = new Set(scene.parts.map(p => p.id));
        if (names.size !== scene.parts.length)
            return bad('Duplicate object id. Use revise.set to change an existing object.');
        const missing = scene.focus?.filter(id => !names.has(id) && engine.holds?.(scene, id) !== true);
        if (missing?.length) {
            const has = engine.holds?.(scene, missing[0]);
            return bad('No such focus on this drawing: ' + missing.join(', ') + (typeof has === 'string' ? '. ' + has : ''));
        }
        const invalid = checkVars(scene.vars ?? []);
        if (invalid.length)
            return bad(...invalid);
        const resolved = resolve(scene);
        const issues = engine.check(resolved);
        if (issues.length)
            return bad(...issues.slice(0, 8));
        const study = engine.study(resolved, zh);
        if (scene.track && (!study.prediction || study.prediction.choices))
            return bad(zh ? '这里没有可跟踪的数值读数。' : 'Focus on a numerical result before tracking a parameter.');
        if (scene.track === true && !study.end)
            return bad(zh ? '这张图没有可播放的步骤。' : 'There are no timed steps to follow.');
        if (typeof scene.track === 'string') {
            if (!scene.vars?.some(k => k.name === scene.track))
                return bad('track needs a named parameter in vars.');
            if (!scene.parts.some(p => Object.values(p).includes('$' + scene.track) ||
                p.kind === 'curve' && typeof p.fn === 'string' && p.fn.match(/[A-Za-z_]+/g)?.includes(String(scene.track)) ||
                scene.domain === 'kit' && Object.values(p).some(v => typeof v === 'string' && new Set(v.match(/[\p{L}_][\p{L}\p{N}_]*/gu)).has(String(scene.track)))))
                return bad(zh ? '要跟踪的参数还没接到图里的对象。' : 'Bind the tracked parameter to a part.');
        }
        const last = study.end ?? 0;
        if (!Number.isInteger(last) || last < 0 || last > 10000 || scene.at !== undefined && (!timed(scene) && !Number.isInteger(scene.at) || scene.at < 0 || scene.at > last))
            return bad('Choose a step between 0 and ' + last + ' for this drawing');
        if (scene.guess && (!study.prediction || !goodAnswer(study.prediction)))
            return bad('This drawing has no unambiguous prediction here. Choose a quantity that can be computed, or leave out guess.');
        return { ok: true, scene, resolved, study };
    }
    catch (error) {
        return bad(error instanceof Error ? error.message.slice(0, 220) : 'Could not calculate that drawing');
    }
}
function patchErrors(scene, { add = [], drop = [], set = [] }) {
    const ids = new Set(scene.parts.map(p => p.id));
    const names = [...drop, ...set.map(p => p.id)];
    if (!unique(names) || !unique(add.map(p => p.id)))
        return ['Change each object once per step'];
    const missing = names.filter(k => !ids.has(k));
    if (missing.length)
        return ['Unknown objects in this drawing: ' + missing.join(', ')];
    const exists = add.filter(p => ids.has(p.id) && !drop.includes(p.id));
    if (exists.length)
        return ['These objects already exist. Use set for ' + exists.map(p => p.id).join(', ')];
    if (set.some(p => !fields(p) || p.kind !== undefined))
        return ['set edits named fields. Use drop and add to replace an object kind.'];
    return [];
}
/** Replacing a connected object may require editing several references in the same transaction. Never delete other objects implicitly. */
function transact(scene, given, zh) {
    const patch = scene.domain === 'kit' ? { ...given, ...given.add && { add: given.add.map(evened) }, ...given.set && { set: given.set.map(evened) } } : given;
    const { set = [], add = [], drop = [], vars = scene.vars, at = scene.at } = patch;
    const issues = patchErrors(scene, patch);
    if (issues.length)
        return bad(...issues);
    const byId = new Map(set.map(p => [p.id, p]));
    const parts = [];
    for (const part of scene.parts) {
        if (drop.includes(part.id))
            continue;
        const fields = byId.get(part.id);
        parts.push(fields ? { ...part, ...fields } : part);
    }
    parts.push(...add);
    // Never let the previous explanation dim the very edge the tutor just changed.
    // A requested focus (including []) always wins, as does a running traversal.
    let focus = patch.focus ?? scene.focus?.filter(k => !drop.includes(k));
    if (scene.domain === 'graph' && patch.focus === undefined && scene.focus?.length &&
        !parts.some(p => p.kind === 'walk' && p.algorithm && p.algorithm !== 'none')) {
        const edited = parts.filter(p => {
            if (p.kind !== 'edge')
                return false;
            if (add.includes(p))
                return true;
            const old = byId.has(p.id) && scene.parts.find(v => v.id === p.id);
            return old && ['from', 'to', 'weight', 'directed'].some(k => old[k] !== p[k]);
        });
        if (edited.length)
            focus = edited.map(p => p.id);
    }
    // A free-form title may quote the old values, part names or topology. Do
    // not keep it on an edited drawing unless the author explicitly renews it.
    const changed = !!(add.length || drop.length || set.some(p => {
        const old = scene.parts.find(o => o.id === p.id);
        return Object.keys(p).some(k => p[k] !== old?.[k]);
    }) || patch.vars && (vars?.length !== scene.vars?.length || vars?.some(v => scene.vars?.find(o => o.name === v.name)?.value !== v.value)));
    const title = patch.title ?? (changed ? undefined : scene.title);
    const next = { ...scene, parts, vars, at, focus, title };
    delete next.guess;
    if (patch.track === false)
        delete next.track;
    else if (patch.track)
        next.track = patch.track;
    return inspect(next, zh);
}
/** Moving a bound handle — whether via the tutor or the student — updates every dependent object.
 * Supply an explicit vars list with set to detach or rebind an object intentionally. */
export function revise(scene, patch, zh = true) {
    if (!scene.vars?.length || !patch.set?.length || patch.vars)
        return transact(scene, patch, zh);
    const issues = patchErrors(scene, patch);
    if (issues.length)
        return bad(...issues);
    const assigned = new Map();
    const changes = [];
    for (const p of patch.set) {
        const initial = scene.parts.find(o => o.id === p.id);
        const row = { ...p };
        for (const [key, v] of Object.entries(p)) {
            const name = binding(initial?.[key]);
            if (!name || typeof v !== 'number')
                continue;
            if (assigned.has(name) && v !== assigned.get(name))
                return bad(zh ? '同一个参数不能同时取两个值。' : 'One parameter cannot have two values.');
            assigned.set(name, v);
            delete row[key];
        }
        if (Object.keys(row).length > 1)
            changes.push(row);
    }
    const vars = scene.vars.map(k => assigned.has(k.name) ? { ...k, value: assigned.get(k.name) } : k);
    return transact(scene, { ...patch, set: changes, vars }, zh);
}
export const manual = revise;
export function facts(scene, zh = true) {
    const s = inspect(scene, zh);
    return (s.ok ? s.study.facts : s.issues).join(zh ? '，' : ', ').slice(0, 700);
}
export function predictionOf(scene, zh = true) {
    const result = inspect(scene, zh);
    return result.ok ? result.study.prediction : undefined;
}
export function validPrediction(scene, guess) {
    const p = predictionOf(scene);
    return !!p && guess.length === 1 && goodAnswer({ ...p, value: guess[0] });
}
export function judgeChalk(scene, guess, zh) {
    const p = predictionOf(scene, zh);
    const given = guess[0];
    if (!p || given === undefined || !Number.isFinite(given))
        return { close: false, text: '' };
    const fmt = (v) => p.choices?.[v] ?? [String(readable(v)), p.unit].filter(Boolean).join(' ');
    const right = fmt(p.value), mine = fmt(given);
    const close = p.choices ? given === p.value : mine === right || Math.abs(given - p.value) <= Math.abs(p.value) * 1e-8;
    const question = /[?？]$/.test(p.label);
    const label = question ? (zh ? '计算结果' : 'Result') : p.label;
    const intro = right === mine ? '' : zh ? '你标了 ' + mine + '。' : 'You marked ' + mine + '. ';
    const reason = p.reason ? (zh ? '' : ' ') + p.reason : '';
    return { text: intro + label + (zh ? '是 ' : ' is ') + right + (zh ? '。' : '.') + reason, close };
}
//# sourceMappingURL=state.js.map