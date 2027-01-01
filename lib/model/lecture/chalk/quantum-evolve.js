import { compile, cross, dot, length, mult, sum, trig, Z } from './quantum-program.js';
/** Active rotation of a Bloch vector, with the radius (purity) unchanged. */
export function rotate(v, axis, angle) {
    const [c, s] = trig(angle);
    if (c === 1 && s === 0)
        return v;
    const r = sum(sum(mult(v, c), mult(cross(axis, v), s)), mult(axis, (1 - c) * dot(axis, v)));
    const n = length(r);
    return n ? mult(r, length(v) / n) : r;
}
export function transform(v, op, progress = 1) {
    if (op.p.kind === 'measure')
        return op.keep ? mult(op.axis, op.keep) : mult(op.axis, dot(v, op.axis));
    if (op.p.kind === 'dephase')
        return sum(mult(v, op.visibility), mult(op.axis, (1 - op.visibility) * dot(v, op.axis)));
    return rotate(v, op.axis, op.angle * progress);
}
/** P(+) = Tr[ρ(1+n·σ)/2]. Resolve roundoff only at parallel and antiparallel pure-state poles. */
export function chance(v, axis = Z) {
    const projection = dot(v, axis);
    const parallel = length(cross(v, axis)) < 16 * Number.EPSILON && Math.abs(length(v) - 1) < 16 * Number.EPSILON;
    if (parallel)
        return +(projection > 0);
    if (projection < -.95 && Math.abs(length(v) - 1) < 8 * Number.EPSILON)
        return length(sum(v, axis)) ** 2 / 4;
    return Math.min(1, Math.max(0, (1 + projection) / 2));
}
export function propagate(v, survival, op, progress = 1) {
    const plus = v ? chance(v, op.axis) : null;
    const p = plus === null ? 0 : op.keep === 1 ? plus : op.keep === -1 ? chance(v, mult(op.axis, -1)) : 1;
    const surviving = survival * p;
    const after = v && surviving ? transform(v, op, progress) : null;
    return { op, before: v, after, progress, plus, reach: survival, surviving };
}
function measuredCount(run) {
    const n = run.at - run.stageEnd;
    if (n <= 0 || !run.count)
        return 0;
    if (run.count <= 64 || n <= 8)
        return n;
    return 8 + Math.floor((n - 8) * (run.count - 8) / 56);
}
/** Each projective result prepares ±axis for later operations. Compile that transition only once. */
function channels(run) {
    const c = [];
    let up = run.root, down = run.root;
    for (const op of run.ops) {
        if (op.p.kind === 'measure') {
            c.push({ up: chance(up, op.axis), down: chance(down, op.axis), keep: op.keep });
            up = op.axis;
            down = mult(op.axis, -1);
        }
        else {
            up = transform(up, op);
            down = transform(down, op);
        }
    }
    return c;
}
// Match labs/statistics.ts for replay without importing the entire lab catalog into the board.
function draws(seed) {
    let x = seed;
    const next = () => { x = (Math.imul(1664525, x) + 1013904223) >>> 0; return (x + .5) / 4294967296; };
    for (let i = 0; i < 16; i++)
        next();
    return next;
}
function observe(run) {
    const total = measuredCount(run);
    const result = { total, lost: 0, up: 0, down: 0, outcomes: [], lastPath: [] };
    if (total === 0)
        return result;
    const random = draws(run.seed);
    const projected = channels(run);
    for (let i = 0; i < total; i++) {
        let sign = 1;
        for (let k = 0; k < projected.length; k++) {
            const c = projected[k], u = random();
            if (sign)
                sign = u < (sign === 1 ? c.up : c.down) ? 1 : -1;
            if (i === total - 1)
                result.lastPath.push(sign);
            // Counts are readings at the last detector, before any final postselection.
            if (k < projected.length - 1 && c.keep && sign !== c.keep)
                sign = 0;
        }
        if (!sign)
            result.lost++;
        else if (sign === 1)
            result.up++;
        else
            result.down++;
        result.outcomes.push(sign);
    }
    return result;
}
export function runProgram(program) {
    const steps = [];
    let state = program.root, survival = 1;
    for (const op of program.ops) {
        if (program.at <= op.start)
            break;
        const progress = Math.min(1, (program.at - op.start) / (op.finish - op.start));
        const step = propagate(state, survival, op, progress);
        steps.push(step);
        state = step.after;
        survival = step.surviving;
    }
    return { ...program, kind: 'sequence', steps, state, survival, last: steps.at(-1), tally: observe(program) };
}
export function sequence(s) {
    return runProgram(compile(s));
}
/** Inspect a phase shifter in situ while retaining every later component. */
export function fringe(run, partId, degrees) {
    let v = run.root, weight = 1;
    for (const op of run.ops) {
        const effective = op.p.id === partId ? { ...op, angle: (op.p.arm === 'A' ? -1 : 1) * degrees } : op;
        const step = propagate(v, weight, effective);
        if (op === run.ops.at(-1) && op.p.kind === 'measure')
            return step.plus;
        v = step.after;
        weight = step.surviving;
    }
    return v ? chance(v) : null;
}
export function recombine(step) {
    if (step.op.p.kind !== 'splitter' || !step.before)
        return;
    const r = Number(step.op.p.reflectance);
    const withoutPhase = (1 - r) * chance(step.before) + r * chance(step.before, mult(Z, -1));
    const crossTerm = Math.sqrt(r * (1 - r)) * step.before[1] * (step.op.p.inverse ? 1 : -1);
    return { withoutPhase, crossTerm, prob: withoutPhase + crossTerm };
}
//# sourceMappingURL=quantum-evolve.js.map