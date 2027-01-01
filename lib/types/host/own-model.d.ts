import type { Context } from '@deepseek-ai/cordis';
import type { Effort, ModelChoice, ModelChoices, OwnModel, ModelPick } from '../model/own-model.js';
/** 宿主给每个对话留的模型开关。旧版没有。 */
export interface Switch {
    current(): ModelPick | undefined;
    select(next: ModelPick): void;
}
export declare const pickOf: ({ provider, model, reasoningEffort }: ModelPick) => ModelPick;
export declare const same: (a: ModelPick, b: ModelPick) => boolean;
export declare const switchOf: (ctx: Context, sessionId: string) => Switch | undefined;
export declare class ModelGoneError extends Error {
    constructor();
}
/** 等一会儿。没等到、出了错，就用 `instead`。 */
export declare const soon: <T>(work: Promise<T>, instead: T) => Promise<T>;
export declare class OwnModels {
    #private;
    private readonly ctx;
    readonly dir: string;
    constructor(ctx: Context, dir?: string);
    open(): Promise<this>;
    get own(): OwnModel | null;
    /** 新开一门课用哪个。没选过就没有，跟着 DSH。 */
    forCourse(): Promise<ModelPick | undefined>;
    /** 学习者另选过、这门课还没跟上的那个。没有就不用换。那一家这会儿没接上的先不跟，原来的还能用就接着用。 */
    newer(sessionId: string): ModelPick | undefined;
    /** 要叫导师了：他另选过的，从这一次起用。头一回叫的，记下现在用的是哪个。 */
    follow(sessionId: string): void;
    /** 这门课删掉了。 */
    forget(sessionId: string): void;
    /** 这门课用的就是单独选的那个模型：平时回答用哪一档。没另选、用的是别的模型，就没有。 */
    answering({ provider, model }: ModelPick): string | undefined;
    /** `null` 是改回跟着 DSH。 */
    pick(next: ModelChoice | null): Promise<void>;
    choices(): Promise<ModelChoices>;
    /** 这个模型有哪几档推理等级，没选时用哪一档。 */
    effortsOf({ provider, model }: ModelPick): Promise<{
        readonly efforts: readonly Effort[];
        readonly usual?: string | undefined;
    }>;
}
//# sourceMappingURL=own-model.d.ts.map