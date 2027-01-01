/** 小测里「充分统计量（sufficient statistic）」这样的英文名，一道题里只留头一回。题目、选项、解析各带一遍，读起来全是括号。 */
interface Question {
    readonly question: string;
    readonly options: string[];
    readonly answer: string | string[];
    readonly why: string;
}
export declare function namedOnce<T extends Question>(one: T): T;
export {};
//# sourceMappingURL=once.d.ts.map