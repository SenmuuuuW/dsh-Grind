import { ordinalEvent } from './chance-rule.js';
import { draws } from './chance-draw.js';
import { columns } from './chance-grid.js';
import { pair } from './chance-pair.js';
import { eq, fail, mul, normalized, one, ratio, read, sum } from './chance-mass.js';
import { distinct, exists, nameOf } from './chance-shape.js';
const fields = {
    point: ['name', 'count', 'weight', 'prob'], event: ['name', 'members', 'prob', 'axis', 'test', 'cut', 'coin', 'english'],
    draw: ['replace'], row: ['name', 'stock', 'second', 'uniform', 'counts', 'units', 'joint', 'prior', 'rest', 'hit', 'rates'], col: ['name'],
    pair: ['left', 'right', 'both', 'aGivenB', 'bGivenA', 'independent'],
    ask: ['target', 'given', 'op', 'not', 'notGiven', 'unit', 'total'],
};
const operations = ['event', 'conditional', 'joint', 'union', 'independent'];
function points(parts) {
    if (!parts.length || parts.length > 64)
        fail('请点出 1–64 个样本点。Supply 1–64 outcomes.');
    const styles = new Set(parts.map(p => {
        const keys = ['count', 'weight', 'prob'].filter(k => exists(p[k]));
        if (keys.length > 1)
            fail(p.id + ' 的权重只能给一种。Give one kind of weight per outcome.');
        return keys[0] ?? 'uniform';
    }));
    if (styles.size !== 1)
        fail('每个样本点都用同一种计量方法。Use one weighting scheme throughout.');
    const style = [...styles][0];
    const atoms = parts.map(p => {
        const amount = style === 'uniform' ? one : read(p[style], p.id + '.' + style, style === 'prob' ? 'probability' : style === 'count' ? 'count' : 'weight');
        return { ...nameOf(p), part: p.id, mass: amount };
    });
    if (style === 'prob')
        normalized(atoms.map(t => t.mass), '样本点');
    distinct(atoms);
    return { mode: style === 'prob' ? 'joint' : style === 'count' ? 'count' : style === 'weight' ? 'weight' : 'uniform', atoms,
        events: atoms.map((t, i) => ({ id: t.id, name: t.name, kind: 'point', mask: atoms.map((_, k) => i === k) })),
        rows: [], cols: [], branches: [] };
}
function partition(parts) {
    const kinds = (k) => parts.filter(p => p.kind === k);
    const pts = kinds('point'), rows = kinds('row'), cols = kinds('col'), pairs = kinds('pair'), events = kinds('event');
    if (Number(pts.length > 0) + Number(rows.length + cols.length > 0) + Number(pairs.length > 0) !== 1 || pairs.length > 1)
        fail('请用样本点、行列表或一组二事件关系来列样本空间。Choose outcomes, a table, or one event pair.');
    if (pairs.length && kinds('draw').length)
        fail('事件关系和两次抽取需分别填写。Separate the pair and the draw.');
    if (pairs.length)
        return pair(pairs[0], events);
    const spec = kinds('draw');
    if (spec.length > 1 || spec.length && !rows.length || !spec.length && rows.some(p => exists(p.stock) || exists(p.second)))
        fail('两次抽取需一个 draw 并给每行 stock 和 second。Use a draw for paired stocks.');
    const space = pts.length ? points(pts) : spec[0] ? draws(rows, cols, spec[0]) : columns(rows, cols);
    const choices = new Map(space.events.map(e => [e.id, e.mask]));
    if (rows.length)
        space.atoms.forEach((t, i) => choices.set(t.id, space.atoms.map((_, j) => i === j)));
    distinct(events.map(nameOf));
    for (const p of events) {
        if (p.axis !== undefined) {
            space.events.push(ordinalEvent(p, space));
            continue;
        }
        if (!Array.isArray(p.members) || exists(p.prob) || [p.test, p.cut, p.coin, p.english].some(exists))
            fail(p.id + ' 需要 members 数组，引用样本点或行列。Give member IDs.');
        const mask = space.atoms.map(() => false);
        const members = new Set();
        for (const id of p.members) {
            if (typeof id !== 'string' || !choices.has(id))
                fail(p.id + ' 含未知成员。请用点名、行列 id 或 行id:列id。Unknown sample outcome.');
            if (members.has(id))
                fail(p.id + ' 重复列出 ' + id + '。A member appears more than once.');
            members.add(id);
            choices.get(id).forEach((yes, i) => { if (yes)
                mask[i] = true; });
        }
        space.events.push({ ...nameOf(p), kind: 'event', mask });
    }
    return space;
}
export function setup(scene) {
    const ids = new Set();
    for (const p of scene.parts) {
        if (!Object.hasOwn(fields, p.kind))
            fail('未识别 ' + p.kind + '。Use point, event, row, col, pair or ask.');
        if (ids.has(p.id))
            fail('重复 id ' + p.id + '。Duplicate ID.');
        ids.add(p.id);
        const allowed = fields[p.kind];
        const extra = Object.keys(p).filter(k => k !== 'id' && k !== 'kind' && !allowed.includes(k));
        if (extra.length)
            fail(p.id + ' 不支持 ' + extra.join(', ') + '。Allowed: ' + allowed.join(', ') + '.');
    }
    const asks = scene.parts.filter(p => p.kind === 'ask');
    if (asks.length !== 1)
        fail('每张图用一个 ask 指明所求。Use one ask.');
    const ask = asks[0], space = partition(scene.parts);
    const total = sum(space.atoms.map(t => t.mass));
    if (!total.n)
        fail('所有格的总量为 0，不能构成分布。The whole space has zero mass.');
    const unit = ask.unit;
    if (unit !== undefined && (typeof unit !== 'string' || !unit.trim() || unit.length > 16))
        fail('单位要用简短名称。Use a short unit.');
    if (exists(ask.total) && space.mode !== 'joint' && space.mode !== 'tree' && space.mode !== 'pair')
        fail('只有概率表可用 total 折算期望数。Use total only with probabilities.');
    const expected = exists(ask.total) ? read(ask.total, ask.id + '.total', 'count') : undefined;
    if (expected && !expected.n)
        fail('折算样本数要大于 0。Use a positive total for expected counts.');
    const target = space.events.find(e => e.id === ask.target) ?? fail('target 要指向一个事件、行、列或点。Unknown target.');
    const given = space.events.find(e => e.id === ask.given);
    const op = ask.op ?? (given ? 'conditional' : 'event');
    if (typeof op !== 'string' || !operations.includes(op))
        fail('op 可选 ' + operations.join(', ') + '.');
    if ((op !== 'event' || exists(ask.given)) && !given)
        fail('请用 given 指明第二个事件。Select a second event.');
    if ([ask.not, ask.notGiven].some(x => x !== undefined && typeof x !== 'boolean'))
        fail('补集标志请用 true 或 false。Use a boolean for complements.');
    return { ...space, askId: ask.id, total, unit, expected, target, given, op: op, negate: ask.not === true, negateGiven: ask.notGiven === true };
}
const and = (x, y) => x === false || y === false ? false : x && y ? true : undefined;
const or = (x, y) => x || y ? true : x === false && y === false ? false : undefined;
function flags(s, e, negate) {
    return e ? e.mask.map(v => v === undefined ? undefined : negate ? !v : v) : s.atoms.map(() => true);
}
const select = (s, mask) => sum(s.atoms.filter((_, i) => mask[i] === true).map(t => t.mass));
const unknown = (s, mask) => s.atoms.some((t, i) => mask[i] === undefined && t.mass.n !== 0n);
export function calculate(s) {
    const target = flags(s, s.target, s.negate), given = flags(s, s.given, s.negateGiven);
    const all = s.atoms.map(() => true);
    const keep = s.op === 'conditional' ? given : all;
    const hit = s.op === 'event' ? target : target.map((v, i) => s.op === 'union' ? or(v, given[i]) : and(v, given[i]));
    const left = unknown(s, target) ? undefined : ratio(select(s, target), s.total);
    const right = unknown(s, given) ? undefined : ratio(select(s, given), s.total);
    const missing = unknown(s, keep) || unknown(s, hit) || s.op === 'independent' && (!left || !right);
    const denom = select(s, keep), numer = select(s, hit);
    const issue = missing ? 'unknown' : denom.n === 0n ? 'zero' : undefined;
    const answer = issue ? undefined : ratio(numer, denom);
    const product = left && right ? mul(left, right) : undefined;
    const independent = product && answer && s.op === 'independent' ? eq(product, answer) : undefined;
    const weight = (q) => s.expected ? mul(q, s.expected) : q;
    return { ...s, keep, hit, left, right, issue, denom, numer, answer, product, independent, weight,
        asProbability: s.mode === 'joint' || s.mode === 'tree' || s.mode === 'pair' };
}
export const evaluate = (scene) => calculate(setup(scene));
export const end = 3;
//# sourceMappingURL=chance-model.js.map