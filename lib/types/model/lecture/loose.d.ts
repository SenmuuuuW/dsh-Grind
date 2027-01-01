/** 下标是几个字母的名字（`R_tail`）排成正体，整个都在下面。 */
export declare const lowered: (tex: string) => string;
export declare const uncoded: (text: string) => string;
/** 只配对、补好已经写了 $ 的，不去认没写 $ 的。 */
export declare function repaired(text: string): string;
/**
 * 导师有时忘了写 $：`v_id/2`、`R_tail = 10 kΩ`、`\frac{1}{2}mv^2`。原样显示就露出下划线和反斜杠，和写了 $ 的放在一起时好时坏。
 * 整条都是 LaTeX 的整条包上；夹在话里的，只包带上下标的那一个和认得的命令。`snake_case`、`a_b.py`、`f_x(1)` 是代码，不动。
 */
export declare const dollared: (source: string) => string;
/** `around`：这句话周围写着什么。表格单独一格的「RE」，要看整张表才知道在讲电路。 */
export declare function dollaredIn(source: string, around: string): string;
/** 只包一整条的，单个的 `x^2` 留着。字幕和念的都要先做这一步，不然「(1+1/x)^x 等于 e」「v_t=v_0+at」会从中间拆开。 */
export declare const wholeRuns: (text: string) => string;
//# sourceMappingURL=loose.d.ts.map