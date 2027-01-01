import { openedWare } from './ware.js';
export const SOLIDS = ['cuboid', 'prism', 'pyramid'];
export const SOLID_R = 24;
/** 往后一格，在纸上往右、往上各走多少。课本常画 45 度，那样正方体的体对角线 AC₁ 正好压在 D 和 B₁ 上，所以放平一点。 */
const BACK = { x: 0.44, y: 0.26 };
/** 底面第一个角摆在哪个方向，画出来没有哪两条棱叠在一起。 */
const FIRST = { 3: 155, 5: 200, 6: 200 };
const baseOf = ({ solid, sides }) => (solid === 'cuboid' ? 4 : sides ?? (solid === 'pyramid' ? 4 : 3));
export const cornerCount = (body) => (body.solid === 'pyramid' ? baseOf(body) + 1 : baseOf(body) * 2);
/** 每个顶点叫什么。题里另有叫法就用题里的，先底面，再上面。 */
export function cornerNames(body) {
    const base = Array.from('ABCDEF').slice(0, baseOf(body));
    return body.names ?? [...base, ...(body.solid === 'pyramid' ? ['P'] : base.map((one) => `${one}1`))];
}
const LOW = '₀₁₂₃₄₅₆₇₈₉';
const written = (name) => name.replace(/\d/g, (one) => LOW[Number(one)]);
const plain = (name) => name.replace(/[₀-₉]/g, (one) => String(LOW.indexOf(one))).replace(/[^A-Za-z0-9]/g, 'p');
function pointsOf(body) {
    const n = baseOf(body);
    const [w = 1, d = 1, h = 1] = body.size ?? [];
    const ring = n === 4 ? [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]
        : Array.from({ length: n }, (_, i) => { const way = ((FIRST[n] + (360 / n) * i) * Math.PI) / 180; return [Math.cos(way) * 0.58, Math.sin(way) * 0.58]; });
    const floor = ring.map(([x, z]) => [x * w, 0, z * d]);
    return [...floor, ...(body.solid === 'pyramid' ? [[0, h, 0]] : floor.map(([x, , z]) => [x, h, z]))];
}
function facesOf(body) {
    const n = baseOf(body);
    const ring = Array.from({ length: n }, (_, i) => i);
    return body.solid === 'pyramid' ? [ring, ...ring.map((i) => [i, (i + 1) % n, n])] : [ring, ring.map((i) => i + n), ...ring.map((i) => [i, (i + 1) % n, ((i + 1) % n) + n, i + n])];
}
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 从右上前方看过去，这一面朝不朝着我们。 */
function facing(face, points) {
    const [a, b, c] = face.slice(0, 3).map((i) => points[i]);
    const [u, v] = [less(b, a), less(c, a)];
    const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const middle = [0, 1, 2].map((k) => points.reduce((sum, one) => sum + one[k], 0) / points.length);
    return Math.sign(dot(out, less(a, middle))) * dot(out, [BACK.x, BACK.y, -1]) > 1e-9;
}
/** 字母写在顶点的哪一边：离这个角上的几条棱都远，差不多远就往外。 */
function clearWay(at, ends, middle) {
    const way = (to) => (Math.atan2(to.y - at.y, to.x - at.x) * 180) / Math.PI;
    const apart = (a, b) => { const gap = Math.abs(a - b) % 360; return gap > 180 ? 360 - gap : gap; };
    const taken = ends.map(way);
    const outward = way(middle) + 180;
    const cost = (one) => apart(one, outward) * 0.3 - Math.min(80, ...taken.map((edge) => apart(one, edge)));
    return Array.from({ length: 24 }, (_, i) => i * 15).reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a));
}
/** 拆成一条条棱和一个个顶点。那一样东西自己还留着，挪它、点亮它、拿掉它，就是对整个立体做。 */
export function opened(part) {
    if (part.is === 'ware')
        return openedWare(part);
    if (part.is !== 'solid')
        return [part];
    const { id, x = 50, y = 35, r = SOLID_R, look, tone, text, letters = true } = part;
    const [points, names, faces] = [pointsOf(part), cornerNames(part), facesOf(part)];
    const flat = points.map(([px, py, pz]) => ({ x: px + pz * BACK.x, y: -(py + pz * BACK.y) }));
    const [xs, ys] = [flat.map((one) => one.x), flat.map((one) => one.y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = (r * 2) / Math.max(right - left, bottom - top);
    const spots = flat.map((one) => ({ x: x + (one.x - (left + right) / 2) * scale, y: y + (one.y - (top + bottom) / 2) * scale }));
    const edges = new Map();
    for (const face of faces) {
        const seen = facing(face, points);
        face.forEach((a, i) => {
            const b = face[(i + 1) % face.length];
            const ends = [Math.min(a, b), Math.max(a, b)];
            const known = edges.get(ends.join());
            edges.set(ends.join(), { ends, seen: seen || known?.seen === true });
        });
    }
    const vertex = (i) => `${id}-${plain(names[i])}`;
    return [
        { ...part, x, y, r, text: undefined },
        ...[...edges.values()].map(({ ends: [a, b], seen }) => ({ id: `${vertex(a)}${plain(names[b])}`, is: 'line', of: id, from: vertex(a), to: vertex(b), look: seen ? look : 'ghost', tone })),
        ...spots.map((at, i) => ({
            id: vertex(i), is: 'dot', of: id, ...at, look, tone, ...(letters ? { text: written(names[i]) } : {}),
            turn: clearWay(at, [...edges.values()].flatMap(({ ends }) => (ends[0] === i ? [spots[ends[1]]] : ends[1] === i ? [spots[ends[0]]] : [])), { x, y }),
        })),
        ...(text ? [{ id: `${id}-name`, is: 'text', of: id, by: id, side: 'below', text }] : []),
    ];
}
/** 导师写全了没有。没问题就是空的。 */
export function solidNeeds(part) {
    if (part.solid === undefined)
        return `a solid needs "solid", one of: ${SOLIDS.join(', ')}`;
    if (part.sides !== undefined && (part.sides < 3 || part.sides > 6))
        return 'the base of a solid has 3 to 6 sides';
    if (!part.names)
        return null;
    const count = cornerCount(part);
    if (part.names.length !== count)
        return `this ${part.solid} has ${count} vertices but "names" gives ${part.names.length}; name the base in order round it, then ${part.solid === 'pyramid' ? 'the apex' : 'the top in the same order'}`;
    return new Set(part.names.map(plain)).size === count ? null : 'every vertex needs a name of its own';
}
//# sourceMappingURL=solid.js.map