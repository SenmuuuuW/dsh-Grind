/** 语音接口收到的数据长什么样，收之前先核对。 */
import { z } from 'zod';
export declare const SpeakLegacy: z.ZodObject<{
    text: z.ZodString;
    voice: z.ZodEnum<{
        stella: "stella";
        tide: "tide";
    }>;
}, z.core.$strip>;
export declare const SpeakAny: z.ZodObject<{
    text: z.ZodString;
    voice: z.ZodString;
    locale: z.ZodOptional<z.ZodEnum<{
        zh: "zh";
        en: "en";
    }>>;
    priority: z.ZodOptional<z.ZodEnum<{
        play: "play";
        prefetch: "prefetch";
    }>>;
}, z.core.$strip>;
export declare const GptSovitsPatchSchema: z.ZodObject<{
    enabled: z.ZodOptional<z.ZodBoolean>;
    mode: z.ZodOptional<z.ZodEnum<{
        local: "local";
        remote: "remote";
    }>>;
    baseUrl: z.ZodOptional<z.ZodString>;
    installDir: z.ZodOptional<z.ZodString>;
    command: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodEnum<{
        v2: "v2";
        v4: "v4";
        auto: "auto";
        v5turbo: "v5turbo";
        v2Pro: "v2Pro";
        v2ProPlus: "v2ProPlus";
    }>>;
    device: z.ZodOptional<z.ZodEnum<{
        cpu: "cpu";
        auto: "auto";
        cuda: "cuda";
        mps: "mps";
    }>>;
    mirror: z.ZodOptional<z.ZodEnum<{
        "modelscope-first": "modelscope-first";
        "modelscope-only": "modelscope-only";
        "hf-mirror": "hf-mirror";
    }>>;
    pipMirror: z.ZodOptional<z.ZodEnum<{
        aliyun: "aliyun";
        tuna: "tuna";
        ustc: "ustc";
        sjtu: "sjtu";
        pypi: "pypi";
    }>>;
    repoUrl: z.ZodOptional<z.ZodString>;
    repoBranch: z.ZodOptional<z.ZodString>;
    idleMinutes: z.ZodOptional<z.ZodNumber>;
    apiKey: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const GptSovitsVoiceBodySchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    refAudio: z.ZodString;
    refFileName: z.ZodOptional<z.ZodString>;
    promptText: z.ZodDefault<z.ZodString>;
    promptLang: z.ZodDefault<z.ZodEnum<{
        zh: "zh";
        en: "en";
        auto: "auto";
        ja: "ja";
        ko: "ko";
        yue: "yue";
    }>>;
    textLang: z.ZodDefault<z.ZodEnum<{
        zh: "zh";
        en: "en";
        auto: "auto";
        ja: "ja";
        ko: "ko";
        yue: "yue";
    }>>;
    gptWeights: z.ZodOptional<z.ZodString>;
    sovitsWeights: z.ZodOptional<z.ZodString>;
    modelVersion: z.ZodOptional<z.ZodEnum<{
        v2: "v2";
        v4: "v4";
        auto: "auto";
        v5turbo: "v5turbo";
        v2Pro: "v2Pro";
        v2ProPlus: "v2ProPlus";
    }>>;
    source: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const OpenAiEndpointBodySchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    kind: z.ZodOptional<z.ZodString>;
    extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    name: z.ZodString;
    baseUrl: z.ZodString;
    apiKey: z.ZodOptional<z.ZodString>;
    model: z.ZodDefault<z.ZodString>;
    responseFormat: z.ZodDefault<z.ZodEnum<{
        wav: "wav";
        mp3: "mp3";
        opus: "opus";
        aac: "aac";
        flac: "flac";
    }>>;
    voices: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodOptional<z.ZodString>;
        name: z.ZodString;
        voice: z.ZodString;
        model: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export declare const VoiceListSchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    kind: z.ZodOptional<z.ZodString>;
    model: z.ZodDefault<z.ZodString>;
    extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    baseUrl: z.ZodString;
    apiKey: z.ZodOptional<z.ZodString>;
    responseFormat: z.ZodDefault<z.ZodEnum<{
        wav: "wav";
        mp3: "mp3";
        opus: "opus";
        aac: "aac";
        flac: "flac";
    }>>;
    locale: z.ZodDefault<z.ZodEnum<{
        zh: "zh";
        en: "en";
    }>>;
}, z.core.$strip>;
export declare const CheckBodySchema: z.ZodObject<{
    version: z.ZodEnum<{
        v2: "v2";
        v4: "v4";
        auto: "auto";
        v5turbo: "v5turbo";
        v2Pro: "v2Pro";
        v2ProPlus: "v2ProPlus";
    }>;
    device: z.ZodEnum<{
        cpu: "cpu";
        auto: "auto";
        cuda: "cuda";
        mps: "mps";
    }>;
    installDir: z.ZodDefault<z.ZodString>;
}, z.core.$strip>;
export declare const ModelsBodySchema: z.ZodObject<{
    version: z.ZodEnum<{
        v4: "v4";
        v5turbo: "v5turbo";
        v2Pro: "v2Pro";
        v2ProPlus: "v2ProPlus";
    }>;
}, z.core.$strip>;
export declare const IdBodySchema: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
export declare const ControlBodySchema: z.ZodObject<{
    action: z.ZodEnum<{
        start: "start";
        test: "test";
        stop: "stop";
    }>;
}, z.core.$strip>;
export declare const UninstallBodySchema: z.ZodObject<{
    deleteFiles: z.ZodDefault<z.ZodBoolean>;
    deleteVoices: z.ZodDefault<z.ZodBoolean>;
}, z.core.$strip>;
export declare const SessionBodySchema: z.ZodObject<{
    sessionId: z.ZodOptional<z.ZodString>;
    mode: z.ZodDefault<z.ZodEnum<{
        repair: "repair";
        install: "install";
    }>>;
    locale: z.ZodDefault<z.ZodEnum<{
        zh: "zh";
        en: "en";
    }>>;
    error: z.ZodOptional<z.ZodString>;
    voice: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const CommunityImportSchema: z.ZodObject<{
    repo: z.ZodString;
    path: z.ZodString;
}, z.core.$strip>;
export declare const OpenAiTestSchema: z.ZodObject<{
    endpointId: z.ZodString;
    voiceId: z.ZodOptional<z.ZodString>;
    text: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
//# sourceMappingURL=voice-bodies.d.ts.map