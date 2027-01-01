/**
 * 讲课和排课的规则各是第几版。写课、排路线时把版号记下来，以后升级才认得出哪些是按旧规则写的。
 *
 * 只有大改时才加 1：以前写好的，跟现在会写出来的明显不一样了。改几个字、多一条小规则不用加。
 * - `LESSON_RULES` 加 1：每门课提前备好、还没点开的那一段会自动重写，要花一点学习者的额度。上过的不动，点「重讲这一节」才重讲。
 * - `ROUTE_RULES` 加 1：每门没上完的课，课程页会问一句要不要重排没上的课。学习者点头才排。
 */
export declare const LESSON_RULES = 4;
export declare const ROUTE_RULES = 1;
/** 没记版号的，是有版号以前写的。 */
export declare const isDated: ({ rules }: {
    readonly rules?: number | undefined;
}) => boolean;
//# sourceMappingURL=rules.d.ts.map