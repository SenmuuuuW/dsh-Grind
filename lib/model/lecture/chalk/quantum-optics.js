import { invalid, pair } from './quantum-base.js';
import { anglePattern, degrees, trials } from './quantum-states.js';
import { equals, numeric, reject } from './quantum-text.js';
export const interferometer = /马[赫克].{0,4}[曾增泽]德[尔儿]?|Mach[- ]?Zehnder|\bMZI\b|单光子干涉|干涉仪|合束|两(?:块|个|片)分束|two (?:beam[- ]?)?splitters/i;
export function opticalPhase(s) {
    const m = s.match(new RegExp(`(?:相位差|相移(?:量)?|相位|移相(?:器)?|Δ?φ|ϕ|phase(?: difference| shift)?)\\s*(?:改为|调到|改成|换成|设为|to)?${equals}(${anglePattern})`, 'i'))
        ?? s.match(new RegExp(`(${anglePattern})\\s*(?:相位差|相移|移相|phase(?: shift)?)`, 'i'));
    if (m)
        return { angle: degrees(m[1]), rest: s.replace(m[0], ' ') };
    if (/(?:相移|相位差|phase)\s*(?:为|=|:|改为|调到)?\s*0(?![.\d])|同相|等光程|in phase/i.test(s))
        return { angle: 0, rest: s.replace(/(?:相移|相位差|phase)\s*(?:为|=|:|改为|调到)?\s*0(?![.\d])/i, ' ') };
    return { rest: s };
}
export function visibility(s) {
    const m = s.match(new RegExp(`(?:相干(?:程度|度)|visibility|可见度|η)${equals}(${numeric})\\s*(%?)`, 'i'));
    return { amount: m ? Number(m[1]) / (m[2] ? 100 : 1) : undefined, rest: m ? s.replace(m[0], ' ') : s };
}
export const pathRecord = /哪条路|记录路径|(?:测量|探测|观察|标记)(?:了|两臂的)?(?:路径|光路)|获得路径信息|which[- ]?path|path (?:detector|measurement)/i;
export const notRecorded = /不(?:测量|记录|观察|探测)路径|去掉(?:路径|中途)|without (?:a )?(?:which[- ]?)?path/i;
export function opticsLesson(text, zh) {
    if (/双光子|两个光子|HOM|Hong[- ]Ou|不平衡损耗|吸收|丢失|lossy|two photons/i.test(text))
        invalid('这张图只演示单光子、无损两路径 / lossless single-photon paths only');
    const z = pair(zh), sample = trials(text);
    let s = sample.rest;
    const multi = interferometer.test(s);
    const port = s.match(/(?:从|由|输入口|input(?: port)?|via (?:port )?)\s*([AB])\s*(?:口|路|端)?(?:入射|进入|输入)?/i)
        ?? s.match(/([AB])\s*(?:口|端)(?:入射|输入|进入)/i);
    const from = port?.[1]?.toUpperCase() ?? 'A';
    if (port)
        s = s.replace(port[0], '');
    const vis = visibility(s);
    const phase = opticalPhase(vis.rest);
    s = phase.rest;
    const named = [undefined, undefined];
    const all = [];
    s = s.replace(new RegExp(`(?:反射率|反射概率|(?<![a-z])R_?|reflectance)([12]?)${equals}(${numeric})\\s*(%?)`, 'gi'), (_m, which, n, pc) => {
        const value = Number(n) / (pc ? 100 : 1);
        if (!which)
            all.push(value);
        else
            named[Number(which) - 1] = value;
        return ' ';
    });
    const balanced = /50\s*[:/]\s*50|1\s*:\s*1|等分|平衡分束|balanced beam/i.test(s) && !/unbalanced|不平衡/i.test(s);
    s = s.replace(/50\s*[:/]\s*50|1\s*:\s*1/g, ' ');
    if (/臂长|波长|折射率|波数|path difference|wavelength|length difference|延时/i.test(s))
        invalid('请先用波长和光程差求相位，或直接给相位差 / supply the relative optical phase');
    reject(s);
    if (!multi && phase.angle !== undefined)
        invalid('请写明移相器前后的分束器 / specify the paths around the phase shifter');
    const records = pathRecord.test(text) && !notRecorded.test(text);
    const example = !balanced && !all.length && named.every(x => x === undefined) && phase.angle === undefined && vis.amount === undefined;
    if (all.length > 2 || all.length && named.some(x => x !== undefined))
        invalid('请按顺序写清各反射率 / specify the reflectances in order');
    if (balanced && [...all, ...named].some(x => x !== undefined && x !== .5))
        invalid('50:50 与所给反射率不符 / inconsistent 50:50 splitter');
    if (!example && !balanced && !all.length && named[0] === undefined)
        invalid('请写明反射率，例如两个 50:50 分束器 / specify reflectance, e.g. two balanced splitters');
    if (multi && named[0] !== undefined && named[1] === undefined)
        invalid('还需要第二块分束器的反射率 / specify the second splitter');
    if (!multi && (named[1] !== undefined || all.length > 1))
        invalid('请明确两块分束器的连接 / specify the two-splitter geometry');
    const r1 = named[0] ?? all[0] ?? .5, r2 = named[1] ?? all[1] ?? r1;
    if (vis.amount !== undefined && (r1 !== .5 || r2 !== .5) && /可见度|visibility/i.test(text))
        invalid('非等分时实际条纹可见度还取决于分束比，请给相干因子 η / specify coherence rather than observed contrast');
    const arm = /A\s*(?:臂|路|arm)|arm A/i.test(text) ? 'A' : 'B';
    const sweep = multi && !example && phase.angle === undefined;
    if (sweep && !records && vis.amount !== 0 && /(?:概率|多少|是多少|probabilit|count|intensity)/i.test(text) && !/随|扫描|变化|sweep|vary/i.test(text))
        invalid('干涉条纹的位置取决于两臂相位差，请给相位 / specify the relative phase for a single reading');
    const phi = phase.angle ?? (example ? 60 : 0);
    const parts = [{ id: 'in', kind: 'path', port: from }, { id: 'BS1', kind: 'splitter', reflectance: r1 }];
    if (multi) {
        parts.push({ id: 'P', kind: 'phase', angle: phi, arm });
        if (records)
            parts.push({ id: 'M', kind: 'measure' });
        if (vis.amount !== undefined)
            parts.push({ id: 'V', kind: 'dephase', visibility: vis.amount });
        parts.push({ id: 'BS2', kind: 'splitter', reflectance: r2, inverse: /反向分束|逆分束|inverse splitter/i.test(text) });
    }
    else if (records || vis.amount !== undefined)
        invalid('路径读出需要说明后续合束方式 / specify recombination');
    parts.push({ id: 'D', kind: 'measure' });
    const count = sample.count ?? (example ? 64 : undefined);
    if (count !== undefined)
        parts.push({ id: 'trials', kind: 'trials', count, seed: sample.seed });
    const convention = z('正向分束时反射振幅取 +i√R。', 'A forward splitter reflects with amplitude +i√R. ');
    const intro = multi ? z(`单光子从 ${from} 口进入。${arm} 臂相移 ${phi}°，合束后看 A 口。`, `One photon enters ${from}. Shift arm ${arm} by ${phi}°, recombine and read port A.`) :
        z(`单光子从 ${from} 口进入。R 是换到另一条路径的概率。`, `A photon enters ${from}. R is the probability of switching paths.`);
    return { parts, target: 'D', example, guess: multi, title: multi ? z('单光子干涉 Mach–Zehnder', 'Single-photon interference') : z('分束器 Beam splitter', 'Beam splitter'),
        intro: convention + (sweep ? z('题目没定相位，先从 0° 起，沿曲线扫过一圈。', 'With phase unspecified, start at 0° and scan a full cycle. ') : '') + intro };
}
//# sourceMappingURL=quantum-optics.js.map