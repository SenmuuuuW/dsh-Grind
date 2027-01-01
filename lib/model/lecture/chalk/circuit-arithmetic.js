/** A series sum in the explanation can sound like "add a component".
 * Keep the drawing only when the existing network accounts for the readings. */
import { metric } from './circuit-net.js';
import { resolve } from './circuit-revise.js';
import { read, solve } from './circuit-solve.js';
import { clean, givens } from './circuit-values.js';
const calculation = /合成电阻|等效(?:电阻|阻值)?|倒数(?:相加|之和)|总电阻|总阻值|equivalent resistance|total resistance/i;
const operation = /[?？]|改|换|调|假设|如果|假如|新增|增加|设为|设置|升至|降至|减小|增大|再接|另接|再串|再并|接在|接入|接上|串入|串上|并上|并入|断开|闭合|去掉|拆|移除|翻倍|减半|反接|加上?\s*(?:一[个只条]|另|新|额外)|\b(?:if|replace|rewire|reconnect|change|remove|switch|connect|add (?:a|another|an|new))\b/i;
const whole = /总(?:的|等效)?(?:电阻|阻值)|整(?:个|条)电路|一共|合计|总共|total resistance/i;
const parallel = /并联|合成|倒数|翻过来|parallel/i;
export function equivalentReading(scene, line, zh) {
    if (scene.guess || !calculation.test(line) || operation.test(line))
        return;
    const text = clean(line).replace(/(\d)\s+安(?![全装])/g, '$1A');
    const values = givens(text);
    if (!values.some(v => v.unit === 'Ω') || !/(?:相加|加上|加起来|合成|倒数|一共|合计|等于|=|plus|add|sum)/i.test(text))
        return;
    const result = solve(resolve(scene));
    const { edges } = result.net;
    const supply = edges.find(e => e.kind === 'source');
    if (!supply || supply.value <= 0 || edges.some(e => e !== supply && e.kind !== 'resistor'))
        return;
    const current = read(result, supply, 'current'), total = supply.value / current;
    if (!(current > 0) || !Number.isFinite(total))
        return;
    // Collapse parallel loads by their two actual terminals. Only combine
    // these groups when each is on the one path from + to −.
    const groups = new Map();
    for (const p of edges)
        if (p !== supply) {
            const key = [p.a, p.b].sort().join('/');
            groups.set(key, [...(groups.get(key) ?? []), p.value]);
        }
    const blocks = Array.from(groups.values(), rs => ({ size: rs.length, r: 1 / rs.reduce((s, n) => s + 1 / n, 0) }));
    if (Math.abs(blocks.reduce((s, b) => s + b.r, 0) - total) > 1e-9 * total)
        return;
    let hasResult = false;
    for (const v of values) {
        const lead = v.left.split(/[,;。]/).at(-1) ?? '';
        const near = (x) => Math.abs(x - v.value) <= 1e-9 * Math.max(Math.abs(x), Math.abs(v.value));
        if (v.unit === 'A' && near(current) || v.unit === 'V' && near(supply.value))
            continue;
        if (v.unit !== 'Ω')
            return;
        if (v.id) {
            if (!edges.some(e => e.kind === 'resistor' && e.id.toLowerCase() === v.id.toLowerCase() && near(e.value)))
                return;
            continue;
        }
        if (whole.test(lead)) {
            if (!near(total))
                return;
            hasResult = true;
        }
        else if (parallel.test(lead)) {
            if (!blocks.some(b => b.size > 1 && near(b.r)))
                return;
            hasResult = true;
        }
        else if (/干路|串联|串的|加上|series resistor/i.test(lead)) {
            if (!blocks.some(b => b.size === 1 && near(b.r)))
                return;
        }
        else if (!edges.some(e => e.kind === 'resistor' && near(e.value)))
            return;
    }
    if (!hasResult)
        return;
    const say = zh ? `总电阻是 ${metric(total, 'Ω')}，干路电流是 ${metric(current, 'A')}。` :
        `The total resistance is ${metric(total, 'Ω')} and the supply current is ${metric(current, 'A')}.`;
    return { steps: [{ do: { type: 'revise', target: scene.id, focus: [supply.id] }, say }] };
}
//# sourceMappingURL=circuit-arithmetic.js.map