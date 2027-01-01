/**
 * 导师写的小毛病由程序补好，不为这个退回：退一次，整段要重写，学习者就得多等一阵。
 * 只补意思一清二楚的；拿不准的照旧退回。
 */
import { unwrap } from './tool-spec.js';
import { bareOptions, questionFor, tidied } from '../../model/options.js';
const GOOD = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;
/** 装编号的几栏。`from`、`to`、`by` 有时是数，只管写成字的。 */
const NAMES = new Set(['id', 'target', 'name', 'node', 'of', 'from', 'to', 'on', 'about', 'by']);
const STYLES = new Set(['circle', 'highlight', 'underline']);
const isFields = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
/** 编号写成了「周一」「1a」：换成一个合格的。同样的字永远换成同一个，后面再提到也对得上。 */
export function idFor(text) {
    const plain = text.trim();
    if (plain === '' || GOOD.test(plain))
        return plain;
    let hash = 5381;
    for (const ch of plain)
        hash = (hash * 33 + ch.codePointAt(0)) >>> 0;
    return ['n', plain.replace(/[^A-Za-z0-9]+/g, '').slice(0, 16), hash.toString(36)].filter((part) => part !== '').join('-');
}
function renamed(value) {
    if (Array.isArray(value))
        return value.map(renamed);
    if (!isFields(value))
        return value;
    const out = Object.fromEntries(Object.entries(value).map(([key, inner]) => {
        // 剪论文时 from 和 to 是原文里的起止短句，必须原样查找。
        const quote = value['type'] === 'clip' && (key === 'from' || key === 'to');
        return [key, !quote && NAMES.has(key) && typeof inner === 'string' ? idFor(inner) : renamed(inner)];
    }));
    // 箭头没有另写标签时，画面上写的就是它的名字
    const { name, label } = value;
    return typeof name === 'string' && name.trim() !== out['name'] && label === undefined ? { ...out, label: name.trim().slice(0, 40) } : out;
}
/** 嘴上问的和板上写的不是同一句，选项只答得上嘴上那句：板上换成嘴上那句。 */
export function mendQuestion(step) {
    const { say, do: action } = step;
    if (typeof say !== 'string' || !isFields(action) || action['type'] !== 'ask')
        return step;
    const { question, options } = action;
    if (typeof question !== 'string' || !Array.isArray(options) || !options.every((one) => typeof one === 'string'))
        return step;
    return { ...step, do: { ...action, question: questionFor(say, question, options) } };
}
/**
 * 「把盐酸滴进氢氧化钠」，摆出来的实验却默认碱滴进酸，曲线就反了。
 * 导师没写方向、这一段的话里又说得清楚的，替它填上。
 */
