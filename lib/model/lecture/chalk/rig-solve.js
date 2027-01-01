import { action, build, sumLoads } from './rig-action.js';
import { choose, geometry, isCouple, length, ref, resolve, small, sub, tol } from './rig-geo.js';
const eps = 2e-11;
function equilibrium(s, total) {
    const { channels } = s, n = channels.length;
    if (!n)
        return { status: 'none', answers: [] };
    // Use the first constraint as the moment centre for numerical work. The
    // reference selected by the learner affects displayed moments, not rank.
    const near = { ...s, origin: channels[0].a };
    total = sumLoads(s.loads.map(a => action(near, a.p, a.a, a.force, a.couple)));
    const radii = channels.map(c => length(sub(c.a, near.origin)));
    const radius = Math.max(...radii) || Math.max(...s.beams.map(b => b.len), 1);
    const matrix = [
        [...channels.map(c => c.f.x), -total.f.x],
        [...channels.map(c => c.f.y), -total.f.y],
        [...channels.map(c => c.c || action(near, c.p, c.a, c.f).m / radius), -total.m / radius],
    ];
    const strength = Math.max(total.strength, total.max / radius, Math.abs(total.m) / radius);
    const pivots = [];
    let nearly = false;
    for (let j = 0; j < n && pivots.length < 3; j++) {
        const i = pivots.length;
        let k = i;
        for (let h = i + 1; h < 3; h++)
            if (Math.abs(matrix[h][j]) > Math.abs(matrix[k][j]))
                k = h;
        const v = matrix[k][j];
        if (Math.abs(v) < eps) {
            if (v !== 0)
                nearly = true;
            continue;
        }
        if (Math.abs(v) < 1e-8)
            nearly = true;
        const g = matrix[k].map(x => x / v);
        matrix[k] = matrix[i];
        matrix[i] = g;
        for (let h = 0; h < 3; h++)
            if (h !== i) {
                const row = matrix[h], q = row[j];
                matrix[h] = row.map((x, m) => x - q * g[m]);
            }
        pivots.push(j);
    }
    if (nearly)
        return { status: 'singular', answers: [] };
    for (let i = pivots.length; i < 3; i++)
        if (Math.abs(matrix[i][n]) > tol(strength))
            return { status: 'inconsistent', answers: [] };
    if (pivots.length < n)
        return { status: 'indeterminate', answers: [] };
    const answers = [];
    for (const [i, c] of channels.entries()) {
        const v = small(matrix[i][n], strength) * (c.c ? radius : 1);
        if (c.positive && v < 0)
            return { status: c.p.kind === 'roller' ? 'lift' : 'slack', answers: [], failed: c };
        const a = action(s, c.p, c.a, { x: v * c.f.x, y: v * c.f.y }, c.c * v);
        if (c.b)
            a.b = c.b;
        a.solved = true;
        a.signed = v;
        answers.push({ channel: c, value: v, force: a });
    }
    const residual = sumLoads([...s.loads, ...answers.map(x => x.force)]);
    if (residual.m !== 0 || residual.f.x !== 0 || residual.f.y !== 0)
        return { status: 'singular', answers: [] };
    return { status: n === 3 ? 'ok' : 'under', answers };
}
const answerOrder = (c) => c.mode === 'axial' ? 0 : c.mode === 'y' ? 1 : c.mode === 'couple' ? 2 : 3;
export const isReact = (s, p) => s.channels.some(c => c.id === p.id);
export function solve(source) {
    const s = build(geometry(resolve(source)));
    if (s.config?.magnitude !== undefined && typeof s.config.magnitude !== 'boolean')
        throw Error('magnitude 字段为布尔值 / use a boolean');
    const total = sumLoads(s.loads), solution = equilibrium(s, total);
    const focus = s.source.focus?.map(id => s.source.parts.find(p => p.id === id));
    const target = s.config?.target === undefined ? undefined : ref(s.config.target);
    const specific = s.parts.find(p => p.id === target);
    if (target && (!specific || !isReact(s, specific) && !s.loads.some(a => a.id === target)))
        throw Error('请把 target 指向力、力偶或支座 / target a load or support');
    const natural = specific ? isReact(s, specific) : s.channels.length > 0;
    const ask = choose(s.config?.ask ?? (natural ? 'reaction' : s.loads.length > 1 ? 'sum' : 'moment'), ['arm', 'moment', 'sum', 'reaction', 'balance', 'force', 'extension'], 'ask');
    if (specific && isReact(s, specific) && !['reaction', 'balance'].includes(ask))
        throw Error('未知支承力请用 reaction 求解 / choose reaction for an unknown support force');
    const active = s.loads.find(a => a.id === target) ?? s.loads.find(a => a.id === focus?.[0]?.id);
    const selected = active ?? (ask === 'sum' || ask === 'balance' ? s.loads.find(a => a.m !== 0) : undefined) ?? s.loads[0];
    if (ask === 'arm' && selected && (isCouple(selected.p) || selected.magnitude === 0))
        throw Error('零力或纯力偶没有唯一作用线 / choose a nonzero force for its arm');
    if (ask === 'force' && selected && !['spring', 'weight', 'distributed'].includes(selected.p.kind))
        throw Error('这里求的是弹力、重力或分布力的合力 / choose spring, weight or a distributed load');
    if (ask === 'extension' && selected?.p.kind !== 'spring')
        throw Error('伸长量需选弹簧 / choose a spring');
    const order = solution.answers.slice().sort((a, b) => answerOrder(a.channel) - answerOrder(b.channel));
    const component = s.config?.component === undefined ? undefined : choose(s.config.component, ['x', 'y', 'axial', 'couple'], 'component');
    const wants = (c) => (!target || target === c.id) && (!component || c.mode === component);
    if (ask === 'reaction' && (target || component) && !s.channels.some(wants))
        throw Error('没有对应的未知反力分量 / choose an unknown reaction component');
    const result = order.find(a => wants(a.channel));
    const subject = specific ?? (ask === 'reaction' ? result?.channel.p ?? s.channels[0]?.p : selected?.p);
    const end = s.channels.length && (ask === 'reaction' || ask === 'balance') ? 3 : s.loads.length ? 2 : 0;
    const at = s.source.at ?? end;
    if (!Number.isInteger(at) || at < 0 || at > end)
        throw Error('at 取 0…' + end + ' / select a valid step');
    const components = !!selected && selected.force.x !== 0 && selected.force.y !== 0;
    return { ...s, total, solution, selected, subject, result, ask, end, at, final: at === end, components };
}
export const phase = (r, hidden) => hidden ? 0 : r.at;
export function validate(scene) {
    try {
        const r = solve(scene);
        if (scene.guess && (!r.final || !canPredict(r)))
            return ['预测时请选可算的末帧 / select a final step with a defined result'];
        return [];
    }
    catch (e) {
        return [e instanceof Error ? e.message : '请检查载荷和支点 / check forces and supports'];
    }
}
export function canPredict(r) {
    if (r.ask === 'moment' && r.selected && isCouple(r.selected.p))
        return false;
    if (r.ask === 'sum' && r.loads.length === 1 && isCouple(r.loads[0].p))
        return false;
    return !!reading(r);
}
export function reading(r) {
    const a = r.selected, m = r.u + '·' + r.l;
    if (r.ask === 'arm' && a?.offset !== undefined)
        return { value: a.offset, unit: r.l };
    if (r.ask === 'moment' && a)
        return { value: r.config?.magnitude ? Math.abs(a.m) : a.m, unit: m };
    if (r.ask === 'sum' && a)
        return { value: r.total.m, unit: m };
    if (r.ask === 'force' && a)
        return { value: a.signed ?? a.magnitude, unit: r.u };
    if (r.ask === 'extension' && a && a.delta !== undefined)
        return { value: a.delta, unit: r.l };
    if (r.ask === 'reaction' && r.result)
        return { value: r.result.value, unit: r.result.channel.c ? m : r.u };
    if (r.ask === 'balance' && r.channels.length && ['ok', 'under', 'inconsistent', 'slack', 'lift'].includes(r.solution.status))
        return { value: r.solution.answers.length ? 1 : 0, unit: '' };
    if (r.ask === 'balance' && !r.channels.length && a) {
        const z = r.total;
        return { value: z.m === 0 && length(z.f) === 0 ? 1 : 0, unit: '' };
    }
}
//# sourceMappingURL=rig-solve.js.map