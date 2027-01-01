/**
 * 这句话是哪种话。不少服务要另外告诉它，不说就按它自己的默认念：西语按英语念就是这么来的。
 *
 * 学习者在设置里定了就照他定的；没定的看文字：汉字、假名、谚文这些一眼就认得出，用拉丁字母的看常用小词。
 */
import type { Ask } from './run.js';
export declare function tongueOf(text: string): string;
/** `zh`、`es`。 */
export declare const tongue: (ask: Ask) => string;
/** `zh-CN`、`es-ES`。 */
export declare const place: (ask: Ask) => string;
/** `Chinese`、`Spanish`。 */
export declare const nameOf: (ask: Ask) => string;
/** 自己会听的服务，学习者定了才告诉它。 */
export declare const told: <T extends object>(ask: Ask, make: (lang: string) => T) => Partial<T>;
/** 声音的名字里就带着是哪种话的：`zh-CN-XiaoxiaoNeural`、`cmn-CN-Chirp3-HD-Kore`。 */
export declare const inVoice: (voice: string) => string;
//# sourceMappingURL=tongue.d.ts.map