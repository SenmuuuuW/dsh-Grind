import type { Ask, Net } from './run.js';
import type { VoiceRow } from '../../model/voices/kind.js';
/** 在回来的东西里翻出名单。数组里装的是一串字的，要看它叫什么，不然会把「支持哪些语言」也当成声音。 */
export declare function rowsIn(value: unknown): VoiceRow[];
export declare function voicesOf(kind: string, ask: Ask, { send, signal }: Net): Promise<VoiceRow[]>;
//# sourceMappingURL=lists.d.ts.map