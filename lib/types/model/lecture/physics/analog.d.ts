/**
 * 模电按要观察的东西选图。让同一节的偏置、Q 点、交流通路、削顶用不同图。
 * 选课题时可以推荐同一器件的实验。上板时还要核接法、观察量、条件，不能借用相似电路。
 */
export interface Analog {
    kind: 'wiring' | 'bias' | 'wave' | 'equivalent' | 'function' | 'process';
    guide: 'bjtguide' | 'signalguide';
    mode: number;
    models: string[];
    view: string;
    blocked?: string;
}
export declare function hasFilter(text: string): boolean;
/** 课堂当句最优先。短标题不能只凭“模电”断定是共射；列多个课题的课程名也不决定本句。 */
export declare function analogTopic(text: string, scope: string): Analog | undefined;
export declare function analogNeed(line: string, context: readonly string[], pointed?: boolean): Analog | undefined;
export declare const analogModel: (name: string) => boolean;
export declare function compatibleAnalog(name: string, text: string, scope: string): boolean;
/** 只推荐能用的图。题目没有数时，导师可用同接法的纯符号图。 */
export declare function analogOffers(text: string, scope: string): string[];
/** 学生明确点名的接法不能被回复里的相反接法替换。这里只比较同时满足不了的一对；
 * 允许先指出“不是全波”，也允许学生要求比较两种接法。 */
export declare function changedCircuit(asked: string, said: string): string | undefined;
//# sourceMappingURL=analog.d.ts.map