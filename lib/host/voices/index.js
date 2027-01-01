/** 按学习者选的那一家去合成。每家怎么发见 `cn.ts`、`abroad.ts`、`home.ts`，自己填的见 `own.ts`。 */
import { kindOf } from '../../model/voices/kinds.js';
import { ABROAD } from './abroad.js';
import { CN } from './cn.js';
import { HOME } from './home.js';
import { voicesOf } from './lists.js';
import { ownCall } from './own.js';
import { VoiceFault, listen, listenAll } from './run.js';
import { openAiCall } from './openai.js';
const SPEAKERS = { ...CN, ...ABROAD, ...HOME, own: ownCall };
function asked(service, text, voice = '', model = '') {
    const kind = kindOf(service.kind);
    if (!kind)
        throw new VoiceFault(undefined, `unknown voice service: ${service.kind}`);
    const starts = Object.fromEntries((kind.fields ?? []).flatMap(({ id, start }) => (start === undefined ? [] : [[id, start]])));
    const extra = { ...starts, ...Object.fromEntries(Object.entries(service.extra ?? {}).filter(([, value]) => value.trim())) };
    return { kind, ask: { text, voice, model: model || service.model, format: service.responseFormat, base: service.baseUrl.trim().replace(/\/+$/, ''), key: service.apiKey ?? '', extra, now: new Date() } };
}
export function say(service, voice, text, net) {
    const { kind, ask } = asked(service, text, voice.voice, voice.model);
    const speaker = SPEAKERS[kind.id] ?? openAiCall;
    return listenAll(text, kind.most, async (part) => {
        const got = await speaker({ ...ask, text: part, now: new Date() }, net);
        return 'audio' in got ? got : listen(got, net);
    });
}
/** 这家有哪些声音。`like` 是学习者那种话的一句，会说它的排前面。 */
export function voicesFrom(service, like, net) {
    const { kind, ask } = asked(service, like);
    return voicesOf(kind.id, ask, net);
}
//# sourceMappingURL=index.js.map