/** Formula notation only. No reaction database or implicit products. */
export const symbols = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' '));
const below = '₀₁₂₃₄₅₆₇₈₉', above = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sub = (n) => String(n).replace(/\d/g, s => below[Number(s)]);
export const superCharge = (z) => z === 0 ? '' : (Math.abs(z) === 1 ? '' : String(Math.abs(z)).replace(/\d/g, s => above[Number(s)])) + (z > 0 ? '⁺' : '⁻');
export const signed = (n) => n < 0 ? '−' + Math.abs(n) : n > 0 ? '+' + n : '0';
export function normalize(source) {
    return source.trim()
        .replace(/\\(?:rightleftharpoons|leftrightarrow)/g, '⇌')
        .replace(/\\(?:left\b|right\b|,|;|!|\(|\)|\[|\])/g, '')
        .replace(/\\(?:mathrm|text|ce)\{([^{}]*)\}/g, '$1')
        .replace(/\\(?:to|longrightarrow|rightarrow|Rightarrow)\b|⟶|⇒|->|=>/g, '→')
        .replace(/\\(?:mathrm|text|ce)\{([^{}]*)\}/g, '$1')
        .replace(/[（）：，；＝＋−－]/g, c => ({ '（': '(', '）': ')', '：': ':', '，': ',', '；': ';', '＝': '=', '＋': '+', '−': '-', '－': '-' }[c]))
        .replace(/\^\{(\d*[+-])\}/g, '^$1')
        .replace(/_\{(\d+)\}|_(\d+)/g, '$1$2')
        .replace(/\\(?:mathrm|text|ce)\{([^{}]*)\}/g, '$1')
        .replace(/[₀-₉]/g, d => String(below.indexOf(d)))
        .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])/g, (_, n, s) => '^' + [...n].map(x => above.indexOf(x)).join('') + (s === '⁺' ? '+' : '-'))
        .replace(/⋅|\\cdot|•/g, '·')
        .replace(/\$/g, '');
}
const cap = 1_000_000;
const brackets = { '(': ')', '[': ']' };
function invalid(message) { throw new Error(message); }
function val(d) {
    if (!/^[1-9]\d{0,6}$/.test(d) || Number(d) > cap)
        invalid('Formula subscripts must be integers from 1 to 1000000.');
    return Number(d);
}
export const countOf = (atoms, x) => atoms.get(x) ?? 0;
function merge(out, atoms, k) {
    for (const [e, n] of atoms) {
        const sum = countOf(out, e) + n * k;
        if (sum > cap)
            invalid('Too many atoms of ' + e + ' for this board.');
        out.set(e, sum);
    }
}
function grouped(text) {
    let at = 0;
    const num = () => {
        const start = at;
        while (at < text.length && /\d/.test(text[at]))
            at++;
        return start === at ? 1 : val(text.slice(start, at));
    };
    function scan(close, depth) {
        if (depth > 8)
            invalid('Nested groups exceed 8 levels.');
        const atoms = new Map();
        while (at < text.length && text[at] !== close) {
            const c = text[at++];
            if (c === '(' || c === '[') {
                const block = scan(brackets[c], depth + 1);
                if (text[at++] !== brackets[c])
                    invalid('Unmatched bracket in ' + text + '.');
                merge(atoms, block, num());
            }
            else {
                if (!/[A-Z]/.test(c))
                    invalid('Expected an element or group in ' + text + '.');
                const x = c + (at < text.length && /[a-z]/.test(text[at]) ? text[at++] : '');
                if (!symbols.has(x))
                    invalid('Unknown element ' + x + '.');
                merge(atoms, new Map([[x, 1]]), num());
            }
        }
        if (!atoms.size)
            invalid('An empty group has no composition.');
        return atoms;
    }
    return scan('', 0);
}
export function parseFormula(input, formal) {
    let raw = normalize(input).replace(/\s+/g, '');
    if (!raw || raw.length > 160)
        invalid('Use a formula of 1–160 characters.');
    const state = raw.match(/\((aq|l|g|s)\)$/)?.[0] ?? '';
    if (state)
        raw = raw.slice(0, -state.length);
    // Fe3+ is a monatomic ion. For O₂⁻ and SO₄²⁻, caret or true superscript avoids ambiguity.
    const explicit = raw.match(/\^(\d*)([+-])$/);
    const plain = raw.match(/^(?:[A-Z][a-z]?|\[.+\])(\d+)([+-])$/);
    const sign = raw.match(/()([+-])$/);
    if (!explicit && plain && /^[HON]\d/.test(raw))
        invalid('Use a caret to distinguish a subscript from an ionic charge, e.g. O2^- or O^2-.');
    if (!explicit && !plain && /\d{2,}[+-]$/.test(raw))
        invalid('Use a caret for a multi-atom ion, e.g. SO4^2-.');
    const chargeMark = explicit ?? plain ?? sign;
    let charge = 0;
    if (chargeMark) {
        charge = (chargeMark[1] ? val(chargeMark[1]) : 1) * (chargeMark[2] === '-' ? -1 : 1);
        raw = raw.slice(0, -((chargeMark[1]?.length ?? 0) + (explicit ? 2 : 1)));
    }
    if (formal !== undefined) {
        if (!Number.isInteger(formal) || Math.abs(formal) > 1000 || chargeMark && formal !== charge)
            invalid('Conflicting or non-integer ionic charge.');
        charge = formal;
    }
    if (Math.abs(charge) > 1000)
        invalid('Charge magnitude exceeds 1000 elementary charges.');
    const charged = superCharge(charge);
    if (raw === 'e' && charge === -1)
        return { text: 'e⁻', key: 'e^-', atoms: new Map(), charge, state: '' };
    const atoms = new Map(), groups = raw.split('·'), printed = [];
    for (const [i, s] of groups.entries()) {
        const k = i === 0 ? '' : s.match(/^\d+/)?.[0] ?? '';
        const core = s.slice(k.length);
        merge(atoms, grouped(core), k ? val(k) : 1);
        printed.push(k + sub(core));
    }
    const text = printed.join('·') + charged + state;
    return { text, key: raw + (charge ? '^' + charge : '') + state, atoms, charge, state };
}
export function hill(atoms) {
    const all = [...atoms.keys()].sort();
    const center = atoms.has('C') ? 'C' : all.length === 2 && atoms.has('H') ? ['N', 'B', 'Si', 'P'].find(e => atoms.has(e)) : undefined;
    const order = center ? [center, 'H', ...all.filter(e => e !== center && e !== 'H')] : all;
    return order.filter(e => atoms.has(e)).map(e => e + (atoms.get(e) === 1 ? '' : sub(atoms.get(e)))).join('');
}
export function chemicalUnit(raw) {
    if (/kcal|cal\b|千卡/i.test(raw))
        return;
    if (/kJ\s*\/\s*mol|kJ\s*[·⋅]?\s*mol\s*(?:⁻¹|\^?-1)|千焦\s*\/\s*摩尔/i.test(raw))
        return 1;
    if (/\bJ\s*\/\s*mol|J\s*[·⋅]?\s*mol\s*(?:⁻¹|\^?-1)/i.test(raw))
        return .001;
    return;
}
//# sourceMappingURL=matter-formula.js.map