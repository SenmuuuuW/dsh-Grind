import { fmt, pair, percent } from './quantum-base.js';
import { thermal, thermalStudy } from './quantum-thermal.js';
import { chance, recombine, sequence } from './quantum-evolve.js';
import { length } from './quantum-program.js';
export function solve(scene) {
    return scene.parts.some(p => p.kind === 'bath' || p.kind === 'level') ? thermal(scene) : sequence(scene);
}
export const vector = (v) => `(${v.map(x => Math.abs(x) < 1e-14 ? '0' : fmt(x, 4)).join(', ')})`;
export function axisName(p) {
    return Array.isArray(p.axis) ? `[${p.axis.join(',')}]` : p.axis !== undefined ? String(p.axis) :
        `θ ${p.theta}° φ ${p.phi ?? 0}°`;
}
export function seconds(time) {
    const abs = Math.abs(time);
    const units = [[1, 's'], [1e3, 'ms'], [1e6, 'μs'], [1e9, 'ns'], [1e12, 'ps'], [1e15, 'fs']];
    for (const [a, s] of units)
        if (!abs || a * abs >= 1 - 1e-12)
            return `${fmt(time * a)} ${s}`;
    return `${fmt(time)} s`;
}
export function component(p, path, zh) {
    const z = pair(zh), axis = axisName(p);
    switch (p.kind) {
        case 'spin': return z(`制备 ${axis}`, `Prepare ${axis}`) + (p.length === undefined ? '' : ` · |r|=${p.length}`);
        case 'path': return z(`${p.port} 口入射`, `Input ${p.port}`);
        case 'rotate': return z(`绕 ${axis} 转 ${p.angle}°`, `Rotate ${p.angle}° about ${axis}`);
        case 'evolve': {
            const speed = p.freq !== undefined ? `${p.freq} Hz` : p.omega !== undefined ? `ω=${p.omega} rad/s` :
                `Δ=${p.gap} ${p.unit}`;
            return `${axis} · ${speed} · ${seconds(Number(p.time))}`;
        }
        case 'phase': return z(`${p.arm ?? 'B'} 臂相移 ${p.angle}°`, `Phase ${p.angle}° on ${p.arm ?? 'B'}`);
        case 'splitter': return (p.inverse ? z('反向分束', 'Inverse splitter') : z('分束', 'Splitter')) + ` · R=${percent(Number(p.reflectance), 4)}`;
        case 'dephase': return (path ? z('路径退相位', 'Path dephasing') : z(`沿 ${axis} 退相位`, `Dephase along ${axis}`)) + ` · η=${p.visibility}`;
        case 'measure': {
            const keep = p.keep === 'plus' ? (path ? 'A' : '+') : p.keep === 'minus' ? (path ? 'B' : '−') : '';
            return (path ? z('探测 A / B', 'Detect A / B') : z(`测 ${axis}`, `Measure ${axis}`)) +
                (keep ? z(` · 只留 ${keep}`, ` · keep ${keep}`) : '');
        }
        case 'trials': return z(`重新制备 ${p.count} 次 · 种子 ${p.seed ?? 17}`, `${p.count} fresh preparations · seed ${p.seed ?? 17}`);
        default: return p.id;
    }
}
export function detector(op, path) {
    return path ? 'A' : `+ | ${axisName(op.p)}`;
}
/** A final detector reports probabilities conditional on reaching it. A preparation without a detector previews the z basis. */
export function reading(t) {
    if (t.last?.op.p.kind === 'measure')
        return {
            p: t.last.plus,
            label: detector(t.last.op, t.type === 'path'),
            reach: t.last.reach,
        };
    return { p: t.state ? chance(t.state) : null, label: t.type === 'path' ? 'A' : '+ | z', reach: t.survival };
}
function message(t, zh) {
    const z = pair(zh), path = t.type === 'path', last = t.last, shot = t.tally;
    const [a, b] = path ? ['A', 'B'] : ['+', '−'];
    if (shot.total) {
        if (shot.total === 1) {
            const event = shot.outcomes[0];
            if (!event)
                return z('这次在中途被筛掉了，末端没有记录。', 'This trial was filtered out before the final detector.');
            return z(`这次只记下 ${event === 1 ? a : b}。重复时，每次都要从最初制备的状态出发。`, `Only ${event === 1 ? a : b} was recorded. Each trial starts with a fresh preparation.`);
        }
        return z('横条表示理论概率。点表示每次试验的记录，次数有限，比例会有波动。', 'The bar shows the theoretical probability. The dots record individual trials, whose frequencies can fluctuate.');
    }
    if (!last)
        return path ? z('先认清输入口。两条线表示可走的路径，光子还没被探测。', 'Locate the input port. The lines show possible paths, before any detection.') :
            z('箭头表示制备后的状态。下面给出沿 z 轴测量时的概率。', 'The arrow shows the prepared state. The bar previews a z measurement.');
    if (!last.reach)
        return z('上一道筛选没有留下粒子。末端的条件概率没有定义。', 'No particles survived. The final conditional probability is undefined.');
    if (!last.surviving)
        return z('选中的结果概率为 0，这一路没有粒子可继续测量。', 'The selected result is impossible. No particles continue along this branch.');
    const op = last.op, k = op.p.kind;
    if (k === 'measure') {
        if (op.keep)
            return z('只把选中的结果送往下一步。留意剩下的比例。', 'Only the selected result proceeds. Check the fraction that remains.');
        if (path) {
            const prior = t.steps.at(-2);
            if (prior && recombine(prior)) {
                const earlier = t.steps.slice(0, -2);
                if (!earlier.some(s => s.op.p.kind === 'splitter'))
                    return z('这里仅分束一次。R 表示切换到另一路的概率。', 'There is only one splitter. R is the probability of switching paths.');
                const start = earlier.findLastIndex(s => s.op.p.kind === 'splitter');
                const arms = earlier.slice(start + 1);
                if (arms.some(s => s.op.p.kind === 'measure' || s.op.p.kind === 'dephase' && s.op.visibility === 0))
                    return z('两臂之间的相干性已消失。合束时只加各路贡献的概率，改相位也不会改变读数。', 'The paths have lost coherence. Add their probability contributions. A phase shift no longer changes this reading.');
                if (earlier.some(s => s.op.p.kind === 'measure' || s.op.p.kind === 'dephase' && s.op.visibility < 1))
                    return z('合束时的总概率由两路概率贡献和剩余的干涉项组成。', 'The total is the two path contributions plus the remaining interference term.');
                return z('两路在末块分束器相遇。先合成振幅再取模平方，单次只会记录一个出口。', 'Combine amplitudes before squaring at the final splitter. One detection gives just one port.');
            }
            return z('保留两路记录。测出了路径，下一步就没有原来的相干叠加。', 'Retain both outcomes. Resolving the path removes the original coherence.');
        }
        if (last.plus === 0 || last.plus === 1)
            return z('入射态已经沿测量轴或反向，只有一个可能结果。', 'The incoming state is aligned or anti-aligned. There is only one outcome.');
        return z('两种结果都保留。蓝箭头是测前状态，橙标记是忽略结果后的平均。', 'Both outcomes are kept. Blue marks the incoming state, orange the ensemble after measurement.');
    }
    if (k === 'dephase')
        return z('退相位缩短垂直于这根轴的分量，沿轴的分量不变。', 'Dephasing shortens the transverse component while preserving the axial component.');
    if (k === 'phase')
        return z('只改一路的相位，这一步的两路概率不变。等到重新合束，差别才显出来。', 'A phase shift leaves both path probabilities unchanged until the arms are recombined.');
    if (k === 'splitter')
        return z('分束器把两路振幅重新组合。R 是反射概率。', 'The splitter combines path amplitudes. R is the reflection probability.');
    if (k === 'evolve')
        return z(`已经演化 ${seconds(Number(op.p.time) * last.progress)}。绕固定方向进动，沿轴分量不变。`, `After ${seconds(Number(op.p.time) * last.progress)}, the component along the rotation axis stays fixed.`);
    return z(`当前转过 ${fmt(op.angle * last.progress)}°。换一下旋转顺序，再看末端读数。`, `Rotated by ${fmt(op.angle * last.progress)}°. Compare the final reading after changing the order.`);
}
export function study(scene, zh) {
    const t = solve(scene);
    if (t.kind === 'thermal')
        return thermalStudy(scene, t, zh);
    const path = t.type === 'path', z = pair(zh), r = reading(t);
    const facts = [component(t.initial, path, zh)];
    for (const s of t.steps) {
        const p = s.op.p;
        facts.push(`${p.id} · ${component(p, path, zh)}` + (s.progress === 1 ? '' : ` · ${percent(s.progress)}`) +
            (p.kind === 'measure' && s.plus !== null ? ` · P(${detector(s.op, path)})=${percent(s.plus, 5)} · ${z('保留', 'retained')} ${percent(s.surviving, 5)}` : ''));
    }
    if (t.state)
        facts.push(`r = ${vector(t.state)} · |r|=${fmt(length(t.state))}`);
    if (r.p !== null)
        facts.push(`P(${r.label})=${percent(r.p, 5)} · ${z('到达', 'reach')} ${percent(r.reach, 5)}`);
    const shot = t.tally;
    if (shot.total)
        facts.push(`${z('模拟样本', 'Simulated trials')} n=${shot.total} · ${path ? 'A' : '+'}=${shot.up} · ${path ? 'B' : '−'}=${shot.down} · ${z('未到达', 'lost')}=${shot.lost} · seed=${t.seed}`);
    return { end: t.end, facts, caption: message(t, zh), prediction: (scene.guess || scene.track) && r.p !== null ?
            { label: `P(${r.label})`, value: r.p * 100, unit: '%' } : undefined };
}
//# sourceMappingURL=quantum-solve.js.map