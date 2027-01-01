/** 能接的配音服务都在这里。加一家：在下面几张表里填它的资料，再到 `host/voices/` 写它怎么发。 */
import type { VoiceKind } from './kind.js';
/** 照着 OpenAI 做的接口都能用它，以前配好的那些也归它。 */
export declare const OPEN_KIND: VoiceKind;
export declare const OWN_KIND: VoiceKind;
export declare const VOICE_KINDS: readonly VoiceKind[];
/** 没写是哪一家的，是以前配好的 OpenAI 兼容服务。 */
export declare const kindOf: (id: string | undefined) => VoiceKind | undefined;
//# sourceMappingURL=kinds.d.ts.map