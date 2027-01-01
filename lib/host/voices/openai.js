/** 规范化 `/audio/speech` 的完整地址。 */
export function openAiSpeechUrl(baseUrl) {
    const clean = baseUrl.trim().replace(/\/+$/, '');
    if (clean.endsWith('/audio/speech'))
        return clean;
    // 有的不叫 v1（智谱是 v4，有的把它放在 /openai 底下），末尾已经写了版本的就照它的来
    if (/\/(?:v\d+(?:beta)?|openai)$/.test(clean))
        return `${clean}/audio/speech`;
    return `${clean}/v1/audio/speech`;
}
export const bearer = (key) => ({ 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) });
export const openAiBody = ({ text, voice, model, format }) => ({ ...(model ? { model } : {}), input: text, voice, response_format: format });
export const openAiCall = (ask) => ({ url: openAiSpeechUrl(ask.base), headers: bearer(ask.key), body: JSON.stringify(openAiBody(ask)) });
//# sourceMappingURL=openai.js.map