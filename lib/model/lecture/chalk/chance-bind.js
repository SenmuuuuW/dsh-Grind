import { fail } from './chance-mass.js';
import { countMaterial, countCue } from './chance-count.js';
import { balls, confusion, matrix, sample } from './chance-data.js';
import { orderedDraw } from './chance-draw.js';
import { dice } from './chance-dice.js';
import { askFrom, excluded, formulas, namedCols, normalize, positive, requests, topic, withoutFormulas } from './chance-read.js';
import { twoStage } from './chance-sources.js';
import { symbolic } from './chance-symbol.js';
import { tree } from './chance-tree.js';
function example(s, forms, zh) {
    if (/混淆矩阵|精确率|召回率|confusion matrix|precision|recall/i.test(s)) {
        const illustration = confusion((/召回率|recall/i.test(s) && !/精确率|precision/i.test(s) ? 'Recall' : 'Precision') + ' TP=18 FP=6 FN=2 TN=54', zh);
        return { ...illustration, example: true, intro: zh ? '用 80 封虚构邮件为例，正类是垃圾邮件。看预测为正和实际为正有哪几封重合。'
                : 'Take 80 fictional messages. The positive class is spam. Compare predicted spam with actual spam.' };
    }
    if (/样本空间|等可能|离散概率|sample space|equiprobable/i.test(s) && !forms.length) {
        const m = dice(zh ? '掷2枚公平硬币,已知至少1枚是正面,2枚都是正面的概率？' : 'Toss 2 fair coins. Given at least one head, what is the probability of both heads?', zh);
        return { ...m, example: true, intro: zh ? '抛 2 枚公平硬币，行是第 1 枚，列是第 2 枚。' : 'Toss two independent fair coins. Each cell is an ordered pair of outcomes.' };
    }
    if (!forms.length && /贝叶斯|全概率|概率树|分支概率|先验|后验|基率|Bayes|prior probability|posterior probability|total probability|base rate/i.test(s)) {
        const names = zh ? ['东仓', '南仓', '西仓'] : ['East', 'South', 'West'];
        const parts = [...namedCols(zh ? ['加急件', '普通件'] : ['Express', 'Regular']),
            ...names.map((name, i) => ({ id: 'r' + (i + 1), kind: 'row', name, prior: [.5, .3, .2][i], hit: [.2, .5, .75][i] }))];
        const ask = /全概率|概率树|分支概率|total probability|probability tree/i.test(s) ? { target: 'c1' } : { target: 'r2', given: 'c1' };
        return { example: true, parts: [...parts, { id: 'question', kind: 'ask', ...ask }], intro: zh ? '三个仓库的发货份额不同。挑中一件加急件，能直接拿某个仓库自己的加急率当答案吗？'
                : 'Three warehouses ship different shares of the orders. Their express rates are conditional on the warehouse.' };
    }
    const form = forms.at(-1);
    if (forms.length > 1 && !forms.every((f, i) => !i || f.op === 'conditional' && f.x === forms[0].y && f.y === forms[0].x))
        fail('要比较两种问法，请先选两个事件。Choose two events to compare.');
    const abstract = !!form || /(?:A\s*(?:、|和|与|,|与事件|and)\s*B)|(?:事件|event)\s*[A-Z]/i.test(s);
    const classX = form ? positive(form.x) : abstract ? 'A' : zh ? '甲盒' : 'Box A';
    const classY = form?.y ? positive(form.y) : abstract ? 'B' : zh ? '红球' : 'Red';
    const not = zh ? '非' : 'Not ';
    const independent = /独立|independen/i.test(s);
    const parts = [...namedCols([classY, abstract ? not + classY : zh ? '白球' : 'White']),
        { id: 'r1', kind: 'row', name: classX, counts: independent ? [4, 6] : [6, 2] },
        { id: 'r2', kind: 'row', name: abstract ? not + classX : zh ? '乙盒' : 'Box B', counts: independent ? [4, 6] : [3, 9] }];
    const op = /独立|independen/i.test(s) ? 'independent' : /联合|交集|joint/i.test(s) ? 'joint' : /并集|union/i.test(s) ? 'union' : 'conditional';
    const ask = askFrom(form ?? { x: classX, y: classY, op }, requests(parts));
    return { example: true, parts: [...parts, ask],
        intro: abstract ? zh ? '把 20 张卡按是否满足 ' + classX + ' 和 ' + classY + ' 分开放，每张只占一个位置。'
            : 'Sort 20 cards by ' + classX + ' and ' + classY + '. Each card belongs in one cell.'
            : zh ? '两盒球混合后随机拿 1 个，每个球都标着原来的盒子。' : 'Pool two boxes of marked balls and draw one uniformly. Each mark tells us the original box.' };
}
export function bind(raw, zh, examples = true) {
    if (raw.length > 2400 || excluded.test(raw))
        return;
    const s = normalize(raw).replace(/(\))\s*=\s*[?？]\s*$/, '$1'), forms = formulas(s);
    const material = confusion(s, zh) ?? matrix(s, forms) ?? countMaterial(s, zh) ?? sample(s, forms, zh) ?? symbolic(s, forms, zh)
        ?? orderedDraw(s, zh) ?? twoStage(s, forms, zh) ?? tree(s, forms, zh) ?? dice(s, zh) ?? balls(s, forms, zh);
    if (material)
        return material;
    const rest = withoutFormulas(s, forms).replace(/混淆矩阵|confusion matrix/gi, '');
    if (/[\d%=<>]|不放回|有放回|骰|抽取|已知|分别|至少|独立同分布|随机变量|几何概率|给定(?:了|条件)|互斥|同时发生|红球|白球|黑球|蓝球|概率比|概率论作业|条件分布|密度|矩阵|Bayes factor|without replacement|discrete distribution|joint distribution|random variable|with replacement|given that|independent and identically/i.test(rest))
        fail('还不能把给定条件完整放到同一个样本空间。请给出事件和对应的频数、概率或分支比例。Specify the events and their counts or complete probability data.');
    if (!examples)
        return;
    if (!topic.test(s) && !forms.length)
        return;
    return example(s, forms, zh);
}
export function material(q) {
    const text = normalize(q.text);
    const inContext = q.context && q.context !== q.text && q.context.length <= 1800 && !excluded.test(q.context);
    const context = normalize(q.context);
    const numericContext = countCue(context) || /%|\bP\s*\(.{1,40}?\)\s*=\s*[.\d]|(?:TP|FP|FN|TN)\s*[=:]?\s*\d|\d+\s*(?:个|枚|颗|粒)?\s*(?:是|为)?\s*(?:红|白|黑|蓝|绿|黄|紫|橙)(?:色|球)|\d+\s*(?:个|枚|颗)?(?:骰子|硬币)|\[\[\s*[\d.]/i.test(context);
    if (!q.previous && inContext && numericContext && !/[\d%]/.test(text) && (/\bP\s*\(/i.test(text) || topic.test(text))) {
        const clean = context.includes(text) ? context : context + ' ' + text;
        const record = bind(clean, q.zh, false);
        if (record)
            return record;
        fail('原题带数，请先核对给出的事件和数量。Use the original event data before choosing the target.');
    }
    if (!q.previous && q.context && q.context !== q.text && q.context.length <= 1800 && !/[\d%]/.test(text)
        && /[\d%]/.test(q.context) && !excluded.test(q.context) && topic.test(q.context)
        && /这张表|这(?:个|里|道题)|刚才|接下来|给出的|按题|求\s*P\s*\(|these|that table|given above/i.test(text)) {
        const record = bind(q.context + '\n' + text, q.zh, false);
        if (record)
            return record;
        fail('没有读全前面的条件，请保留原表再选事件。Keep the supplied table and select its events.');
    }
    return bind(q.text, q.zh);
}
//# sourceMappingURL=chance-bind.js.map