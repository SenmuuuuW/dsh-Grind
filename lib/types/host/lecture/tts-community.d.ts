import type { CommunityEntry, CommunityJobView, GptSovitsLang } from '../../model/tts-types.js';
import type { ReviewedVoice, VoiceCollection } from '../../model/voice-packs.js';
import type { TtsStore } from './tts-config.js';
/** 仓库里的相对路径，不许往外走。 */
export declare function isSafeRepoPath(path: string): boolean;
/** 从路径/文件名推断语言提示。 */
export declare function inferLangFromPath(path: string): GptSovitsLang;
export interface CommunityLists {
    readonly collections: readonly VoiceCollection[];
    readonly reviewed: readonly ReviewedVoice[];
}
export declare class TtsCommunity {
    #private;
    constructor(send?: typeof fetch, lists?: CommunityLists);
    job(): CommunityJobView;
    /** 列出合集某个目录下的子目录和音色包。 */
    browse(repo: string, root?: string): Promise<CommunityEntry[]>;
    /** 开始下载，边下边报进度。一次只下一个。 */
    startImport(store: TtsStore, repo: string, path: string): CommunityJobView;
    /** 音色删掉以后，把下载来的那几个文件也删掉。只删自己放进去的文件夹。 */
    static tidy(store: TtsStore): Promise<void>;
}
//# sourceMappingURL=tts-community.d.ts.map