import { add, complement, fail, mul, read, sub } from './chance-mass.js';
import { distinct, exists, nameOf, oneOf } from './chance-shape.js';
/** The part of an event outside the given set is sometimes unknown. Keep it unknown. */
export function pair(spec, definitions) {
    if (definitions.length !== 2 || spec.left === spec.right || definitions.some(p => [p.members, p.axis, p.cut, p.test, p.coin, p.english].some(exists)))
        fail('pair 要配两个单独的 event，填写已知概率。Use two named probability events for a pair.');
    const x = definitions.find(p => p.id === spec.left), y = definitions.find(p => p.id === spec.right);
    if (!x || !y)
        fail('left、right 要引用已经定义的事件。Reference both named events.');
    const a = nameOf(x), b = nameOf(y);
    distinct([a, b]);
    const pa = exists(x.prob) ? read(x.prob, x.id + '.prob') : undefined;
    const pb = exists(y.prob) ? read(y.prob, y.id + '.prob') : undefined;
    if (!pa && !pb)
        fail('还需至少一个事件的概率。Give at least one marginal.');
    const kind = oneOf(spec, ['both', 'aGivenB', 'bGivenA', 'independent']);
    const supplied = kind === 'independent' ? undefined : read(spec[kind], spec.id + '.' + kind);
    if (kind === 'independent' && (spec.independent !== true || !pa || !pb))
        fail('只有明确给出独立和两个边缘概率时，才用乘法。To use independence, supply both marginals and independent:true.');
    if (kind === 'aGivenB' && !pb?.n || kind === 'bGivenA' && !pa?.n)
        fail('要使用给出的条件概率，需要已知且大于 0 的条件概率分母。Supply a positive conditioning probability.');
    const both = kind === 'independent' ? mul(pa, pb) : kind === 'aGivenB' ? mul(pb, supplied) : kind === 'bGivenA' ? mul(pa, supplied) : supplied;
    const aOnly = pa ? sub(pa, both) : undefined, bOnly = pb ? sub(pb, both) : undefined;
    const any = pa && pb ? sub(add(pa, pb), both) : (pa ?? pb);
    if (aOnly && aOnly.n < 0n || bOnly && bOnly.n < 0n || any.n > any.d)
        fail('交集不能比任一事件大，并集不能超过 1。Check the intersection and union bounds.');
    const atoms = [{ id: 'ab', part: spec.id, name: a.name + ' ∩ ' + b.name, mass: both }];
    const l = [true], r = [true];
    if (aOnly) {
        atoms.push({ id: 'aOnly', part: x.id, name: a.name + ' ∩ ¬' + b.name, mass: aOnly });
        l.push(true);
        r.push(false);
    }
    if (bOnly) {
        atoms.push({ id: 'bOnly', part: y.id, name: '¬' + a.name + ' ∩ ' + b.name, mass: bOnly });
        l.push(false);
        r.push(true);
    }
    atoms.push({ id: 'rest', part: spec.id, name: pa && pb ? '¬' + a.name + ' ∩ ¬' + b.name : '¬' + (pa ? a.name : b.name), mass: complement(any) });
    l.push(pa ? false : undefined);
    r.push(pb ? false : undefined);
    return { mode: 'pair', atoms, rows: [], cols: [], branches: [],
        events: [{ ...a, kind: 'event', mask: l }, { ...b, kind: 'event', mask: r }],
        pair: { id: spec.id, a, b, pa, pb, both, kind, supplied } };
}
//# sourceMappingURL=chance-pair.js.map