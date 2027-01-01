import { isAllowedTtsUrl } from '../../model/tts-types.js';
import { at, decoded, findSound, joined, pieces, reasonIn, soundType, withHeader } from './sound.js';
/** 出了什么事。`status` 是 HTTP 的，没连上就没有。`said` 是对方的原话。 */
export class VoiceFault extends Error {
    status;
    said;
    constructor(status, said) {
        super(said);
        this.status = status;
        this.said = said;
    }
}
const MOST_BYTES = 40 * 1024 * 1024;
const json = (text) => { try {
    return JSON.parse(text);
}
catch {
    return undefined;
} };
async function bytesOf(reply) {
    const bytes = Buffer.from(await reply.arrayBuffer());
    if (bytes.length > MOST_BYTES)
        throw new VoiceFault(reply.status, 'audio is too large');
    return bytes;
}
/** 一行一段 JSON 的，或者 `data: {…}` 一段一段推过来的。 */
function linesOf(text) {
    return text.split(/\r?\n/).map((line) => line.replace(/^data:\s*/, '').trim()).filter((line) => line.startsWith('{')).map(json).filter((one) => one !== undefined);
}
const clipOf = (bytes, call, said = '') => {
    const type = soundType(bytes);
    if (type)
        return { audio: bytes, contentType: type };
    if (call.pcm && bytes.length > 0)
        return { audio: withHeader(bytes, call.pcm), contentType: 'audio/wav' };
    // 认不出是什么，可它自己说是声音
    const named = said.split(';')[0].trim().toLowerCase();
    return bytes.length >= 32 && named.startsWith('audio/') ? { audio: bytes, contentType: named } : undefined;
};
async function follow(found, call, { send, signal }) {
    if ('sound' in found)
        return clipOf(found.sound, call);
    // 有的云存储给的是 http 地址，换成 https 一样能下
    const url = found.link.replace(/^http:\/\/(?=[^/]*\.(?:aliyuncs|myqcloud|volces|baidubce)\.com)/, 'https://');
    if (!isAllowedTtsUrl(url))
        throw new VoiceFault(undefined, 'the audio link is not https');
    const reply = await send(url, { signal });
    if (!reply.ok)
        throw new VoiceFault(reply.status, `audio download: HTTP ${reply.status}`);
    return clipOf(await bytesOf(reply), call, reply.headers.get('content-type') ?? '');
}
/** 把 JSON（可能是好几段）里的声音找出来。 */
async function heard(values, call, net) {
    const found = values.flatMap((value) => {
        const inside = call.path === undefined ? undefined : at(value, call.path);
        const one = typeof inside === 'string' ? decoded(inside, call.pcm !== undefined || values.length > 1) : findSound(value);
        return one ? [one] : [];
    });
    const sounds = found.flatMap((one) => ('sound' in one ? [one.sound] : []));
    if (sounds.length > 0)
        return clipOf(Buffer.concat(sounds), call);
    return found[0] ? follow(found[0], call, net) : undefined;
}
export async function listen(call, net) {
    const reply = await net.send(call.url, {
        method: call.method ?? 'POST', redirect: 'error', signal: net.signal, headers: call.headers ?? {}, ...(call.body === undefined ? {} : { body: call.body }),
    });
    const bytes = await bytesOf(reply);
    const type = reply.headers.get('content-type') ?? '';
    // 没有文件头的波形，开头碰巧像 `{` 也不能当成 JSON
    const worded = /json|text|event-stream|xml|html/i.test(type) || (call.pcm === undefined && /^\s*[{[]/.test(bytes.toString('latin1', 0, 8)));
    if (!reply.ok) {
        const said = bytes.toString('utf8', 0, 4000).trim();
        throw new VoiceFault(reply.status, (reasonIn(json(said) ?? linesOf(said).at(-1)) ?? (/^\s*</.test(said) ? '' : said)).slice(0, 200));
    }
    if (!worded || soundType(bytes)) {
        const clip = clipOf(bytes, call, type);
        if (clip)
            return clip;
        throw new VoiceFault(reply.status, bytes.length < 32 ? 'empty audio response' : 'the reply is not audio');
    }
    const said = bytes.toString('utf8');
    const whole = json(said);
    const values = whole === undefined ? linesOf(said) : Array.isArray(whole) ? whole : [whole];
    // 有的把波形标成 text/plain
    const clip = values.length === 0 && call.pcm && !/^\s*</.test(said) ? clipOf(bytes, call) : await heard(values, call, net);
    if (clip)
        return clip;
    throw new VoiceFault(reply.status, (reasonIn(values.at(-1)) ?? 'no audio in the reply').slice(0, 200));
}
/** 太长的切成几段，一段一段合成再接起来。 */
export async function listenAll(text, most, one) {
    const clips = [];
    for (const part of pieces(text, most))
        clips.push(await one(part));
    if (clips.length === 0)
        throw new VoiceFault(undefined, 'nothing to say');
    return joined(clips);
}
//# sourceMappingURL=run.js.map