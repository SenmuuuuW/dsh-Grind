/** 念哪种话。不说清楚，有的服务会拿英语的念法去念别的话。 */
export const LANG = {
    id: 'lang', name: { zh: '念哪种话', en: 'Language' }, start: 'auto',
    pick: [
        ['auto', '看文字自己认 / Auto'], ['zh', '中文'], ['yue', '粤语'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['ja', '日本語'],
        ['ko', '한국어'], ['pt', 'Português'], ['it', 'Italiano'], ['ru', 'Русский'], ['ar', 'العربية'], ['hi', 'हिन्दी'],
    ].map(([value, label]) => ({ value: value, label: label })),
};
/** 地址里也可能带着要填的空，先去掉再看这个地址能不能用。 */
export const withoutBlanks = (url) => url.replace(/\{\{\s*\w+\s*\}\}/g, 'x');
//# sourceMappingURL=kind.js.map