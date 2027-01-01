import type { Book, ReadBy, Reading, ReadWays, Span } from '../../model/book/types.js';
import type { Eyes } from './eyes.js';
import type { Seer } from './seer.js';
import type { Books } from './shelf.js';
export declare class Scans {
    #private;
    private readonly books;
    private readonly seer;
    private readonly eyes;
    private readonly draws;
    constructor(books: Books, seer: Seer, eyes: Eyes, draws: () => boolean);
    /** 学习者自己手写的一张，抄成文字给他核对。 */
    hand(by: ReadBy, png: Uint8Array, signal: AbortSignal): Promise<string[]>;
    ways(): Promise<ReadWays>;
    /** 学习者点了头：请 `by` 认第 `from` 张到第 `to` 张里还没认的。 */
    start(id: string, by: ReadBy, from: number, to: number, picks?: readonly Span[]): Promise<{
        readonly book: Book;
        readonly now?: Reading | undefined;
    } | undefined>;
    /** 界面来问认到哪了。问着才认，没人问就停。 */
    look(id: string): Promise<{
        readonly book: Book;
        readonly now?: Reading | undefined;
    } | undefined>;
    /** 先停在这。认好的留着，正在认的那几页不要了。 */
    halt(id: string): Promise<void>;
}
//# sourceMappingURL=scans.d.ts.map