// 只拼源文件里的固定表达式。每一组分别处理中文和英文，不把讲稿当正则或代码。
export const either = (...rules) => new RegExp(rules.map(r => r.source).join('|'), 'i');
// 保留乘方。课题选择器会剥掉“什么是”等话头，判断这一步是否需要图时还要用到它们。
export const clean = (s) => s.replace(/([xe])([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/gi, '$1^$2')
    .normalize('NFKC').replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim()
    // 宿主也会传入 aloudOf 的读法。这里仅统一对象名及常见口述记号，不能用来重建题设。
    .replace(/(速度|位移),\s*时间(?=图)/g, '$1-时间')
    .replace(/\b([fg])\s+(?:of )?x(?=\s*(?:等于|equals?\b|=))/gi, '$1(x)')
    .replace(/(\by|\b[fg]\(x\))\s*(?:等于|equals?\b|is equal to\b)\s*/gi, '$1=')
    .replace(/x(?:\s*的平方|\s+squared\b)/gi, 'x^2').replace(/x(?:\s*的立方|\s+cubed\b)/gi, 'x^3')
    .replace(/([HOCNS])_\{?([234])\}?/g, '$1$2')
    .replace(/\b(?:H\s*2\s*[OS](?:\s*2)?|[NSC]\s*O\s*2|C\s*H\s*4|N\s*H\s*3|O\s*3)\b/g, m => m.replace(/\s/g, ''));
export const noPicture = either(/(?:不[要用必再]?|(?<![分特])别|无需)(?:再|继续|急着)?(?:看|观察|对照|盯着)|\b(?:do not|don['’]t|no need to|skip|avoid) (?:look(?:ing)? at|watch(?:ing)?|observ(?:e|ing))\b/, /(?:不[必用要需想再去]|无需|无须|(?<![分特])别|免去|省[去略]|跳过|不需要|用不着|没必要|不依赖|没有必要|不是要你?)(?!公式|文字|列式|推导|算式)(?:再|继续|用|去|看|重复|在这里|给我|任何|新的?|这[个张幅]){0,4}(?:画|绘|作图|演示|示意|展示|可视化|动[画图]|[^\s,。]{0,8}图(?!书))/, /(?:不[要必用]|无[需须]|(?<![分特])别|不需要|没必要)(?:再|继续)?(?:在|把|将)?[^,。]{0,12}(?:标[在上到注明出记这那]|圈[出住]|涂[上成])|不(?:画|绘|作图|看图|演示|配图)|(?:画图|图|演示)(?:就|可以)?(?:算了|免了|不必了|不用了|省去|省略)|口头(?:说[明清]|解释|讲解)(?:就够|即可|就[行好])|只(?:要|需要|用)?(?:文字|口头|口算|结论|说结论|给答案|列式|算数|讲定义|背诵)/, /\b(?:do not|don['’]t|not|never|no need to|needn['’]t|skip|without|avoid|no) (?:\w+ ){0,3}(?:draw\w*|plot\w*|graph\w*|show\w*|illustrat\w*|sketch\w*|diagrams?|visuals?|pictures?|animation|charts?|maps?)\b/, /\b(?:text only|words only|in words only|just (?:the )?(?:answer|definition))\b/);
/** 学习者说“只说不画”时，课程标题里的课题不得覆盖这个选择。 */
export function wordsOnly(request) {
    const s = clean(request);
    return noPicture.test(s) && !/(?:但是?|改(?:成|为)?|而是|不过|instead|but).{0,9}(?:看|画|显示|给我图|show|draw|plot|sketch)/i.test(s);
}
//# sourceMappingURL=preference.js.map