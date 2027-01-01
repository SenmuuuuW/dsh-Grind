import { clean } from './wave-equation.js';
import { elsewhere, noPicture } from './wave-topic.js';
import { given, rejectExtra } from './wave-given.js';
import { bad, signed } from './wave-units.js';
import { read } from './wave-field.js';
import { inspect } from './wave-solve.js';
import { unused } from './wave-assign.js';
import { bind, clone, combine, modify, move, preview, resolved, seek, sync } from './wave-edits.js';
export { preview, resolved };
const act = /把|换|调|改|放在|设成|设为|提高|变成相反|相反|翻倍|加倍|减半|变成|变为|挪到|移动|移到|删除|去掉|撤掉|删掉|加一|增加|再放|再添|添加|复制|反过来|反一下|反向|那如果|如果|再看|移除|翻转|观察|只看|怎么办|change|set|replace|double|halve|move|reverse|remove|drop|increase|decrease|what if|instead|\badd\b|copy/i;
const related = /(?:一列|反向波|波源|波速|频率|波长|测点|质点|振幅|初相|相位|波腹|波节|第.{1,2}列|方向|向左|向右|绳结|Hz|赫兹|m\s*\/\s*s|秒|时刻|观察点|λ|ω|[φϕ]|(?<![a-z])(?:x|t|[fsa]\d*)\s*(?:=|改|变|的)|\b(?:waves?|amplitude|propagation|probe|node|phase|speed|wavelength|frequency|time|direction)\b)/i;
const adding = /增加一|加一|再加|再放|再添|多加|复制|叠加一|添加|加上|\badd\b|copy|another/i;
const deleting = /删|去掉|撤掉|移除|remove|drop/i;
function contains(text, id) {
    return new RegExp(`(?<![a-z0-9_])${id}(?![a-z0-9_])`, 'i').test(text);
}
export function continuing(q) {
    const text = clean(q.text);
    if (q.previous?.domain !== 'wave' || !text || text.length > 600 || elsewhere.test(text) || noPicture.test(text))
        return false;
    const direct = /^\s*(?:[xtfAvλφω]\d*|初相|频率|波速|波长|振幅|相位|测点)\s*(?:=|:|换|移|调|改|翻|加|减|变|取)|^\s*第?.{0,3}列.{0,4}反向/i.test(text);
    const reference = q.previous.parts.some(p => p.kind === 'wave' && /^[\p{L}\p{N}_-]+$/u.test(p.id) && contains(text, p.id));
    return direct || (act.test(text) || adding.test(text)) && (reference || related.test(text));
}
const ordinal = /(?:第\s*([一二三四五六七八九十]|\d{1,2})\s*(?:列(?:波)?|个波源|路|个信号|个波)|(?:波源|wave|source)\s*([1-9]\d?)(?!\d)|\b(first|second|third|fourth)\s+(?:wave|source|signal)\b)/i;
function target(text, n) {
    const index = text.match(ordinal);
    const list = n.sources.filter(p => contains(text, p.id));
    if (list.length > 1 && !/都|全部|all|both/i.test(text))
        bad('请逐列指定新值 / change one wave at a time');
    const word = index?.[1] ?? index?.[2] ?? index?.[3];
    if (word) {
        const v = Number.isInteger(+word) ? +word : ('一二三四五六七八九十'.indexOf(word) + 1) ||
            ['first', 'second', 'third', 'fourth'].indexOf(word.toLowerCase()) + 1;
        const w = n.sources[v - 1];
        if (!w)
            bad('上一步没有这列波 / no such wave in the previous drawing');
        if (list.length && list[0] !== w)
            bad('波名和顺序不一致 / name and position disagree');
        return w;
    }
    return list[0];
}
function updatedValue(n, w, g, key, v) {
    if (key === 'amplitude') {
        const relative = g.items.find(it => it.key === 'amplitude')?.unit === 'relative';
        if (relative !== (n.unit === 'relative'))
            bad('请沿用原来振幅的单位 / keep the original amplitude scale');
    }
    return modify(n, w, key, v);
}
function addPart(n, w, g, text) {
    if (!w && n.sources.length > 1 && !g.parts.length && !/同频同幅|同样的/.test(text))
        bad('请写明要复制哪一列，或给出新波动式 / specify a source to copy or a full expression');
    const source = w ?? n.selected;
    const opposite = /反向|反过来|相反|相向|opposite|reverse/.test(text);
    if (g.names.length > 1 || g.directions.length > 1 || g.forms.length > 1 || new Set(g.items.map(i => i.key)).size < g.items.length)
        bad('每次只能添加一列波 / add one source per step');
    const id = g.names[0] ?? (g.parts[0]?.id && !n.sources.some(v => v.id === g.parts[0].id) ? g.parts[0]?.id : undefined);
    const change = clone(n, source, opposite, id);
    const e = change.add[0];
    if (g.parts.length) {
        if (g.parts.length !== 1 || g.items.length)
            bad('请每次加一个波动式 / add one expression per step');
        const item = g.parts[0];
        if ((g.unit === 'relative') !== (n.unit === 'relative'))
            bad('请保持同一种振幅量纲 / match amplitude units');
        return { add: [{ ...item, id: e.id }], focus: [e.id] };
    }
    if (!/复制|相同|一样|同样|同频|等幅|反向|相反|镜像|copy|identical|same|opposite/i.test(text) &&
        (!g.items.some(i => i.key === 'hz') || !g.items.some(i => i.key === 'amplitude')))
        bad('请给新波的频率和振幅，或说明复制原波 / give a frequency and amplitude or explicitly copy');
    for (const i of g.items) {
        if (i.key === 'speed' && n.medium?.speed !== undefined && i.value !== n.medium.speed)
            bad('新波的速度与介质波速不符 / different shared speed');
        const revised = updatedValue(n, source, g, i.key, i.value);
        for (const p of revised.set ?? [])
            if (p.id === source.id)
                Object.assign(e, { ...p, id: e.id });
    }
    if (g.directions[0])
        e.direction = g.directions[0];
    if (g.gap !== undefined)
        e.phase = source.phase + g.gap;
    if (g.forms[0])
        e.form = g.forms[0];
    return change;
}
function change(s, n, text) {
    let w = target(text, n);
    const all = /都|全部|一起|两列|每列|所有|both|all\b/i.test(text);
    let input = text.replace(ordinal, ' ');
    if (w)
        input = input.replace(new RegExp(`(?<![a-z0-9_])${w.id}(?![a-z0-9_])`, 'i'), ' ');
    input = input.replace(/(?:换到|移动到|挪到|调到|移到|改到)(?=\s*[-+\d.]+\s*(?:[cmun]?m|[厘毫微]?米)(?!\s*[/每]))/i, part => /测点|质点|位置|绳结|探头|观察点/.test(input) ? '移到' : part);
    const g = given(input);
    rejectExtra(g);
    const indices = new Set(g.items.flatMap(d => d.index ? [d.index] : []));
    if (indices.size && !all) {
        if (indices.size > 1)
            bad('请逐列修改 / change one wave at a time');
        const named = n.sources[Array.from(indices)[0] - 1];
        if (!named || w && w !== named)
            bad('请核对波源编号 / check the wave index');
        w = named;
    }
    const focus = (wave) => [wave.id, ...n.point.id ? [n.point.id] : []];
    if (deleting.test(text)) {
        if (g.items.length || g.gap !== undefined || g.x !== undefined || g.t !== undefined || adding.test(text))
            bad('请先去掉一列，再改其他条件 / remove first, then edit the other conditions');
        if (n.sources.length < 2 || !w)
            bad('请指定要删除的波源，至少保留 1 个 / keep at least one wave');
        return { drop: [w.id], focus: focus(n.sources.find(p => p !== w)) };
    }
    const cmd = [];
    const addProbe = adding.test(text) && g.x !== undefined && /测点|探头|观察点|probe|point/i.test(text);
    const addWave = adding.test(text) && !addProbe;
    if (addProbe && (g.items.length || g.directions.length || g.parts.length || g.gap !== undefined || g.opposed))
        bad('请分别添加波源和测点 / add sources and probes separately');
    if (g.x !== undefined) {
        const probe = g.probe ?? (addProbe ? unused(s.parts.map(v => v.id), 'P') : n.point.id);
        if (addProbe && n.probes.some(p => p.id === probe))
            bad('请给新测点另取一个名字 / use a new probe name');
        if (g.probe && !addProbe && !n.probes.some(p => p.id === g.probe))
            bad('没有这个测点，请先添加 / no probe with this name');
        cmd.push(move(n, g.x, probe));
    }
    else if (/移|测点|move|probe/i.test(text) && /波节|波腹|\b(?:anti)?node\b/i.test(text)) {
        const p = inspect(n);
        if (p.kind !== 'standing' || !p.envelope)
            bad('当前没有完全静止的波节 / no stationary node here');
        const { node, peak, spacing } = p.envelope;
        const start = /波腹|antinode/i.test(text) ? peak : node;
        const x = start + spacing * Math.round((n.point.x - start) / spacing);
        cmd.push(move(n, x));
    }
    if (g.t !== undefined)
        cmd.push(seek(n, g.t));
    if (addWave) {
        const part = addPart(n, w, g, text);
        if (cmd.length)
            part.focus = [part.add[0].id, ...cmd.flatMap(c => c.focus ?? []).filter(id => id !== n.selected.id)];
        return combine(...cmd, part);
    }
    if (g.parts.length)
        bad('替换波动式时请逐项指定新参数 / change the wave parameters individually');
    const alternate = /反过来|反向|颠倒|反一下|翻转|reverse/i.test(text) && (!g.opposed || n.sources.length === 1 || !!w);
    if ((g.same || g.opposed) && !alternate && !g.directions.length) {
        if (n.sources.length !== 2 || n.local)
            bad('请明确各列的传播方向 / specify each direction');
        const base = n.sources[w === n.sources[0] ? 1 : 0], other = n.sources[w === n.sources[0] ? 0 : 1];
        cmd.push({ set: [{ id: other.id, direction: (base.sign === 1) === g.same ? 'right' : 'left' }], focus: focus(other) });
    }
    if (g.gap !== undefined) {
        if (n.sources.length !== 2)
            bad('请指定每一列的初相 / assign individual phases');
        const l = n.sources[0], r = n.sources[1];
        const ref = w === l ? r : l, edited = w === l ? l : r;
        const next = signed(ref.base + (w === l ? -1 : 1) * g.gap / 360 - (edited.form === 'cos' ? .25 : 0)) * 360;
        cmd.push(modify(n, edited, 'phase', next), { focus: focus(edited) });
    }
    const k = /翻倍|加倍|double/i.test(text) ? 2 : /减半|halve/i.test(text) ? .5 : undefined;
    if (g.items.length || alternate || g.directions.length || g.forms.length || k) {
        if (k && g.items.length)
            bad('请只给新数值或变化倍数 / give a value or a multiplier');
        if (g.items.filter(v => v.key === 'speed').length && n.medium?.speed !== undefined && w && n.sources.length > 1 && !all)
            bad('各列共用同一波速。要修改共用速度，请指明介质波速。 / this speed is shared');
        const shared = n.medium?.speed !== undefined &&
            (g.items.length === 1 && g.items[0].key === 'speed' || k && /波速|speed/i.test(text));
        if (!w && !all && n.sources.length > 1 && !shared)
            bad('请指明改哪一列波 / specify a wave');
        const list = all ? n.sources : [w ?? n.sources[0]];
        if (new Set(g.items.map(it => it.key)).size !== g.items.length)
            bad('同一条件出现多个新值，请逐列修改 / provide one new value per property');
        for (const e of list) {
            for (const i of g.items)
                cmd.push(updatedValue(n, e, g, i.key, i.value));
            if (alternate || g.directions.length) {
                if (n.local || g.directions.length > 1)
                    bad('请指定一个可用的方向 / use one spatial direction');
                cmd.push({ set: [{ id: e.id, direction: g.directions[0] ?? (e.sign === 1 ? 'left' : 'right') }] });
            }
            if (g.forms[0])
                cmd.push({ set: [{ id: e.id, form: g.forms[0] }] });
            if (k) {
                const key = /频率|frequency|hz/i.test(text) ? 'hz' : /波长|wavelength/i.test(text) ? 'wavelength' :
                    /振幅|amplitude/i.test(text) ? 'amplitude' : /波速|speed/i.test(text) ? 'speed' : undefined;
                if (!key)
                    bad('请指明要改的量 / which quantity should change?');
                cmd.push(modify(n, e, key, e[key] * k));
            }
        }
        if (w)
            cmd.push({ focus: focus(w) });
    }
    if (!cmd.length && w && /只看|观察|再看|切到|focus|follow/i.test(text))
        cmd.push({ focus: focus(w) });
    if (!cmd.length)
        bad('请写明测点、时刻或要改的条件 / supply a position, time or new value');
    return combine(...cmd);
}
export function revision(q) {
    if (!continuing(q))
        return;
    const raw = q.previous, s = resolved(raw), n = read(s);
    const original = change(s, n, clean(q.text));
    const start = raw.parts.find(p => p.id === n.medium?.id)?.start;
    const delta = bind(raw, typeof start === 'string' ? original : sync(s, original));
    const next = read(resolved(preview(raw, delta)));
    return { type: 'revise', target: raw.id, ...delta, at: delta.at ?? next.at, compare: true };
}
//# sourceMappingURL=wave-revise.js.map