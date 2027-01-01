import { drawnFacts, drawnOnly, wiringProblems } from './drawn.js';
import { copyCircuit, layout, meter, netlist, num, resistive, units } from './plan.js';
import { junction, measured, solveDC } from './solve.js';
export function rewired(old, move) {
    const circuit = copyCircuit(move.circuit ?? old.circuit);
    const edit = move.change;
    if (edit) {
        const p = circuit.parts.find(r => r.id === edit.id);
        if (p && edit.value !== undefined)
            p.value = edit.value;
        if (p && edit.closed !== undefined)
            p.closed = edit.closed;
    }
    const next = { ...old, circuit, trace: move.trace ?? edit?.id ?? (move.circuit ? 'path' : old.trace) };
    // A caption can quote the old inputs or their calculated readings. A
    // trace only moves the probe. Keep structural names such as “R2 与 R3”.
    if ((edit || move.circuit) && old.label && netlist(old.circuit) !== netlist(circuit) &&
        /(?<![a-z\d])\d|[=＝]\s*[+-]?\d|\d\s*(?:Ω|欧|伏|安|瓦|[μmk]?[VWA]\b)/i.test(old.label.normalize('NFKC')))
        delete next.label;
    return next;
}
export function nodeOf(d, trace) {
    return trace?.startsWith('kcl-') ? d.nodes?.find(n => n.name === trace.slice(4))?.at : undefined;
}
export function checkDrawing(old, move) {
    if (move) {
        if (move.circuit && move.change)
            return ['For new wiring send circuit. To change one part send only change.'];
        if (!move.circuit && !move.change && !move.trace)
            return ['rewire needs a change, circuit or trace'];
        if (move.change) {
            const { id, value, closed } = move.change;
            const p = old.circuit.parts.find(p => p.id === id);
            if (!p)
                return [`No ${id} in this drawing`];
            if (p.kind === 'switch' ? closed === undefined || value !== undefined : meter(p) || value === undefined || closed !== undefined)
                return ['Change only closed on a switch or value on a resistance or source. Meter readings are calculated.'];
        }
    }
    const { trace, circuit } = move ? rewired(old, move) : old;
    const errors = [];
    if (drawnOnly(circuit)) {
        errors.push(...wiringProblems(circuit));
        const drawn = errors.length ? undefined : layout(circuit);
        if (drawn && !drawn.ok)
            errors.push(drawn.issue[1]);
        if ((move ? undefined : old.guess))
            errors.push('A guess needs a reading, and this circuit is only drawn. Leave out guess, or end the part with ask.');
        const names = new Set([...circuit.parts.map(p => p.id), ...(circuit.nodes ?? []).map(n => n.name), ...(circuit.ends ?? []).flatMap(e => e.name ?? []), 'path', 'nodes']);
        const lost = trace?.split('-').filter(one => !names.has(one)) ?? [];
        if (lost.length)
            errors.push(`trace: ${lost.join(', ')} is not in this drawing; it has ${[...names].slice(0, -2).join(', ')}`);
        return errors;
    }
    const s = solveDC(circuit);
    if (!s.ok)
        errors.push(s.issue[1]);
    if (circuit.hide)
        errors.push('hide is only for a quiz. Give the known inputs on the board.');
    if (trace?.startsWith('kcl-')) {
        const at = nodeOf(circuit, trace);
        if (!at || (s.ok && !s.graph.dots.includes(at)))
            errors.push('Use kcl-A only for a labelled junction A with at least three attached paths');
    }
    else if (trace && trace !== 'path' && trace !== 'nodes' && !circuit.parts.some(p => p.id === trace) && !circuit.nodes?.some(n => n.name === trace))
        errors.push('trace must name a visible part, node, path or nodes');
    return errors;
}
export function diagramFacts(d, trace) {
    if (drawnOnly(d))
        return drawnFacts(netlist(d));
    const s = solveDC(d);
    if (!s.ok)
        return s.issue[1];
    const read = d.parts.filter(p => p !== s.source).map(p => {
        const r = s.part[p.id];
        return `${p.id} ${num(r.amps)} A, ${num(r.volts)} V${p.kind === 'lamp' ? ', ' + num(r.watts) + ' W' : ''}`;
    });
    const q = nodeOf(d, trace);
    const flow = q ? ` At ${trace.slice(4)} (A into junction positive): ${junction(d, s, q).map(r => r.side + ' ' + num(r.incoming)).join(', ')}.` : '';
    return `${netlist(d)}. Source delivers ${num(s.total)} A. a→b: ${read.join('; ')}. ${(d.nodes ?? []).map(n => n.name + ' ' + num(s.volts[n.at]) + ' V').join(', ')}${flow}`.trim();
}
export function checkDCGuess(action) {
    if (!action.circuit.find)
        return 'Set circuit.find to the component and quantity for the prediction';
    if (action.label && /[=＝]|[0-9]\s*(?:A|V|W|安|伏|瓦)/.test(action.label))
        return 'Keep the result out of the visible label';
    return null;
}
export function predictDC(action, guess, locale) {
    const d = action.circuit, s = solveDC(d), zh = locale === 'zh';
    if (!s.ok || !d.find)
        return { close: false, text: zh ? '请先检查接线。' : 'Check the wiring first.' };
    const correct = measured(d, s), val = guess[0], unit = units[d.find.quantity];
    const close = Math.abs(correct - val) <= Math.max(1e-10, Math.abs(correct) * .01);
    const label = d.find.id + ' · ' + num(correct) + ' ' + unit;
    const gap = val - correct;
    const p = d.parts.find(p => p.id === d.find.id);
    const diff = close ? '' : zh ? `你标的数${gap > 0 ? '高' : '低'}了 ${num(Math.abs(gap))} ${unit}。` : `Your mark is ${num(Math.abs(gap))} ${unit} ${gap > 0 ? 'above' : 'below'} the reading. `;
    const why = resistive(p) && d.find.quantity === 'current' ?
        (zh ? `这里要用 ${p.id} 两端的 ${num(Math.abs(s.part[p.id].volts))} V 除以 ${num(p.value)} Ω。` :
            `Divide the ${num(Math.abs(s.part[p.id].volts))} V across ${p.id} by ${num(p.value)} Ω.`) :
        meter(p) ? p.kind === 'voltmeter' ? (zh ? '正端电位减去负端电位。' : 'Subtract the negative terminal potential from the positive one.') : (zh ? '流入正端的方向为正。' : 'Current entering + is positive.') : '';
    return { close, text: label + (zh ? '。' : '. ') + diff + why };
}
function mentioned(s, d, q, unit, amount) {
    const reading = s.part[q];
    if (!reading)
        return false;
    const target = unit === 'A' || unit === '安' ? reading.amps : unit === 'V' || unit === '伏' ? reading.volts : reading.watts;
    const signed = d.parts.some(p => p.id === q && meter(p));
    return (signed ? Math.abs(target - amount) : Math.abs(Math.abs(target) - Math.abs(amount))) <= Math.max(1e-12, Math.abs(target) * .005);
}
/** 只拦明指某一元件的确定读数。比较换路前后的语句允许沿用上一拍。 */
export function checkDCWords(now, say, prior) {
    if (/[?？]|猜|如果|假设|suppose|predict|\bif\b/i.test(say))
        return null;
    const current = solveDC(now.circuit);
    if (!current.ok)
        return null;
    for (const match of say.matchAll(/(?:^|[^A-Za-z])([A-Z]\d{0,2})(?:\s*(?:的|两端|支路|上|电流|电压|功率|读数|示数|现在|等于|为|是|=|reads?|is|has|current|voltage|power)){1,5}\s*([−\-+]?\d+(?:\.\d+)?)\s*([mμµuk毫微千]?)(A\b|V\b|W\b|安|伏|瓦)/g)) {
        const [spoken, id = '', raw = '', prefix = '', unit = ''] = match;
        if (!current.part[id])
            continue;
        const scale = /[m毫]/.test(prefix) ? 1e-3 : /[k千]/.test(prefix) ? 1e3 : prefix ? 1e-6 : 1;
        const amount = Number(raw.replace('−', '-')) * scale;
        const before = say.slice(Math.max(0, match.index - 20), match.index + 1).split(/[。！？,，；]/).pop();
        // 不能因为上一拍碰巧有同一个读数，就让“现在还是这个数”通过。
        const history = prior && /原来|起初|刚才|先前|之前|原先|换路前|断开前|闭合前|before|previously|earlier/i.test(before);
        if (history) {
            const old = solveDC(prior.circuit);
            if (old.ok && mentioned(old, prior.circuit, id, unit, amount))
                continue;
        }
        if (!mentioned(current, now.circuit, id, unit, amount))
            return `${spoken.trim()} does not match this step. ${diagramFacts(now.circuit, now.trace)}`;
    }
    return null;
}
//# sourceMappingURL=lesson.js.map