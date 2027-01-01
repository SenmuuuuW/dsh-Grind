import { reading } from './math-reading.js';
import { field, mathText, numberStr } from './math-expression.js';
import { factsFor, mathState, validateMath } from './math-state.js';
export const decimal = String.raw `[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`;
export const numRe = new RegExp(decimal, 'g');
export const numbers = (s) => (s.match(numRe) ?? []).map(v => field(Number(v), 'given number'));
export const contextOf = (q) => mathText(q.context).slice(-800);
export const plain = (q) => mathText(q.text.trim()).slice(0, 1300);
export const incomplete = (q, cn, en) => ({ steps: [], why: q.zh ? cn : en });
export const hasGiven = (s) => /[0-9]|具体|给定|题中|题里|上述|原来那|以下|上面这|已知|这(?:一)?[组两条三个道张]|given|specific|these|those|following|previous|original/i.test(s.replace(/2[×*x]2|2[dD]\b|2次/g, ''));
export const exampleOk = (q) => !hasGiven(plain(q)) && (!hasGiven(contextOf(q)) || !!q.previous);
export const pickId = (taken, id) => {
    let out = id;
    for (let i = 2; taken.some(p => p.id === out); i++)
        out = id + i;
    return out;
};
export const display = (id) => /^[a-z]$/i.test(id) ? id : '(' + id + ')';
export function knob(name, value, span = Math.max(3, Math.abs(value) * 1.5)) {
    const step = 10 ** Math.floor(Math.log10(span / 20));
    return { name, value, min: value - span, max: value + span, step, label: name };
}
export function substitute(scene) {
    const vars = new Map(scene.vars?.map(v => [v.name, v.value]));
    return { ...scene, parts: scene.parts.map(p => {
            const part = { ...p };
            for (const [k, v] of Object.entries(p))
                if (typeof v === 'string' && v.startsWith('$') && vars.has(v.slice(1)))
                    part[k] = vars.get(v.slice(1));
            return part;
        }) };
}
export function simulate(before, step) {
    const parts = before.parts.filter(p => !step.drop?.includes(p.id)).map(p => {
        const set = step.set?.find(x => x.id === p.id);
        return set ? { ...p, ...set } : p;
    });
    return { ...before, parts: [...parts, ...(step.add ?? [])], at: step.at ?? before.at, vars: step.vars ?? before.vars,
        focus: step.focus ?? before.focus, guess: undefined };
}
const validate = (q, scene) => {
    const error = validateMath(substitute(scene))[0];
    if (!error)
        return;
    const cn = /undefined|discontin|outside|integral|pole/.test(error) ? '请核对定义域、积分区间和断点。' :
        /Missing parameter/.test(error) ? '还需给出参数的取值。' : /coincide|collinear|zero vector|Parallel/.test(error) ? '点重合、共线或方向退化，请核对条件。' :
            '请核对原题的对象和数值。';
    return { steps: [], why: q.zh ? cn + ' ' + error : error };
};
export const build = (q, base) => {
    const first = { type: 'chalk', id: q.id, domain: 'math', parts: base.parts, title: base.title };
    if (base.example)
        first.example = true;
    if (base.guess)
        first.guess = base.guess;
    if (base.vars?.length)
        first.vars = base.vars;
    if (base.focus?.length)
        first.focus = base.focus;
    if (base.at !== undefined)
        first.at = base.at;
    const invalid = validate(q, first);
    if (invalid)
        return invalid;
    const prefix = base.example ? (q.zh ? '举个例子。' : 'For example, ') : '';
    let scene = first;
    const spoken = (line) => {
        if (scene.guess && scene === first)
            return line;
        const extra = reading(mathState(substitute(scene), q.zh), q.zh);
        return extra.length && extra.length < 115 && extra.length + line.length < 230 ? line + (q.zh ? '' : ' ') + extra : line;
    };
    const out = { steps: [{ say: !base.next?.length || first.at !== undefined ? spoken(prefix + base.say) : prefix + base.say, do: first }] };
    for (const next of base.next ?? []) {
        const step = { type: 'revise', target: q.id, ...next.patch };
        scene = simulate(scene, step);
        const error = validate(q, scene);
        if (error)
            return error;
        out.steps.push({ say: spoken(next.say), do: step });
    }
    return out;
};
export const revise = (q, patch, say, conclude = false) => {
    if (!q.previous || q.previous.domain !== 'math')
        return incomplete(q, '需要先看到上一组条件。', 'Please supply the preceding problem.');
    const step = { type: 'revise', target: q.previous.id, ...patch };
    const next = simulate(q.previous, step);
    const error = validate(q, next);
    if (error)
        return error;
    let caption;
    if (conclude) {
        const state = mathState(substitute(next), q.zh), region = state.marks.at(-1)?.region;
        // Keep the per-band details available for circle questions, not in the narration.
        if (region?.total && region.area !== undefined) {
            const area = numberStr(region.area), net = numberStr(region.net);
            caption = q.zh ? (region.sections.length ? '分成 ' + region.sections.length + ' 段，' : '') + '几何面积约为 ' + area + '，定积分约为 ' + net + '。' :
                'Area ≈ ' + area + ', integral ≈ ' + net + '.';
        }
        else
            caption = factsFor(state, q.zh).facts.at(-1);
    }
    return { steps: [{ say: say + (caption ? ' ' + caption : ''), do: step }] };
};
//# sourceMappingURL=math-lesson.js.map