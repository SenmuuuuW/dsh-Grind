/** 拼图：素材库里的半成品加上导师自己放的零件，拼成一张图。数全由程序算，学习者能拖。 */
import { Kit, KitError } from './kit-build.js';
import { shown } from './kit-expr.js';
import { place } from './kit-place.js';
import { planFor } from './kit-say.js';
import { shelfIndex } from './kit-shelf.js';
const WIDTHS = [350, 640];
const HEAD = 60;
function check(scene) {
    try {
        const kit = new Kit(scene, true, false), board = kit.board();
        if (!board.marks.some(({ off }) => !off))
            return ['Nothing is visible at step ' + String(board.at) + '. Give at least one part that shows here'];
        // 猜的是哪个数得点明，不然学习者答对了也会拿别的数去判
        if (scene.guess && board.reads.length > 1 && !readOf(board, scene.focus))
            return ['This drawing has several readings. Say which one the guess asks for with focus:["' + board.reads[0].id.replace('/', '.') + '"]. Readings: ' + board.reads.map(({ id, text }) => id.replace('/', '.') + ' (' + text + ')').join(', ')];
        const long = board.marks.flatMap((mark) => ('text' in mark && mark.k !== 'box' && mark.text.length > HEAD ? [mark.owner] : []));
        if (long.length)
            return [long[0] + '.text is too long for a label. Keep it to a few words and say the rest'];
        // 每一步都摆一遍：哪一步有两处字叠在一起，就说是哪两处
        for (let at = 0; at <= Math.min(board.end, 12); at += 1) {
            const step = at === board.at ? board : new Kit({ ...scene, at }, true, false).board();
            for (const w of WIDTHS) {
                const { clashes } = place(step, w);
                if (clashes.length)
                    return ['At step ' + String(at) + ' the labels ' + clashes[0] + ' cover each other. Move one, shorten it or leave it out'];
            }
        }
        return [];
    }
    catch (error) {
        if (error instanceof KitError)
            return [error.message];
        throw error;
    }
}
/** `x_1`、`b^2` 写成一行字也认得：x₁、b²。 */
const inline = (text) => text.replace(/([_^])\{?([0-9+-]+)\}?/g, (_, way, some) => [...some].map((one) => (way === '_' ? '₀₁₂₃₄₅₆₇₈₉₊₋' : '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻')['0123456789+-'.indexOf(one)]).join(''));
/** 读数在图里叫 `m/x1`，导师写 `m.x1`。 */
export const readOf = (board, focus) => board.reads.find(({ id }) => focus?.some((name) => name.replace('.', '/') === id));
const reading = (board, zh, focus) => {
    const read = readOf(board, focus) ?? board.reads.find(({ first }) => first) ?? board.reads[0];
    if (!read)
        return undefined;
    const { value, unit, options } = read, text = inline(read.text);
    return { label: text, value, ...(unit ? { unit } : {}), ...(options ? { choices: [...options] } : {}), prompt: zh ? text + '是多少？' : text + '?' };
};
function study(scene, zh) {
    const board = new Kit(scene, zh, false).board();
    const facts = [...board.reads.map(({ text, value, unit, options }) => inline(text) + ' = ' + (options?.[value] ?? shown(value) + (unit ? ' ' + unit : ''))), ...board.notes];
    const seen = [...new Set(board.marks.flatMap((mark) => (!mark.off && 'text' in mark && /\d/.test(mark.text) ? [mark.text.replace(/\n/g, ' ')] : [])))].slice(0, 12);
    return { facts: [...facts, ...(seen.length ? [(zh ? '图上写着：' : 'written on it: ') + seen.join(zh ? '、' : ', ')] : [])], end: board.end, caption: board.notes[0], prediction: reading(board, zh, scene.focus) };
}
const GUIDE = `kit = any picture, put together from parts. Take a ready material from the shelf, fill in this problem's own values, and add parts around it. When no material fits, build the picture from the plain parts alone. This is how you draw what nobody prepared.
- {id,kind:"use",of:material,...its inputs}. A step (at) unfolds it. Its inputs become handles and sliders by themselves. Inside other parts write id.input, such as "sq.b/2".
- Any number may be a formula: x:"r*cosd(a)". Names come from vars, inputs, {id,kind:"let",is:formula} and at. Text takes {formula} or {formula:2}: "x = {b/2}". Never write a number you worked out yourself where a formula can give it. Functions: sin cos tan asin acos atan2 (radians), sind cosd tand (degrees), sqrt abs exp ln log log2 min max floor ceil round mod sign fact choose phi if(cond,a,b).
- Panels (up to 3, left out when one plain sheet is enough): axes {x:[a,b],y?:[a,b],xLabel,yLabel,equal?} for graphs; space {x?,y?} for shapes, same scale both ways, y goes up; lanes {names:[..],end} for messages in time: x is the number of the lane from 0, y is time and runs down. With several panels say in:panelId.
- Lines: line or arrow {x,y,x2,y2 or from,to:ids, text?, bend?, dash?, both?, lost?}; curve {y:"formula in x",from?,to?} or {x,y formulas in t, t:[a,b]}; area {y,y2?,from,to}; poly {points:["0,0","b,0","b,h"],fill?,open?}; circle {x,y,r,ry?,fill?}; arc {x,y,r,from,to,arrow?} in degrees; dim {x,y,x2,y2,text} for a length.
- Things: dot {x,y,text?,move?:[names it changes when dragged]}; box {x,y,w?,h?,text,note?,fill?,square?}; cells {x,y,values:[..],index?,hot?:[..]}: a row of unit squares starting at x; force {on:id or x,y, size, angle, text?}: all arrows share one scale, 0 is right, 90 is up; thing {what:person|car|phone|laptop|server|cpu|ram|file…,x,y,size?,text?}; text {x,y,text,big?}.
- On every part: tone blue|hot|green|violet|ink|muted, show:step and hide:step to build it up, each:"i=0..n-1" to repeat it, secret:true for what gives the answer away. read {is:formula,text,unit?,options?} is the value they can be asked for. It stays covered while they guess. With several readings, guess needs focus:[the reading], such as "m.x2".
Shelf, by course (the state lists the ones that fit this lesson with their inputs):
`;
/** 目录要等素材都装好才拼得出来。 */
export const engine = {
    domain: 'kit',
    get guide() { return GUIDE + shelfIndex(); },
    score: () => 0,
    plan: planFor,
    check, study,
    holds: (scene, id) => {
        try {
            const kit = new Kit(scene, true, false), home = id.split('.')[0], has = kit.partsOf(home);
            return kit.holds(id) || (has.length ? home + ' has ' + has.slice(0, 14).map((one) => home + '.' + one).join(', ') : undefined);
        }
        catch {
            return undefined;
        }
    },
};
//# sourceMappingURL=kit.js.map