import { chain } from './matter-molecule.js';
import { countOf, normalize, parseFormula } from './matter-formula.js';
import { aliases, structureTopic } from './matter-read.js';
const structures = new Map([
    ['CO2', 'O=C=O'], ['O2', 'O=O'], ['N2', 'N≡N'], ['H2', 'H-H'], ['Cl2', 'Cl-Cl'], ['Br2', 'Br-Br'], ['F2', 'F-F'], ['I2', 'I-I'],
    ['C2H6', 'CH3-CH3'], ['C2H4', 'CH2=CH2'], ['C2H2', 'CH≡CH'], ['C2H5OH', 'CH3-CH2-OH'], ['C2H4O2', ''],
    ['CH4O', 'CH3-OH'], ['CH3OH', 'CH3-OH'], ['CH3OCH3', 'CH3-O-CH3'], ['H2O2', 'H-O-O-H'], ['H2CO', 'H2C=O'], ['CH2O', 'H2C=O'],
]);
const names = new Map([
    ...aliases, ['水分子', 'H2O'], ['乙烷', 'C2H6'], ['乙烯', 'C2H4'], ['乙炔', 'C2H2'], ['hydrogen peroxide', 'H2O2'], ['氨分子', 'NH3'],
    ['过氧化氢', 'H2O2'], ['氧分子', 'O2'], ['氢分子', 'H2'], ['氮分子', 'N2'], ['dimethyl ether', 'CH3OCH3'], ['ammonium', 'NH4^+'], ['铵根', 'NH4^+'],
]);
const combined = [...names.keys()].filter(n => n.length > 1).sort((a, b) => b.length - a.length).join('|');
const unknown = '分子式通常不能唯一确定连接。请给结构简式，例如 CH3–O–CH3。Supply the actual connectivity, e.g. CH3–O–CH3.';
function skeleton(raw, prefix) {
    if (/[-–—≡=#]/.test(raw.replace(/\^?\d*[+-]$/, '')))
        return chain(raw, prefix);
    if (structures.get(raw))
        return chain(structures.get(raw), prefix);
    const f = parseFormula(raw);
    // Common H/halogen-terminated molecules with one heavy center, shown as a schematic.
    const terminal = ['H', 'F', 'Cl', 'Br', 'I'];
    const core = [...f.atoms.keys()].filter(k => !terminal.includes(k));
    if (core.length === 0 && f.atoms.size === 2 && countOf(f.atoms, 'H') === 1 && !f.charge)
        return chain(raw, prefix);
    if (core.length !== 1 || countOf(f.atoms, core[0]) !== 1)
        throw new Error(unknown);
    const body = [{ id: prefix + '1', kind: 'atom', symbol: core[0], charge: f.charge }];
    let n = 1;
    for (const x of terminal)
        for (let i = 0; i < countOf(f.atoms, x); i++) {
            if (n > 4)
                throw new Error(unknown);
            const id = prefix + (++n);
            body.push({ id, kind: 'atom', symbol: x }, { id: prefix + 'b' + n, kind: 'bond', from: prefix + '1', to: id, order: 1 });
        }
    if (n === 1 && !f.charge && !/^[BCNOPS]$/.test(raw))
        throw new Error(unknown);
    return body;
}
export function readStructure(source) {
    const raw = normalize(source).replace(/[–—]/g, '-').replace(/(?<=[A-Za-z0-9])\s*([=#≡-])\s*(?=[A-Za-z])/g, '$1');
    if (/三维|空间构型|键角|极性|分子轨道|杂化|共振|3d|bond angle|geometry|hybridiz|resonance/i.test(raw))
        throw new Error('这里只能表示连接和电子计数，不能从线段推断真实键角、轨道或共振。Use an appropriate geometry or orbital view.');
    const explicit = raw.match(/(?<![A-Za-z0-9])(?:[A-Z][a-z]?\d*[-=#≡]?)+(?:\^\d*)?[+-]?(?![A-Za-z0-9])/g) ?? [];
    const list = explicit.filter(s => !/^(?:I|A|In|Is|An|To|Do|Of|As|We|By|Can|It|How|Am|My|Hi|Be|Me|If|No|At|So|On|Or|He|Bef|And|Why)$/.test(s));
    const byName = raw.match(new RegExp(combined, 'gi')) ?? [];
    for (const name of byName) {
        const f = names.get(name.toLowerCase());
        if (!list.includes(f))
            list.push(f);
    }
    if (!list.length && /(?:^|中|看|讲|请|解析|怎么画)水(?:的|分子|里|中|$)/.test(raw))
        list.push('H2O');
    const isomer = /同分异构|构造异构|isomers?/i.test(source);
    if (list.includes('C2H6O') || !list.length && isomer) {
        if (list.some(x => !['C2H6O', 'C2H5OH', 'CH3OCH3'].includes(x)))
            throw new Error(unknown);
        if (list.includes('C2H6O') && list.length === 2 && !isomer) {
            return { parts: skeleton(list.find(x => x !== 'C2H6O'), 'm') };
        }
        if (!list.length && /[\d]|[\u4e00-\u9fff](?:烷|醇|醚|酸|酯|糖)/.test(raw))
            throw new Error(unknown);
        return { parts: [...chain('CH3-CH2-OH', 'a'), ...chain('CH3-O-CH3', 'b')], example: !list.length, isomers: true };
    }
    if (!list.length) {
        if (/\d|[=≡#]|烷|烯|烃|醇|醚|酸|酮|酯|糖|苯|氰|离子|盐|硫|乙|氨基|甲基|核苷|蛋白|磷|乙炔|氮|氧化|hexane|benzene|ion\b|acid\b/.test(raw) || !structureTopic.test(raw))
            throw new Error(unknown);
        return { parts: skeleton(/三键|triple bond/i.test(raw) ? 'N2' : /双键|double bond/i.test(raw) ? 'O2' : 'H2O', 'm'), example: true };
    }
    if (list.length > 3 || raw.replace(/CH\d|[A-Z][a-z]?\d+|\b\d+[pds]\b/g, '').match(/\d+\s*(?:个|分子|种|molecules?)|[()]\d+/i))
        throw new Error(unknown);
    const parts = list.flatMap((s, i) => skeleton(s, 'm' + i + 'x'));
    return { parts, isomers: list.length === 2 && list.includes('C2H5OH') && list.includes('CH3OCH3') };
}
//# sourceMappingURL=matter-read-molecule.js.map