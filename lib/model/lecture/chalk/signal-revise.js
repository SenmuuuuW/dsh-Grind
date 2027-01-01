import { args, firstSample, frameForSample, gates, indexAt, invalid, sampling } from './signal-network.js';
import { normal, numeric, pair, rejectNumbers, scale, uniqueId, unitTime } from './signal-language.js';
import { dutyPair, gate } from './signal-digital.js';
import { spiMode, spiParts } from './signal-frame.js';
import { arrays } from './signal-control.js';
import { solve } from './signal-solve.js';
import { columnAt, describeColumn, explainSample, pairCue, queryIndex, requestedIndex, sequenceTopic, spokenProduct } from './signal-samples.js';
export function preview(s, r) {
    const parts = s.parts.filter(p => !r.drop?.includes(p.id)).map(p => ({ ...p, ...r.set?.find(x => x.id === p.id) }));
    return { ...s, parts: parts.concat(r.add ?? []), at: r.at ?? s.at, focus: r.focus ?? s.focus, vars: r.vars ?? s.vars };
}
export function resolved(s) {
    if (!s.vars?.length)
        return s;
    const knobs = new Map(s.vars.map(k => ['$' + k.name, k.value]));
    return { ...s, parts: s.parts.map(p => {
            const x = { ...p };
            for (const [k, v] of Object.entries(x))
                if (typeof v === 'string' && knobs.has(v))
                    x[k] = knobs.get(v);
            return x;
        }) };
}
const openRe = /断开反馈|去掉反馈|取消反馈|改成开环|开环运行|open the loop|remove feedback/i;
const feedRe = /正反馈|负反馈|闭环|positive feedback|negative feedback|close the loop/i;
const edgeRe = /上升沿|下降沿|falling edge|rising edge/i;
const actionRe = /改|换|调到|调成|断开|去掉|替|重新|翻|提前|滞后|变成|变为|延迟|延后|如果|假如|停在|回到|移动|取消|改接|接到|设为|instead|if |(?:switch|change|set|move|replace|flip|add|remove|make|use|connect|turn|increase|decrease|delay)\b/i;
const indexEdit = /([a-z]\w*)\s*\[\s*([+-]?\d+)\s*\]\s*(?:改成|设为|改为|换成|调为|变成|变为|to)\s*/i;
const originEdit = /([a-z]\w*)\s*(?:\[n\])?\s*的?\s*(?:起点|起始下标|起始位置|起始索引|起始点|start)\s*(?:改成|改为|换成|变成|变为|设为|=|to)\s*(?:n\s*=\s*)?([+-]?\d+)(?![\d.])/i;
const shiftOne = /(?:下一个|上一个)(?:样点|输出|时刻|下标|位置|n)|(?:再)?(?:往|向)(?:后|前|左|右)(?:平移|移|走|挪)(?:一|1)(?:格|位|步|拍)|(?:previous|next) (?:sample|index)/i;
function sampleQuestion(s) {
    return pairCue(s) || indexEdit.test(s) || originEdit.test(s) || shiftOne.test(s) || queryIndex.test(s) &&
        !sequenceTopic.test(s) && !/(?:[xh]\s*(?:\[\s*n\s*\])?\s*(?:=|为|是)|从\s*n\s*=|起点|序列外|其余)/i.test(s);
}
export function likelyEdit(q) {
    if (q.previous?.domain !== 'signal')
        return false;
    const s = normal(q.text);
    if (/不(?:要|用)画|无需(?:画|图)|只要文字|文字就好|no diagrams?|without (?:a )?(?:plot|diagram)/i.test(s))
        return false;
    if (q.previous.parts.some(p => p.kind === 'conv') && sampleQuestion(s))
        return true;
    const containsId = q.previous.parts.some(p => new RegExp(`(?<!\\w)${p.id}(?!\\w)`, 'i').test(s));
    const relevant = containsId || /(?:\bn\s*=|时间格|初值|时钟|CLK|占空比|Kp|τ|比例增益|时间常数|采样|duty|edge)/i.test(s) ||
        !!gate(s) || !!q.previous.parts.find(p => p.id === 'PWM' && s.includes('%') || p.id === 'MOSI' && /模式|mode/i.test(s));
    return relevant && (actionRe.test(s) || /^\s*(?:τ|n|[a-z]\w*)\s*[:=]/i.test(s)) ||
        q.previous.parts.some(sampling) && edgeRe.test(s) || q.previous.parts.some(p => p.kind === 'lag') && (openRe.test(s) || feedRe.test(s));
}
function alone(arr, s, what) {
    const selected = arr.filter(p => new RegExp(`(?<!\\w)${p.id}(?!\\w)`, 'i').test(s));
    if (selected.length === 1)
        return selected[0];
    if (arr.length === 1)
        return arr[0];
    return invalid(`请明确 ${what} 的元件名 / specify a unique part`);
}
function substitute(s, edits) {
    const vars = s.vars?.map(k => ({ ...k }));
    let changed = false;
    for (const change of edits) {
        const part = s.parts.find(p => p.id === change.id);
        for (const [k, v] of Object.entries(change)) {
            const original = part[k];
            if (typeof v !== 'number' || typeof original !== 'string' || !original.startsWith('$'))
                continue;
            const binding = vars?.find(x => x.name === original.slice(1));
            if (!binding || v < binding.min || v > binding.max)
                invalid(`${original} 超过本图参数范围 / outside bound range`);
            binding.value = v;
            delete change[k];
            changed = true;
        }
    }
    const set = edits.filter(p => Object.keys(p).length > 1);
    return changed ? { set, vars } : { set };
}
/** The physical index n is not the frame number, including after a start change. */
function changeSample(s, original, scene) {
    const outputs = scene.parts.filter(p => p.kind === 'conv');
    if (!outputs.length || !sampleQuestion(s))
        return;
    const output = alone(outputs, s, '卷积');
    if (pairCue(s))
        return spokenProduct(scene, output, s);
    const edits = [];
    const track = (id) => {
        const p = scene.parts.find(t => t.id.toLowerCase() === id.toLowerCase() && t.kind === 'seq' && args(output).includes(t.id));
        if (!p)
            invalid('请指出卷积的输入序列 / specify a convolution input');
        return p;
    };
    const item = s.match(new RegExp(indexEdit.source + '(' + numeric + ')', 'i'));
    if (item) {
        const p = track(item[1]), j = +item[2] - firstSample(p), a = p.values;
        if (j < 0 || j >= a.length)
            invalid('该样值不在输入序列中 / sample outside the input range');
        edits.push({ id: p.id, values: a.map((v, i) => i === j ? +item[3] : v) });
        s = s.replace(item[0], '');
    }
    const begin = s.match(originEdit);
    if (begin) {
        const p = track(begin[1]);
        edits.push({ id: p.id, start: +begin[2] });
        s = s.replace(begin[0], '');
    }
    const shift = s.match(shiftOne)?.[0];
    const requested = requestedIndex(shift ? s.replace(shift, '') : s);
    if (shift && requested !== undefined)
        invalid('请只给一个目标下标 / choose a single output index');
    const r = { type: 'revise', target: original.id, focus: [output.id], compare: edits.length > 0 };
    if (edits.length) {
        const result = substitute(original, edits);
        if (result.set.length)
            r.set = result.set;
        if (result.vars)
            r.vars = result.vars;
    }
    else if (!shift && requested === undefined)
        return;
    if (output.column)
        r.set = [...(r.set ?? []), { id: output.id, column: false }];
    const current = solve(scene), next = resolved(preview(original, r));
    const n = requested ?? indexAt(current) + (shift ? /上一个|前|左|previous/i.test(shift) ? -1 : 1 : 0);
    r.at = frameForSample(next, n);
    return r;
}
export function revise(q) {
    if (!likelyEdit(q))
        return;
    const previous = q.previous, scene = resolved(previous);
    const parts = scene.parts, s = normal(q.text);
    const follow = changeSample(s, previous, scene);
    if (follow)
        return follow;
    const find = (id) => parts.find(p => p.id.toLowerCase() === id.toLowerCase());
    const where = (kind) => parts.filter(p => p.kind === kind);
    const r = { type: 'revise', target: previous.id, compare: true };
    const edits = [];
    let used = false;
    let unused = s;
    const target = (...ids) => { r.focus = [...new Set(ids)]; used = true; };
    const change = (id, fields) => {
        const row = edits.find(p => p.id === id);
        if (row)
            Object.assign(row, fields);
        else
            edits.push({ id, ...fields });
        used = true;
    };
    const time = s.match(/(?:\bn|时间格|第)\s*(?:=|为|到)?\s*(\d+)\s*(?:格|拍)?(?![a-z0-9])/i);
    if (time && /(?:\bn\s*(?:=|为)|移到|移动到|停在|回到|go to|inspect)/i.test(s)) {
        r.at = +time[1];
        r.compare = false;
        used = true;
        unused = unused.replace(time[0], '');
    }
    if (/模式|mode|CPOL|CPHA/i.test(s) && find('MOSI') && find('SCK')) {
        const settings = spiMode(s);
        if (settings.mode === undefined)
            return;
        const mosi = find('MOSI'), clk = find('SCK'), out = find('RX');
        if (!out || clk.period !== 4 || clk.high !== 2 || clk.delay !== 2 || mosi.hold !== 4 || out.clock !== clk.id || out.input !== mosi.id)
            invalid('当前接线无法直接切换 SPI 模式 / check the SPI topology first');
        const updated = spiParts(String(mosi.bits), settings.mode);
        change(clk.id, { invert: updated[1].invert });
        change(mosi.id, { delay: updated[2].delay });
        change(out.id, { edge: updated[3].edge });
        target(out.id);
        r.at = settings.mode % 2 ? 4 : 2;
        unused = settings.unused;
    }
    const duty = s.match(new RegExp(`(${numeric})\\s*%`));
    if (duty && (find('PWM') || /占空比|duty/i.test(s))) {
        const p = alone(where('clock'), s, 'clock'), base = where('time')[0];
        const { period, high } = dutyPair(+duty[1]);
        if (!high || period === high)
            invalid('恒高或恒低请改用 step / constant levels need a step source');
        if (p.id === 'PWM' && parts.length === 2 && base) {
            change(p.id, { period, high });
            change(base.id, { steps: 3 * period, ...(typeof base.dt === 'number' ? { dt: base.dt * Number(p.period) / period } : {}) });
            r.at = high;
        }
        else {
            const h = Number(p.period) * (+duty[1]) / 100;
            if (!Number.isInteger(h))
                invalid('当前时钟分辨率不足 / increase clock resolution');
            change(p.id, { high: p.invert ? Number(p.period) - h : h });
        }
        target(p.id);
        unused = unused.replace(duty[0], '');
    }
    const reset = s.match(/(?:Q的?)?(?:初值|初始值|初态|initial(?:\s+value)?)\s*(?:改成|改为|变为|设为|取|=|:|to)\s*([01])(?![.\d])/i);
    if (reset && parts.some(sampling)) {
        const p = alone(parts.filter(sampling), s, '采样器');
        change(p.id, { initial: +reset[1] });
        r.at = 0;
        target(p.id);
        unused = unused.replace(reset[0], '');
    }
    if (edgeRe.test(s) && parts.some(sampling)) {
        const p = alone(parts.filter(sampling), s, '采样器');
        const edge = /下降沿|falling edge/i.test(s) ? 'fall' : 'rise';
        change(p.id, { edge });
        target(p.id);
    }
    const tran = s.match(/(?:把|让|将|change |set |^)\s*([A-Za-z]\w*)\s*(?:的)?(?:输入|波形|位串|序列)?\s*(?:换成|改成|变成|改为|调成|取|变为|为|=|:|to)\s*([01]+)(?![\d.a-z%])/i);
    if (tran && find(tran[1])?.kind === 'bits') {
        const p = find(tran[1]);
        const bits = tran[2];
        if (String(p.bits).length !== bits.length)
            invalid('换位串请保持当前长度，或同时说明新时间范围 / keep the stream length or rebuild the time window');
        change(p.id, { bits });
        unused = unused.replace(tran[0], '');
        target(...(previous.focus ?? [p.id]));
    }
    const bitFlip = s.match(/([a-z]\w*)\s*(?:的)?第\s*(\d+)\s*位(?:改为|变成|改成|换成|翻转|设成)\s*([01])?/i);
    if (bitFlip && find(bitFlip[1])?.kind === 'bits') {
        const p = find(bitFlip[1]), old = String(p.bits), i = +bitFlip[2] - 1;
        if (i < 0 || i >= old.length)
            invalid('指定的位置不在位串内 / index outside bit stream');
        change(p.id, { bits: old.slice(0, i) + (bitFlip[3] ?? (old[i] === '1' ? '0' : '1')) + old.slice(i + 1) });
        unused = unused.replace(bitFlip[0], '');
        r.at = i * Number(p.hold ?? 1) + Number(p.delay ?? 0);
    }
    if (where('seq').length && /[\[{(]/.test(s)) {
        const input = arrays(unused.replace(/改成|换成|改为|变成|变为|change to/g, '='));
        if (input.streams.length) {
            for (const row of input.streams) {
                const part = find(row.id);
                if (part?.kind !== 'seq')
                    invalid('请标明要改的序列 / unknown series');
                change(part.id, { values: row.v });
            }
            for (const output of where('conv'))
                if (output.column)
                    change(output.id, { column: false });
            unused = input.unused;
        }
    }
    const next = gate(s);
    if (next && parts.some(p => gates.includes(p.kind))) {
        const selected = alone(parts.filter(p => gates.includes(p.kind)), s, '逻辑门');
        if (next === 'not' || selected.kind === 'not')
            invalid('非门只有 1 个输入，需要明确新的接法 / NOT requires a single input');
        r.drop = [selected.id];
        r.add = [{ ...previous.parts.find(p => p.id === selected.id), kind: next }];
        target(selected.id);
    }
    const reconnect = s.match(/(?:把|将|让|^)\s*([A-Za-z]\w*)\s*(?:的)?(?:第\s*([1-8])\s*(?:路|个)?\s*)?(?:输入端?|数据端?|时钟端?)\s*(?:改接到?|换成|接到?|改成|改为)\s*([A-Za-z]\w*)/i);
    if (reconnect) {
        const part = find(reconnect[1]), to = find(reconnect[3]);
        if (!part || !to)
            invalid('找不到指定的元件 / unknown part');
        if (/时钟/.test(reconnect[0]))
            change(part.id, { clock: to.id });
        else if (part.inputs) {
            const i = Number(reconnect[2] ?? 0) - 1;
            if (i < 0 || i >= args(part).length)
                invalid('请给输入端编号 / input pin number required');
            change(part.id, { inputs: args(part).map((x, j) => j === i ? to.id : x) });
        }
        else
            change(part.id, { input: to.id });
        target(part.id);
        unused = unused.replace(reconnect[0], '');
    }
    if (where('lag').length) {
        const plant = alone(where('lag'), s, '一阶环节');
        const feedback = where('sum').find(p => args(p).includes(plant.id));
        const gain = parts.find(p => p.id === plant.input && p.kind === 'gain');
        const name = String(gain?.id ?? plant.id);
        if (openRe.test(s)) {
            if (!feedback || args(feedback).length !== 2 || args(feedback)[1] !== plant.id)
                invalid('请明确要断开的反馈路径 / specify the feedback wire');
            change(feedback.id, { inputs: [args(feedback)[0]], weights: [1] });
            target(plant.id);
        }
        else if (feedRe.test(s)) {
            const sign = /正反馈|positive feedback/i.test(s) ? 1 : -1;
            if (feedback) {
                const j = args(feedback).indexOf(plant.id);
                const w = args(feedback).map((_, i) => feedback.weights?.[i] ?? 1);
                w[j] = sign * Math.abs(w[j]);
                change(feedback.id, { weights: w });
            }
            else {
                const p = find(name), old = find(p.input);
                if (old?.kind === 'sum' && args(old).length === 1) {
                    change(old.id, { inputs: [args(old)[0], plant.id], weights: [1, sign] });
                }
                else {
                    const id = uniqueId(parts, 'e');
                    r.add = [{ id, kind: 'sum', inputs: [p.input, plant.id], weights: [1, sign] }];
                    change(name, { input: id });
                }
            }
            target(plant.id);
        }
        const assign = new RegExp(`(比例系数|比例增益|K_?p|时间常数|time constant|tau|τ|静态增益|对象增益|阶跃幅值|幅值|\\bK)\\s*(?:改为|改成|变成|调到|调成|设为|为|换成|=|:|to)\\s*(${numeric})\\s*(${unitTime})?`, 'gi');
        unused = unused.replace(assign, (_, key, n, unit) => {
            if (/时间常数|time constant|tau|τ/i.test(key))
                change(plant.id, { tau: Number(n) * scale(unit) });
            else if (unit)
                invalid('该参数不是时间量 / incompatible units');
            else if (/幅值/.test(key))
                change(alone(where('step'), s, '阶跃').id, { value: +n });
            else if (/比例|K_?p/i.test(key)) {
                if (!gain)
                    invalid('未找到比例控制器 / no proportional controller');
                change(gain.id, { gain: +n });
            }
            else
                change(plant.id, { gain: +n });
            target(plant.id);
            return '';
        });
    }
    const delay = s.match(/([a-z]\w*)\s*(?:延迟|延后|滞后|delay(?:ed)? by)\s*(\d+)\s*(?:格|拍|ticks?)/i);
    if (delay) {
        const p = find(delay[1]);
        if (!p)
            invalid('找不到要延后的信号 / missing wire');
        if (p.kind === 'clock' || p.kind === 'bits')
            change(p.id, { delay: Number(p.delay ?? 0) + Number(delay[2]) });
        else {
            const id = uniqueId(parts, p.id.slice(0, 22) + '_delay');
            r.add = [...(r.add ?? []), { id, kind: 'delay', input: p.id, lag: +delay[2], initial: 0 }];
            target(id);
        }
        unused = unused.replace(delay[0], '');
    }
    if (!used)
        return;
    rejectNumbers(unused);
    const result = substitute(previous, edits);
    if (result.set.length)
        r.set = result.set;
    if (result.vars)
        r.vars = result.vars;
    if (used && r.at === undefined)
        r.at = scene.at;
    if (next || /模式|mode|反馈|loop|feedback/i.test(s))
        r.title = q.zh ? '修改后的信号与时序' : 'Updated signal flow';
    return r;
}
export function revised(q) {
    const r = revise(q);
    if (!r)
        return;
    const t = solve(resolved(preview(q.previous, r)));
    const z = pair(q.zh);
    const p = t.byId.get(r.focus?.[0] ?? '') ?? t.parts.at(-1);
    if (p.kind === 'conv') {
        const k = columnAt(p, indexAt(t));
        return { steps: [{ say: k !== undefined ? describeColumn(t, p, k, q.zh) : explainSample(t, p, q.zh), do: r }] };
    }
    return { steps: [{ say: r.compare ?
                    z(`保留前一张图作对照。先在 n = ${t.at} 看 ${p.id}，再沿连线找是哪一步变了。`, `Keep the original for comparison. Read ${p.id} at n = ${t.at}, then trace what changed.`) :
                    z(`停在 n = ${t.at}，沿同一条竖线读各路值。`, `Pause at n = ${t.at} and read across the aligned tracks.`), do: r }] };
}
//# sourceMappingURL=signal-revise.js.map