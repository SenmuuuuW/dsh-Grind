import { instantaneous, mag, metric, minus, pair, same, root2, phasor } from './phasor-complex.js';
import { setup, source } from './phasor-net.js';
import { branchAt, diagnosis, solve } from './phasor-solve.js';
import { amplitudeText, explanation, phaseSentence, powerText, predictionValue, ratioName, study, transfer } from './phasor-report.js';
import { assign, askedNode, choose, noPicture } from './phasor-assign.js';
import { continuing, preview, resolved, revision } from './phasor-revise.js';
import { balance } from './phasor-trace.js';
function answer(scene, zh, text = '') {
    const { net: n, state: r, degrees, time } = solve(scene), z = pair(zh);
    if ('problem' in r)
        return diagnosis(n, r, zh);
    const e = n.target, x = branchAt(n, r, e);
    const terminal = askedNode(text);
    const node = terminal && r.node.get(terminal);
    if (node)
        return `U(${terminal}) = ${n.clock.start !== undefined ? metric(instantaneous(node, degrees), 'V') : phasor(node, 'V')} · ${n.reference} = 0 V`;
    if (n.clock.start !== undefined) {
        const u = instantaneous(x.v, degrees), i = instantaneous(x.i, degrees);
        return `t = ${metric(time, 's')} · u = ${metric(u, 'V')} · i = ${metric(i, 'A')}` +
            (n.mode === 'power' ? ' · p = ' + metric(u * i, 'W') : '');
    }
    const rel = transfer(n, r, e, zh);
    if (rel && /低通|高通|low.pass|high.pass|滤波器|filter/i.test(text))
        return `${rel} · ${z('截止频率', 'Cutoff')} ${metric(n.cutoff, 'Hz', 6)}` +
            (r.test ? '' : ` · U = ${metric(mag(x.v), 'V')} ${z('有效值', 'RMS')}`);
    if (n.resonance && /谐振频率|谐振点|f_?0\b|resonant frequency/i.test(text))
        return `f₀ = ${metric(n.resonance.hz, 'Hz', 7)}`;
    if (!r.test && /(?:求|多大|多少|计算|find|what).{0,12}(?:峰值|最大值|peak)|(?:峰值|peak).{0,12}(?:多大|多少|是什么)/i.test(text))
        return `${e === n.source ? z('负载端', 'Load') : e.id} · ${z('峰值', 'Peak')} · U = ${metric(mag(x.v) * root2, 'V')} · I = ${metric(mag(x.i) * root2, 'A')}`;
    if (n.mode === 'power')
        return powerText(x);
    if (e.kind === 'port')
        return (ratioName(n, r, zh) ?? '') + z('。', '.') + ' ' + phaseSentence(x, zh);
    const name = e === n.source ? z('负载端', 'Load') : e.id;
    return name + ' · ' + amplitudeText(x.v, x.i) + z('。', '.') + ' ' + phaseSentence(x, zh);
}
function draft(build, q) {
    const s = build.scene, z = pair(q.zh), { net: n, state: r } = solve(s);
    const drive = n.source;
    const prefix = s.example ? z('举个例子。', 'For example, ') : '';
    const shown = n.clock.omega === undefined ? `f = ${metric(n.hz, 'Hz')}` : `ω = ${metric(Number(n.clock.omega), 'rad/s')}`;
    const convention = drive.kind === 'port' && build.filter ? z('用 1 V 测试源求电压比。', 'Measure the gain using a 1 V test source. ') :
        drive.kind === 'port' ? z('测试源只用来求阻抗。', 'Use a test source only to find impedance. ') :
            drive.sine || drive.peak ? z('先把电源换成余弦参考的有效值相量。', 'First convert the source to an RMS phasor referred to cosine. ') :
                z('电源按余弦参考、有效值计。', 'Use RMS amplitudes and a cosine reference. ');
    const scope = build.filter && build.implicit && n.clock.from === undefined ? z('从截止频率看起。', 'Start at the cutoff. ') :
        build.implicit && !s.example && n.clock.from === undefined ? z('按给出的 LC 求谐振点。', 'Use the LC values to find resonance. ') : '';
    const output = build.filter ? z(`按输出端空载计算，取 ${n.target.id} 两端的电压。`, `Use the open-circuit voltage across ${n.target.id} as the output. `) : '';
    const intro = prefix + scope + output + convention + shown + z('。', '.') + (build.reactance ?
        z('电抗按这次频率换算成理想 L、C。', ' Convert the specified reactances to ideal L and C at this frequency.') : '');
    const steps = [{ do: s, say: intro }];
    if ('problem' in r) {
        steps[0].say += diagnosis(n, r, q.zh);
        return steps;
    }
    if (n.target === drive && predictionValue(n, r) !== undefined &&
        (/超前|滞后|猜|相角|lead|lag|predict/i.test(q.text) || s.example && n.edges.length > 2))
        s.guess = z('负载电流相对电压的相角是多少？超前取正，滞后取负。', 'What is the load current phase relative to voltage? Positive leads, negative lags.');
    const focus = (id, say) => steps.push({ say, do: { type: 'revise', target: s.id, focus: [id] } });
    const sum = balance(n, r, n.target);
    if (sum.terms.length > 1 && n.target === drive) {
        const p = sum.terms.find(t => t.e.kind === 'inductor' || t.e.kind === 'capacitor');
        if (p)
            focus(p.e.id, explanation(n, r, p.e, q.zh));
        focus(drive.id, explanation(n, r, drive, q.zh));
    }
    focus(n.target.id, answer(s, q.zh, q.text));
    return steps;
}
const reason = (e) => e instanceof Error ? e.message : '请检查交流参数和接线 / check AC conditions';
function plan(q) {
    if (noPicture.test(q.text))
        return;
    try {
        const edit = revision(q);
        if (edit && q.previous) {
            const next = resolved(preview(q.previous, edit));
            const n = setup(next), z = pair(q.zh);
            return { steps: [{ do: edit, say: z('沿用原电路，', 'Keep the original setup. ') +
                            `f = ${metric(n.hz, 'Hz')}${z('。', '. ')}${answer(next, q.zh, q.text)}` }] };
        }
        const match = choose(q);
        if (!match)
            return;
        return { steps: draft(assign(match.text, q), q) };
    }
    catch (e) {
        return { steps: [], why: reason(e) };
    }
}
function expected(q) {
    const edit = revision(q);
    if (edit && q.previous)
        return resolved(preview(q.previous, edit));
    const item = choose(q);
    if (!item)
        return;
    const { scene } = assign(item.text, q);
    if (!scene.example)
        return scene;
}
const common = (e, f) => Number(e.a === f.a || e.a === f.b) + Number(e.b === f.a || e.b === f.b);
/** Match labelled components and incidence, allowing the teacher to rename intermediate nodes or build in stages. */
export function conflict(q, actual) {
    if (actual.domain !== 'phasor' || noPicture.test(q.text))
        return;
    const problem = (key) => q.zh ? `${key} 与原题不符。` : `${key} differs from the original question.`;
    try {
        const original = expected(q);
        if (!original)
            return;
        const a = setup(original), b = setup(actual);
        if (!same(a.hz, b.hz, 1e-8))
            return problem('f');
        const paired = [];
        for (const e of a.edges) {
            let other = b.edges.find(p => p.id.toLowerCase() === e.id.toLowerCase());
            if (!other) {
                const candidates = b.edges.filter(p => p.kind === e.kind);
                if (candidates.length === 1 && a.edges.filter(p => p.kind === e.kind).length === 1)
                    other = candidates[0];
            }
            if (!other || e.kind === 'port')
                continue;
            if (e.kind !== other.kind)
                return problem(e.id);
            if (source(e)) {
                const absolute = /∠|相角|初相|phase|(?:sin|cos)\s*\(/i.test(q.text) || a.sources.length > 1;
                const error = absolute ? mag(minus(e.amplitude, other.amplitude)) : Math.abs(mag(e.amplitude) - mag(other.amplitude));
                if (error > Math.max(mag(e.amplitude), mag(other.amplitude)) * 1e-8)
                    return problem(e.id);
            }
            else if (!same(e.value, other.value, 1e-8) || e.closed !== other.closed)
                return problem(e.id);
            paired.push([e, other]);
        }
        if (a.edges.length !== b.edges.length)
            return;
        if (a.shape !== 'network' && b.shape !== 'network' && a.shape !== b.shape)
            return problem(q.zh ? '串并联接法' : 'series/parallel wiring');
        if (a.shape === 'series' && b.shape === 'series' && !/\([^()]+[,，][^()]+\)|改接|端点|terminal/i.test(q.text))
            return;
        for (let i = 0; i < paired.length; i++) {
            const [u, v] = paired[i];
            for (const [p, o] of paired.slice(0, i)) {
                if (common(u, p) !== common(v, o))
                    return problem(`${u.id} / ${p.id}`);
            }
        }
    }
    catch { /* An incomplete setup does not prove a contradiction. */ }
    return;
}
export const engine = {
    domain: 'phasor', conflict,
    guide: 'phasor 同频正弦稳态。frequency{hz 或 omega:rad/s,mode?:"wave"|"sum"|"sweep"|"power",start?:秒,source?:源id}，端点同名即相连。支路 {id,kind,a,b,value}，resistor Ω、inductor H、capacitor F、source V(a−b)、current A(a→b)；源默认余弦有效值，可给 phase:度、amplitude:"peak"、wave:"sin"。无源测阻抗用 port{a,b}。focus 给要观察的支路。例 parts:[{id:"f",kind:"frequency",hz:50},{id:"V",kind:"source",a:"A",b:"0",value:10},{id:"R",kind:"resistor",a:"A",b:"B",value:30},{id:"L",kind:"inductor",a:"B",b:"0",value:0.1}]。',
    score: q => continuing(q) ? 5 : choose(q)?.score ?? 0,
    plan, study,
    check(scene) {
        try {
            const { net, state } = solve(scene);
            if ('problem' in state && state.problem === 'indeterminate')
                return [diagnosis(net, state, true)];
            return [];
        }
        catch (e) {
            return [reason(e)];
        }
    },
};
//# sourceMappingURL=phasor.js.map