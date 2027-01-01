import { hill, superCharge } from './matter-formula.js';
/** Explicit atoms only. The formal-charge identity counts non-bonding electrons.
 * A deficit is a warning, not a claim about stability, radicals or an actual orbital. */
const valence = new Map([['H', 1], ['B', 3], ['C', 4], ['N', 5], ['O', 6], ['F', 7], ['Si', 4], ['P', 5], ['S', 6], ['Cl', 7], ['Br', 7], ['I', 7]]);
export const allowedAtoms = [...valence.keys()];
function readAtom(p) {
    if (typeof p.symbol !== 'string' || !valence.has(p.symbol))
        throw new Error('当前只核对这些元素的共价键和形式电荷。Explicit covalent structures support ' + allowedAtoms.join(', ') + '.');
    const charge = p.charge === undefined ? 0 : p.charge;
    if (typeof charge !== 'number' || !Number.isInteger(charge) || Math.abs(charge) > 4)
        throw new Error('形式电荷取 −4 到 +4 的整数。Formal charge must be an integer in −4…4.');
    if (p.x !== undefined || p.y !== undefined) {
        if (typeof p.x !== 'number' || typeof p.y !== 'number' || ![p.x, p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 100))
            throw new Error('原子坐标 x、y 一起写，范围 0–100。Supply both coordinates in 0–100.');
    }
    return { id: p.id, symbol: p.symbol, charge, x: p.x, y: p.y, links: [], valence: valence.get(p.symbol), shell: 0, bonded: 0, nonbond: 0, filled: false };
}
export const stick = (order) => ['', '–', '=', '≡'][order];
export function molecule(scene) {
    if (!scene.parts.length || scene.parts.some(p => p.kind !== 'atom' && p.kind !== 'bond'))
        throw new Error('结构图只组合 atom 和 bond。Use only atoms and bonds on a structural diagram.');
    const atoms = scene.parts.filter(p => p.kind === 'atom').map(readAtom), bonds = [];
    if (!atoms.length || atoms.length > 32)
        throw new Error('一张结构图放 1–32 个显式原子。Use 1–32 explicit atoms.');
    const positioned = atoms.filter(a => a.x !== undefined);
    if (new Set(positioned.map(a => String(a.x) + ',' + a.y)).size !== positioned.length)
        throw new Error('有两个原子完全重合，请分别给位置。Place atoms at distinct positions.');
    const indexed = new Map(atoms.map(p => [p.id, p]));
    for (const b of scene.parts.filter(p => p.kind === 'bond')) {
        const a = typeof b.from === 'string' && indexed.get(b.from), c = typeof b.to === 'string' && indexed.get(b.to);
        if (!a || !c || a.id === c.id)
            throw new Error('键的两端要指向不同的现有原子。Both ends must reference distinct atoms.');
        if (a.links.some(l => l.to === c.id))
            throw new Error('两原子间请改键级，别重复加键。Edit the existing bond order.');
        const order = b.order === undefined ? 1 : b.order;
        if (typeof order !== 'number' || ![1, 2, 3].includes(order))
            throw new Error('只画单、双、三键。Use bond order 1, 2 or 3.');
        a.links.push({ id: b.id, to: c.id, order });
        c.links.push({ id: b.id, to: a.id, order });
        bonds.push({ id: b.id, from: a.id, to: c.id, order });
    }
    for (const a of atoms) {
        a.bonded = a.links.reduce((n, l) => n + l.order, 0);
        a.nonbond = a.valence - a.charge - a.bonded;
        a.shell = 2 * a.bonded + a.nonbond;
        const target = a.symbol === 'H' ? 2 : 8;
        if (a.nonbond < 0 || a.shell > target)
            throw new Error(a.id + ' 的键级与形式电荷不符合这里的 2/8 电子模型。Bond order and formal charge exceed the duet/octet model.');
        a.filled = a.shell === target;
    }
    const seen = new Set();
    const components = [];
    for (const a of atoms) {
        if (seen.has(a.id))
            continue;
        const ids = [a.id], counts = new Map();
        let charge = 0, edges = 0, electrons = 0;
        seen.add(a.id);
        for (const id of ids) {
            const atom = indexed.get(id);
            counts.set(atom.symbol, (counts.get(atom.symbol) ?? 0) + 1);
            charge += atom.charge;
            electrons += atom.valence - atom.charge;
            edges += atom.links.reduce((n, l) => n + l.order, 0);
            for (const l of atom.links)
                if (!seen.has(l.to)) {
                    seen.add(l.to);
                    ids.push(l.to);
                }
        }
        components.push({ ids, formula: hill(counts) + superCharge(charge), charge, edges: edges / 2, electrons });
    }
    const total = atoms.reduce((sum, a) => sum + a.valence - a.charge, 0);
    const shared = bonds.reduce((sum, b) => sum + 2 * b.order, 0);
    const missing = atoms.filter(a => !a.filled);
    const end = atoms.length + 1, at = scene.at ?? end;
    const selected = atoms[at - 1];
    return { atoms, bonds, indexed, components, total, shared, missing, selected, end, at };
}
export function atomName(a) { return a.symbol + superCharge(a.charge); }
export function atomFacts(a, zh) {
    const name = atomName(a);
    const calc = a.valence + ' − ' + (a.charge < 0 ? '(' + a.charge + ')' : a.charge) + ' − ' + a.bonded + ' = ' + a.nonbond;
    return zh ? name + ' 的非键电子数为 ' + calc + '，周围共计 ' + a.shell + ' 个电子。' : name + ' has ' + calc + ' nonbonding electrons and ' + a.shell + ' electrons around it.';
}
export function moleculeStudy(m, zh) {
    const facts = m.bonds.map(b => b.id + ' ' + b.from + stick(b.order) + b.to);
    const formula = m.components.map(c => c.formula).join(' + ');
    const comparison = m.components.length === 2 && m.components[0].formula === m.components[1].formula;
    const all = m.components.length > 1 ? m.components.map(c => c.formula + ' · ' + (zh ? '价电子 ' : 'valence ') + c.electrons + ' · ' + (zh ? '共用 ' : 'shared ') + 2 * c.edges).join(' / ') : '';
    const msg = comparison ? (zh ? '两组的分子式都是 ' + m.components[0].formula + '。沿着键逐个比较它们各自连着谁。' : 'Both groups have formula ' + m.components[0].formula + '. Compare the neighbors along each bond.')
        : all || (zh ? '价电子共 ' + m.total + ' 个，成键用 ' + m.shared + ' 个，剩下 ' + (m.total - m.shared) + ' 个不成键。' : 'Of ' + m.total + ' valence electrons, ' + m.shared + ' are shared and ' + (m.total - m.shared) + ' are nonbonding.');
    const caption = m.at === 0 ? (zh ? '一条线代表 1 对共用电子。这里只画连接关系，不表示实际键角。' : 'Each line stands for one shared electron pair. This drawing shows connectivity, not bond angles.')
        : m.selected ? atomFacts(m.selected, zh) : m.missing.length ? (zh ? '这张图里还有原子不满足 2/8 电子规则。只核对画出的原子，不会自动补氢。' : 'Some atoms do not meet the duet/octet rule. Only explicit atoms count.') : msg;
    const prediction = m.bonds.length ? {
        label: zh ? '共用电子数' : 'Shared electrons',
        reason: zh ? m.shared / 2 + ' 对共用电子，每对有 2 个。' : m.shared / 2 + ' shared pair(s), 2 electrons per pair.',
        prompt: zh ? '这些键一共用了几个电子？' : 'How many electrons are shared in these bonds?', value: m.shared
    } : undefined;
    return { end: m.end, facts: [formula, ...m.at === 0 ? [] : [msg, ...(comparison ? [all] : [])], ...facts, caption], caption, prediction };
}
/** Unbranched condensed structural notation. Hydrogens are part of the written groups. */
export function chain(raw, prefix = 'm') {
    const parts = [];
    let id = 0, edge = 0, prev = '', bond = 1, left = raw.trim().replace(/\s+/g, '').replace(/[–—]/g, '-');
    const atom = (symbol) => {
        const name = prefix + (++id);
        parts.push({ id: name, kind: 'atom', symbol });
        return name;
    };
    const link = (from, to, order) => parts.push({ id: prefix + 'b' + (++edge), kind: 'bond', from, to, order });
    while (left.length) {
        // Distinguish explicit H–O–H from grouped H₃C–OH.
        const m = left.match(/^(?:(H)([1-4]?)(?=[BCNOFPSI]))?([A-Z][a-z]?)(?:H([1-4]?))?([=\-#≡]?)/);
        if (!m || !valence.has(m[3]))
            throw new Error('请写清每个键，例如 H–O–H 或 CH3–O–CH3。Use explicit linear connectivity.');
        const name = atom(m[3]);
        if (prev)
            link(prev, name, bond);
        const h = (m[1] ? Number(m[2] || 1) : 0) + (m[4] !== undefined ? Number(m[4] || 1) : 0);
        for (let i = 0; i < h; i++)
            link(name, atom('H'), 1);
        prev = name;
        bond = m[5] === '=' ? 2 : m[5] === '#' || m[5] === '≡' ? 3 : 1;
        left = left.slice(m[0].length);
        if (!left && m[5])
            throw new Error('有一个键缺了另一端。A bond is missing its other endpoint.');
        if (id > 32)
            throw new Error('结构超过 32 个原子。Use at most 32 explicit atoms.');
    }
    return parts;
}
//# sourceMappingURL=matter-molecule.js.map