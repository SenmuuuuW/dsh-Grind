/** Every point is a fresh evaluation of the same construction. No line is drawn
 * across a singularity or across a change between two possible readings. */
import { binding, inspect, revise } from './state.js';
/** With track:true the horizontal axis is playback, not a second parameter.
 * Never attach seconds to an algorithm step, event number or geometrical construction. */
export function playhead(s, end, zh) {
    const clock = s.domain === 'motion' && s.parts.find(p => p.kind === 'clock');
    const seconds = clock && typeof clock.duration === 'number' ? clock.duration : undefined;
    const step = (seconds ?? end) / end;
    return { name: 'time', label: seconds ? (zh ? '时间' : 'Time') : (zh ? '步' : 'Step'), min: 0, max: seconds ?? end,
        step, unit: seconds ? 's' : '', value: (s.at ?? end) * step };
}
function timeSamples(s, k, out, zh) {
    const end = Math.round(k.max / k.step);
    const count = Math.min(end, s.domain === 'motion' ? 120 : 40);
    const points = new Set(Array.from({ length: count + 1 }, (_, i) => Math.round(i * end / count)));
    if (s.domain === 'motion')
        for (const f of s.parts.filter(p => p.kind === 'force')) {
            for (const time of [f.start, f.end])
                if (typeof time === 'number' && time <= k.max)
                    points.add(Math.round(time / k.step));
        }
    return [...points].sort((a, b) => a - b).map(at => {
        const r = inspect({ ...s, at, track: false }, zh);
        const b = r.ok ? r.study.prediction : undefined;
        return { x: k.step * at, y: b && !b.choices && b.label === out.label && b.unit === out.unit && Number.isFinite(b.value) ? b.value : undefined };
    });
}
export function response(scene, k, out, zh) {
    if (scene.track === true)
        return timeSamples(scene, k, out, zh);
    const accepted = [];
    for (let i = 0; i <= 20; i++) {
        const x = i === 0 ? k.min : i === 20 ? k.max : k.min + (k.max - k.min) * (i / 20);
        if (accepted.some(p => p.x === x))
            continue;
        const vars = scene.vars.map(v => v.name === k.name ? { ...v, value: x } : v);
        const r = inspect({ ...scene, vars }, zh);
        const b = r.ok ? r.study.prediction : undefined;
        const valid = b && !b.choices && b.label === out.label && b.unit === out.unit && Number.isFinite(b.value);
        accepted.push({ x, y: valid ? b.value : undefined });
    }
    return accepted;
}
const quantity = String.raw `([+\-−]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?)\s*([A-Za-zΩµμ°/²]+|千欧姆?|欧姆?|伏特?|牛顿?|公斤|度|千克|秒|米)?`;
const range = new RegExp(String.raw `^(?:把|让|将|只让|只改|调节|扫描|改变|vary\s+|sweep\s+)?\s*([\p{L}\d_-]{1,32}?)(?:\.(\w+))?\s*(?:在|范围(?:是|为)?|从|[:：]|between\s+|from\s+)\s*` + quantity +
    String.raw `\s*(?:到|至|~|～|…|和|and\s+|to\s+)\s*` + quantity + String.raw `\s*(?:之间|间)?(?:变化|可调|连续变化|滑动|取值|调整|来回变)?[。,.?!？！，\s]*$`, 'iu');
