/** 有钟的图按秒走：导师说「第 4 秒」，图就停在第 4 秒。别的图还是一步一步数。 */
import { solve } from './circuit-solve.js';
import { readable } from './readable.js';
/** 从头放到尾一共几秒。没有钟就没有。 */
export function spanOf(scene) {
    if (scene.domain === 'motion') {
        const clock = scene.parts.find((part) => part.kind === 'clock');
        return typeof clock?.duration === 'number' && clock.duration > 0 ? clock.duration : undefined;
    }
    if (scene.domain !== 'circuit' || !scene.parts.some((part) => part.kind === 'capacitor'))
        return undefined;
    try {
        return solve(scene).rc?.span;
    }
    catch {
        return undefined;
    }
}
/** 能停在两帧中间的图。 */
export const timed = (scene) => scene.domain === 'motion' || scene.domain === 'circuit';
/** 导师写的数落在第几帧。超过末尾就停在末尾。 */
export function frameAt(scene, value, end) {
    const span = spanOf(scene);
    if (span === undefined)
        return Math.min(Math.round(value), end);
    return value >= span ? end : value / span * end;
}
/** 进度条旁边那几个字。 */
export function clockText(scene, at, end) {
    const span = spanOf(scene);
    return span === undefined ? `${readable(at)} / ${end}` : `${readable(at / end * span)} / ${readable(span)} s`;
}
//# sourceMappingURL=moment.js.map