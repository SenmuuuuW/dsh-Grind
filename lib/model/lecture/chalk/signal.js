import { gate, flopRe, pwmRe, pulseRe, pulseBuild, flopBuild, logicBuild, outputExpr, pwmBuild } from './signal-digital.js';
import { convRe, loopRe, sampleRe, loop, samplingBuild, sequence } from './signal-control.js';
import { spiRe, uartRe, modRe, spiBuild, uartBuild, modulation } from './signal-frame.js';
import { examplePrefix, normal, pair } from './signal-language.js';
import { likelyEdit, preview, resolved, revise, revised } from './signal-revise.js';
import { products, solve } from './signal-solve.js';
import { study } from './signal-read.js';
import { args, gates, indexAt, sampling, sources } from './signal-network.js';
import { describeColumn, explainSample, focusProduct, queryIndex, sequenceTopic } from './signal-samples.js';
export { frameForSample } from './signal-network.js';
export { focusProduct } from './signal-samples.js';
function topic(s) {
    if (spiRe.test(s))
        return spiBuild;
    if (uartRe.test(s))
        return uartBuild;
    if (modRe.test(s))
        return modulation;
    if (pulseRe.test(s) && !/高斯|激光|光学|机械|电磁|laser|gaussian/i.test(s))
        return pulseBuild;
    if (flopRe.test(s) || /^(?:触发器时序|数字时序|时序逻辑(?:电路)?|sequential logic)$/i.test(s) || /\bD\s*[:=].{0,80}(?:CLK|CP)\s*[:=]/i.test(s))
        return flopBuild;
    if (pwmRe.test(s) && !/电机|H桥|变频器|motor|Buck|Boost|斩波|开关电源/i.test(s))
        return pwmBuild;
    if ((gate(s) || /^(?:(?:数字电路|数电)(?:里?的)?)?(?:逻辑门|逻辑门电路|logic gates?)$/i.test(s)) && !/晶体管|上下拉|CMOS|MOS管|电路原理图|transistor/i.test(s))
        return logicBuild;
    if (outputExpr.test(s) && (/[&⊕∧∨]|!(?=[(a-z])/i.test(s) || /(?:逻辑(?:式|表达式)|时序图|boolean expression)/i.test(s)))
        return logicBuild;
    if ((convRe.test(s) || /卷积|convolution/i.test(s) && (/[[{][\d.,\s+-]+[\]}]/.test(s) || sequenceTopic.test(s))) &&
        !/图像|CNN|像素|矩阵|神经网络|连续时间|卷积积分|卷积定理|傅里叶|probability|image|kernel size/i.test(s))
        return sequence;
    if (loopRe.test(s) && !/生物|调节激素|内分泌|代谢|biolog|hormone|运放|放大器|电路|晶体管|op[- ]?amp|amplifier/i.test(s))
        return loop;
    if (sampleRe.test(s))
        return samplingBuild;
    return;
}
function candidate(q) {
    const s = normal(q.text), context = normal(q.context);
    if (!s || /不(?:要|用)画|无需(?:画|图)|只要文字|文字就好|no diagrams?|without (?:a )?(?:plot|diagram)/i.test(s))
        return;
    const make = topic(s), background = topic(context);
    if (!make && background === sequence && !/FIR|IIR|滤波|差分方程|filter/i.test(context) &&
        sequenceTopic.test(s) && /\bx\s*[\[(]\s*[nk]\s*[\])]/i.test(s) && /\bh\s*[\[(]\s*[nk]\s*[\])]/i.test(s))
        return { s, make: sequence, score: 3 };
    if ((background === sequence || make === sequence) && queryIndex.test(s) && !sequenceTopic.test(s) && !/[[{][+\-\d.,\s]*,[+\-\d.,\s]*[\]}]/.test(s) &&
        !q.previous && !context.includes(s) && /(?:[xh]\s*[\[(]|序列)/i.test(context))
        return { s: context + ';' + s, make: sequence, score: 3 };
    if (make) {
        if (!/\d/.test(s) && background === make && /\d/.test(context))
            return { s: context, make, score: 3 };
        return { s, make, score: 4 };
    }
    if (background && /(?:时序|采样|信号|输出|取值|输入|阶跃|占空|边沿|比特|时钟|CLK|D\s*=|(?:x|h)\s*(?:\[\w\])?\s*=|timing|output|inputs?|clock|bits?)/i.test(s))
        return { s: context.includes(s) ? context : s + ' ' + context, make: background, score: 2 };
    return;
}
function problem(e) {
    return e instanceof Error ? e.message : '请检查元件和时序 / check the signal graph';
}
function interpret(s, make, zh) {
    if (make === sequence && !/FIR|IIR|滤波|差分方程|filter/i.test(s))
        return make(s, zh);
    const at = make === pulseBuild ? undefined : s.match(/(?:\bat\s*)?\bn\s*=\s*(\d+)(?![.\d])/i);
    const b = make(at ? s.replace(at[0], '') : s, zh);
    if (at) {
        if (b.example)
            throw new Error(zh ? '指定时刻还需要输入条件。' : 'Give the inputs for the requested tick.');
        b.at = Number(at[1]);
        b.then = undefined;
    }
    return b;
}
function buildProposal(q, b) {
    const z = pair(q.zh);
    const scene = {
        id: q.id, type: 'chalk', domain: 'signal', title: b.title, parts: b.parts, focus: [b.target], at: b.at,
        ...(b.example ? { example: true } : {}),
    };
    const run = solve(scene);
    const p = run.byId.get(b.target);
    if (p.kind === 'conv' && b.guess) {
        const n = indexAt(run);
        scene.guess = z('你估计 ' + p.id + '[' + n + '] 是多少？', 'What do you expect for ' + p.id + '[' + n + ']?');
    }
    else if (b.guess && run.atWire(b.target) !== null && !sources.includes(p.kind))
        scene.guess = z(`停在 n = ${run.at}，${b.target} 是 0 还是 1？`, `At n = ${run.at}, is ${b.target} 0 or 1?`);
    const out = { steps: [{ say: examplePrefix(q.zh, b.example) + b.intro, do: scene }] };
    if (p.kind === 'conv') {
        scene.focus = [p.id, ...args(p)];
        const pairs = products(run, p, run.at).filter(a => a.term !== 0);
        const matches = pairs.filter(a => b.proposed !== undefined && same(a.term, b.proposed));
        const spot = b.guess && pairs.length > 1 ? (matches.length === 1 ? matches[0] : pairs.at(-1)) : undefined;
        if (spot)
            out.steps.push({ say: describeColumn(run, p, spot.k, q.zh), do: focusProduct(scene, spot.k, indexAt(run) - spot.k, p.id) });
        out.steps.push({ say: explainSample(run, p, q.zh, spot?.k), do: { type: 'revise', target: q.id, at: run.at, focus: [p.id],
                ...(spot ? { set: [{ id: p.id, column: false }] } : {}) } });
    }
    if (b.example && p.kind === 'lag') {
        const sum = b.parts.find(x => x.kind === 'sum');
        const controller = b.parts.find(x => x.kind === 'gain' && x.input === sum?.id);
        if (sum && controller) {
            scene.at = 20;
            out.steps.push({ say: z('把回线断开，保留同一个阶跃和时刻。现在只有 r 进入比例环节。', 'Open the return wire at the same time and step amplitude. Only r enters the controller.'),
                do: { type: 'revise', target: q.id, drop: [sum.id], set: [{ id: controller.id, input: args(sum)[0] }], focus: [p.id], at: 20,
                    title: z('断开反馈 Open loop', 'Open loop'), compare: true } }, { say: z('把输出接回去，再比较这一刻的输入和输出。', 'Reconnect the output and compare the input and output at this instant.'),
                do: { type: 'revise', target: q.id, add: [sum], set: [{ id: controller.id, input: sum.id }],
                    focus: [p.id], at: 20, title: b.title, compare: true } });
            return out;
        }
    }
    if (b.then !== undefined && b.then !== run.at) {
        if (b.then > run.end)
            throw new Error('观察时刻超出时窗 / outside time window');
        out.steps.push({ say: b.guide, do: { type: 'revise', target: q.id, at: b.then, focus: [b.target] } });
    }
    return out;
}
function plan(q) {
    try {
        const follow = revised(q);
        if (follow)
            return follow;
        const item = candidate(q);
        if (!item) {
            if (likelyEdit(q))
                return { steps: [], why: q.zh ? '请写清元件名、要改的端口或新值。' : 'Specify a part, port or replacement value.' };
            return;
        }
        const b = interpret(item.s, item.make, q.zh);
        if (b.example && q.previous?.domain === 'signal' && likelyEdit(q))
            return { steps: [], why: q.zh ? '已有这张图，请指明改哪一路，不能另换例子。' : 'Specify the existing track to change.' };
        return buildProposal(q, b);
    }
    catch (e) {
        return { steps: [], why: problem(e) };
    }
}
const same = (a, b) => Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b), 1e-20) * 1e-10;
function contradictory(a, b, zh, follow) {
    const z = pair(zh);
    const changed = (name) => z(`${a.id} 的 ${name} 与题设不符。`, `${name} of ${a.id} differs from the question.`);
    if (a.kind !== b.kind)
        return gates.includes(a.kind) && gates.includes(b.kind) ? changed('gate') : undefined;
    const keys = {
        bits: ['bits', 'hold', 'delay'], seq: ['values', 'start'], clock: ['period', 'high', 'delay', 'invert'], step: ['value', 'start'],
        sin: ['freq', 'amp', 'phase'], cos: ['freq', 'amp', 'phase'], lag: ['tau', 'gain'], filter: ['b', 'a'],
        gain: ['gain'], sum: ['weights'], sample: ['edge'], dff: ['edge', 'initial'],
    };
    for (const key of keys[a.kind] ?? []) {
        const fallback = key === 'start' && a.kind === 'seq' ? 0 : key === 'edge' ? 'rise' : key === 'invert' ? false : key === 'gain' || key === 'amp' ? 1 : undefined;
        const x = a[key] ?? fallback, y = b[key] ?? fallback;
        if (x === undefined || y === undefined || x === 'X')
            continue;
        if (typeof x === 'number' && typeof y === 'number') {
            if (!same(x, y))
                return changed(key);
        }
        else if (Array.isArray(x) && Array.isArray(y)) {
            if (x.length !== y.length || x.some((v, i) => typeof v === 'number' && typeof y[i] === 'number' ? !same(v, y[i]) : v !== y[i]))
                return changed(key);
        }
        else if (x !== y)
            return changed(key);
    }
    if (follow || gates.includes(a.kind) || sampling(a)) {
        const x = [...args(a)], y = [...args(b)];
        if (gates.includes(a.kind)) {
            x.sort();
            y.sort();
        }
        if (x.length === y.length && x.join('|') !== y.join('|'))
            return changed('wiring');
    }
    return;
}
/** Compare present, named conditions only. A correct partial circuit may still be missing downstream parts. */
export function conflict(q, actual) {
    if (actual.domain !== 'signal')
        return;
    try {
        const edit = revise(q);
        const ref = edit && q.previous ? resolved(preview(q.previous, edit)) : undefined;
        const item = !ref ? candidate(q) : undefined;
        const b = item ? interpret(item.s, item.make, q.zh) : undefined;
        if (!ref && (!b || b.example))
            return;
        const parts = ref?.parts ?? b.parts;
        const index = new Map(actual.parts.map(p => [p.id.toLowerCase(), p]));
        for (const a of parts) {
            const v = index.get(a.id.toLowerCase());
            if (!v)
                continue;
            if (a.kind === 'clock' && !edit && (!item || !flopRe.test(item.s))) {
                if (a.id === 'SCK' && v.kind === 'clock' && !!a.invert !== !!v.invert)
                    return q.zh ? 'SCK 空闲电平与题设不符。' : 'Inconsistent SCK polarity.';
                if (a.id === 'PWM' && v.kind === 'clock') {
                    const duty = (p) => p.invert ? 1 - Number(p.high) / Number(p.period) : Number(p.high) / Number(p.period);
                    if (!same(duty(a), duty(v)))
                        return q.zh ? 'PWM 占空比与题设不符。' : 'Inconsistent duty cycle.';
                }
                continue;
            }
            if (a.kind === 'bits' && v.kind === 'bits' && !edit && typeof a.bits === 'string' && a.bits === v.bits)
                continue;
            if (a.kind === 'lag' && !edit && item && !/(?:τ|tau|时间常数|G\s*\()/i.test(item.s))
                continue;
            if (!edit && args(a).some(id => !index.has(id.toLowerCase())) && !sources.includes(a.kind))
                continue;
            const cause = contradictory(a, v, q.zh, !!edit);
            if (cause)
                return cause;
        }
    }
    catch {
        // An underspecified sentence is not a contradiction.
    }
    return;
}
export const engine = {
    domain: 'signal',
    guide: 'signal 共用时间轴，接线靠 id。time{steps:1..512,dt?:秒/格}；bits{bits:"0011",hold?:格}、clock{period,high,delay?}、pulse{start,width}、seq{values,start?:首项下标}、step{value}、sin/cos{freq:Hz,amp?,phase?:度}。and/or/xor/nand/nor/xnor、sum{weights?}、mul、conv 用 inputs:[id,...]；not、gain{gain}、delay{lag}、filter{b,a?}、lag{tau,gain,continuous?:true}、bipolar 用 input；dff/sample{input,clock,edge:"rise"|"fall",initial:0}。卷积第 0 帧对应两列 start 之和，问 y[n] 用 at=n−两起点之和，focus:[输出 id]。讲乘积设 conv.column:[k,j]，k 取第一列真实下标，n=k+j 在输出范围内，第二列 j 越界就补 0。求和时 column:false。时钟元件 n=0 初态。例 parts:[{id:"A",kind:"bits",bits:"0101"},{id:"B",kind:"bits",bits:"0011"},{id:"Y",kind:"xor",inputs:["A","B"]}]。revise.set 直接改 bits、inputs 或参数；传递环节连续反馈仅支持单一一阶状态与分段常值源、加权和、比例。',
    score: q => likelyEdit(q) ? 5 : candidate(q)?.score ?? 0,
    check(scene) { try {
        solve(scene);
        return [];
    }
    catch (e) {
        return [problem(e)];
    } },
    plan, study, conflict,
};
//# sourceMappingURL=signal.js.map