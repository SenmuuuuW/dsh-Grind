import type { AskAction, Locale, Segment } from './types.js';
/** 选了这一项（null 是跳过）该说的话。 */
export declare function preparedReply({ steps }: Pick<Segment, 'steps'>, reply: string | null): string | undefined;
export declare const splitVerdict: (said: string) => {
    readonly verdict?: string;
    readonly why: string;
};
/** 跳过不判对错。旧课缺单独的跳过说明时，只取与正解对应的理由。 */
export declare function skipExplanation(ask: AskAction): string | undefined;
/** 接在提问那一步后面的一小段。 */
export declare function instantAnswer(segment: Segment, reply: string | null, seq: number, locale: Locale): Segment | undefined;
//# sourceMappingURL=instant.d.ts.map