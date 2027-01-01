import { CLOUD_VOICES } from '../../model/lecture/timing.js';
import { inferVoiceVersion, parseVoiceChoice } from '../../model/tts.js';
import { guarded } from '../trust-fence.js';
import { GptSovitsError } from './gptsovits.js';
import { checkComputer } from './gptsovits-check.js';
import { GptSovitsInstaller } from './gptsovits-install.js';
import { modelsIn } from './gptsovits-models.js';
import { listSapiVoices } from './sapi-voice.js';
import { SpeechError, VOICE_PREFIX } from './speech.js';
import { TtsCommunity } from './tts-community.js';
import { MAX_REF_AUDIO_BYTES, buildGptSovitsPrompt } from './tts-config.js';
import { SpeakAny, GptSovitsPatchSchema, GptSovitsVoiceBodySchema, OpenAiEndpointBodySchema, CheckBodySchema, ModelsBodySchema, IdBodySchema, ControlBodySchema, UninstallBodySchema, SessionBodySchema, CommunityImportSchema, OpenAiTestSchema, VoiceListSchema, } from './voice-bodies.js';
import { PackError, checkWeights } from './voice-pack.js';
const MAX_JSON_BYTES = 64 * 1024;
async function readBinary(req, maxBytes) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes)
            return undefined;
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}
async function readJson(req) {
    const raw = await readBinary(req, MAX_JSON_BYTES);
    if (!raw)
        return undefined;
    try {
        return JSON.parse(raw.toString('utf8'));
    }
    catch {
        return undefined;
    }
}
function sendAudio(res, bytes, contentType) {
    res.statusCode = 200;
    res.setHeader('content-type', contentType);
    res.setHeader('content-length', String(bytes.length));
    res.setHeader('cache-control', 'no-store');
    res.end(bytes);
}
export function createVoiceHandler(speech, extras = {}) {
    const store = extras.store ?? speech.providers.store;
    const runtime = extras.runtime ?? speech.providers.runtime;
    const installer = extras.installer ?? new GptSovitsInstaller();
    const community = extras.community ?? new TtsCommunity();
    const json = (res, status, body) => {
        res.statusCode = status;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify(body));
    };
    const stateView = async () => {
        const deepseekReady = await speech.keys.ready().catch(() => false);
        if (!store || !runtime)
            return { ready: deepseekReady };
        await store.reload();
        const cfg = store.config.gptsovits;
        const installDir = store.effectiveInstallDir(cfg);
        const [gsStatus, hasManagedFiles, models] = await Promise.all([
            runtime.status(cfg, installDir),
            store.hasManagedInstallDir(),
            cfg.mode === 'local' ? modelsIn(installDir) : undefined,
        ]);
        return {
            ready: deepseekReady,
            deepseek: { ready: deepseekReady },
            gptsovits: store.toGptSovitsView(gsStatus, installer.view(), hasManagedFiles, models),
            openai: store.toOpenAiViews(),
        };
    };
    return guarded(async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        const route = `${req.method ?? 'GET'} ${url.pathname.replace(VOICE_PREFIX, '')}`;
        if (route === 'GET /state')
            return json(res, 200, { ok: true, ...(await stateView()) });
        if (route === 'GET /sapi/voices') {
            try {
                const voices = await (extras.sapiVoices ?? listSapiVoices)();
                return json(res, 200, { ok: true, voices });
            }
            catch {
                return json(res, 200, { ok: true, voices: [] });
            }
        }
        if (route === 'POST /speak') {
            const body = await readJson(req);
            const parsed = SpeakAny.safeParse(body);
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            const { text, voice: choice, locale, priority } = parsed.data;
            if (!CLOUD_VOICES.includes(choice) && parseVoiceChoice(choice).provider === 'system') {
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            }
            try {
                const clip = await speech.speakChoice(text, choice, {
                    ...(locale ? { locale } : {}),
                    ...(priority ? { priority } : {}),
                });
                return sendAudio(res, clip.audio, clip.contentType);
            }
            catch (error) {
                const code = error instanceof SpeechError ? error.code : 'failed';
                const message = error instanceof SpeechError ? error.detail : undefined;
                return json(res, 502, { ok: false, error: { code, ...(message ? { message } : {}) } });
            }
        }
        if (!store || !runtime)
            return json(res, 404, { ok: false, error: { code: 'not-found' } });
        if (route === 'POST /config/gptsovits') {
            const parsed = GptSovitsPatchSchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues[0]?.message } });
            const { device, version } = store.config.gptsovits;
            const updated = await store.updateGptSovits(parsed.data);
            if ((updated.device !== device || updated.version !== version) && runtime.managed)
                await runtime.stop();
            else
                runtime.touch(updated.idleMinutes);
            return json(res, 200, { ok: true, ...(await stateView()) });
        }
        if (route === 'GET /gptsovits/ready') {
            await store.reload();
            const cfg = store.config.gptsovits;
            const voiceId = url.searchParams.get('voiceId') ?? '';
            const voice = voiceId ? cfg.voices.find((v) => v.id === voiceId) : undefined;
            return json(res, 200, { ok: true, ready: await runtime.isReadyFor(cfg, voice) });
        }
        if (route === 'POST /gptsovits/prepare') {
            const raw = (await readJson(req));
            const voiceId = typeof raw?.voiceId === 'string' ? raw.voiceId : '';
            await store.reload();
            const cfg = store.config.gptsovits;
            const voice = voiceId ? cfg.voices.find((v) => v.id === voiceId) : undefined;
            try {
                await runtime.prepare(cfg, store.effectiveInstallDir(cfg), voice);
                return json(res, 200, { ok: true, ...(await stateView()) });
            }
            catch (error) {
                const code = error instanceof GptSovitsError ? error.code : 'failed';
                return json(res, 502, { ok: false, error: { code, message: error instanceof Error ? error.message : code }, ...(await stateView()) });
            }
        }
        if (route === 'POST /gptsovits/install') {
            const body = await readJson(req);
            if (body && typeof body === 'object') {
                const patch = GptSovitsPatchSchema.safeParse(body);
                if (patch.success)
                    await store.updateGptSovits(patch.data);
            }
            const install = installer.start(store);
            return json(res, 200, { ok: true, install, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/check') {
            const parsed = CheckBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            const { version, device, installDir } = parsed.data;
            return json(res, 200, { ok: true, check: await checkComputer({ version, device, installDir: installDir || store.defaultGptSovitsDir }) });
        }
        if (route === 'POST /gptsovits/models') {
            const parsed = ModelsBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            const install = installer.addModels(store, parsed.data.version);
            return json(res, 200, { ok: true, install, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/install/cancel') {
            const install = installer.cancel();
            return json(res, 200, { ok: true, install, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/uninstall') {
            const raw = await readJson(req);
            const parsed = UninstallBodySchema.safeParse(raw && typeof raw === 'object' ? raw : {});
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await installer.reset();
            await runtime.stop();
            const { deletedFiles } = await store.resetGptSovits(parsed.data);
            return json(res, 200, { ok: true, deletedFiles, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/voice') {
            const parsed = GptSovitsVoiceBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues[0]?.message } });
            if (!store.resolveRefAudio(parsed.data.refAudio)) {
                return json(res, 400, { ok: false, error: { code: 'invalid-input', message: 'reference audio must be uploaded or an absolute path' } });
            }
            // 这两个版本要靠录音里的原话对上声音，没写就念不了
            const version = inferVoiceVersion(parsed.data, store.config.gptsovits.version);
            if (!parsed.data.promptText && (version === 'v4' || version === 'v5turbo'))
                return json(res, 400, { ok: false, error: { code: 'no-line' } });
            // 自己填的权重也先看一眼：GPT-SoVITS 一读，夹带在里面的程序就会运行。装在别的机器上的看不到，只能由那边负责
            if (store.config.gptsovits.mode === 'local') {
                try {
                    for (const path of [parsed.data.gptWeights, parsed.data.sovitsWeights])
                        if (path)
                            await checkWeights(path);
                }
                catch (error) {
                    return json(res, 400, { ok: false, error: { code: error instanceof PackError ? error.code : 'no-weights' } });
                }
            }
            const voice = await store.upsertGptSovitsVoice(parsed.data);
            return json(res, 200, { ok: true, voice, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/voice/delete') {
            const parsed = IdBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await store.deleteGptSovitsVoice(parsed.data.id);
            if (community.job().state !== 'running')
                await TtsCommunity.tidy(store).catch(() => undefined);
            return json(res, 200, { ok: true, ...(await stateView()) });
        }
        if (route === 'POST /gptsovits/audio') {
            const bytes = await readBinary(req, MAX_REF_AUDIO_BYTES);
            if (!bytes)
                return json(res, 400, { ok: false, error: { code: 'invalid-audio' } });
            try {
                return json(res, 200, { ok: true, ...(await store.saveRefAudio(bytes)) });
            }
            catch (error) {
                return json(res, 400, { ok: false, error: { code: error instanceof Error ? error.message : 'invalid-audio' } });
            }
        }
        if (route === 'GET /gptsovits/audio') {
            const audio = await store.readManagedAudio(url.searchParams.get('ref') ?? '');
            if (!audio)
                return json(res, 404, { ok: false, error: { code: 'not-found' } });
            return sendAudio(res, audio.bytes, audio.mime);
        }
        if (route === 'POST /gptsovits/control') {
            const parsed = ControlBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await store.reload();
            const cfg = store.config.gptsovits;
            try {
                if (parsed.data.action === 'start')
                    await runtime.ensureRunning(cfg, store.effectiveInstallDir(cfg));
                else if (parsed.data.action === 'stop')
                    await runtime.stop();
                else if (!(await runtime.probe(cfg.baseUrl)))
                    return json(res, 502, { ok: false, error: { code: 'offline' }, ...(await stateView()) });
                return json(res, 200, { ok: true, ...(await stateView()) });
            }
            catch (error) {
                const code = error instanceof GptSovitsError ? error.code : 'failed';
                return json(res, 502, { ok: false, error: { code, message: error instanceof Error ? error.message : code }, ...(await stateView()) });
            }
        }
        if (route === 'POST /gptsovits/session') {
            const parsed = SessionBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await store.reload();
            const cfg = store.config.gptsovits;
            const installDir = store.effectiveInstallDir(cfg);
            const status = await runtime.status(cfg, installDir);
            const installJob = installer.view();
            const combinedLogs = installJob.logs.length > 0 ? [...installJob.logs, ...status.logs] : status.logs;
            const reportedErr = [parsed.data.voice ? `voice=${parsed.data.voice}` : '', parsed.data.error ?? ''].filter(Boolean).join(' · ');
            const prompt = buildGptSovitsPrompt({
                mode: parsed.data.mode, locale: parsed.data.locale, configPath: store.configPath,
                installDir, baseUrl: cfg.baseUrl, version: cfg.version, device: cfg.device, mirror: cfg.mirror, pipMirror: cfg.pipMirror,
                repoUrl: cfg.repoUrl, repoBranch: cfg.repoBranch, command: cfg.command,
                lastError: reportedErr || installJob.error || status.lastError, logs: combinedLogs,
            });
            const result = parsed.data.sessionId
                ? (extras.prompt?.(parsed.data.sessionId, prompt) ?? { prompted: false, reason: 'unavailable' })
                : { prompted: false, reason: 'no-session' };
            return json(res, 200, { ok: true, ...result, prompt });
        }
        if (route === 'GET /community/browse') {
            const repo = url.searchParams.get('repo') ?? '';
            const root = url.searchParams.get('root') ?? '';
            try {
                const entries = await community.browse(repo, root);
                return json(res, 200, { ok: true, repo, root, entries });
            }
            catch (error) {
                const why = error instanceof Error ? error.message : 'browse failed';
                return json(res, 502, { ok: false, error: { code: why === 'not-reviewed' ? why : 'download-failed', message: why } });
            }
        }
        if (route === 'GET /community/job') {
            return json(res, 200, { ok: true, job: community.job() });
        }
        if (route === 'POST /community/import') {
            const parsed = CommunityImportSchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            try {
                const job = community.startImport(store, parsed.data.repo, parsed.data.path);
                return json(res, 200, { ok: true, job });
            }
            catch (error) {
                return json(res, 400, { ok: false, error: { code: error instanceof Error ? error.message : 'invalid-input' } });
            }
        }
        if (route === 'POST /openai/endpoint') {
            const parsed = OpenAiEndpointBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues[0]?.message } });
            const { apiKey: secret, ...safe } = await store.upsertOpenAiEndpoint(parsed.data);
            return json(res, 200, { ok: true, endpoint: { ...safe, hasKey: Boolean(secret) }, ...(await stateView()) });
        }
        if (route === 'POST /openai/voices') {
            const parsed = VoiceListSchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input', message: parsed.error.issues[0]?.message } });
            await store.reload();
            const { id, locale, ...service } = parsed.data;
            const kept = store.config.openai.find((one) => one.id === id)?.apiKey;
            try {
                return json(res, 200, { ok: true, voices: await speech.voicesOf({ ...service, apiKey: service.apiKey || kept }, locale) });
            }
            catch (error) {
                const { code, detail } = error instanceof SpeechError ? error : new SpeechError('failed');
                return json(res, 502, { ok: false, error: { code, ...(detail ? { message: detail } : {}) } });
            }
        }
        if (route === 'POST /openai/endpoint/delete') {
            const parsed = IdBodySchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await store.deleteOpenAiEndpoint(parsed.data.id);
            return json(res, 200, { ok: true, ...(await stateView()) });
        }
        if (route === 'POST /openai/test') {
            const parsed = OpenAiTestSchema.safeParse(await readJson(req));
            if (!parsed.success)
                return json(res, 400, { ok: false, error: { code: 'invalid-input' } });
            await store.reload();
            const endpoint = store.config.openai.find((one) => one.id === parsed.data.endpointId);
            const voice = parsed.data.voiceId ? endpoint?.voices.find((one) => one.id === parsed.data.voiceId) : endpoint?.voices[0];
            if (!endpoint || !voice)
                return json(res, 404, { ok: false, error: { code: 'not-found' } });
            try {
                const clip = await speech.speakChoice(parsed.data.text ?? '你好，试听一下。', `openai:${endpoint.id}:${voice.id}`, { priority: 'play' });
                return sendAudio(res, clip.audio, clip.contentType);
            }
            catch (error) {
                const code = error instanceof SpeechError ? error.code : 'failed';
                const message = error instanceof SpeechError ? error.detail : undefined;
                return json(res, 502, { ok: false, error: { code, ...(message ? { message } : {}) } });
            }
        }
        return json(res, 404, { ok: false, error: { code: 'not-found' } });
    });
}
//# sourceMappingURL=voice-http.js.map