export function rangeOf(text) {
    const match = range.exec(text.trim());
    if (!match)
        return;
    const [, id, field, a, l, b, r] = match;
    return { id: id, field, low: Number(a.replace('−', '-')), high: Number(b.replace('−', '-')), l: l ?? r, r: r ?? l };
}
export function separateRange(text) {
    const tail = /[。？?!！;；]\s*([^。？?!！;；]{3,136}[。？?!！]?)$/.exec(text.trim());
    if (tail && tail.index && rangeOf(tail[1]))
        return { prompt: text.trim().slice(0, tail.index), range: tail[1] };
}
const units = {
    resistor: { value: 'Ω' }, source: { value: 'V' }, current: { value: 'A' }, capacitor: { value: 'F' }, inductor: { value: 'H' },
    force: { value: 'N', angle: '°', fx: 'N', fy: 'N' }, body: { m: 'kg', g: 'm/s²', slope: '°', speed: 'm/s' }, clock: { duration: 's' },
    charge: { q: 'nC', x: 'm', y: 'm' }, probe: { x: 'm', y: 'm' }, bath: { temperature: 'K' }, frequency: { hz: 'Hz' },
    tangent: { x: '' }, secant: { x: '', h: '' }, circle: { r: '' }, point: { x: '', y: '' }, gear: { rpm: 'rpm' }, phase: { angle: '°' }, rotate: { angle: '°' },
};
const prefixes = { k: 1e3, M: 1e6, m: 1e-3, u: 1e-6, µ: 1e-6, μ: 1e-6, n: 1e-9 };
function convert(unit, target) {
    if (!unit)
        return 1;
    const name = unit.replace(/^千欧姆?$/, 'kΩ').replace(/^(欧姆?|ohms?)$/i, 'Ω').replace(/^伏特?$/, 'V')
        .replace(/^牛顿?$/, 'N').replace(/^(公斤|千克)$/, 'kg').replace(/^度$/, '°').replace(/^米$/, 'm').replace(/^秒$/, 's');
    if (name === target)
        return 1;
    if (name === 'g' && target === 'kg')
        return .001;
    if (name === 'cm' && target === 'm')
        return .01;
    if (name.length > 1 && name.slice(1) === target && ['Ω', 'A', 'V', 'F', 'H', 'Hz', 's', 'm', 'N'].includes(target))
        return prefixes[name[0]] ?? NaN;
    return NaN;
}
function driver(p, field) {
    const props = units[p.kind];
    if (!props || !Object.hasOwn(units, p.kind))
        return;
    const key = field ?? Object.keys(props)[0];
    if (!Object.hasOwn(props, key))
        return;
    const unit = props[key], value = p[key];
    return { key, unit, value };
}
export function trackRange(q, scene) {
    const zh = q.zh;
    if (/^(?:收起关系图|停止跟踪|hide trace)[。.\s]*$/i.test(q.text) && scene.track)
        return { steps: [{ say: zh ? '把关系图收起来，条件保持不变。' : 'Keep the same conditions and hide the plot.', do: { type: 'revise', target: scene.id, track: false } }] };
    const range = rangeOf(q.text);
    if (!range)
        return;
    const why = (cn, en) => ({ steps: [], why: zh ? cn : en });
    const matches = scene.parts.filter(p => p.id === range.id || p.label === range.id);
    const p = matches.length === 1 ? matches[0] : undefined;
    const d = p && driver(p, range.field);
    const knob = scene.vars?.find(v => v.name === (d ? binding(d.value) : range.id));
    const original = knob?.value ?? d?.value;
    const unit = knob?.unit ?? d?.unit ?? '';
    if (typeof original !== 'number' || range.field && !d)
        return why('请写一个确定的参数名或图中的元件编号。', 'Specify a parameter or component id in this drawing.');
    const min = range.low * convert(range.l, unit), max = range.high * convert(range.r, unit);
    if (!(min < max && Number.isFinite(max - min)))
        return why('请给出从小到大的同量纲范围。', 'Give an increasing range with matching units.');
    if (original < min || original > max)
        return why('范围要包含图上现在的值 ' + original + ' ' + unit + '。', 'Include the current value ' + original + ' ' + unit + ' in the interval.');
    const step = 10 ** Math.floor(Math.log10((max - min) / 40));
    const name = knob?.name ?? range.id;
    const display = range.id + (range.field ? '.' + range.field : '');
    const param = { ...knob, name, min, max, value: original, step, unit, label: knob?.label ?? display };
    const vars = [...(scene.vars ?? []).filter(v => v.name !== name), param];
    const action = { type: 'revise', target: scene.id, vars, track: name };
    if (!knob && d && p)
        action.set = [{ id: p.id, [d.key]: '$' + name }];
    const current = revise(scene, action, zh);
    if (!current.ok)
        return { steps: [], why: current.issues[0] };
    const label = current.study.prediction.label;
    const say = zh ? '只改 ' + display + '，其余条件不动。每个点都重新算一次 ' + label + '。' :
        'Vary only ' + display + '. Each point is a new calculation of ' + label + ' for this same problem.';
    return { steps: [{ say, do: action }] };
}
//# sourceMappingURL=track.js.map