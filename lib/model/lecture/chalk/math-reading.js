import { numberStr as n } from './math-expression.js';
import { unitFor } from './math-state.js';
export function reading(s, zh) {
    const choose = (cn, en) => zh ? cn : en;
    const last = s.scene.focus?.at(-1);
    const op = s.marks.find(k => k.part.id === last) ?? s.marks.at(-1);
    if (op) {
        if (op.region)
            return ''; // The lesson names each interval as it is painted.
        if (op.slope !== undefined && op.x !== undefined) {
            if (op.second !== undefined) {
                const h = n(Number(op.part.h)), rise = n(op.f.fn(op.second) - op.y);
                return choose('横向变化 ' + h + '，纵向变化 ' + rise + '，相除得 ' + n(op.slope) + '。', 'Run ' + h + ', rise ' + rise + '. Their ratio is about ' + n(op.slope) + '.');
            }
            return choose('在 x = ' + n(op.x) + ' 处，切线斜率约为 ' + n(op.slope) + '。', 'At x = ' + n(op.x) + ', the tangent slope is about ' + n(op.slope) + '.');
        }
        if (op.part.kind === 'integral' && op.value !== undefined) {
            if (op.sum !== undefined) {
                const diff = n(Math.abs(op.sum - op.value)), total = n(op.sum), count = n(Number(op.part.slices));
                return choose(count + ' 个矩形合起来约 ' + total + '，和' + op.label + '相差约 ' + diff + '。', count + ' rectangles give about ' + total + ', an absolute difference of about ' + diff + '.');
            }
            return choose(op.label + '约为 ' + n(op.value) + '。', op.label + ' ≈ ' + n(op.value) + '.');
        }
        if (op.part.kind === 'cross' || op.part.kind === 'vertex')
            return op.note.replace(/ · /g, zh ? '有 ' : ' ').replace(/[.。]?$/, zh ? '。' : '.');
    }
    const g = s.geo.find(k => k.part.id === last) ?? s.geo.at(-1);
    if (g?.part.kind === 'foot' && g.value !== undefined) {
        const [x, y] = g.ps[0];
        return choose('垂足在 (' + n(x) + ', ' + n(y) + ')，到直线的距离是 ' + n(g.value) + '。', 'The foot is (' + n(x) + ', ' + n(y) + '), at distance ' + n(g.value) + ' from the original point.');
    }
    if (g?.part.kind === 'matrix' && g.ps.length === 1 && g.via) {
        const [x, y] = g.via[0], [u, v] = g.ps[0];
        const row = (a, b) => [g.part[a], g.part[b]].map((k, i) => n(Number(k)) + ' × ' + (i ? n(y) : n(x))).join(' + ').replace(/\+ −/g, '− ');
        return row('a', 'b') + ' ≈ ' + n(u) + (zh ? '，' : ', ') + row('c', 'd') + ' ≈ ' + n(v) + (zh ? '。' : '.');
    }
    const d = s.data[0];
    if (!d || !d.stats.length)
        return '';
    const selected = d.stats.filter(stat => s.scene.focus?.includes(stat.part.id));
    const pairs = (selected.length ? selected : d.stats).slice(0, 2);
    return pairs.map(stat => stat.note + (unitFor(d.part, stat.part) ?? '')).join(zh ? '，' : ', ') + (zh ? '。' : '.');
}
//# sourceMappingURL=math-reading.js.map