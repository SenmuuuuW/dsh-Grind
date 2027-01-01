import { fourCue, markerCue, sliderCue } from './linkage-words.js';
import { deg, perp, radial } from './linkage-machine.js';
export function lengths(w, four) {
    const bar = four ? '\\bab\\b' : '\\boa\\b';
    const radius = w.read('曲柄(?:臂|的|长度?|半径|半径为|长为|\\s*(?:oa|ab)\\s*(?:长|半径)?)?|曲柄销半径|回转半径|crank(?: arm| radius| length)?|\\br\\b|' + bar, /^\s*(?:mm|cm|m)?\s*(?:的)?(?:曲柄(?!滑块)|crank(?:\b|shaft))/i);
    const rod = w.read('(?:连接|连)杆(?:的|长度?|\\s*(?:ab|bc)\\s*长?)?|杆长|connecting (?:rod|link)(?: length)?|coupler(?: length)?|rod(?: length)?|\\bl\\b|' + (four ? '\\bbc\\b' : '\\bab\\b'), /^\s*(?:mm|cm|m)?\s*(?:的)?(?:连杆|connecting rod|coupler)/i);
    const rocker = w.read('(?:摇杆|从动杆)(?:的|长度?|\\s*(?:cd|dc)\\s*长?)?|rocker(?: length)?|\\b(?:cd|dc)\\b');
    const ground = w.read('机架(?:的|长度?|\\s*(?:ad|da)\\s*长?)?|固定杆(?:长度?)?|(?:两)?定铰(?:点|中心)?(?:间距|距离|相距)?|轴距|ground(?: link)?(?: length)?|frame(?: length)?|pivot (?:spacing|distance)|\\b(?:ad|da)\\b');
    return { radius, rod, rocker, ground };
}
export function railData(w) {
    const angle = w.read('导轨(?:方向|倾角|角度?|与水平(?:线|方向)?成|倾斜)|轨道倾角|滑道倾角|rail angle|inclination|inclined (?:at|by)');
    const offset = w.read('偏置(?:量|距离?|高度?|\\s*e)?|偏心距|偏距|导轨(?:高度?|偏移(?:量)?|偏置量?|距(?:曲柄)?(?:轴心|中心|原点)?)|(?:上方|下方|上移|下移|向上偏|向下偏)|offset|rail height|\\be\\b|\\by\\b', /^\s*(?:mm|cm|m)?\s*(?:的)?(?:偏置|above|below|offset\b)/i);
    const sense = /向下偏|下移|位于.{0,10}下方|below|downward/i.test(w.raw) ? -1 : 1;
    return { angle: angle ?? (/竖直导轨|竖直滑动|vertical (?:rail|guide)/i.test(w.raw) ? 90 : undefined), offset: offset === undefined ? undefined : offset * sense };
}
export function probe(w, a, b, id = 'P') {
    const fraction = w.read('分点|比例|距(?:起点|起端|端点|铰点|[a-z])(?:为)?(?:全长的)?|fraction|from (?:the )?start', /^\s*(?:处|位置|分点|of (?:the )?(?:rod|coupler))/i);
    const offset = w.read('法向偏移|垂直偏移|垂距|normal offset');
    if (fraction === undefined && !/中点|中心点|杆中|midpoint|middle|几何中心/i.test(w.raw) && w.numbers.length)
        w.fail('请指明要跟踪哪一点，例如连杆中点。', 'Choose a point on the coupler, such as its midpoint.');
    return { id, kind: 'point', a, b, fraction: fraction ?? .5, ...offset !== undefined ? { offset } : {} };
}
/** One rotating pin may be attached to a gear shaft. Intersections and traces
 * below it remain the same operations in a stand-alone or compound mechanism. */
