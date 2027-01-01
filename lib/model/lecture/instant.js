/**
 * 导师出题时就把每个选项的回应备好了：学习者一选完，程序马上接着说，不用等导师现想。
 * 另写了一句话的，备好的对不上，照旧由导师回。不带 zod，存成文件的课在浏览器里也用这一份。
 */
import { explicitVerdict, judged, rightOf, verdictFirst, withoutPraise } from './ask.js';
import { stepKey } from './types.js';
/** 选了这一项（null 是跳过）该说的话。 */
export function preparedReply({ steps }, reply) {
    const ask = steps.at(-1)?.do;
    if (ask?.type !== 'ask' || !ask.replies || !ask.options)
        return undefined;
    const at = reply === null ? ask.options.length : ask.options.indexOf(reply);
    return at < 0 ? undefined : ask.replies[at];
}
/** 马上回的那句话写在板上的气泡里；开头的「对。」「不对。」归下面的字幕说，两处不重复。 */
const VERDICT = /^(?:不?对。|(?:Right|Not this one)\. )(?=\S)/;
export const splitVerdict = (said) => {
    const verdict = VERDICT.exec(said)?.[0];
    return verdict === undefined ? { why: said } : { verdict: verdict.trim(), why: said.slice(verdict.length) };
};
/** 跳过不判对错。旧课缺单独的跳过说明时，只取与正解对应的理由。 */
export function skipExplanation(ask) {
    const { options, replies } = ask;
    if (!options || !replies || (replies.length !== options.length && replies.length !== options.length + 1))
        return undefined;
    const key = rightOf(ask);
    for (const line of [replies[options.length], key && replies[options.indexOf(key)]]) {
        if (!line)
            continue;
        const why = withoutPraise(line);
        if (explicitVerdict(why) === false)
            continue;
        // 只复述了一遍答案，仍得用正解对应的那句，或由课堂给出提问提示。
        const value = why.replace(/^(?:(?:这道题的)?(?:正确)?答案(?:是|为|[:：])|(?:the )?(?:correct )?answer(?: is|:))\s*/i, '');
        if (why && value !== key && value.replace(/[。.!！]$/, '') !== key)
            return why;
    }
    return undefined;
}
/** 接在提问那一步后面的一小段。 */
export function instantAnswer(segment, reply, seq, locale) {
    const ask = segment.steps.at(-1)?.do;
    if (ask?.type !== 'ask')
        return undefined;
    const ready = preparedReply(segment, reply);
    const zh = locale === 'zh';
    const key = rightOf(ask);
    const right = judged(ask, reply);
    const steps = [];
    const reveal = (answer) => zh ? '这道题的答案是' + answer + '。' : 'The answer is ' + answer + '.';
    if (reply === null) {
        if (!ask.replies)
            return undefined;
        const why = skipExplanation(ask);
        if (key !== undefined && (!why || why !== ready))
            steps.push({ say: reveal(key) });
        if (why)
            steps.push({ say: why });
        if (!steps.length)
            return undefined;
    }
    else {
        if (ready === undefined)
            return undefined;
        const said = verdictFirst(ready, right, locale);
        const verdict = explicitVerdict(ready);
        // 旧课有相反判词时不复述错误解释。长理由拆步，不截断原句或公式。
        if (key !== undefined && right !== undefined && verdict !== undefined && verdict !== right)
            steps.push({ say: said + (zh ? '' : ' ') + reveal(key) });
        else if (said.length <= 400)
            steps.push({ say: said });
        else
            steps.push({ say: said.slice(0, -ready.length).trim() }, { say: ready });
    }
    return {
        v: 1, id: `s${seq}`, sessionId: segment.sessionId, seq, kind: 'answer', instant: true, title: reply === null ? (zh ? '这道题' : 'About this question') : zh ? '你选的这一项' : 'What you chose',
        steps, anchor: stepKey(segment.id, segment.steps.length - 1), createdAt: new Date().toISOString(),
    };
}
//# sourceMappingURL=instant.js.map