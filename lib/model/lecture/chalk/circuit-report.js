import { metric, nominal, ohmic, supply, units } from './circuit-net.js';
import { read, solve } from './circuit-solve.js';
export function nameOf(p, quantity, zh) {
    if (quantity === 'current' && supply(p))
        return p.id + (zh ? ' 送出的电流' : ' delivered current');
    if (quantity === 'voltage' && p.kind === 'opamp')
        return zh ? '输出电压' : 'Output voltage';
    if (quantity === 'resistance')
        return zh ? '等效电阻' : 'Equivalent resistance';
    if (quantity === 'tau')
        return zh ? '时间常数' : 'Time constant';
    const what = quantity === 'voltage' ? (zh ? '电压' : 'voltage') : quantity === 'current' ? (zh ? '电流' : 'current') : (zh ? '吸收功率' : 'absorbed power');
    return `${p.id} ${what} (${p.a} → ${p.b})`;
}
export function outcome(s, zh) {
    const { target, quantity } = s.net;
    return nameOf(target, quantity, zh) + ' ' + metric(read(s), units[quantity]);
}
export function selected(s, scene) {
    const id = scene.focus?.[0];
    return s.net.edges.find(p => p.id === id) ?? s.net.target;
}
export function flowing(s, p, ground = s.net.ground) {
    const { i } = s.branch.get(p.id), pin = (name) => name === s.net.ground ? ground : name;
    return i === 0 ? '0 A' : `${pin(i > 0 ? p.a : p.b)} → ${pin(i > 0 ? p.b : p.a)} · ${metric(Math.abs(i), 'A')}`;
}
export function about(s, p, zh) {
    const { v, i } = s.branch.get(p.id);
    const given = nominal(p, zh);
    const pins = p.kind === 'opamp' ? `+ ${p.plus}, − ${p.minus}, out ${p.a}` : `${p.a} → ${p.b}`;
    const words = [p.id, pins, given];
    if (!supply(p) && p.kind !== 'ammeter' && p.kind !== 'wire')
        words.push('ΔV ' + metric(v, 'V', 7));
    if (p.kind !== 'voltmeter' && p.kind !== 'current')
        words.push('I ' + metric(i, 'A', 7));
    if (ohmic(p))
        words.push('P ' + metric(v * i, 'W', 7));
    if (p === s.net.cap)
        words.push('U₀ ' + metric(p.initial, 'V'));
    return words.filter(Boolean).join(' · ');
}
export function summary(s, zh) {
    const { rc, amplifier, conducting, net: n } = s;
    if (rc)
        return `τ = ${metric(rc.tau, 's')}   ·   U(${n.cap.id}, ∞) = ${metric(rc.final, 'V')}`;
    if (amplifier) {
        if (amplifier.rail === 'linear')
            return Number.isFinite(n.amp.low) ?
                zh ? '理想负反馈，输出在限幅区间内。' : 'Ideal negative feedback, output within limits.' :
                zh ? '理想负反馈，未设输出限幅。' : 'Ideal negative feedback, no output limits.';
        return (zh ? '理想线性解为 ' : 'Linear model calls for ') + metric(amplifier.ideal, 'V') +
            (zh ? '，已超出输出限幅。' : ' — beyond the output limit.');
    }
    if (conducting !== undefined)
        return zh ?
            '固定压降近似，二极管' + (conducting ? '导通。' : '截止。') :
            'Constant-drop model. Diode ' + (conducting ? 'on.' : 'off.');
    if (n.port)
        return zh ? '用 1 V 试探端口，只求等效电阻。' : 'A 1 V test source measures resistance only.';
    if (n.edges.some(p => p.kind === 'lamp'))
        return zh ? '灯泡按定值电阻计算。' : 'Fixed-resistance lamp model.';
    return undefined;
}
export const junction = (s) => s.net.nodes.find(node => node !== s.net.ground &&
    s.net.edges.filter(p => p.a === node || p.b === node).length > 2);
