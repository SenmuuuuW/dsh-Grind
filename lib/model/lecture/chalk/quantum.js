import { pair, units } from './quantum-base.js';
import { equal, normal } from './quantum-text.js';
import { heatCue, thermalLesson } from './quantum-spectrum.js';
import { pathCue, spinCue, spinLesson } from './quantum-states.js';
import { opticsLesson } from './quantum-optics.js';
import { reading, solve, study } from './quantum-solve.js';
import { likelyEdit, preview, resolved, revise, revision } from './quantum-revise.js';
import { dot } from './quantum-program.js';
function blocked(s) {
    return /不(?:要|必|用)画|无需(?:图|绘制)|只要文字|without (?:a )?diagram|no diagrams?|自旋锁|spin[- ]lock|反转分布|受激辐射|化学键|量子密|密码|cryptograph|entangled|纠缠|量子通信|卷积网络|双光子/i.test(s);
}
function topic(s) {
    if (pathCue.test(s))
        return opticsLesson;
    const named = /\bE(?:_?\d+\s*=|\s*=\s*[\[({])/i.test(s) && /(?:\d\s*K(?![a-z])|β\s*ε|kB\s*T|温度|\bT\s*=|temperature)/i.test(s);
    if (named || heatCue.test(s) || /(?:E\s*\/\s*kB|能隙|能级|degenerac|energy.level).{0,100}(?:\d\s*K|kBT|温度|平均能量)/i.test(s))
        return thermalLesson;
    if (spinCue.test(s) || /\|(?:0|1|[+-]|[+-][xyz])(?:⟩|>).*?(?:测|沿|转|measure|rotate)/i.test(s))
        return spinLesson;
}
function candidate(q) {
    const text = normal(q.text), context = normal(q.context);
    if (!text || blocked(text) || text.length > 1200)
        return;
    const make = topic(text), aux = context.length <= 1200 && !blocked(context) ? topic(context) : undefined;
    if (make) {
        if (make === aux && !/\d|ε|π|[+-][xyz]/i.test(text) && /\d|ε|π|[+-][xyz]/i.test(context))
            return { s: context, make, score: 3 };
        return { s: text, make, score: make === spinLesson && /自旋|spin[- ]?(1|half)|Bloch|布洛赫/i.test(text) ? 5 : 4 };
    }
    if (aux && /(?:平均能量|简并|能量|概率|占据|温度|能级|测量|自旋|路径|分束|相位|旋转|上能态|E\s*=|g\s*=|[+-][xyz]|measure|probabilit|energy|phase|rotate)/i.test(text))
        return { s: context.includes(text) ? context : text + ' ' + context, make: aux, score: 2 };
}
function authored(q, b) {
    return { type: 'chalk', domain: 'quantum', id: q.id, title: b.title, focus: [b.target], parts: b.parts,
        ...(b.example ? { example: true } : {}) };
}
function plan(q) {
    try {
        if (blocked(q.text))
            return;
        const modified = revision(q);
        if (modified)
            return modified;
        const item = candidate(q);
        if (!item)
            return likelyEdit(q) ? { steps: [], why: q.zh ? '请给出要改的能级或元件和新值。' : 'Specify a component and a replacement value.' } : undefined;
        const b = item.make(item.s, q.zh);
        if (b.example && likelyEdit(q))
            return { steps: [], why: q.zh ? '不能另换例子。请写清要改的对象。' : 'Identify a part in this existing setup.' };
        const s = authored(q, b);
        const t = solve(s), z = pair(q.zh);
        const result = { steps: [{ say: (b.example ? z('举个例子。', 'For example, ') : '') + b.intro, do: s }] };
        if (t.kind === 'thermal') {
            if (b.guess)
                s.guess = z(`把 ${t.selected.id} 的等能态合起来，概率占百分之几？`, `What percentage falls in the whole ${t.selected.id} level?`);
            if (b.example && t.selected.g > 1) {
                result.steps.push({ say: z('温度和能量不变，只把这一层改成一个态。注意其他层的比例也会改变。', 'Keep temperature and energies fixed and reduce this level to one state. Watch other shares change too.'),
                    do: { type: 'revise', target: s.id, set: [{ id: t.selected.id, g: 1 }], focus: [t.selected.id], compare: true } });
            }
            return result;
        }
        s.at = t.stageEnd;
        const r = reading(t);
        if (b.guess && r.p !== null)
            s.guess = t.type === 'path' ? z('单光子从 A 口出来的概率是百分之几？', 'What percentage reaches port A?') :
                z(`到达末端的粒子中，${r.label} 的结果占百分之几？`, `Of particles reaching the final detector, what percentage gives ${r.label}?`);
        if (t.trials) {
            result.steps.push({ say: z('只做一次。记录的是一个结果，不能把这个结果当作概率。', 'Take one trial. Its result is one observation, not a probability.'),
                do: { type: 'revise', target: s.id, at: t.stageEnd + 1, focus: [t.trials.id] } });
            if (t.count > 1)
                result.steps.push({ say: z(`每次都重新制备。把这 ${t.count} 次模拟的计数和理论概率分开看。`, `Prepare anew each time. Compare the ${t.count} simulated trials with the theoretical probability.`),
                    do: { type: 'revise', target: s.id, at: t.end, focus: [t.trials.id] } });
        }
        return result;
    }
    catch (e) {
        return { steps: [], why: problem(e, q.zh) };
    }
}
const problem = (e, zh) => e instanceof Error ? e.message : zh ? '请核对单位和条件。' : 'Check the units and inputs.';
/** Partial constructions are allowed. Only compare matching, explicitly identifiable components. */
export function conflict(q, actual) {
    if (actual.domain !== 'quantum' || blocked(q.text))
        return;
    try {
        const edit = revise(q);
        const item = !edit ? candidate(q) : undefined;
        const lesson = item?.make(item.s, q.zh);
        if (!edit && (!lesson || lesson.example))
            return;
        const expected = edit && q.previous ? resolved(preview(q.previous, edit)) : authored(q, lesson);
        const a = solve(expected), b = solve(actual);
        const mismatch = (name) => q.zh ? `${name} 与题设不一致。` : `${name} differs from the question.`;
        if (a.kind === 'thermal' && b.kind === 'thermal') {
            if ((a.unit === 'ε') !== (b.unit === 'ε'))
                return;
            if (!equal(a.to, b.to))
                return mismatch('T');
            for (const l of a.levels) {
                const other = b.levels.find(k => k.id === l.id);
                if (!other)
                    continue;
                if (l.g !== other.g && (edit || /简并|\bg|degenerac/i.test(q.text)))
                    return mismatch(l.id + ' · g');
                if (!lesson?.relative && !equal(l.energy * units.get(a.unit), other.energy * units.get(b.unit)))
                    return mismatch(l.id);
            }
        }
        if (a.kind === 'sequence' && b.kind === 'sequence' && a.type === b.type) {
            if (a.type === 'spin' && a.root.some((n, i) => Math.abs(n - b.root[i]) > 1e-10) && a.initial.id === b.initial.id)
                return mismatch(q.zh ? '初态' : 'Initial state');
            if (a.type === 'path' && a.initial.port !== b.initial.port && /(?:输入|从|input|port)\s*[AB]/i.test(q.text))
                return mismatch('A / B');
            const matched = a.ops.filter(p => b.ops.some(o => o.p.id === p.p.id));
            let index = -1;
            for (const x of matched) {
                const i = b.ops.findIndex(o => o.p.id === x.p.id), y = b.ops[i];
                if (i < index)
                    return mismatch(q.zh ? '元件顺序' : 'Operation order');
                index = i;
                if (x.p.kind !== y.p.kind)
                    return mismatch(x.p.id);
                if (x.p.kind === 'measure' && (dot(x.axis, y.axis) < .9999999999 || x.keep !== y.keep))
                    return mismatch(x.p.id);
                if (x.p.kind === 'dephase' && (!equal(x.visibility, y.visibility) || Math.abs(dot(x.axis, y.axis)) < .9999999999))
                    return mismatch(x.p.id);
                if (x.p.kind === 'evolve' && (!equal(Number(x.p.time), Number(y.p.time)) || !equal(x.angle, y.angle) || dot(x.axis, y.axis) < .9999999999))
                    return mismatch(x.p.id);
                if (x.p.kind === 'splitter' && (!equal(Number(x.p.reflectance), Number(y.p.reflectance)) ||
                    /反向分束|逆分束|inverse splitter/i.test(q.text) && !!x.p.inverse !== !!y.p.inverse))
                    return mismatch(x.p.id);
                if (x.p.kind === 'rotate' || x.p.kind === 'phase') {
                    const aligned = dot(x.axis, y.axis);
                    const delta = x.angle - (aligned < 0 ? -y.angle : y.angle);
                    if (Math.abs(aligned) < .9999999999 || Math.abs(delta - 360 * Math.round(delta / 360)) > 1e-8)
                        return mismatch(x.p.id);
                }
            }
            if (a.count && b.count && a.count !== b.count)
                return mismatch(q.zh ? '试验次数' : 'Trials');
        }
    }
    catch {
        // Missing information is not evidence of a contradiction.
    }
    return;
}
export const engine = {
    domain: 'quantum', conflict, plan, study,
    score: q => blocked(q.text) ? 0 : likelyEdit(q) ? 5 : candidate(q)?.score ?? 0,
    check(scene) { try {
        solve(scene);
        return [];
    }
    catch (e) {
        return [problem(e, true)];
    } },
    guide: 'quantum 热统：bath{temperature:K,unit:"meV"|"eV"|"J"|"K"(E/kB)|"ε"(kBT/ε),from?} 与多个 level{energy,g:正整数}。或按顺序组合二态：spin{axis:"z"或[1,0,0]}→rotate{axis,angle:度}、evolve{axis,freq:Hz,time:秒}；光路 path{port:"A"}→splitter{reflectance:0..1}、phase{arm:"B",angle:度}。二者均可接 measure{axis:自旋必填,keep?:"both"|"plus"|"minus"}、dephase{axis:自旋必填,visibility:0..1}，末端测量后可加 trials{count,seed}。调序用 order{ids:仅所有变换及测量的id}。例 parts:[{id:"T",kind:"bath",unit:"meV",temperature:200},{id:"a",kind:"level",energy:0,g:1},{id:"b",kind:"level",energy:50,g:3}]。',
};
//# sourceMappingURL=quantum.js.map