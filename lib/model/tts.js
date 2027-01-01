/**
 * 多来源 TTS 的 Zod 校验 Schema（仅供宿主端使用；纯类型和工具函数见 `tts-types.ts`）。
 */
import { z } from 'zod';
import { GPTSOVITS_DEVICES, GPTSOVITS_LANGS, GPTSOVITS_MIRRORS, GPTSOVITS_PIP_MIRRORS, GPTSOVITS_VERSIONS, OPENAI_FORMATS, SAFE_TTS_ID, isAllowedTtsUrl, } from './tts-types.js';
import { kindOf } from './voices/kinds.js';
export * from './tts-types.js';
export const TtsUrlSchema = z.string().trim().min(1).max(400).refine(isAllowedTtsUrl, {
    message: 'URL must be https://, or http:// for localhost / LAN IP',
});
export const GptSovitsVoiceSchema = z.object({
    id: z.string().regex(SAFE_TTS_ID),
    name: z.string().trim().min(1).max(80),
    refAudio: z.string().trim().min(1).max(600),
    refFileName: z.string().trim().max(160).optional(),
    promptText: z.string().trim().max(400).default(''),
    promptLang: z.enum(GPTSOVITS_LANGS).default('zh'),
    textLang: z.enum(GPTSOVITS_LANGS).default('auto'),
    gptWeights: z.string().trim().max(600).optional(),
    sovitsWeights: z.string().trim().max(600).optional(),
    modelVersion: z.enum(GPTSOVITS_VERSIONS).optional(),
    source: z.string().trim().max(240).optional(),
});
export const GptSovitsConfigSchema = z.object({
    enabled: z.boolean().default(false),
    mode: z.enum(['local', 'remote']).default('local'),
    baseUrl: TtsUrlSchema.default('http://127.0.0.1:9880'),
    installDir: z.string().trim().max(600).default(''),
    command: z.string().trim().max(800).default(''),
    version: z.enum(GPTSOVITS_VERSIONS).default('v2Pro'),
    device: z.enum(GPTSOVITS_DEVICES).default('auto'),
    mirror: z.enum(GPTSOVITS_MIRRORS).default('modelscope-first'),
    pipMirror: z.enum(GPTSOVITS_PIP_MIRRORS).default('aliyun'),
    repoUrl: z.string().trim().max(400).default('https://github.com/RVC-Boss/GPT-SoVITS.git'),
    repoBranch: z.string().trim().max(120).default(''),
    idleMinutes: z.number().int().min(0).max(240).default(20),
    apiKey: z.string().trim().max(400).optional(),
    voices: z.array(GptSovitsVoiceSchema).max(64).default([]),
});
export const OpenAiTtsVoiceSchema = z.object({
    id: z.string().regex(SAFE_TTS_ID),
    name: z.string().trim().min(1).max(80),
    voice: z.string().trim().min(1).max(160),
    model: z.string().trim().max(160).optional(),
});
export const VoiceKindSchema = z.string().refine((id) => kindOf(id) !== undefined, { message: 'unknown voice service' });
export const VoiceExtraSchema = z.record(z.string().regex(/^[a-zA-Z]{1,24}$/), z.string().max(4000));
export const OpenAiTtsEndpointSchema = z.object({
    id: z.string().regex(SAFE_TTS_ID),
    kind: z.string().max(40).optional(),
    extra: VoiceExtraSchema.optional(),
    name: z.string().trim().min(1).max(80),
    baseUrl: TtsUrlSchema,
    apiKey: z.string().trim().max(4000).optional(),
    model: z.string().trim().max(160).default('tts-1'),
    responseFormat: z.enum(OPENAI_FORMATS).default('wav'),
    voices: z.array(OpenAiTtsVoiceSchema).max(64).default([]),
});
export const TtsConfigSchema = z.object({
    v: z.literal(1).default(1),
    gptsovits: GptSovitsConfigSchema.default(() => GptSovitsConfigSchema.parse({})),
    openai: z.array(OpenAiTtsEndpointSchema).max(32).default([]),
});
//# sourceMappingURL=tts.js.map