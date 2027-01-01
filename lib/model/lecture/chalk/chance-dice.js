import { fail } from './chance-mass.js';
import { namedCols } from './chance-read.js';
const unclear = '请说清次数、是否等可能、所求事件和已知的条件。Specify the trials, equal likelihood, event and condition.';
const numbers = '零一二三四五六七八九十';
const strip = (s) => s.replace(/^[,;。:?.\s]*|[,;。:?.？\s]*$/g, '');
function oneRule(phrase, coin, total) {
    const text = strip(phrase).replace(/(正|反)面朝上/g, '$1面')
        .replace(/(?:点数的?和|两数之和|和数|和是|和为|相加)/g, '和')
        .replace(/第([一二12])(?:颗|个|枚|次|只|粒|个骰子)?/g, (_, n) => n === '一' || n === '1' ? '第1' : '第2')
        .replace(/\b(?:at least |exactly )?one (?:of (?:them |the dice ))?(?=is |shows |lands |head|tail)/gi, t => /exactly/i.test(t) ? '恰好1颗' : '至少1颗')
        .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi, s => String('zero one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(s.toLowerCase())))
        .replace(/一[颗枚]/g, '1颗').replace(/两[颗枚]/g, '2颗');
    if (/(?:不|非)(?:相同|一样)|different|unequal/i.test(text) && total === 2 && !/\d/.test(text))
        return { axis: 'pair', test: 'different', cut: 0 };
    if (/相同|一样|同点|对子|doubles|same face/i.test(text) && total === 2 && !/\d/.test(text))
        return { axis: 'pair', test: 'same', cut: 0 };
    const sum = /和|总点数|sum|total/i.test(text);
    const first = /第1|first/i.test(text), second = /第2|second/i.test(text);
    const one = /(仅|只有|恰好|正好)\s*(?:有)?\s*1(?:[个枚颗粒只次]|次)|exactly one/i.test(text);
    const any = !one && /(?:至少|有|其中)\s*(?:有|其中)?\s*1\s*(?:[个枚颗粒只次]|次)|one (?:is|of)|either die/i.test(text);
    const both = /都|全是|均为|2[个枚颗粒只次]都是?|both|two heads|two tails|2 (?:heads|tails)/i.test(text);
    const clean = text.replace(/第[12]|(?:[12]\s*(?:[个枚颗粒只次]|(?=heads|tails)))/gi, '');
    const found = [...clean.matchAll(/\d+(?:\.\d+)?/g)];
    const x = Number(found[0]?.[0]);
    if (found.length > 1 || first && second || sum && coin || total === 1 && (first || second || sum || one || any || both)
        || total === 2 && [sum, first, second, one, any, both].filter(Boolean).length !== 1
        || /!=|≠|约|[<>]=?\s*[<>]|不等于|不为|不大于|不超过|不少于|不小于|最多|至多|不含|除去|以外|不是|不出现|且|以及|或者|no more than|neither|not equal/i.test(clean))
        fail(unclear);
    let test, cut = 0;
    if (coin) {
        const front = /正面|head/i.test(clean), back = /反面|tail/i.test(clean);
        if (front === back || found.length)
            fail(unclear);
        test = 'eq';
        cut = front ? 1 : 2;
    }
    else if (/偶数?|双数|even/i.test(clean) && !found.length)
        test = 'even';
    else if (/奇数?|单数|odd/i.test(clean) && !found.length)
        test = 'odd';
    else if (/质数|素数|prime/i.test(clean) && !found.length)
        test = 'prime';
    else if (Number.isSafeInteger(x) && !/奇数|偶数|[×*+]|差值|乘积|相差|倍数|不是|分之|负|-|%|product|difference|times|greater of/i.test(clean)) {
        cut = x;
        if (/≥|>=|大于等于|至少|at least/i.test(clean) && !any)
            test = 'ge';
        else if (/≤|<=|小于等于|at most/i.test(clean))
            test = 'le';
        else if (/>|大于|超过|greater than|more than/i.test(clean))
            test = 'gt';
        else if (/<|小于|低于|less than/i.test(clean))
            test = 'lt';
        else
            test = 'eq';
    }
    else
        fail(unclear);
    return { axis: sum ? 'sum' : one ? 'one' : any ? 'either' : both ? 'both' : first ? 'first' : second ? 'second' : 'single', test, cut };
}
export function dice(raw, zh) {
    const coin = /硬币|coins?\b/i.test(raw);
    if (!coin && !/骰|色子|dice\b|die\b/i.test(raw))
        return;
    if (/偏|非均匀|不均匀|不公平|不等|不独立|未知|有问题|条件分布|虚假|loaded|biased|unfair|correlated|P\s*\(|\d+%/i.test(raw))
        fail(unclear);
    const text = raw.replace(/十二|十一|十|[一二两三四五六七八九](?=点|颗|次|枚|个|粒|面|[，,。?？]|$)/g, s => String(s === '两' ? 2 : s === '十二' ? 12 : s === '十一' ? 11 : numbers.indexOf(s)));
    const head = text.match(/^(.*?(?:骰子?|色子|硬币|dice\b|die\b|coins?\b))\s*(?:(?:连续|独立|重复)\s*)*(?:掷|抛|投掷|投|抛掷|is rolled|is tossed|is flipped|rolled|tossed|flipped)?\s*(\d+\s*次|twice|once)?/i);
    if (!head)
        return;
    const sides = head[0].match(/(\d+)\s*(?:面|-?sided)/i), size = coin ? 2 : sides ? Number(sides[1]) : 6;
    const spec = head[0].replace(sides?.[0] ?? '', '');
    const counts = [...spec.matchAll(/\d+|twice/gi)].map(m => m[0].toLowerCase() === 'twice' ? 2 : Number(m[0]));
    const total = counts.reduce((a, b) => a * b, 1);
    if (total < 1 || total > 2 || size < 2 || size > 10 || coin && sides || /已知|given|first|second|至少|至多|第[12]/i.test(spec))
        fail(unclear);
    const remain = strip(text.slice(head[0].length).replace(/^(?:掷|投掷|抛|各)1次/, ''));
    const cond = remain.match(/已知|给定|知道|假如|如果|当|假设|只看|若|\bgiven(?:\s+that)?\b/i);
    let target = remain, given = '';
    if (cond) {
        const before = strip(remain.slice(0, cond.index));
        const after = remain.slice(cond.index + cond[0].length);
        if (before && /[\d正反奇偶大小和]|even|odd|heads|tails/i.test(before)) {
            target = before;
            given = after;
        }
        else {
            const boundary = after.match(/[,;。?？]|情况下|的条件下|[时则]|\bwhat\b/i);
            if (!boundary)
                fail(unclear);
            given = after.slice(0, boundary.index);
            target = after.slice(boundary.index + boundary[0].length);
        }
    }
    const rules = [oneRule(target, coin, total), ...given ? [oneRule(given, coin, total)] : []];
    const names = Array.from({ length: size }, (_, i) => coin ? (zh ? ['正面', '反面'] : ['Heads', 'Tails'])[i] : String(i + 1));
    const parts = [];
    if (total === 2)
        parts.push(...namedCols(names.map(n => (zh ? '乙' : 'B · ') + n)));
    for (let i = 0; i < size; i++) {
        const id = 'r' + (i + 1);
        if (total === 2)
            parts.push({ kind: 'row', id, name: (zh ? '甲' : 'A · ') + names[i], uniform: true });
        else
            parts.push({ kind: 'point', id, name: names[i] });
    }
    const events = rules.map((r, i) => ({ kind: 'event', id: 'e' + i, ...r, coin, english: !zh }));
    parts.push(...events, { kind: 'ask', id: 'question', target: 'e0', ...given ? { given: 'e1' } : {} });
    return { parts, intro: total === 2 ? zh ? '按公平、相互独立计算，行是第 1 次，列是第 2 次。交换顺序可能得到另一格。'
            : 'Assume fair, independent trials. The row is the first outcome and the column is the second.'
            : zh ? '按公平的情形计算，每个结果等可能。' : 'Assume fair, equally likely outcomes.' };
}
//# sourceMappingURL=chance-dice.js.map