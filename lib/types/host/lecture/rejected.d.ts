import type { LectureView } from '../../model/lecture/types.js';
type Packet = Record<string, unknown>;
export declare class LocalDrafts {
    #private;
    clear(tutor: object): void;
    /** "d8:2,4" replaces steps 2 and 4. "d8:" edits the title/card only. */
    read(tutor: object, raw: unknown, current: (packet: Packet) => LectureView): {
        args: unknown;
        edits: number;
    };
    remember(tutor: object, raw: unknown, current: (packet: Packet) => LectureView, error: unknown, edits: number): unknown;
}
export {};
//# sourceMappingURL=rejected.d.ts.map