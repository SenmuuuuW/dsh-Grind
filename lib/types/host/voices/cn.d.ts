import type { Speaker } from './index.js';
/** 有的服务把括号里的字当成「笑一下」「停一下」的记号，不会念出来。换成逗号，字还在，停顿也还在。 */
export declare const noMarks: (text: string) => string;
export declare const CN: Readonly<Record<string, Speaker>>;
//# sourceMappingURL=cn.d.ts.map