const ACID = '(?:盐酸|硝酸|硫酸|强?酸(?![碱性度])|HCl|(?:the )?(?:hydrochloric )?acid)';
const BASE = '(?:氢氧化[钠钾]|NaOH|KOH|(?<!酸)强?碱(?!性)|(?:the )?(?:sodium hydroxide|base|alkali))';
const poured = (what, other) => new RegExp([
    `${what}[^，。；,.;]{0,10}(?:滴|加|倒)[进入到][^，。；,.;]{0,10}${other}`,
    `用[^，。；]{0,8}${what}[^，。；]{0,10}(?:中和|滴定|滴|加)`,
    `(?<!${other}[^，。；]{0,10})(?:每一?滴|滴[加入下进]|加入)[^，。；锥烧瓶杯]{0,6}${what}`,
    `(?:adding|drops? of|titrat\\w+ with)[^,.;]{0,16}${what}`, `${what}[^,.;]{0,16}(?:into|to) ${other}`,
].join('|'), 'gi');
const [ACID_IN, BASE_IN] = [poured(ACID, BASE), poured(BASE, ACID)];
export function mendPour(steps) {
    const lab = (step) => (isFields(step) && isFields(step['do']) && step['do']['type'] === 'physics' && step['do']['model'] === 'titration' ? step['do'] : undefined);
    if (!steps.some(lab))
        return steps;
    const told = JSON.stringify(steps);
    const count = (words) => [...told.matchAll(words)].length;
    if (count(ACID_IN) <= count(BASE_IN))
        return steps;
    return steps.map((step) => {
        const action = lab(step);
        const params = unwrap(action?.['params']) ?? [];
        if (action === undefined || !Array.isArray(params) || params.some((one) => isFields(one) && one['key'] === 'order'))
            return step;
        return { ...step, do: { ...action, params: [...params, { key: 'order', value: 1 }] } };
    });
}
export function mendAction(raw) {
    if (!isFields(raw))
        return raw;
    // 图内端点、变量、标签是题目内容。只规范这张白板自己的编号。
    if (raw.type === 'chalk' || raw.type === 'revise') {
        const k = raw.type === 'chalk' ? 'id' : 'target';
        const alias = raw.type === 'revise' && raw.target === undefined && typeof raw.id === 'string';
        const id = alias ? raw.id : raw[k];
        const fixed = { ...raw };
        if (alias)
            delete fixed.id;
        if (typeof id === 'string')
            fixed[k] = idFor(id);
        // Only the outer containers are structural. A label like "[1,2]" or
        // a node called "007" belongs to the question. Never coerce that data.
        for (const key of ['parts', 'vars', 'add', 'set', 'focus', 'drop']) {
            if (!Object.hasOwn(raw, key))
                continue;
            const slot = unwrap(raw[key]);
            if (key === 'focus' || key === 'drop') {
                fixed[key] = typeof slot === 'string' ? [slot] : slot;
            }
            else
                fixed[key] = Array.isArray(slot) ? slot.map(unwrap) : isFields(slot) ? [slot] : slot;
        }
        // A part's discriminator is kind. Never lift a nested action or
        // flatten arbitrary properties into the drawing.
        for (const key of ['parts', 'add']) {
            const parts = fixed[key];
            if (Array.isArray(parts))
                fixed[key] = parts.map(p => {
                    if (!isFields(p) || p.kind !== undefined || typeof p.type !== 'string')
                        return p;
                    const { type, ...fields } = p;
                    return { ...fields, kind: type };
                });
        }
        const edits = fixed.set;
        if (Array.isArray(edits) && edits.length === 1 && isFields(edits[0]) && !('id' in edits[0])) {
            const entries = Object.entries(edits[0]);
            if (entries.length && entries.every(([, p]) => isFields(p) && !('id' in p) && !('kind' in p)))
                fixed.set = entries.map(([id, p]) => ({ id, ...p }));
        }
        return fixed;
    }
    // 剪论文时 `from`、`to` 抄的是原文，不是编号
    if (raw['type'] === 'clip')
        return typeof raw['id'] === 'string' ? { ...raw, id: idFor(raw['id']) } : raw;
    const action = renamed(raw);
    // A small named dot is a marker. A polygon with that many sides is a
    // different object: leave it for validation instead of changing the shape.
    if (action.type === 'scene' || action.type === 'grow') {
        const key = action.type === 'scene' ? 'parts' : 'add';
        const parts = action[key];
        if (Array.isArray(parts))
            action[key] = parts.map(p => {
                if (!isFields(p) || p.is !== 'shape' || typeof p.sides !== 'number' || !Number.isInteger(p.sides) ||
                    p.sides <= 12 || p.sides > 360 || typeof p.r !== 'number' || p.r > 2 || p.around || p.turn !== undefined ||
                    !/(?:dot|marker|pupil|pin|spot|eye)\d*$/i.test(String(p.id)) ||
                    /多边形|边形|边数|polygon|sides/i.test([p.text, p.note, action.label].join(' ')))
                    return p;
                const { sides, ...point } = p;
                return point;
            });
    }
    // 选项自己带的 A、B、C 去掉，对的那一项换成选项原文
    if (action['type'] === 'ask' && Array.isArray(action['options']) && action['options'].every((one) => typeof one === 'string')) {
        const options = action['options'];
        return { ...action, ...(typeof action['answer'] === 'string' ? tidied({ options, answer: action['answer'] }) : { options: bareOptions(options) }) };
    }
    // 说了要圈哪几个字，没说怎么圈，就画圈
    if (action['type'] === 'mark' && !STYLES.has(action['style']))
        return { ...action, style: 'circle' };
    // 推导只有一行，就是写一个式子
    const { type, id, lines } = action;
    const line = type === 'derive' && Array.isArray(lines) && lines.length === 1 ? lines[0] : undefined;
    if (isFields(line) && typeof line['tex'] === 'string') {
        const why = typeof line['why'] === 'string' ? line['why'].trim() : '';
        return { type: 'write', id, text: `$$${line['tex'].trim().replace(/^\$+|\$+$/g, '')}$$${why === '' ? '' : `\n${why}`}` };
    }
    return action;
}
//# sourceMappingURL=mend.js.map