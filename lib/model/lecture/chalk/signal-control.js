import { axis, numbers, numeric, pair, pickOnly, positive, rejectNumbers, scale, unitHz, unitTime, unitValues } from './signal-language.js';
import { convolution } from './signal-samples.js';
import { invalid } from './signal-network.js';
export const convRe = /(?:离散|序列|线性)卷积|卷积和|(?:FIR|IIR)\b|(?:discrete|linear|sequence|signal)\s+convolution|差分方程|数字滤波/i;
export const loopRe = /一阶(?:惯性|滞后|环节|系统|传递|阶跃)|单位(?:正|负)?反馈|反馈(?:控制|系统)|闭环(?:控制|系统|阶跃|响应)|first[- ]order\s+(?:plant|system|step|response|lag)|(?:unity|closed[- ]loop|negative)\s+feedback|G\s*\(\s*s\s*\)\s*=/i;
export const sampleRe = /(?:正弦|余弦|采样|取样).{0,35}(?:信号|均匀采样|采样频率|采样率|正弦|余弦)|(?:信号|混叠|Hz).{0,24}采样|正弦波采样|采样保持|(?:sine|sinusoid|cosine).{0,24}(?:sampl|signal)|sampling (?:a |of )?(?:sine|cosine)/i;
const now = String.raw `(?:\s*(?:=|:|为|是|取|of|is)?\s*)`;
const seqRe = /(?:(?<![a-z])([a-z]\w*)\s*(?:\[n\]|\(n\))?\s*(?:=|:|为|是|取)\s*)?[\[({]\s*([+\-.\dEe,\s]+?)\s*[\])}]/gi;
export function arrays(text) {
    const streams = [];
    const unused = text.replace(seqRe, (_, id, raw) => {
        streams.push({ id: id ?? (streams.length ? 'h' : 'x'), v: numbers(raw) });
        return ' ';
    });
    return { streams, unused };
}
export function sequence(text, zh) {
    const z = pair(zh);
    if (/循环|圆周|周期|互相关|circular|correlation|指数加权|二阶节|归一化频率/i.test(text))
        invalid('这里只演示有限序列线性卷积或因果数字滤波 / linear convolution or causal digital filter only');
    if (!/FIR|IIR|滤波|差分方程|filter/i.test(text))
        return convolution(text, zh);
    const { streams, unused } = arrays(text);
    rejectNumbers(unused.replace(/\bn\s*=\s*0\b/g, ''));
    const example = !streams.length;
    const iir = /IIR/i.test(text);
    const x = streams.find(s => /^(?:x|u|input)$/i.test(s.id))?.v ?? (example ? [1, 2, 0, 1, -1, 0, 0, 0] : undefined);
    const b = streams.find(s => /^(?:b|h|taps)$/i.test(s.id))?.v ?? (example ? iir ? [.5] : [.25, .5, .25] : undefined);
    const a = streams.find(s => /^a$/i.test(s.id))?.v ?? (example && iir ? [1, -.5] : undefined);
    if (!x || !b || iir && !a || !example && streams.length !== (a ? 3 : 2))
        invalid('请把输入、前馈、反馈分别标成 x、b、a 的序列 / label input x and coefficients b, a');
    if (/\bFIR\b/i.test(text) && a?.slice(1).some(v => v !== 0))
        invalid('这些系数含反馈，不能当作直接型 FIR / nonzero feedback coefficients');
    const n = x.length + b.length - 1;
    const line = { id: 'y', kind: 'filter', input: 'x', b };
    if (a)
        line.a = a;
    return {
        title: z('因果数字滤波 Digital filter', 'Causal digital filter'),
        parts: [axis(n), { id: 'x', kind: 'seq', values: x }, line], target: 'y', example,
        intro: z('从 n = 0 开始。先前输入和输出全取 0，每走一格就代入新的样值。', 'Start at n = 0 with zero past inputs and outputs. Substitute the next sample at each tick.'),
        guide: z(a ? '分母系数让旧输出也参与这一步。图只画当前时窗。' : '沿输入序列移动这一组系数，比较相邻两次的加权和。', a ? 'Denominator coefficients feed back prior outputs. Only the displayed window is shown.' : 'Slide the coefficient list along the input. Compare two successive weighted sums.'),
        at: Math.min(n - 1, 1), then: n - 1,
    };
}
function transfer(s) {
    const v = s.replace(/\s+/g, '');
    const simple = v.match(new RegExp(`(?:[GH]\\(s\\)=)?(${numeric})/\\((${numeric})?\\*?s\\+(${numeric})\\)`, 'i'));
    const reverse = v.match(new RegExp(`(?:[GH]\\(s\\)=)?(${numeric})/\\((${numeric})\\+(${numeric})?\\*?s\\)`, 'i'));
    if (!simple && !reverse)
        return;
    const m = (simple ?? reverse);
    const t = Number(m[simple ? 2 : 3] ?? 1), constant = +m[simple ? 3 : 2];
    positive(constant, '分母常数');
    return { gain: +m[1] / constant, tau: t / constant, unused: v.replace(m[0], ' ') };
}
export function loop(text, zh) {
    const z = pair(zh);
    if (/二阶|延时|时延|扰动|频域|正弦|斜坡|冲激|积分控制|PID|\bPI\b|Bode|delay|disturbance|ramp|sinusoid|impulse|overshoot|采样反馈|脉冲/i.test(text))
        invalid('请确认是一阶对象配比例控制和阶跃输入 / first-order plant with proportional feedback and step input only');
    const plant = transfer(text);
    let remain = plant?.unused ?? text;
    const named = (key, timed = false) => {
        const v = [];
        remain = remain.replace(new RegExp(`(?:${key})${now}(${numeric})${timed ? '\\s*(' + unitTime + ')?' : ''}`, 'gi'), (_m, n, unit) => { v.push(Number(n) * (timed ? scale(unit) : 1)); return ' '; });
        return pickOnly(v, key);
    };
    const kp = named('比例(?:系数|增益)|K_?p|controller gain');
    const feedback = named('反馈系数|反馈增益|feedback gain|H\\(s\\)');
    const gain = named('静态增益|稳态增益|对象增益|plant gain|\\bK(?!p)');
    const tau = named('时间常数|time constant|tau|τ', true);
    const value = named('阶跃(?:幅度|幅值|大小)|step amplitude|幅值|参考值|r\\(t\\)');
    const initial = named('初值|初始值|y\\(0\\)|initial value');
    rejectNumbers(remain);
    const closed = /反馈|闭环|feedback|closed[- ]loop/i.test(text);
    const plus = /正反馈|positive feedback/i.test(text);
    if (closed && /开环|open.loop/i.test(text))
        invalid('请先指定以开环还是闭环为当前接法 / specify the initial topology');
    if (plus && /负反馈|negative feedback/i.test(text))
        invalid('请先指定反馈极性 / specify one feedback sign');
    if (plant && (gain !== undefined && gain !== plant.gain || tau !== undefined && tau !== plant.tau))
        invalid('给出的传递函数和参数不一致 / inconsistent transfer function and parameters');
    if (feedback !== undefined && feedback !== 1 && /单位反馈|单位负反馈|unity/i.test(text))
        invalid('单位反馈要求反馈系数为 1 / unity feedback requires H = 1');
    if (value !== undefined && value !== 1 && /单位阶跃|unit step/i.test(text))
        invalid('单位阶跃的幅度只能是 1 / unit step has magnitude 1');
    const example = !plant && [tau, gain, kp, value, initial, feedback].every(v => v === undefined);
    if (!example && !plant && (tau === undefined || gain === undefined))
        invalid('请给一阶对象的增益 K 和时间常数 τ，或完整 G(s) / specify K and τ or G(s)');
    const k = plant?.gain ?? gain ?? 2, t = positive(plant?.tau ?? tau ?? 1, 'τ');
    const control = kp ?? (example && closed ? 2 : 1), h = feedback ?? 1;
    const speed = 1 - (closed ? (plus ? 1 : -1) * control * h * k : 0);
    const dt = t / (20 * (Math.abs(speed) || 1));
    const parts = [axis(101, dt), { id: 'r', kind: 'step', value: value ?? 1 }];
    if (closed)
        parts.push({ id: 'e', kind: 'sum', inputs: ['r', 'y'], weights: [1, plus ? h : -h] });
    if (closed || kp !== undefined)
        parts.push({ id: 'u', kind: 'gain', input: closed ? 'e' : 'r', gain: control });
    parts.push({ id: 'y', kind: 'lag', tau: t, gain: k, input: parts.at(-1).id, initial: initial ?? 0, continuous: true });
    const sign = plus ? z('相加', 'adds to') : z('相减', 'subtracts from');
    return {
        title: closed ? z(plus ? '一阶正反馈 Positive feedback' : '一阶负反馈 Negative feedback', plus ? 'First-order positive feedback' : 'First-order negative feedback') : z('一阶阶跃响应 Step response', 'First-order step response'),
        target: 'y', parts, example,
        intro: (value === undefined ? z('输入取单位阶跃。', 'Use a unit step. ') : z(`阶跃幅度取 ${value}。`, `Step amplitude ${value}. `)) +
            (closed ? z(`沿回线把输出送回，与给定值${sign}后才送给比例环节。`, `Feedback ${sign} the reference before the proportional block.`) :
                z('输入一变，先看输出从什么值出发。', 'Watch where the output starts when the input changes.')),
        guide: closed ? z('沿竖线读 r、e 和 y，比较输出变化前后还差多少。', 'Read r, e and y at one tick. Check how much error remains.') :
            z('把时间移到 τ，比较已经走过和还没走过的距离。', 'Move to τ and compare the change so far with the change still to come.'),
        at: 0, then: 20,
    };
}
export function samplingBuild(text, zh) {
    const z = pair(zh);
    const frequencies = unitValues(text, unitHz);
    const sample = text.match(new RegExp(`(?:采样率|采样频率|sample rate|sampling (?:rate|frequency)|\\bfs)${now}(${numeric})\\s*(${unitHz})`, 'i')) ??
        text.match(new RegExp(`(${numeric})\\s*(${unitHz})\\s*(?:均匀)?采样`, 'i'));
    const rate = sample ? +sample[1] * scale(sample[2]) : undefined;
    const freq = rate !== undefined ? unitValues(text.replace(sample[0], ''), unitHz)[0] : frequencies[0];
    const amp = text.match(new RegExp(`(?:振幅|幅值|amplitude)${now}(${numeric})\\s*V?`, 'i'));
    const phase = text.match(new RegExp(`(?:初相位?|phase)${now}(${numeric})\\s*(?:度|°|deg)`, 'i'));
    rejectNumbers(text.replace(amp?.[0] ?? '', '').replace(phase?.[0] ?? '', '').replace(new RegExp(`${numeric}\\s*${unitHz}`, 'g'), ''));
    const example = frequencies.length === 0 && !amp && !phase;
    const needsSample = /采样|取样|sampl/i.test(text);
    if (!example && (!freq || frequencies.length !== (needsSample ? 2 : 1) || needsSample && !rate))
        invalid('请明确区分信号频率和采样频率 / specify signal and sampling frequencies separately');
    const tone = positive(freq ?? 3, 'f'), fs = positive(rate ?? 8, 'fs');
    const sine = !/余弦|cos(?:ine)?/i.test(text);
    const hold = needsSample ? Math.max(12, Math.ceil(16 * tone / fs)) : 48;
    const dt = 1 / ((needsSample ? fs : tone) * hold);
    const parts = [axis(needsSample ? hold * 8 + 1 : hold * 3 + 1, dt),
        { id: 'x', kind: sine ? 'sin' : 'cos', freq: tone, amp: amp ? +amp[1] : 1, phase: phase ? +phase[1] : 0 }];
    if (needsSample)
        parts.push({ id: 'CLK', kind: 'clock', period: hold, high: 1, delay: hold }, { id: 'y', kind: 'sample', input: 'x', clock: 'CLK', initial: 'source' });
    return {
        title: z(needsSample ? '采样保持 Sample and hold' : '谐波信号 Sinusoid', needsSample ? 'Sample and hold' : 'Sinusoid'),
        parts, target: needsSample ? 'y' : 'x', example,
        intro: needsSample ? z(`从 t = 0 取第 1 点，以后按 ${fs} Hz 取样，下一点到来前保持。`, `Take the first sample at t = 0, then sample at ${fs} Hz. Hold until the next sample.`) :
            z('沿时间轴找第一个峰，再找下一个峰。', 'Follow the time axis from one peak to the next.'),
        guide: z('比较每个采样点与该时刻的原信号。', 'Compare the samples with the source at those instants.'),
        at: hold, then: hold * 2,
    };
}
//# sourceMappingURL=signal-control.js.map