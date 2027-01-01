/** 国外各家怎么发。照各家官方文档写，2026 年 12 月核对。资料表在 `model/voices/kinds-abroad.ts`。 */
import type { Speaker } from './index.js';
import type { Ask, Call } from './run.js';
/** 发一段 JSON。 */
export declare const post: (url: string, headers: Readonly<Record<string, string>>, body: unknown, more?: Partial<Call>) => Call;
export declare const inXml: (value: string) => string;
/** 地址里的 `region` 换成学习者填的地区。 */
export declare function placed({ base, extra }: Ask): string;
/** 跟 OpenAI 一样，只是要多说一句是哪种话。 */
export declare const spoken: (more: (ask: Ask) => Record<string, unknown>) => Speaker;
export declare const ABROAD: Readonly<Record<string, Speaker>>;
//# sourceMappingURL=abroad.d.ts.map