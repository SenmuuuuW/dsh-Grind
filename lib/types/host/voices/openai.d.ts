/** OpenAI 那种接口，很多家照着它做：发 `model`、`input`、`voice`，直接回一段声音。 */
import type { Ask, Call } from './run.js';
/** 规范化 `/audio/speech` 的完整地址。 */
export declare function openAiSpeechUrl(baseUrl: string): string;
export declare const bearer: (key: string) => Record<string, string>;
export declare const openAiBody: ({ text, voice, model, format }: Ask) => Record<string, unknown>;
export declare const openAiCall: (ask: Ask) => Call;
//# sourceMappingURL=openai.d.ts.map