export function nodeFlow(s, node) {
    const arms = s.net.edges.filter(p => p.a === node || p.b === node);
    return arms.map(p => ({ id: p.id, incoming: (p.b === node ? 1 : -1) * s.branch.get(p.id).i }));
}
export function teach(s, p, zh) {
    const { v, i } = s.branch.get(p.id);
    if (p.kind === 'opamp') {
        const diff = s.potential.get(p.plus) - s.potential.get(p.minus);
        if (s.amplifier.rail !== 'linear') {
            return zh ? `输出卡在 ${metric(v, 'V')}，这时 V+ − V− = ${metric(diff, 'V')}，不能再把两端当作等电位。` :
                `The output clips at ${metric(v, 'V')}. V+ − V− is now ${metric(diff, 'V')}, so the inputs are no longer at equal potential.`;
        }
        return zh ? `负反馈把两个输入端都维持在 ${metric(s.potential.get(p.plus), 'V')}。理想运放的输入脚不吸收电流，反馈支路仍然可以有电流。` :
            `Negative feedback holds both inputs at ${metric(s.potential.get(p.plus), 'V')}. The inputs draw no current but the feedback path can.`;
    }
    if (p.kind === 'capacitor') {
        const rc = s.rc;
        return zh ? `电容从 ${metric(p.initial, 'V')} 向 ${metric(rc.final, 'V')} 变化，经过 ${metric(rc.tau, 's')}，它与终值的差只剩起初的约 36.8%。` :
            `The capacitor goes from ${metric(p.initial, 'V')} toward ${metric(rc.final, 'V')}. After ${metric(rc.tau, 's')}, 36.8% of the original gap remains.`;
    }
    if (p.kind === 'diode') {
        return s.conducting ? (zh ? `导通后，用电阻两端的实际电压算电流，二极管分走了 ${metric(p.value, 'V')}。` :
            `In conduction, subtract the ${metric(p.value, 'V')} diode drop before finding the resistor current.`) :
            zh ? '没有正向电流，不能强行把管压降写成导通值。' : 'No forward current flows. The drop need not equal the conducting value.';
    }
    if (p.kind === 'port')
        return zh ? `1 V 除以端口送出的 ${metric(-i, 'A')}，得到 ${metric(-1 / i, 'Ω')}。` :
            `Divide 1 V by ${metric(-i, 'A')} delivered at the port to get ${metric(-1 / i, 'Ω')}.`;
    if (ohmic(p))
        return zh ?
            `把 ${p.a}、${p.b} 的电位相减，得到 ${metric(v, 'V')}。再除以 ${metric(p.value, 'Ω')}，从 ${p.a} 到 ${p.b} 的电流为 ${metric(i, 'A')}。` :
            `Subtract the potential at ${p.b} from that at ${p.a}. Divide ${metric(v, 'V')} by ${metric(p.value, 'Ω')} to get ${metric(i, 'A')} from ${p.a} to ${p.b}.`;
    const n = junction(s);
    if (n && supply(p)) {
        const parts = nodeFlow(s, n);
        const group = (k) => parts.filter(a => a.incoming * k > 0).map(a => metric(Math.abs(a.incoming), 'A')).join(' + ') || '0 A';
        return (zh ? `看节点 ${n}，流入和流出的电流相等，` : `At ${n}, current in equals current out. `) + group(1) + ' = ' + group(-1) + (zh ? '。' : '.');
    }
    return outcome(s, zh) + (zh ? '。' : '.');
}
export function study(scene, zh) {
    const s = solve(scene), n = s.net;
    const facts = [`REF ${n.ground} = 0 V`, ...n.edges.map(p => about(s, p, zh)),
        n.nodes.filter(u => u !== n.ground).map(u => u + ' ' + metric(s.potential.get(u), 'V', 7)).join(' · '), outcome(s, zh)];
    const caption = summary(s, zh);
    if (caption)
        facts.push(caption);
    return { facts, end: n.cap ? 100 : 0, caption, prediction: { label: nameOf(n.target, n.quantity, zh), value: read(s), unit: units[n.quantity] } };
}
//# sourceMappingURL=circuit-report.js.map