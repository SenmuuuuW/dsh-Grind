/** 导师连着几次改不对时的退路。 */
import { checkAction } from './check.js';
import { planesOf, noteVector } from './check-plane.js';
import { noteElement } from './elements.js';
import { checkGuess, inviteOf } from './guess.js';
import { LOST_SAY, pointsAt } from './pointing.js';
import { plainSay } from './said.js';
/**
 * 模型连着几次改不对时的退路：去掉画不出来的动作，不靠画面也听得懂的话照讲。
 * 指着那样东西说的话一起换掉，后面接着指的也是，直到板上又有了新的动静。
 */
export function salvage(input) {
    const dropped = [];
    const lost = [];
    const kept = [];
    const known = new Map(input.onBoard);
    const planes = planesOf(input.drawn ?? [...input.onBoard.values()]);
    const notice = LOST_SAY[input.locale ?? 'zh'];
    let guessed = false;
    /** 刚有一样东西没画出来，后面还没有新的可看。 */
    let missing = false;
    input.steps.forEach((step, index) => {
        const say = plainSay(step.say, input.checkTex);
        let action = step.do, beside = step.beside;
        if (beside && checkAction(beside, known, input, planes).length) {
            beside = undefined;
            dropped.push(index + 1);
        }
        if (beside) {
            noteVector(planes, beside);
            noteElement(known, beside);
        }
        // 备好的回应写坏了就不用它，题照问，答完由导师现回
        if (action?.type === 'ask' && action.replies && checkAction(action, known, input, planes).length > 0)
            action = { ...action, replies: undefined };
        const misplacedAsk = action?.type === 'ask' && (input.kind === 'answer' || index < input.steps.length - 1);
        let gone = false;
        if (action && (misplacedAsk || checkAction(action, known, input, planes).length > 0)) {
            dropped.push(index + 1);
            gone = action.type !== 'ask';
            action = undefined;
        }
        if (beside) {
            missing = false;
            gone = false;
        }
        else if (gone)
            missing = true;
        else if (action && action.type !== 'ask')
            missing = false;
        if (missing && (say === '' || pointsAt(say) || (action?.type === 'ask' && pointsAt(action.question)))) {
            if (action)
                dropped.push(index + 1);
            // 连着几步指着同一样看不见的东西，说一遍就够了
            if (kept.at(-1)?.say === notice)
                return;
            lost.push(kept.length);
            kept.push({ say: notice });
            return;
        }
        // 先猜这件事放错了地方，就不猜，图照画
        if (inviteOf(action) !== undefined) {
            if (checkGuess(action, { lesson: input.kind === 'lesson', index: kept.length, used: guessed, checkTex: input.checkTex }) === null)
                guessed = true;
            else
                action = { ...action, guess: undefined };
        }
        if (action) {
            noteVector(planes, action);
            noteElement(known, action);
        }
        if (gone)
            lost.push(kept.length);
        const accent = step.accent && (beside || action) && (!step.beside || beside)
            && !checkAction(step.accent, known, input, planes).length ? step.accent : undefined;
        noteElement(known, accent);
        if (say || action || beside)
            kept.push({ say: say || '…', ...(action ? { do: action } : {}), ...(beside ? { beside } : {}), ...(accent ? { accent } : {}) });
    });
    return { steps: kept, dropped, lost };
}
//# sourceMappingURL=salvage.js.map