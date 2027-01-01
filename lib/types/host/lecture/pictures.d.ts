import type { Context } from '@deepseek-ai/cordis';
import type { Picture, PictureSource } from '../../model/lecture/types.js';
import type { DeepSeekWeb } from '../web/deepseek.js';
import type { Found } from './pictures-fit.js';
/** 一次给导师看这么多张。 */
export declare const RESULTS = 6;
type Bytes = (url: string, most: number) => Promise<Buffer>;
export interface PictureDeps {
    readonly dir?: string;
    readonly send?: typeof fetch;
    readonly now?: () => number;
    readonly wait?: (ms: number) => Promise<unknown>;
    readonly deepseek?: Pick<DeepSeekWeb, 'ready' | 'images'> | undefined;
    readonly bytes?: Bytes;
}
export declare class Pictures {
    #private;
    constructor({ dir, send, now, wait, deepseek, bytes }?: PictureDeps);
    /** 读一次学习者的选择。没存过就是找维基。 */
    open(): Promise<this>;
    get source(): PictureSource;
    get on(): boolean;
    /** 有没有登录 DeepSeek 或者填过钥匙，能不能选「全网」。 */
    canPay(): Promise<boolean>;
    choose(source: PictureSource): Promise<void>;
    /** `see`：要让学习者在图里看见什么，切题的排前面。 */
    search(query: string, see?: string): Promise<Found[]>;
    /** 这节课还能花钱搜几次。 */
    left(lesson: string): number;
    /** 用 DeepSeek 搜全网，从他的账户扣一次钱。 */
    searchWeb(query: string, lesson: string): Promise<Found[]>;
    /** 给导师看的那一份：小一点，挑的时候够看清。 */
    glance(pick: string): Promise<Buffer | undefined>;
    /** 把挑中的都拿到手。返回没拿到的和原因，写给导师看。 */
    keep(picks: readonly string[]): Promise<Map<string, string>>;
    read(pick: string): Promise<Picture | undefined>;
}
/** 随插件打开：全网那一种，用学习者自己在 DSH 里登录的 DeepSeek。 */
export declare const openPictures: (ctx: Context) => Promise<Pictures>;
export {};
//# sourceMappingURL=pictures.d.ts.map