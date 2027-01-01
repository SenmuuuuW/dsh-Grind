/**
 * 函数图像用的小算式解析器：只认数字、x、四则运算、乘方、括号和一张固定的函数表。
 * 自己逐字符解析，不用 eval / Function，所以模型写什么都不会被当成代码执行。
 */
export type Fn = (x: number) => number;
/**
 * `through(0,1, 1,2, 2,4, 3,8)`：一轮一轮数出来、量出来的数没有公式，横纵坐标轮着写，按顺序连成折线。
 * 不是这种写法就是 undefined。
 */
export declare function throughPoints(source: string): readonly {
    readonly x: number;
    readonly y: number;
}[] | undefined;
export declare function compileExpr(source: string): Fn;
/** abs、relu 内的仿射式在零处换边。折线、纵轴和手写的节点值用同一组位置。 */
export declare function plotKnots({ xMin, xMax, fn }: {
    readonly xMin: number;
    readonly xMax: number;
    readonly fn: string;
}): number[];
//# sourceMappingURL=expr.d.ts.map