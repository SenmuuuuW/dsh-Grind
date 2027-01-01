/**
 * 主图：一节课从头用到尾的一张画布。后面每一步都在它上面加、挪、改，不另起一张。纯函数。
 *
 * - 画布宽 100、高 70，左上角是 0,0。东西多得放不下时，画面自动往后退，不用导师操心。
 * - 小零件（`block`）身上长着几只手，手张得一样开。写「拉住谁的第几只手」就行，位置由程序算：
 *   几块能拼成一圈，是算出来的，不是画成那样的。
 * - 新词（`word`）只能贴在图上已经有的一样东西旁边，还要带一句大白话。
 */
import { CHUNK } from './labels.js';
import { textWidth } from './layout.js';
import { opened } from './solid.js';
import { outward, pipeBodies, portAt, wareAt, wareBodies, wareBox } from './ware.js';
export const FRAME = { w: 100, h: 70 };
/** 一只手多长，和小零件的半径。 */
export const REACH = 8;
export const BLOCK_R = 3.7;
export const MOST_PARTS = 24;
const MOST_BLOCKS = 150;
const NEAR = 0.6;
/** `ghost`：虚线框，用来画空着等填的位置，和没拿到的东西。`gone`：拿掉。 */
export const LOOKS = ['plain', 'bright', 'faint', 'ghost', 'gone'];
/** 学习者自己的（橙）、错的（红）、对的（绿）。不写就是普通的蓝。 */
export const TONES = ['mine', 'wrong', 'right'];
export const SIDES = ['above', 'below', 'left', 'right'];
const rad = (deg) => (deg * Math.PI) / 180;
export const reach = ({ x, y }, deg, far) => ({ x: x + Math.cos(rad(deg)) * far, y: y + Math.sin(rad(deg)) * far });
const fan = (first, count) => Array.from({ length: count }, (_, i) => first + (360 / count) * i);
const close = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < NEAR;
/** 一个点在哪，字母写在它的哪一边（`hands` 里那个方向）。落在一条棱上的，字母写在棱的外侧。 */
function dotAt({ from, to, at = 0.5, turn, x = FRAME.w / 2, y = FRAME.h / 2 }, parts, known) {
    const [a, b] = [from, to].map((id) => (id === undefined ? undefined : known.get(id)));
    if (!a || !b)
        return { x, y, hands: [turn ?? -45] };
    const spot = { x: a.x + (b.x - a.x) * at, y: a.y + (b.y - a.y) * at };
    const body = parts.find(({ id }) => id === from)?.of;
    const middle = (body === undefined ? undefined : known.get(body)) ?? { x: spot.x, y: spot.y + 1 };
    const along = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const far = (way) => { const { x: px, y: py } = reach(spot, way, 1); return Math.hypot(px - middle.x, py - middle.y); };
    return { ...spot, hands: [turn ?? (far(along + 90) > far(along - 90) ? along + 90 : along - 90)] };
}
/** 每样东西摆在哪。拉着手的小零件，跟着它拉住的那块走。 */
export function placesOf(parts) {
    const out = new Map();
    for (const part of parts) {
        if (part.is === 'line' || part.is === 'pipe' || part.by !== undefined)
            continue;
        if (part.is === 'ware') {
            out.set(part.id, { ...wareAt(part, out), hands: [] });
            continue;
        }
        const pinned = part.is === 'dot' && part.port !== undefined ? portAt(parts.find(({ id }) => id === part.of), out.get(part.of ?? ''), part.port) : part.is === 'dot' && part.on !== undefined ? out.get(part.on) : undefined;
        if (part.is === 'dot') {
            out.set(part.id, pinned ? { x: pinned.x, y: pinned.y, hands: [part.turn ?? -45] } : dotAt(part, parts, out));
            continue;
        }
        const count = part.is === 'block' ? part.hands ?? 3 : 0;
        const host = part.on === undefined ? undefined : out.get(part.on);
        if (host) {
            const way = host.hands[(part.hand ?? 1) - 1] ?? 0;
            out.set(part.id, { ...reach(host, way, REACH * 2), hands: fan(way + 180, count) });
        }
        else
            out.set(part.id, { x: part.x ?? FRAME.w / 2, y: part.y ?? FRAME.h / 2, hands: count ? fan(part.turn ?? -90, count) : [] });
    }
    return out;
}
/** 还空着的手：伸出去的那一头没有别的零件。 */
export function freeHands(parts, places = placesOf(parts)) {
    const blocks = parts.filter(({ is }) => is === 'block').map(({ id }) => ({ id, at: places.get(id) }));
    return blocks.flatMap(({ id, at }) => at.hands.flatMap((way, i) => {
        const end = reach(at, way, REACH * 2);
        return blocks.some((other) => close(other.at, end)) ? [] : [{ id, hand: i + 1, way, at: end }];
    }));
}
function spread(parts, rounds) {
    const out = [...parts];
    for (let round = 0; round < rounds; round += 1) {
        const taken = [];
        for (const { id, hand, at } of freeHands(out)) {
            if (taken.some((one) => close(one, at)) || out.length >= MOST_BLOCKS)
                continue;
            taken.push(at);
            out.push({ id: `~${out.length}`, is: 'block', on: id, hand, hands: out.find((part) => part.id === id)?.hands });
        }
    }
    return out;
}
/** 正好包住所有小零件的正多边形：转到哪个方向最贴身，就用哪个方向。 */
function wrapped(shape, parts) {
    const places = placesOf(parts);
    const dots = parts.flatMap(({ id, is }) => (is === 'block' ? places.get(id) ?? [] : []));
    const mean = (of) => dots.reduce((sum, dot) => sum + of(dot), 0) / dots.length;
    const [x, y, sides] = [mean((dot) => dot.x), mean((dot) => dot.y), shape.sides];
    const flat = (way) => Math.max(...dots.map((dot) => (dot.x - x) * Math.cos(rad(way)) + (dot.y - y) * Math.sin(rad(way)))) + BLOCK_R + 2;
    if (sides === undefined)
        return { ...shape, x, y, r: Math.max(...dots.map((dot) => Math.hypot(dot.x - x, dot.y - y))) + BLOCK_R + 2 };
    const size = (turn) => Math.max(...fan(turn - 90 + 180 / sides, sides).map(flat)) / Math.cos(Math.PI / sides);
    const turn = Array.from({ length: Math.ceil(360 / sides / 5) }, (_, i) => i * 5).reduce((a, b) => (size(b) < size(a) - 0.01 ? b : a));
    return { ...shape, x, y, r: size(turn), turn };
}
export const wraps = ({ is, x, y, r }) => is === 'shape' && x === undefined && y === undefined && r === undefined;
/** 画过这一步以后，图上有哪些东西。拿掉的不留。 */
export function grown(parts, { add = [], change = [], spread: rounds = 0, clear = false }) {
    // 对整个立体做的，它的棱和顶点跟着变；看不见的棱还是虚线
    const passed = (part) => {
        const whole = part.of === undefined ? undefined : change.findLast(({ id }) => id === part.of);
        const body = whole && parts.find(({ id }) => id === part.of);
        if (!whole || !body)
            return undefined;
        const shift = (own, to, was) => (own === undefined || to === undefined ? undefined : own + to - (was ?? 0));
        if (part.port !== undefined || part.id === `${part.of}-name`)
            return { look: whole.look === 'gone' ? 'gone' : undefined, text: part.port === undefined ? whole.text : undefined };
        return { tone: whole.tone, look: part.look === 'ghost' && whole.look !== 'gone' ? undefined : whole.look, x: shift(part.x, whole.x, body.x), y: shift(part.y, whole.y, body.y) };
    };
    const changed = parts.map((part) => {
        const next = change.findLast(({ id }) => id === part.id) ?? passed(part) ?? (clear ? { look: 'gone' } : undefined);
        return next ? { ...part, ...Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) } : part;
    });
    const gone = new Set(changed.filter(({ look }) => look === 'gone').map(({ id }) => id));
    // 拿掉一块以后，拉着它的那些留在原地
    const places = gone.size > 0 ? placesOf(changed) : undefined;
    const kept = changed.filter(({ id, from, to, by }) => !gone.has(id) && ![from, to, by].some((ref) => ref !== undefined && gone.has(ref)))
        .map((part) => { const at = part.on !== undefined && gone.has(part.on) ? places?.get(part.id) : undefined; return at ? { ...part, on: undefined, hand: undefined, x: at.x, y: at.y, turn: at.hands[0] } : part; });
    const all = spread([...kept, ...add.flatMap(opened)], rounds);
    return all.some(({ is }) => is === 'block') ? all.map((part) => (wraps(part) ? wrapped(part, all) : part)) : all;
}
/* ------------------------------------------------------------ 字要占多大地方 */
/** 按最窄时的宽度算：一格画布 4.1 像素。图画得更宽，字只会更不挤。 */
const PX = 4.1;
export const FONT = { text: 15, note: 12.5 };
const WORDS_WIDE = 150;
/** 说明太长就折行。 */
export function foldText(text, size, most = WORDS_WIDE) {
    const out = [];
    for (const raw of text.split('\n')) {
        let line = '';
        // 上下标跟着前面的字走，数和它的单位也不拆开
        for (const ch of raw.match(CHUNK) ?? []) {
            if (line && textWidth(line + ch, size) > most && !/[，。、；：！？）」%]/.test(ch)) {
                out.push(line);
                line = '';
            }
            line += ch;
        }
        out.push(line);
    }
    return out;
}
/** 写着的字折成几行、占多少像素（不含牌子的边）。 */
export function wordsOf({ is, text = '', note = '' }) {
    const lines = text ? foldText(text, FONT.text, is === 'text' ? 230 : WORDS_WIDE) : [];
    const notes = note ? foldText(note, FONT.note, is === 'word' ? 168 : WORDS_WIDE) : [];
    return {
        text: lines, note: notes, h: lines.length * 20 + notes.length * 17,
        w: Math.max(0, ...lines.map((line) => textWidth(line, FONT.text)), ...notes.map((line) => textWidth(line, FONT.note))),
    };
}
export const THING_SCALE = 1.35;
export const THING_PX = { w: 103, h: 70 };
/** 每样东西占多少像素。 */
export function sizeOf(part) {
    const { w, h } = wordsOf(part);
    if (part.is === 'thing')
        return { w: Math.max(THING_PX.w, w), h: THING_PX.h + (h ? h + 4 : 0) };
    if (part.is === 'box')
        return { w: Math.max(46, w + 28), h: Math.max(38, h + 18) };
    if (part.is === 'block')
        return { w: BLOCK_R * 2 * PX, h: BLOCK_R * 2 * PX };
    if (part.is === 'dot')
        return { w: part.port === undefined ? 24 : 10, h: part.port === undefined ? 24 : 10 };
    if (part.is === 'ware') {
        const box = wareBox(part, { x: 0, y: 0 });
        return { w: (part.ware === 'condenser' ? Math.min(box.w, 38) : box.w) * PX, h: (part.ware === 'condenser' && box.w > box.h ? 10.5 : box.h) * PX };
    }
    if (part.is === 'shape' || part.is === 'solid') {
        const [w, h] = halves(part);
        return { w: w * 2 * PX, h: h * 2 * PX };
    }
    return { w: w + (part.is === 'word' ? 20 : 4), h: h + (part.is === 'word' ? 12 : 2) };
}
/** `px`：画布的一格是几个像素。 */
export function rectOf(part, at, px = PX) {
    const { w, h } = sizeOf(part);
    // 小零件和图形跟着画布缩放，字不跟
    const by = part.is === 'block' || part.is === 'shape' || part.is === 'solid' || part.is === 'ware' ? PX : px;
    return { x: at.x - w / by / 2, y: at.y - h / by / 2, w: w / by, h: h / by };
}
/** 点的名字写在哪一块：朝 `hands[0]` 那边，正好让开点。字长就多让一点，不压在点上。 */
export function nameOf(part, at, px) {
    const { w, h } = wordsOf({ is: 'text', text: part.text });
    const [way, gap] = [rad(at.hands[0] ?? -45), part.of ? 5 : 8];
    return rectOf({ id: '', is: 'text', text: part.text }, { x: at.x + (Math.cos(way) * (w / 2 + gap)) / px, y: at.y + (Math.sin(way) * (h / 2 + gap - 2)) / px }, px);
}
export const cross = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const outside = ({ x, y, w, h }) => Math.max(0, -x) * h + Math.max(0, -y) * w + Math.max(0, x + w - FRAME.w) * h + Math.max(0, y + h - FRAME.h) * w;
/** 线段在框里走了多长。 */
export function through([a, b], { x, y, w, h }) {
    let [from, to] = [0, 1];
    for (const [start, run, low, high] of [[a.x, b.x - a.x, x, x + w], [a.y, b.y - a.y, y, y + h]]) {
        if (Math.abs(run) < 1e-9) {
            if (start <= low || start >= high)
                return 0;
            continue;
        }
        const [one, two] = [(low - start) / run, (high - start) / run];
        from = Math.max(from, Math.min(one, two));
        to = Math.min(to, Math.max(one, two));
    }
    return to > from ? (to - from) * Math.hypot(b.x - a.x, b.y - a.y) : 0;
}
export const linesOf = (parts, places, px) => parts.flatMap((part) => (part.is === 'line' && part.look !== 'gone' ? [endsOf(part, parts, places, px) ?? []].filter((ends) => ends.length === 2) : []));
/** 导师估着位置写的字，常常正好压在一条线上、压着别的字和点，或者有半截伸出画布。有毛病的才挪，挪到最近的空处。 */
function offLines(part, at, lines, taken, px) {
    const hit = (rect) => lines.reduce((sum, line) => sum + through(line, rect), 0);
    const own = rectOf(part, at, px), size = own.w * own.h;
    const fits = outside(own) <= size * 0.04 && !taken.some((one) => cross(one, own) > Math.min(size, one.w * one.h) * 0.1);
    if (fits && hit(own) < 0.4)
        return at;
    const cost = (spot, far) => { const rect = rectOf(part, spot, px); return far + hit(rect) * 6 + taken.reduce((sum, one) => sum + cross(one, rect), 0) * 6 + outside(rect) * 12; };
    // 伸出去的先拉回画布里，再在附近找空处
    const back = (v, size, most) => (size > most ? v : Math.min(most - size / 2, Math.max(size / 2, v))), from = outside(own) > 0 ? { x: back(at.x, own.w, FRAME.w), y: back(at.y, own.h, FRAME.h) } : at;
    let [best, least] = [from, cost(from, 0)];
    for (let far = 0.6; far <= 14; far += 0.6)
        for (let deg = 0; deg < 360; deg += 22.5) {
            const spot = reach(from, deg, far);
            const next = cost(spot, far);
            if (next < least)
                [best, least] = [spot, next];
        }
    return best;
}
/** 不能挪的小画、牌子、零件和点占着的地方。 */
const standing = (parts, places, px) => parts.flatMap((part) => (part.look !== 'gone' && part.port === undefined && ['thing', 'box', 'block', 'dot'].includes(part.is) && places.has(part.id) ? [rectOf(part, places.get(part.id), px)] : []));
/** 贴着别的东西的说明和新词摆在哪。照先后一样一样挑，先摆好的不会因为后来多了东西又挪地方。 */
export function tagsOf(parts, places = placesOf(parts), px = PX) {
    const out = new Map();
    const taken = parts.flatMap((part) => (part.look === 'gone' ? [] : part.is === 'ware' ? wareBodies(part, places.get(part.id)) : part.is === 'pipe' ? pipeBodies(part, parts, places) : []));
    const lines = linesOf(parts, places, px);
    for (const part of parts) {
        const host = part.by === undefined ? undefined : parts.find(({ id }) => id === part.by);
        const at = host && places.get(host.id);
        if (!host || !at) {
            const own = places.get(part.id);
            const spot = own && part.is === 'text' ? offLines(part, own, lines, [...taken, ...standing(parts.slice(parts.indexOf(part) + 1), places, px)], px) : own;
            if (spot && spot !== own)
                out.set(part.id, spot);
            if (spot && part.is !== 'shape' && part.is !== 'solid' && part.is !== 'ware' && part.port === undefined)
                taken.push(rectOf(part, spot, px));
            continue;
        }
        const [box, own] = [rectOf(host, at, px), rectOf(part, { x: 0, y: 0 }, px)];
        const gap = part.is === 'word' ? 3.2 : 1.6;
        const spots = {
            above: { x: at.x, y: box.y - gap - own.h / 2 }, below: { x: at.x, y: box.y + box.h + gap + own.h / 2 },
            left: { x: box.x - gap - own.w / 2, y: at.y }, right: { x: box.x + box.w + gap + own.w / 2, y: at.y },
        };
        const cost = (spot) => { const rect = rectOf(part, spot, px); return taken.reduce((sum, one) => sum + cross(one, rect), 0) * (host.is === 'ware' || host.port ? 4 : 1) + outside(rect) * (host.is === 'ware' || host.port ? 0.4 : 2); };
        const sides = part.side ? [part.side] : SIDES;
        // 仪器一件挨着一件，正中间写不下就往旁边挪一挪
        const step = (side, far) => ({ x: spots[side].x + (side === 'left' ? -far : side === 'right' ? far : 0), y: spots[side].y + (side === 'above' ? -far : side === 'below' ? far : 0) });
        const picks = host.port !== undefined ? sides.flatMap((side) => [0, 2.5, 5, 8, 11, 14, 18].map((far) => ({ at: step(side, far), extra: far * 0.4 })))
            : host.is !== 'ware' ? sides.map((side) => ({ at: spots[side], extra: 0 }))
                : sides.flatMap((side) => [0, -5, 5, -10, 10].map((off) => ({ at: side === 'left' || side === 'right' ? { x: spots[side].x, y: spots[side].y + off } : { x: spots[side].x + off, y: spots[side].y }, extra: Math.abs(off) * 0.12 })));
        const { at: best } = picks.reduce((a, b) => (cost(b.at) + b.extra < cost(a.at) + a.extra - 0.01 ? b : a));
        out.set(part.id, best);
        taken.push(rectOf(part, best, px));
    }
    return out;
}
/** 一条线的两头。连着东西的，停在它的边上。 */
export function endsOf(part, parts, places, px = PX) {
    const pick = (id, x, y) => {
        if (id === undefined)
            return x === undefined || y === undefined ? undefined : { at: { x, y } };
        const [host, at] = [parts.find((one) => one.id === id), places.get(id)];
        // 连着一个点的，一直画到那个点上
        return host && at && (host.is === 'dot' ? { at } : { at, rect: rectOf(host, at, px), round: host.is === 'shape' && !host.sides });
    };
    const [from, to] = [pick(part.from, part.x, part.y), pick(part.to, part.x2, part.y2)];
    // 只写了仪器上的一个口，另一头就从那个口正对着的外面来
    const beyond = (id, end) => { const way = end && outward(parts.find((one) => one.id === id), parts); return way && { at: { x: end.at.x + way.x * 9, y: end.at.y + way.y * 9 } }; };
    const [a, b] = [from ?? beyond(part.to, to), to ?? beyond(part.from, from)];
    if (!a || !b)
        return undefined;
    const edge = ({ at, rect, round }, to) => {
        if (!rect)
            return at;
        const [dx, dy] = [to.x - at.x, to.y - at.y];
        const far = Math.hypot(dx, dy) || 1;
        const out = round ? Math.min(1, 1 / (Math.hypot(dx / (rect.w / 2), dy / (rect.h / 2)) || 1)) : Math.min(rect.w / 2 / (Math.abs(dx) || 1e-6), rect.h / 2 / (Math.abs(dy) || 1e-6), 1);
        return { x: at.x + dx * out + (dx / far) * 1.4, y: at.y + dy * out + (dy / far) * 1.4 };
    };
    return [edge(a, b.at), edge(b, a.at)];
}
/** 这一块什么都没压着：别的线不穿过去，图形的边不从里面过，也没有别的字和东西。 */
function bare(rect, [a, b], parts, places, px, taken) {
    if (outside(rect) > 0 || taken.some((one) => cross(one, rect) > 0))
        return false;
    const inside = ({ x, y }) => x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h;
    return parts.every((part) => {
        if (part.look === 'gone')
            return true;
        if (part.is === 'line' || part.is === 'pipe') {
            const ends = endsOf(part, parts, places, px);
            return !ends || (Math.hypot(ends[0].x - a.x, ends[0].y - a.y) < 0.01 && Math.hypot(ends[1].x - b.x, ends[1].y - b.y) < 0.01) || through(ends, rect) === 0;
        }
        const at = places.get(part.id);
        if (!at || (part.is !== 'shape' && part.is !== 'solid' && part.is !== 'block'))
            return true;
        if (part.is !== 'shape')
            return cross(rectOf(part, at, px), rect) === 0;
        const [w, h] = halves(part);
        return Array.from({ length: 48 }, (_, i) => ({ x: at.x + w * Math.cos(rad(i * 7.5)), y: at.y + h * Math.sin(rad(i * 7.5)) })).every((spot) => !inside(spot));
    });
}
/** 线上的字写在哪：平时在正中间；那里有别的东西挡着就沿着线挪一挪，线太短、写上去会把线整条盖住，就写到旁边。 */
export function labelAt([a, b], text, parts, places, px = PX, busy = []) {
    const own = rectOf({ id: '', is: 'text', text }, { x: 0, y: 0 }, px);
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
    const covers = Math.abs(ux) * own.w + Math.abs(uy) * own.h > long * 0.8;
    const taken = parts.flatMap((part) => { const at = places.get(part.id); return at && (part.is === 'box' || part.is === 'thing' || part.is === 'text' || part.is === 'word' || part.is === 'dot') ? [rectOf(part, at, px), ...(part.is === 'dot' && part.text && part.port === undefined ? [nameOf(part, at, px)] : [])] : []; }).concat(busy);
    // 人和仪器身上不写字：力的箭头常从人身上出发，名字就写到箭头尖那一头，或者身子外面
    const bodies = parts.flatMap((part) => { const at = places.get(part.id); return at && part.is === 'ware' && part.look !== 'gone' ? wareBodies(part, at) : []; });
    const away = (Math.abs(uy) * own.w + Math.abs(ux) * own.h) / 2 + 0.8;
    const inside = (at, half, most) => (Math.min(a.x, b.x) < 0 || Math.max(a.x, b.x) > FRAME.w || half * 2 + 2 > most ? at : Math.min(most - half - 1, Math.max(half + 1, at)));
    const [along, beside] = bodies.length > 0 ? [[0.5, 0.4, 0.6, 0.3, 0.7, 0.85, 1], [0, -away, away, -away - own.h, away + own.h, -away - 5, away + 5, -away - 8, away + 8]] : [[0.5, 0.4, 0.6, 0.3, 0.7], [0, -away, away, -away - own.h, away + own.h]];
    const spots = along.flatMap((t) => beside.map((off, i) => ({ x: inside(a.x + (b.x - a.x) * t + uy * off, own.w / 2, FRAME.w), y: a.y + (b.y - a.y) * t - ux * off, extra: Math.abs(t - 0.5) * 8 + (i === 0 ? (covers ? 40 : 0) : i < 3 ? 6 : 14) })));
    const cost = ({ x, y, extra }) => { const rect = { x: x - own.w / 2, y: y - own.h / 2, w: own.w, h: own.h }; return extra + [...taken, ...bodies].reduce((sum, one) => sum + cross(one, rect), 0) * 4 + outside(rect) * 4; };
    const best = spots.reduce((one, two) => (cost(two) < cost(one) - 0.01 ? two : one));
    // 竖着的箭头从一行字中间穿过去，看着像划掉了：紧挨着的两边真的空着就写到旁边，压得到别的线和图形就不挪
    if (Math.abs(uy) > 0.8 && parts.some((part) => part.is === 'line' && part.arrow && part.text === text)) {
        const next = spots.filter((_, i) => i % beside.length === 1 || i % beside.length === 2)
            .find(({ x, y }) => bare({ x: x - own.w / 2, y: y - own.h / 2, w: own.w, h: own.h }, [a, b], parts, places, px, [...taken, ...bodies]));
        if (next && Math.abs((best.x - a.x) * uy - (best.y - a.y) * ux) < own.w / 2)
            return { x: next.x, y: next.y };
    }
    return { x: best.x, y: best.y };
}
/** 每条线上的字占着哪一块，先画的先占，后来的让开。 */
export function lineNames(parts, places, px) {
    const out = new Map();
    for (const part of parts) {
        const ends = part.is === 'line' && part.text && part.look !== 'gone' ? endsOf(part, parts, places, px) : undefined;
        if (ends)
            out.set(part.id, rectOf({ ...part, is: 'text' }, labelAt(ends, part.text, parts, places, px, [...out.values()]), px));
    }
    return out;
}
export const turned = ({ x, y }, about, deg) => { const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))]; return { x: about.x + (x - about.x) * c - (y - about.y) * s, y: about.y + (x - about.x) * s + (y - about.y) * c }; };
/** 圆和椭圆占的一半宽、一半高；斜着的按转过以后算。 */
export function halves({ r = 10, ry, sides, turn = 0 }) {
    if (ry === undefined || sides !== undefined)
        return [r, r];
    const [c, s] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
    return [Math.hypot(r * c, ry * s), Math.hypot(r * s, ry * c)];
}
export const centreOf = (part, places) => (part.about === undefined ? undefined : places.get(part.about)) ?? { x: FRAME.w / 2, y: FRAME.h / 2 };
export const corners = ({ r = 10, sides = 0, turn = 0 }, at) => fan(turn - 90, sides).map((way) => reach(at, way, r));
//# sourceMappingURL=scene.js.map