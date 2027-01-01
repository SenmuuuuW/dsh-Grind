import { guarded } from '../trust-fence.js';
import type { GptSovitsRuntime } from './gptsovits.js';
import { GptSovitsInstaller } from './gptsovits-install.js';
import type { SapiVoice } from './sapi-voice.js';
import type { Speech } from './speech.js';
import { TtsCommunity } from './tts-community.js';
import type { TtsStore } from './tts-config.js';
export interface VoiceHandlerExtras {
    readonly store?: TtsStore | undefined;
    readonly runtime?: GptSovitsRuntime | undefined;
    readonly installer?: GptSovitsInstaller | undefined;
    readonly community?: TtsCommunity | undefined;
    readonly prompt?: ((sessionId: string, text: string) => {
        readonly prompted: boolean;
        readonly reason?: string;
    }) | undefined;
    readonly sapiVoices?: (() => Promise<readonly SapiVoice[]>) | undefined;
}
export declare function createVoiceHandler(speech: Speech, extras?: VoiceHandlerExtras): ReturnType<typeof guarded>;
//# sourceMappingURL=voice-http.d.ts.map