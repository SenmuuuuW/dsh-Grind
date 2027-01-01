import { bad, factor, match, numberIn, tau } from './wave-units.js';
export const limit = { hz: [1e-9, 1e13], wavelength: [1e-12, 1e13], speed: [1e-12, 1e12],
    amplitude: [0, 1e9], phase: [-1e8, 1e8], position: [-1e15, 1e15], time: [-1e15, 1e15] };
function measure(value, name, key) {
    const [lo, hi] = limit[name];
    return numberIn(value, key, lo, hi);
}
function allow(p, fields) {
    for (const key of Object.keys(p)) {
        if (key !== 'id' && key !== 'kind' && !fields.includes(key))
            bad(`${p.id}.${key} 不是该物件的条件 / unknown wave property`);
    }
}
function scalar(p, keys) {
    const present = keys.filter(k => p[k] !== undefined);
    if (present.length > 1)
        bad(`${p.id} 每组只填一项 / use just one of ${keys.join(', ')}`);
    return present[0] ? numberIn(p[present[0]], p.id + '.' + present[0], Number.MIN_VALUE, 1e24) : undefined;
}
/** The first two independent values determine the dispersion-free relation v = fλ.
 * A third explicitly supplied value is checked, never used as an unrelated display speed. */
function source(p, sharedSpeed, local) {
    allow(p, ['amplitude', 'hz', 'frequency', 'period', 'omega', 'speed', 'wavelength', 'lambda', 'k', 'phase', 'form', 'direction', 'origin']);
    const id = p.id;
    const amplitude = measure(p.amplitude, 'amplitude', id + '.amplitude');
    const phase = measure(p.phase === undefined ? 0 : p.phase, 'phase', id + '.phase');
    const form = p.form === undefined ? 'sin' : p.form;
    if (form !== 'sin' && form !== 'cos')
        bad(`${id}.form 用 sin 或 cos / use sin or cos`);
    const direction = p.direction;
    const sign = direction === 'right' || direction === 1 ? 1 : direction === 'left' || direction === -1 ? -1 : 0;
    const f = scalar(p, ['hz', 'frequency', 'period', 'omega']);
    const l = scalar(p, ['wavelength', 'lambda', 'k']);
    const hz = f === undefined ? undefined : p.period !== undefined ? 1 / f : p.omega !== undefined ? f / tau : f;
    const wavelength = l === undefined ? undefined : p.k !== undefined ? tau / l : l;
    const speed = p.speed === undefined ? sharedSpeed : measure(p.speed, 'speed', id + '.speed');
    if (speed !== undefined && sharedSpeed !== undefined && !match(speed, sharedSpeed))
        bad(`${id} 的速度与共用波速不同 / inconsistent shared speed`);
    if (local) {
        if (wavelength !== undefined || speed !== undefined || direction !== undefined || p.origin !== undefined)
            bad(`${id} 单点信号没有传播方向、波长或波速 / local traces have no spatial parameters`);
    }
    else if (!sign)
        bad(`${id}.direction 需要 right 或 left / give a direction`);
    if (hz === undefined && (wavelength === undefined || speed === undefined))
        bad(`${id} 需要频率，或周期，或波长和波速 / missing frequency`);
    const f0 = measure(hz ?? speed / wavelength, 'hz', id + '.hz');
    if (!local && speed === undefined && wavelength === undefined)
        bad(`${id} 需要波速或波长 / give speed or wavelength`);
    const l0 = local ? 0 : measure(wavelength ?? speed / f0, 'wavelength', id + '.wavelength');
    const v0 = local ? 0 : measure(f0 * l0, 'speed', id + '.speed');
    if (speed !== undefined && !match(speed, v0, 1e-11))
        bad(`${id} 的波速、频率、波长不符合 v = fλ / inconsistent wave speed`);
    const origin = measure(p.origin === undefined ? 0 : p.origin, 'position', id + '.origin');
    const base = (phase % 360) / 360 + (form === 'cos' ? .25 : 0);
    return { id, part: p, amplitude, hz: f0, wavelength: l0, speed: v0, phase, form, base, origin, sign };
}
export function timeAt(n, step = n.at) { return n.start + n.duration * step / n.end; }
export function read(scene) {
    const ids = new Set();
    const list = [], probes = [];
    let medium;
    for (const p of scene.parts) {
        if (!/^[\p{L}\p{N}_-]{1,32}$/u.test(p.id) || ids.has(p.id))
            bad('波源、测点和介质要分别命名 / use unique valid ids');
        ids.add(p.id);
        if (p.kind === 'medium') {
            if (medium)
                bad('所有波源共用一个时钟 / use one medium and clock');
            medium = p;
            allow(p, ['speed', 'unit', 'local', 'start', 'duration', 'steps', 'from', 'to', 'center']);
        }
        else if (p.kind === 'wave')
            list.push(p);
        else if (p.kind === 'probe') {
            allow(p, ['x']);
            probes.push({ id: p.id, x: measure(p.x, 'position', p.id + '.x') });
        }
        else
            bad(`${p.id} 请用 wave、medium、probe / expected wave, medium or probe`);
    }
    if (!list.length || list.length > 12 || probes.length > 6)
        bad('一张图放 1–12 列波，最多 6 个测点 / use 1–12 waves and at most 6 probes');
    const unit = medium?.unit === undefined ? 'm' : medium.unit;
    if (typeof unit !== 'string')
        bad('请用长度单位或 relative / length unit or relative required');
    factor(unit);
    const local = medium?.local === undefined ? false : medium.local;
    if (typeof local !== 'boolean')
        bad('local 需要是布尔值 / local must be boolean');
    if (local && (probes.length || medium?.from !== undefined || medium?.to !== undefined || medium?.center !== undefined))
        bad('只有单点时间信号时，不能推出空间位置 / a local signal does not specify space');
    const speed = medium?.speed === undefined ? undefined : measure(medium.speed, 'speed', 'medium.speed');
    const sources = list.map(v => source(v, speed, local));
    const selection = scene.focus ?? [];
    const selected = selection.map(id => sources.find(s => s.id === id)).find(Boolean) ?? sources[0];
    const point = selection.map(id => probes.find(p => p.id === id)).find(Boolean) ?? probes[0] ?? { id: '', x: 0 };
    const bound = sources.reduce((a, b) => a + b.amplitude, 0);
    const fastest = Math.max(...sources.map(w => w.hz));
    const shortest = local ? 0 : Math.min(...sources.map(w => w.wavelength));
    const start = medium?.start === undefined ? 0 : measure(medium.start, 'time', 'start');
    const diff = sources.length === 2 && sources.every(s => s.amplitude > 0) ? Math.abs(sources[0].hz - sources[1].hz) : 0;
    // The animated carrier never steps across many periods. Very slow beats get a separate overview.
    const cycles = diff > 0 && fastest / diff <= 5 && fastest / diff >= 2 ? Math.min(3.75, 1.25 * fastest / diff) : 1.25;
    const duration = medium?.duration === undefined ? cycles / fastest : numberIn(medium.duration, 'duration', 1e-16, 1e15);
    const turns = duration * fastest;
    if (turns > 12 + 1e-12)
        bad('时间窗内最快的波不要超过 12 个周期。拍有单独的包络全图 / limit the detailed time span to 12 cycles');
    const defaultSteps = 240;
    const end = medium?.steps === undefined ? defaultSteps : numberIn(medium.steps, 'steps', 24, 800);
    if (!Number.isInteger(end) || end < turns * 16 - 1e-10)
        bad('每周期至少 16 帧，steps 取整数 / use an integer, at least 16 steps per cycle');
    const at = scene.at === undefined ? end : scene.at;
    if (!Number.isInteger(at) || at < 0 || at > end)
        bad(`时间位置 / at = 0 … ${end}`);
    if (Math.max(Math.abs(start), Math.abs(start + duration)) * fastest > 1e7 || duration < Math.abs(start) * 1e-10)
        bad('观察时间离参考点太远，或时间窗太短，无法可靠还原相位 / time window exceeds phase precision');
    let from = 0, to = 0;
    if (!local) {
        if (medium?.from !== undefined || medium?.to !== undefined) {
            if (medium?.center !== undefined)
                bad('已给出空间范围时不再设中心 / use bounds or center');
            from = measure(medium?.from, 'position', 'from');
            to = measure(medium?.to, 'position', 'to');
            if (to <= from || (to - from) / shortest > 12 + 1e-12)
                bad('空间范围从左到右递增，最多 12 个最短波长 / use increasing bounds and at most 12 wavelengths');
            if (point.x < from || point.x > to)
                bad('当前测点超出画面，请移动空间范围 / move the spatial window to include this probe');
        }
        else {
            let center = medium?.center === undefined ? 0 : measure(medium.center, 'position', 'center');
            if (Math.abs(point.x - center) > shortest * (1 + 1e-14))
                center = point.x;
            from = center - shortest;
            to = center + shortest;
        }
        if ((to - from) < Math.abs(from) * 1e-10 || sources.some(w => [from, to, ...probes.map(p => p.x)].some(x => Math.abs(x - w.origin) / w.wavelength > 1e7)))
            bad('观察位置离参考点太远，或视野太窄，无法可靠还原相位 / spatial window exceeds phase precision');
    }
    return { medium, sources, selected, probes, point, unit, local, from, to, start, duration, end, at, bound, fastest, shortest };
}
//# sourceMappingURL=wave-field.js.map