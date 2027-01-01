/** 把图给导师看：先问他用的模型看不看得见图，再走 DSH 自己存图的服务，和 `document_render` 是同一条路。 */
import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
export type SightType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';
export interface Sight {
    readonly data: Uint8Array;
    readonly mediaType: SightType;
    readonly name: string;
}
export declare function canSee(ctx: Context, agent: Agent, signal: AbortSignal | undefined): Promise<boolean>;
/** 存好一张，返回放进工具结果里的那份引用。存不了就当看不见。 */
export declare function shown(ctx: Context, image: Sight): Promise<Record<string, unknown> | undefined>;
//# sourceMappingURL=sight.d.ts.map