/** 直接打出来的 θ、∞、√、x₁ 换成公式里的写法。 */
export declare const asTex: (text: string) => string;
/** 后面还连着算式的感叹号是阶乘：`n!/(n-k)!`、`2!，`。一句话末尾的不是。 */
export declare const FACTORIAL = "(?<=[\\w)])!(?=\\s*[+\\-\u2212*\u00B7\u00D7\u00F7/=<>\u2264\u2265\u2248)(^\uFF0C\u3001\uFF1B,]|\\s*(?:\u7B49\u4E8E|[\u4E58\u9664]\u4EE5?|[\u52A0\u51CF]))";
/** 把话里的式子包成 $…$。给进来的话里不能已经有 $。 */
export declare const typedMath: (text: string) => string;
export declare const inChinese: (text: string) => string;
//# sourceMappingURL=typed.d.ts.map