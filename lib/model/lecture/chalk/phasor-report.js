import { arg, divide, instantaneous, mag, metric, pair, phaseName, phasor, rectangular, root2, round, same } from './phasor-complex.js';
import { nominal, source } from './phasor-net.js';
import { branchAt, diagnosis, inputRatio, solve } from './phasor-solve.js';
import { balance } from './phasor-trace.js';
export function phaseSentence(r, zh) {
    const a = r.lead;
    const z = pair(zh);
    if (a === undefined)
        return !mag(r.i) ? z('电流为零，没有相位', 'Current is zero, so its phase is undefined') :
            z('电压为零，没有相位', 'Voltage is zero, so its phase is undefined');
    if (a === 0)
        return z('电流与电压同相', 'Current and voltage are in phase');
    if (Math.abs(a) === 180)
        return z('电流与电压反相', 'Current and voltage have opposite phases');
    return a > 0 ? z(`电流超前电压 ${phaseName(a)}`, `Current leads voltage by ${phaseName(a)}`) :
        z(`电流滞后电压 ${phaseName(-a)}`, `Current lags voltage by ${phaseName(-a)}`);
}
export function phaseText(v) {
    const a = arg(v);
    return a === undefined ? '—' : phaseName(a);
}
export function side(net, e, zh) {
    if (e !== net.source)
        return `${e.id} · ${e.a} → ${e.b}`;
    const z = pair(zh);
    const name = net.source.kind === 'port' ? z('测试口', 'Test port') : net.sources.length === 1 ? z('负载端', 'Load') : e.id + z(' 输出', ' out');
    return `${name} · ${net.high} → ${net.low}`;
}
export function nominalFact(e, zh) {
    let value = nominal(e, zh);
    if (source(e) && e.kind !== 'port') {
        if (!e.peak)
            value += zh ? ' 有效值' : ' RMS';
        value += e.sine ? ' · sin' : ' · cos';
    }
    return `${e.id} ${e.kind} · ${e.a} → ${e.b} · ${value}`;
}
export function ratioName(net, point, zh) {
    const ratio = inputRatio(net, point);
    if (!ratio)
        return;
    if (ratio === 'open')
        return zh ? 'Y = 0，|Z| → ∞' : 'Y = 0, |Z| → ∞';
    return 'Z = ' + rectangular(ratio, 'Ω');
}
export function transfer(n, r, e, zh) {
    if (!n.cutoff || e === n.source || !mag(r.output.v))
        return;
    const v = branchAt(n, r, e).v, h = divide(v, r.output.v);
    return `${e.id} · ${zh ? '输出 / 输入' : 'Out / in'} = ${round(mag(h))} ∠ ${phaseText(h)}`;
}
export function amplitudeText(v, i) {
    return `U = ${phasor(v, 'V')} · I = ${phasor(i, 'A')}`;
}
export function powerText(r) {
    const s = mag(r.v) * mag(r.i);
    return `P = ${metric(r.power[0], 'W')} · Q = ${metric(r.power[1], 'var')}` + (s ? ` · PF = ${round(r.power[0] / s)}` : '');
}
export function explanation(net, r, e, zh) {
    const z = pair(zh), a = branchAt(net, r, e);
    const resonant = net.resonance && same(net.hz, net.resonance.hz, 12 * Number.EPSILON);
    if (net.mode === 'power') {
        if (!mag(a.i) || !mag(a.v))
            return z('端电压或电流为零，视在功率为零，功率因数没有定义。', 'Voltage or current is zero. Apparent power is zero and power factor is undefined.');
        if (a.power[0] === 0)
            return z('半个周期送入能量，另半个周期归还。一个周期的平均功率为零。', 'Energy goes in for half of each cycle and comes back during the other half. Average power is zero.');
        if (a.power[1] === 0)
            return z('电压与电流同时过零。瞬时功率随时间变，周期平均值等于有功功率。', 'Voltage and current cross zero together. The cycle average of the changing instantaneous power is real power.');
        return z('曲线低于零时，能量沿参考方向的反向传递。整周期的平均值才是有功功率。', 'Below zero, energy flows against the reference direction. The cycle average gives real power.');
    }
    if (net.mode === 'sweep' && net.cutoff && e !== net.source && mag(r.output.v)) {
        const low = e.kind === 'capacitor' || e.kind === 'resistor' && net.edges.some(p => p.kind === 'inductor');
        if (same(net.hz, net.cutoff))
            return z(`到截止点，${e.id} 两端的电压是输入的 1/√2。扫频看输出与输入，波形看同一元件的电压和电流。`, `At cutoff, ${e.id} has 1/√2 of the input voltage. Compare output to input in the sweep, and voltage to current in the waveform.`);
        return low ? z(`提高频率，${e.id} 两端的电压占输入的比例会变小。`, `Increase frequency. The voltage across ${e.id} takes a smaller share of the input.`) :
            z(`提高频率，${e.id} 两端的电压占输入的比例会变大。`, `Increase frequency. The voltage across ${e.id} takes a larger share of the input.`);
    }
    if (e !== net.source) {
        if (!mag(a.i) && !mag(a.v))
            return z(`${e.id} 两端电压和支路电流都为零，不能读出相位差。`, `${e.id} has zero voltage and current, so no phase difference is defined.`);
        if (e.kind === 'capacitor' || e.kind === 'inductor') {
            if (a.lead === undefined)
                return phaseSentence(a, zh);
            return e.kind === 'inductor' ? z(`在 ${e.id} 上，电压领先电流 1/4 周期。电流过零时，变化最快。`, `On ${e.id}, voltage leads current by a quarter cycle. Current changes fastest as it crosses zero.`) :
                z(`在 ${e.id} 上，电流领先电压 1/4 周期。电压到峰值时，电流恰好过零。`, `On ${e.id}, current leads voltage by a quarter cycle. Current crosses zero when voltage peaks.`);
        }
        if (e.kind === 'resistor')
            return z(`在 ${e.id} 上，两条波同时过零。电压与电流的乘积始终非负。`, `Both waves cross zero together on ${e.id}. Their product is never negative.`);
        return phaseSentence(a, zh);
    }
    if (resonant && net.shape === 'parallel') {
        if (!mag(a.v))
            return phaseSentence(a, zh);
        if (!net.resonance?.loss)
            return z('线圈和电容的支路电流一样大、方向相反。电源端的总电流为零。', 'The two branch currents are equal and opposite. The source current is zero.');
        return z('线圈和电容的支路电流方向相反，合起来抵消。总电流只剩电阻支路的贡献。', 'The inductor and capacitor branch currents cancel. Only the resistive branches contribute to the total.');
    }
    if (resonant && net.shape === 'series') {
        if (!mag(a.i))
            return phaseSentence(a, zh);
        return z('线圈和电容的电压相互抵消。它们各自的电压仍能很大。', 'The inductor and capacitor voltage drops cancel. Each can still be large.');
    }
    if (net.sources.length > 1)
        return z(`以 ${e.id} 向外供电为正。其余电源也会改变这里的电流和功率。`, `Power delivered by ${e.id} is positive. Other sources also affect its current and power.`);
    if (r.test)
        return z('端口接的是单位测试源。电压与电流的相量相除，得到输入阻抗。', 'A unit test source probes the port. Divide the voltage phasor by the current phasor for input impedance.');
    if (a.lead === undefined)
        return phaseSentence(a, zh);
    if (net.mode === 'wave' && net.cutoff) {
        const coil = net.edges.some(p => p.kind === 'inductor');
        return coil ? z('电感两端的电压与电流的变化率成正比。看同向过零点，电流比总电压晚到。', 'Inductor voltage follows the rate of change of current. The current crosses zero after the supply voltage.') :
            z('电容电流与电压的变化率成正比。看同向过零点，电流比总电压早到。', 'Capacitor current follows the rate of change of voltage. Current crosses zero before the supply voltage.');
    }
    if (net.shape === 'parallel')
        return z('各路的电压相同。电流要按相位相加，不能直接加有效值。', 'All branches share one voltage. Add the current phasors with their phases intact.');
    if (net.mode === 'sum' && net.shape === 'series' && net.path.length > 1)
        return z('每段流过同一股电流。把各段电压箭头首尾相接，终点才是总电压。', 'One current flows through every component. Join their voltage arrows head to tail to obtain the total voltage.');
    return z('实线是电压，虚线是电流。先看哪个波峰更早到。', 'Voltage is solid and current dashed. Compare which peak arrives first.');
}
export function predictionValue(net, r) {
    if (net.sources.length !== 1 || net.source.kind === 'port')
        return;
    return r.output.lead;
}
export function snapshot(s, zh) {
    const { net: n, state: r, degrees, time } = s, z = pair(zh);
    const facts = [`f = ${metric(n.hz, 'Hz', 8)} · ${z('余弦参考，有效值相量', 'RMS phasors with cosine reference')} · ${n.reference} = 0 V`];
    if (n.cutoff)
        facts.push(`f_c = ${metric(n.cutoff, 'Hz', 8)}`);
    if (n.resonance) {
        facts.push(`f₀ = ${metric(n.resonance.hz, 'Hz', 8)}`);
        if (n.resonance.band)
            facts.push(`${z('半功率频率', 'Half-power points')} ${n.resonance.band.map(f => metric(f, 'Hz', 7)).join(' / ')}`);
    }
    if ('problem' in r) {
        const reason = diagnosis(n, r, zh);
        const caption = r.problem === 'indeterminate' ? reason : z('试着稍微改变频率，再回到这个点，看看哪一项失去有限读数。', 'Move slightly off resonance, then return to see which reading loses a finite value.');
        return { end: n.end, caption, facts: [...facts, ...n.edges.map(e => nominalFact(e, zh)), reason] };
    }
    if (r.test)
        facts.push(z(`归一化测阻抗，使用 1 ${r.test} 测试源。`, `Normalized impedance test at 1 ${r.test}.`));
    facts.push(`${side(n, n.source, zh)} · ${amplitudeText(r.output.v, r.output.i)} · ${phaseSentence(r.output, zh)}`);
    const rel = transfer(n, r, n.target, zh);
    if (rel)
        facts.push(rel);
    const ratio = ratioName(n, r, zh);
    if (ratio)
        facts.push(ratio);
    facts.push(powerText(r.output));
    const b = balance(n, r, n.target);
    facts.push(`${b.kind} ${b.along.join(' → ')} · ${b.terms.map(x => (x.sign < 0 ? '−' : '+') + x.e.id).join(' ')} = ${phasor(b.result, b.unit)}`);
    const p = branchAt(n, r, n.target);
    facts.push(`${side(n, n.target, zh)} · t = ${metric(time, 's')} · u = ${metric(instantaneous(p.v, degrees), 'V')} · i = ${metric(instantaneous(p.i, degrees), 'A')}` +
        ` · p = ${metric(instantaneous(p.v, degrees) * instantaneous(p.i, degrees), 'W')}`);
    facts.push(`${z('峰值', 'Peak')} · ${metric(mag(p.v) * root2, 'V')} · ${metric(mag(p.i) * root2, 'A')}`);
    for (const e of n.edges) {
        const item = r.branch.get(e.id);
        facts.push(`${nominalFact(e, zh)} · ${amplitudeText(item.v, item.i)}`);
    }
    for (const [node, v] of r.node)
        facts.push(`${z('节点', 'Node')} ${node} = ${phasor(v, 'V')}`);
    return { end: n.end, facts, caption: explanation(n, r, n.target, zh) };
}
export function study(scene, zh) {
    const s = solve(scene), info = snapshot(s, zh);
    if (scene.guess && 'output' in s.state) {
        const value = predictionValue(s.net, s.state);
        if (value !== undefined)
            info.prediction = { value, unit: '°', label: zh ? '电流相对电压的相角' : 'Current phase relative to voltage' };
    }
    return info;
}
//# sourceMappingURL=phasor-report.js.map