import { labHint, omittedModel } from '../../model/lecture/physics/choose.js';
import { unpictured } from '../../model/lecture/pictured.js';
import { unseen } from '../../model/lecture/seen.js';
import { drawingsOn, drawsHere, retold, sideless, undrawnMaterial } from '../../model/lecture/undrawn.js';
import { motionless } from './physics.js';
export function drawingNudge() {
    const times = new Map();
    return (lesson, part, opening, context) => {
        const { kind, title, steps, onBoard } = part;
        const twice = (name) => {
            if (!name)
                return undefined;
            const key = `${lesson} ${name}`, before = times.get(key) ?? 0;
            times.set(key, before + 1);
            return before < 2 ? name : undefined;
        };
        const wrong = sideless(part);
        if (wrong && twice('a tree drawn as a graph'))
            return { undrawn: wrong };
        const copied = retold(part);
        if (copied && twice('a table that retells the picture'))
            return { undrawn: copied };
        const lab = drawsHere(steps, onBoard, false) ? undefined : twice(omittedModel(title, steps, opening, context));
        const found = undrawnMaterial({ kind, title, steps, onBoard, topic: context[0] });
        // 素材能照着他的题填，所以先说素材；实验条件合适也可以用
        const shelved = found && twice(found.material.name) && `${found.message}${lab ? `\nIf its conditions fit this very case, the working model {"type":"physics","id":"demo","model":"${lab}"} does as well` : ''}`;
        const moving = lab ? labHint(lab) : undefined, shape = unpictured({ kind, steps, onBoard });
        return {
            bare: shelved ?? moving ?? motionless(steps, onBoard) ?? unseen({ kind, steps, last: part.last, onBoard }),
            // 板上还一张图都没有，或者说的是有形状的东西：有现成的就说那一样，别叫它去画方框
            undrawn: shape || !drawingsOn(onBoard).length ? shelved ?? (shape && moving) ?? shape : undefined,
        };
    };
}
//# sourceMappingURL=nudge.js.map