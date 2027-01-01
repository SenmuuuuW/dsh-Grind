import type { VoiceRow } from '../../model/voices/kind.js';
import type { OpenAiTtsEndpoint, OpenAiTtsVoice } from '../../model/tts-types.js';
import type { AudioClip } from '../lecture/speech.js';
import type { Ask, Call, Net } from './run.js';
/** 大多数一问一答，说清楚发什么就行。要先换令牌、要走 WebSocket 的，自己把声音拿回来。 */
export type Speaker = (ask: Ask, net: Net) => Call | Promise<Call | AudioClip>;
type Service = Pick<OpenAiTtsEndpoint, 'kind' | 'baseUrl' | 'apiKey' | 'extra' | 'model' | 'responseFormat'>;
export declare function say(service: Service, voice: Pick<OpenAiTtsVoice, 'voice' | 'model'>, text: string, net: Net): Promise<AudioClip>;
/** 这家有哪些声音。`like` 是学习者那种话的一句，会说它的排前面。 */
export declare function voicesFrom(service: Service, like: string, net: Net): Promise<VoiceRow[]>;
export {};
//# sourceMappingURL=index.d.ts.map