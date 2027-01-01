export interface SapiVoice {
    readonly name: string;
    readonly culture: string;
    readonly gender: string;
    readonly age: string;
}
export type SapiProblem = 'failed' | 'not-configured';
export declare class SapiVoiceError extends Error {
    readonly code: SapiProblem;
    constructor(code: SapiProblem, detail?: string);
}
export type SapiRunner = (script: string, env: NodeJS.ProcessEnv, timeout: number, maxBuffer: number) => Promise<{
    readonly stdout: string;
    readonly stderr: string;
}>;
/**
 * 没念成的原因，学习者会看到。PowerShell 输出被接走时，常把错误包成一串 XML（`#< CLIXML`），
 * 中文系统上还可能不是 UTF-8、读出来是乱码：这两种都不给他看，只说出了错。
 */
export declare function failureOf(error: unknown, stderr: string): string;
/** 解析 PowerShell 输出的声音列表。重复名字只留一个，坏行直接跳过。 */
export declare function parseSapiVoiceList(stdout: string): SapiVoice[];
export declare function listSapiVoices(runner?: SapiRunner): Promise<SapiVoice[]>;
/** 用指定的 SAPI 声音念一段，返回 WAV 字节。 */
export declare function sapiSpeak(text: string, voice: string, runner?: SapiRunner): Promise<Buffer>;
//# sourceMappingURL=sapi-voice.d.ts.map