export function arms(w, drive, gears = []) {
    const s = w.raw, four = fourCue.test(s) || /摇杆|\bcd\b|ground link|rocker/i.test(s);
    const order = /(?:曲柄|杆长|长度|四杆|link lengths|lengths).{0,42}(?:分别|依次|依序|respectively|in order)/i.test(s);
    const n = four ? 4 : 2;
    const sequence = order && w.free.length === n;
    const values = sequence ? { radius: undefined, rod: undefined, rocker: undefined, ground: undefined } : lengths(w, four);
    if (sequence) {
        const named = s.slice(0, w.free[0].index).replace(/(?:四|4)连杆(?:机构)?|曲柄滑块|slider[- ]crank|crank[- ]slider/gi, '');
        const labels = [...named.matchAll(/曲柄|连杆|摇杆|从动杆|机架|固定杆|crank|connecting rod|coupler|rocker|ground|frame|\b(?:ab|bc|cd|ad|oa)\b/gi)];
        const order = labels.map(x => x[0].toLowerCase()).map((k) => /曲柄|crank|oa/.test(k) || four && k === 'ab' ? 'radius' :
            /连杆|connecting rod|coupler|bc|ab/.test(k) ? 'rod' :
                /摇杆|从动杆|rocker|cd/.test(k) ? 'rocker' : 'ground');
        if (order.length < n || new Set(order.slice(-n)).size !== n)
            w.fail('请按名称给出每一根杆的长度，顺序不同，装法也不同。', 'Give each link length by name. A different order changes the mechanism.');
        const dims = w.free.map(v => w.take(v));
        for (const [i, key] of order.slice(-n).entries())
            values[key] = dims[i];
    }
    const base = gears.at(-1);
    const names = base ? ['O0', 'P1', 'P2', 'O1'] : four ? ['A', 'B', 'C', 'D'] : ['O', 'A', 'B', 'D'];
    const [o, a, b, d] = names;
    const parts = base ? [] : [{ id: o, kind: 'pivot', x: 0, y: 0, ...w.unit ? { unit: w.unit } : {} }];
    const r = w.need(values.radius, '曲柄长 / crank radius');
    const slider = sliderCue.test(s) || /滑块|导轨|滑道|活塞|connecting rod|slider|stroke|偏置/i.test(s);
    const onlyCrank = !four && !slider && values.rod === undefined && !/连杆|linkage/.test(s);
    const crank = { id: a, kind: 'crank', base: base?.id ?? o, r, ...base ? {} : drive };
    parts.push(crank);
    if (onlyCrank)
        return parts;
    const rod = w.need(values.rod, '连杆长 / connecting rod');
    const opposite = /交叉装配|下支|另一[支解]|反装|相反分支|向左装|左侧滑块|left branch|lower branch|crossed assembly/i.test(s);
    if (four) {
        if (base)
            w.fail('四杆机构接齿轮时需要给出另一固定铰点的坐标。', 'Provide the other fixed pivot for the geared four-bar.');
        const ground = w.need(values.ground, '机架长 / ground'), rocker = w.need(values.rocker, '摇杆长 / rocker');
        parts.push({ id: d, kind: 'pivot', x: ground, y: 0 }, { id: b, kind: 'joint', a, b: d, ra: rod, rb: rocker, branch: opposite ? -1 : 1 });
    }
    else {
        if (values.rocker !== undefined || values.ground !== undefined)
            w.fail('含摇杆或机架，请给出完整的四杆连接。', 'Supply all four lengths for a four-bar linkage.');
        const { angle, offset } = railData(w);
        if (offset === undefined && /(?:偏置|偏心|offset)/i.test(s) && !/偏置为零/i.test(s))
            w.fail('请给出曲柄轴心到导轨的有向偏置。', 'Specify the signed rail offset.');
        const u = perp(radial((angle ?? 0) * deg));
        const rail = { id: b, kind: 'slider', a, r: rod, angle: angle ?? 0, x: (offset ?? 0) * u.x, y: (offset ?? 0) * u.y, branch: opposite ? -1 : 1 };
        if (base)
            rail.base = base.id;
        parts.push(rail);
    }
    if (markerCue.test(s))
        parts.push(probe(w, a, b));
    const output = parts.at(-1);
    if (output.kind === 'slider' && /滑块.{0,4}速度|沿轨速度|线速度|速度.{0,5}变化|slider.{0,12}(?:speed|velocity)|velocity profile/i.test(s))
        parts.push({ id: 'Y', kind: 'trace', of: b, value: drive.rpm === undefined ? 'rate' : 'speed' });
    if (output.kind === 'joint' && drive.rpm !== undefined && /摇杆转速|从动角速度|rocker speed/i.test(s))
        parts.push({ id: 'Y', kind: 'trace', of: b, value: 'rpm' });
    return parts;
}
//# sourceMappingURL=linkage-arms.js.map