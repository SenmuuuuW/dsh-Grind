const SCRIPTS = [
    [/[\u3040-\u30ff]/, 'ja'], [/[\uac00-\ud7af]/, 'ko'], [/[\u4e00-\u9fff]/, 'zh'], [/[\u0400-\u04ff]/, 'ru'], [/[\u0600-\u06ff]/, 'ar'], [/[\u0900-\u097f]/, 'hi'], [/[\u0e00-\u0e7f]/, 'th'],
];
const SMALL = {
    en: ['the', 'and', 'of', 'to', 'is', 'in', 'that', 'it', 'this', 'we', 'are', 'you', 'for', 'with', 'hello'],
    es: ['el', 'los', 'las', 'una', 'que', 'es', 'y', 'en', 'del', 'por', 'con', 'para', 'esta', 'este', 'como', 'no', 'se', 'hola'],
    fr: ['le', 'les', 'des', 'une', 'est', 'et', 'que', 'dans', 'pour', 'avec', 'vous', 'nous', 'ce', 'du', 'pas', 'bonjour'],
    de: ['der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'nicht', 'mit', 'wir', 'sie', 'zu', 'den', 'von', 'hallo'],
    pt: ['o', 'os', 'uma', 'que', 'é', 'e', 'em', 'do', 'da', 'não', 'para', 'com', 'você', 'um', 'olá'],
    it: ['il', 'gli', 'una', 'che', 'è', 'e', 'di', 'per', 'con', 'non', 'sono', 'della', 'questo', 'ciao'],
};
export function tongueOf(text) {
    const seen = SCRIPTS.find(([mark]) => mark.test(text))?.[1];
    if (seen)
        return seen;
    if (/[¿¡ñ]/i.test(text))
        return 'es';
    const words = text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
    const [best] = Object.entries(SMALL).map(([id, small]) => ({ id, hits: words.filter((word) => small.includes(word)).length })).sort((a, b) => b.hits - a.hits);
    return best && best.hits > 0 ? best.id : 'en';
}
const PLACES = {
    zh: 'zh-CN', yue: 'zh-HK', en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', ja: 'ja-JP', ko: 'ko-KR', pt: 'pt-BR', it: 'it-IT', ru: 'ru-RU', ar: 'ar-SA', hi: 'hi-IN', th: 'th-TH',
};
const NAMES = {
    zh: 'Chinese', yue: 'Chinese', en: 'English', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', ko: 'Korean', pt: 'Portuguese', it: 'Italian', ru: 'Russian', ar: 'Arabic', hi: 'Hindi', th: 'Thai',
};
const chosen = ({ extra }) => (extra.lang && extra.lang !== 'auto' ? extra.lang : undefined);
/** `zh`、`es`。 */
export const tongue = (ask) => chosen(ask) ?? tongueOf(ask.text);
/** `zh-CN`、`es-ES`。 */
export const place = (ask) => PLACES[tongue(ask)] ?? tongue(ask);
/** `Chinese`、`Spanish`。 */
export const nameOf = (ask) => NAMES[tongue(ask)] ?? 'English';
/** 自己会听的服务，学习者定了才告诉它。 */
export const told = (ask, make) => { const lang = chosen(ask); return lang ? make(lang) : {}; };
/** 声音的名字里就带着是哪种话的：`zh-CN-XiaoxiaoNeural`、`cmn-CN-Chirp3-HD-Kore`。 */
export const inVoice = (voice) => /^[a-z]{2,3}-[A-Z]{2}/.exec(voice)?.[0] ?? 'en-US';
//# sourceMappingURL=tongue.js.map