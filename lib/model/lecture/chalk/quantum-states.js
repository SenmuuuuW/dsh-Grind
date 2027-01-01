import { invalid, pair } from './quantum-base.js';
import { equals, numeric, reject } from './quantum-text.js';
export const spinCue = /自旋.{0,25}(?:测量|进动|旋转|向上|向下|叠加|二分之一|方向|态|1\/2)|(?:二分之一|1\/2).{0,6}自旋|布洛赫球|Bloch\s*球|Bloch sphere|Stern[- ]Gerlach|[施斯]特恩.?[盖格]拉赫|spin[- ](?:1\/2|half|up|down|rotation|measurement)|(?:初态|制备).{0,25}(?:轴|测量|进动|旋转)|[+-][xyz].{0,30}(?:测|rotate|旋转|measure)|\bR_?[xyz]\(/i;
export const pathCue = /马[赫克].{0,4}[曾增泽]德[尔儿]?|Mach[- ]?Zehnder|\bMZI\b|分束器|分光镜|单光子干涉|beam[- ]?splitter|which[- ]?path (?:measurement|detector)/i;
export const anglePattern = String.raw `[+-]?\s*(?:(?:\d+(?:\.\d+)?\s*\*?\s*)?(?:π|pi)(?:\s*\/\s*\d+(?:\.\d+)?)?(?:\s*rad)?|(?:\d+(?:\.\d+)?|\.\d+)\s*(?:°|度|deg(?:rees?)?|rad(?:ians?)?))`;
export function degrees(raw) {
    const s = raw.replace(/\s|\*/g, '').toLowerCase().replace(/pi/g, 'π');
    if (/π/.test(s)) {
        const m = s.match(/^([+-]?)([\d.]*)π(?:\/([\d.]+))?(?:rad)?$/);
        if (m && Number(m[3] ?? 1) > 0)
            return (m[1] === '-' ? -1 : 1) * 180 * Number(m[2] || 1) / Number(m[3] ?? 1);
    }
    else {
        const n = parseFloat(s);
        if (Number.isFinite(n))
            return /rad/.test(s) ? n * 180 / Math.PI : n;
    }
    return invalid('角度可用 °、π 或 rad / invalid angle');
}
export function trials(text) {
    let s = text;
    const seed = s.match(/(?:seed|种子)\s*(?:为|是|=|:)?\s*(\d+)/i);
    if (seed)
        s = s.replace(seed[0], '');
    const n = s.match(/(?:各|分别|重复|模拟|试验|实验|测量|观测|记录|run|with|repeat|simulate)?\s*(\d+)\s*(?:次|发|trials?|shots?|runs?|times|photons?)(?![a-z])/i);
    const one = /单次(?:结果|观测|测量)|(?:模拟|只测)一次|one shot|single trial|once\b/i.test(s);
    const count = n ? Number(n[1]) : one ? 1 : undefined;
    if (n)
        s = s.replace(n[0], n[0].replace(/\d+\s*(?:次|发|trials?|shots?|runs?|times|photons?)/i, ''));
    if (seed && count === undefined)
        invalid('设置种子时请同时给试验次数 / supply the number of trials');
    return { rest: s, count, seed: seed ? Number(seed[1]) : 17 };
}
const axis = String.raw `[+-]?[xyz]`;
const tt = String.raw `(?:[munpμf]?s|秒|毫秒|微秒|纳秒|皮秒|飞秒)`;
const hz = String.raw `(?:[kKMG]?Hz|赫兹|千赫兹|兆赫兹|吉赫兹)`;
function factor(s) {
    if (/^(?:毫|m)/.test(s))
        return 1e-3;
    if (/^(?:μ|微|u)/.test(s))
        return 1e-6;
    if (/^(?:n|纳)/.test(s))
        return 1e-9;
    if (/^(?:p|皮)/.test(s))
        return 1e-12;
    if (/^(?:f|飞)/.test(s))
        return 1e-15;
    if (/^(?:k|K|千)/.test(s))
        return 1e3;
    if (/^(?:M|兆)/.test(s))
        return 1e6;
    if (/^(?:G|吉)/.test(s))
        return 1e9;
    return 1;
}
function preparation(text) {
    let s = text.replace(/(?:自旋\s*(?:为)?\s*1\s*\/\s*2|1\s*\/\s*2\s*自旋|spin[- ]?(?:1\/2|half))/gi, ' ');
    const theta = s.match(new RegExp(`(?:θ|theta|极角)${equals}(${anglePattern})`, 'i'));
    const phi = s.match(new RegExp(`(?:φ|ϕ|phi|方位角)${equals}(${anglePattern})`, 'i'));
    if (theta) {
        s = s.replace(theta[0], '');
        if (phi)
            s = s.replace(phi[0], '');
        return { source: { id: 'S', kind: 'spin', theta: degrees(theta[1]), phi: phi ? degrees(phi[1]) : 0 }, rest: s };
    }
    const source = { id: 'S', kind: 'spin' };
    // A stated, selected result prepares a new eigenstate. Do not silently
    // select a result for any later measurement or for a probability question.
    const known = s.match(/(?:刚刚?|最初|先|起初|开始时|已经|已知|第一次)?(?:测出|测得|测到|测量了?)\s*(?:沿)?\s*([xyz])\s*(?:轴|方向|分量)?\s*(?:上的)?\s*(?:自旋|投影)?\s*(?:结果)?\s*(?:是|为|得到|=)?\s*([+−-]|正|负|向上|向下)(?:的|值|态)?(?=[ ,;。再接然])/i);
    if (known && !/^\s*(?:的?概率|的?几率|有多大可能|的?可能性)/.test(s.slice(known.index + known[0].length)) && !/初态|预备|制备|[+-][xyz]|绕|测|选|概率|可能|假设不|未能|没有/i.test(s.slice(0, known.index))) {
        source.axis = (/负|-|−|向下/.test(known[2]) ? '-' : '') + known[1].toLowerCase();
        return { source, rest: s.replace(known[0], ' ') };
    }
    const byZ = s.match(/(?:自旋|spin[- ]?)(向上|向下|up|down)(?!\s*(?:along|沿|[xyz]))/i);
    const initial = s.match(/(?:初态|初始态|制备(?:在|成|为)?|起始(?:态|状态)?|initial(?:ly| state)?|start(?:ing)? (?:from|in)|prepared (?:in|along))\s*(?:自旋)?\s*(?:在|为|是|:|=|is|沿)?\s*([+-]?[xyz])\s*轴?\s*(向上|向下|up|down)?/i);
    const ket = s.match(/\|\s*([01]|[+-][xyz]?|[↑↓][xyz]?)\s*[〉⟩>]/i);
    const spin = s.match(/(?:spin[- ]?)?(up|down|向上|向下)\s*(?:along|沿)?\s*([xyz])\s*轴?/i);
    const direct = s.match(/(?:^|[,:;，]|\s)([+-][xyz])\s*(?:方向)?(?:制备|态|入射|初态)?/i);
    if (initial) {
        const v = initial[1].toLowerCase();
        source.axis = initial[2] && /down|向下/i.test(initial[2]) ? '-' + v.slice(-1) : v;
        s = s.replace(initial[0], '');
    }
    else if (ket) {
        const k = ket[1].toLowerCase();
        source.axis = k === '0' ? 'z' : k === '1' ? '-z' : k === '+' ? 'x' : k === '-' ? '-x' :
            k.startsWith('↑') ? k.slice(1) || 'z' : k.startsWith('↓') ? '-' + (k.slice(1) || 'z') : k;
        s = s.replace(ket[0], '');
    }
    else if (spin) {
        source.axis = (/down|向下/i.test(spin[1]) ? '-' : '') + spin[2].toLowerCase();
        s = s.replace(spin[0], '');
    }
    else if (byZ) {
        source.axis = /down|向下/i.test(byZ[1]) ? '-z' : 'z';
        s = s.replace(byZ[0], '');
    }
    else if (direct) {
        source.axis = direct[1].toLowerCase();
        s = s.replace(direct[0], '');
    }
    else
        return { rest: s };
    return { source, rest: s };
}
const spinTime = new RegExp(`(?:绕|about|around)\\s*(${axis})\\s*(?:轴|axis)?\\s*(?:以|,)?\\s*(?:频率|f|at|frequency|角频率|ω|能隙|ΔE?)?${equals}(${numeric})\\s*(${hz}|rad/s|meV|μeV|eV)\\s*[,;]?\\s*(?:演化|进动|持续|经过|时长|t|for)?${equals}(${numeric})\\s*(${tt})`, 'ig');
export function operations(text) {
    let s = text;
    const ops = [];
    function add(re, make) {
        const matches = [...s.matchAll(re)];
        for (const m of matches) {
            const index = m.index;
            ops.push({ index, p: make(m) });
            s = s.slice(0, index) + ' '.repeat(m[0].length) + s.slice(index + m[0].length);
        }
    }
    add(spinTime, m => {
        const unit = m[3], x = Number(m[2]);
        const p = { kind: 'evolve', id: '', axis: m[1].toLowerCase(), time: Number(m[4]) * factor(m[5]) };
        if (/eV/i.test(unit)) {
            p.gap = x;
            p.unit = unit;
        }
        else if (unit.toLowerCase() === 'rad/s')
            p.omega = x;
        else
            p.freq = x * factor(unit);
        return p;
    });
    const rotation = (axis, angle) => ({ id: '', kind: 'rotate', axis: axis.toLowerCase(), angle: degrees(angle) });
    add(new RegExp(`\\bR_?([xyz])\\s*\\(\\s*(${anglePattern})\\s*\\)`, 'ig'), m => rotation(m[1], m[2]));
    add(new RegExp(`(?:绕|沿|(?:rotat(?:e|ed|ion)|turn)\\s+(?:about|around))\\s*(${axis})\\s*(?:轴|axis)?\\s*(?:旋转|转动|转过|转|by)?\\s*(${anglePattern})`, 'ig'), m => rotation(m[1], m[2]));
    add(new RegExp(`(?:rotate|turn)\\s*(?:by\\s*)?(${anglePattern})\\s*(?:about|around)\\s*(${axis})`, 'ig'), m => rotation(m[2], m[1]));
    const measure = (a) => ({ id: '', kind: 'measure', axis: a.toLowerCase() });
    add(new RegExp(`(?:沿|在)\\s*(${axis})\\s*(?:轴|方向)?\\s*(?:做|作|进行)?(?:一次)?(?:投影)?(?:测量|观测|测)`, 'ig'), m => measure(m[1]));
    add(new RegExp(`(?:测量|观测|测|measure(?:ment)?\\s*(?:along|in|on)?|投影到)\\s*(?:自旋|沿)?\\s*(?:σ_?|S_?)?(${axis})(?![a-z])\\s*(?:轴|方向|分量)?`, 'ig'), m => measure(m[1]));
    add(/(?:退相位|退相干|dephase)\s*(?:沿|about)?\s*([xyz])\s*(?:轴)?\s*[,;]?\s*(?:η|保留|可见度|visibility)\s*(?:=|:|为)?\s*([.\d]+)\s*(%?)/gi, m => ({ id: '', kind: 'dephase', axis: m[1].toLowerCase(), visibility: +m[2] / (m[3] ? 100 : 1) }));
    ops.sort((a, b) => a.index - b.index);
    const keep = /(?:只留|只取|仅取|保留|选择|keep(?: only)?|select)\s*(?:结果为)?\s*([+-]|正|负|向上|向下|up|down|plus|minus)\s*(?:支|态|结果)?/gi;
    for (const m of s.matchAll(keep)) {
        const last = ops.findLast(o => o.index < m.index && o.p.kind === 'measure');
        if (!last)
            invalid('请先注明在哪次测量筛选 / specify which measurement is postselected');
        last.p.keep = /\+|正|向上|up|plus/i.test(m[1]) ? 'plus' : 'minus';
    }
    const ids = { r: 0, m: 0, d: 0 };
    for (const { p } of ops) {
        const prefix = p.kind === 'measure' ? 'm' : p.kind === 'dephase' ? 'd' : 'r';
        p.id = prefix + (++ids[prefix]);
    }
    return { rest: s.replace(keep, ' '), parts: ops.map(o => o.p) };
}
export function spinLesson(text, zh) {
    const z = pair(zh), shots = trials(text), prep = preparation(shots.rest);
    const body = prep.rest.replace(/((?:测量|先测|测|measure)\s*[+-]?[xyz]\s*)(?:轴)?\s*(?:再|后再|然后|and then)\s*([+-]?[xyz])(?![a-z])/gi, '$1,测$2');
    const read = operations(body);
    reject(read.rest);
    if (/混合态|纠缠|相互作用|两个自旋|双粒子|自旋\s*[23]|复合体系|非均匀场|时间依赖|mixed state|two spins|entangle|time.dependent/i.test(text))
        invalid('这里只演示单个二态系统、分段恒定的转轴 / one two-state system with piecewise constant axes');
    const example = !prep.source && !read.parts.length;
    if (!prep.source && (!example || /(?:测量?|测得|测出|测到|观测)\s*(?:沿)?\s*[xyz]/i.test(body)))
        invalid('需要初态方向，例如初态 +z / specify the initial spin');
    const first = prep.source ?? { kind: 'spin', id: 'S', axis: 'z' };
    const steps = read.parts;
    if (example) {
        if (/连续测量|盖拉赫|Stern|successive/i.test(text))
            steps.push({ id: 'm1', kind: 'measure', axis: 'x' });
        else
            steps.push({ id: 'r1', kind: 'rotate', axis: 'y', angle: 60 });
        steps.push({ id: 'm2', kind: 'measure', axis: 'z' });
    }
    if (shots.count !== undefined && steps.at(-1)?.kind !== 'measure')
        invalid('请说明最后沿哪个轴测量 / specify a final measurement axis');
    if (/沿.{0,5}(?:测量|测|观测)|绕|rotate|measure along|(?:ω|频率)\s*=|[xyz]\s*轴|(?:then|and|再)\s*[xyz](?![a-z])/i.test(read.rest))
        invalid('有未识别的转轴或测量，请按发生顺序写明 / unknown rotation or measurement');
    const parts = [first, ...steps];
    const count = shots.count ?? (example ? 64 : undefined);
    if (count !== undefined)
        parts.push({ kind: 'trials', id: 'trials', count, seed: shots.seed });
    const measurement = steps.at(-1)?.kind === 'measure';
    return {
        parts, example, target: steps.at(-1)?.id ?? first.id, title: z('自旋与测量 Spin', 'Spin and measurement'),
        intro: measurement ? z('按上面的顺序走一遍。最后一根测量轴只给两个方向，先找每个方向出现的概率。', 'Follow the operations in order. The last measurement axis has two outcomes. First find their probabilities.') :
            z('观察状态箭头。下面的比例是此刻若沿 z 轴测量会得到的概率。', 'Follow the state vector. The bar previews a measurement along z.'),
        guess: measurement,
    };
}
//# sourceMappingURL=quantum-states.js.map