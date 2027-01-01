/** 语音接口收到的数据长什么样，收之前先核对。 */
import { z } from 'zod';
import { CLOUD_VOICES } from '../../model/lecture/timing.js';
import { GPTSOVITS_DEVICES, GPTSOVITS_INSTALLABLE, GPTSOVITS_LANGS, GPTSOVITS_MIRRORS, GPTSOVITS_PIP_MIRRORS, GPTSOVITS_VERSIONS, OPENAI_FORMATS, TtsUrlSchema, VoiceExtraSchema, VoiceKindSchema, } from '../../model/tts.js';
const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
export const SpeakLegacy = z.object({ text: z.string().trim().min(1).max(1000), voice: z.enum(CLOUD_VOICES) });
export const SpeakAny = z.object({
    text: z.string().trim().min(1).max(1000),
    voice: z.string().trim().min(1).max(160),
    locale: z.enum(['zh', 'en']).optional(),
    priority: z.enum(['play', 'prefetch']).optional(),
});
export const GptSovitsPatchSchema = z.object({
    enabled: z.boolean().optional(),
    mode: z.enum(['local', 'remote']).optional(),
    baseUrl: TtsUrlSchema.optional(),
    installDir: z.string().trim().max(600).optional(),
    command: z.string().trim().max(800).optional(),
    version: z.enum(GPTSOVITS_VERSIONS).optional(),
    device: z.enum(GPTSOVITS_DEVICES).optional(),
    mirror: z.enum(GPTSOVITS_MIRRORS).optional(),
    pipMirror: z.enum(GPTSOVITS_PIP_MIRRORS).optional(),
    repoUrl: z.string().trim().max(400).optional(),
    repoBranch: z.string().trim().max(120).optional(),
    idleMinutes: z.number().int().min(0).max(240).optional(),
    apiKey: z.string().trim().max(400).optional(),
});
export const GptSovitsVoiceBodySchema = z.object({
    id: z.string().trim().max(64).optional(),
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
export const OpenAiEndpointBodySchema = z.object({
    id: z.string().trim().max(64).optional(),
    kind: VoiceKindSchema.optional(),
    extra: VoiceExtraSchema.optional(),
    name: z.string().trim().min(1).max(80),
    baseUrl: TtsUrlSchema,
    apiKey: z.string().trim().max(4000).optional(),
    model: z.string().trim().max(160).default('tts-1'),
    responseFormat: z.enum(OPENAI_FORMATS).default('wav'),
    voices: z.array(z.object({
        id: z.string().trim().max(64).optional(),
        name: z.string().trim().min(1).max(80),
        voice: z.string().trim().min(1).max(160),
        model: z.string().trim().max(160).optional(),
    })).max(64).default([]),
});
export const VoiceListSchema = OpenAiEndpointBodySchema.omit({ name: true, voices: true }).extend({ locale: z.enum(['zh', 'en']).default('zh') });
export const CheckBodySchema = z.object({ version: z.enum(GPTSOVITS_VERSIONS), device: z.enum(GPTSOVITS_DEVICES), installDir: z.string().trim().max(600).default('') });
export const ModelsBodySchema = z.object({ version: z.enum(GPTSOVITS_INSTALLABLE) });
export const IdBodySchema = z.object({ id: z.string().trim().min(1).max(64) });
export const ControlBodySchema = z.object({ action: z.enum(['start', 'stop', 'test']) });
export const UninstallBodySchema = z.object({ deleteFiles: z.boolean().default(true), deleteVoices: z.boolean().default(false) });
export const SessionBodySchema = z.object({ sessionId: z.string().regex(SAFE_KEY).optional(), mode: z.enum(['install', 'repair']).default('install'), locale: z.enum(['zh', 'en']).default('zh'), error: z.string().trim().max(600).optional(), voice: z.string().trim().max(160).optional() });
export const CommunityImportSchema = z.object({ repo: z.string().trim().min(3).max(200), path: z.string().trim().min(1).max(400) });
export const OpenAiTestSchema = z.object({ endpointId: z.string().trim().min(1).max(64), voiceId: z.string().trim().min(1).max(64).optional(), text: z.string().trim().min(1).max(200).optional() });
//# sourceMappingURL=voice-bodies.js.map