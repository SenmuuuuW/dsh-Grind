/**
 * 语音会念错的多音字。交出去念之前，换成同音、只有一个读音的字：「奇函数」念「基函数」，不念「骑函数」。
 *
 * - 只管念，字幕不动。一个字换一个字，长短不变，读到第几个字照样对得上。
 * - 看前后的字才换：「行变换」换，「进行变换」不换；「重排」换，「权重排序」不换。拿不准的不换。
 * - 单子是用 macOS 的婷婷一个词一个词量出来的（2026-12-28）：和换成错读音的字念出来一模一样，就是念错了。
 *   「概率」「参数」「误差」「倒数」这些念得对，不用列。
 */

/** 「相」后面跟着这些，多半是「相互」的相，念 xiāng。 */
const EACH_OTHER = '对同似比等当关互应反接邻交加遇连差隔距信处符称近减乘切容干伴依继通离约传吸斥识见像较信映'
/** 「行」前面是这些，念 xíng。 */
const GOING = '进运执平可施实举飞步旅发流并串送绕航通履推盛横现品言德爬滑游穿试自骑同出暂先'
/** 「一行」「第 3 行」后面是这些，念 xíng 或者不是说矩阵的行。 */
const NOT_ROW = '为动走驶星程进人业政使文径其得不'
/** 「重」前面是这些，说的是轻重，念 zhòng。 */
const HEAVY = '体比权加轻超失称自净毛严沉载起承稳着注看尊慎贵保荷笨繁吃配总很'

/** 算式里单独一个 2 念「二」，有的声音念成「两」。「2 个」「2 米」本来就念两，不动。 */
const TWO = /(?<![\d.:/\-第])2(?![\d.:/\-])(?=\s*(?:分之|次方|的|加|减|乘|除以|等于|不等于|约等于|大于|小于|比(?!如|较|赛)|派|范数|正弦|余弦|正切|余切|根号|[a-zA-Z](?![a-zA-Z])\s*(?:[加减乘等]|的|[，。]|$)|[，。；、？！,;)]|$))/g

/** 差 chā。DeepSeek 不用这条：「方差」写成「方插」，它反而会念错。 */
const DIFFERENCE: readonly [RegExp, string] = [/(?<=[方残公位压])差(?![点一不劲])|差(?=商|集)/g, '插']

const READINGS: readonly (readonly [RegExp, string])[] = [
  [TWO, '二'],
  // DeepSeek 的声音把「第 2 个」念成「第两个」
  [/(?<=第\s?)2(?!\d|[.:/\-]\d)/g, '二'],
  // 「5 选 2 种选法」会念成「五选两种」
  [/(?<=\d 选 )2(?!\d|\.\d)/g, '二'],
  // 奇 jī
  [new RegExp('(?<![好新惊神离传出稀猎珍])奇(?=[、和或与]?偶|数(?![学据字目])|函数|次|项|阶|度|部|圈|环|倍|排列|置换|宇称|质数|素数|整数|自然数|约数|因[子数]|延拓|校验|对称|多项式|谐|变偶|顶点|节点|映射|波函数|完全数)', 'g'), '基'],
  [/(?<=非|一|偶|(?<!不足)[为是])奇(?=非|一|时|的|且|则|[，。；、,;]|$)/g, '基'],
  // 行 háng
  [new RegExp(`(?<![${GOING}])行(?=列|向量|变换|阶梯|秩|空间|满秩|最简|等价|主元|标|指标|下标|号|数|首|末|展开|元素|[和与或、乘]列)|(?<=列[和与或、])行(?![${NOT_ROW}])`, 'g'), '杭'],
  [new RegExp(`(?<=第\\s?[\\da-zA-Z一二三四五六七八九十百几]+\\s?|\\d\\s?|(?<![a-zA-Z])[a-zA-Z]\\s?|[一二两三四五六七八九十几每各某逐按整首末隔该])行(?![${NOT_ROW}])`, 'g'), '杭'],
  // 重 chóng
  [new RegExp(`(?<![${HEAVY}])重(?=根|数(?![据字学值量])|零点|极[点限]|积分|特征|本征|因[式子]|边|图|排|构|置|采样|抽样|参数化|正化|整化|标度|定向|命名|归一|投影|赋值|铬|氮)|(?<=函数|方法|运算符|算符)重(?=载)|重(?=载(?:函数|运算符|方法))`, 'g'), '崇'],
  // 相 xiàng
  [/(?<!互)相(?=图|位(?!于|置)|平面|空间|轨|速度|律|界|移|量|平衡|态|稳定|区(?![别分])|点(?![头击名])|角(?!力))/g, '像'],
  [new RegExp(`(?<=固|液|气|晶|均|异|反|同|初|水|油|有机|流动|固定|单|多|三|超导|母|新|锁|鉴|移)相(?![${EACH_OTHER}])|(?<=两)相(?=流|共存|混合|之间)`, 'g'), '像'],
  // 倒 dào
  [/倒(?=格|易|代换|推|序)/g, '到'],
  // 缝 fèng
  [/(?<=[单双多三狭窄])缝|缝(?=宽|距|间距|数)/g, '奉'],
  [/薄(?=膜|层)/g, '博'],
  // 「多组分」「组分的浓度」换，「按组分两行」不换
  [/(?<=[单双多二三]组)分(?![成析别为给开配布类离解])|(?<=组)分(?=[的、]|浓度|含量|体系|之间)/g, '份'],
  [/累(?=乘)/g, '垒'],
  [/伽(?=[马玛])|(?<=欧米)伽/g, '嘎'],
  // μ：「缪」会念成「妙」
  [/(?<!绸)缪/g, '谬'],
]

const swap = (text: string, list: readonly (readonly [RegExp, string])[]): string => list.reduce((out, [word, sound]) => out.replace(word, sound), text)

/** 交给语音去念的字。长短和原来一样。 */
export const asRead = (text: string): string => swap(text, [...READINGS, DIFFERENCE])

/** 单独一个 a、e。前后是英文单词的（this is a cat）不算。 */
const LONE = /(?<![a-zA-Z])(?<![a-zA-Z]{2} )[aeAE](?![a-zA-Z])(?! [a-zA-Z]{2})/g

/**
 * 只给 Mac 自带的婷婷换（2026-12-30 念出来再听写量的）：
 * - 单独一个 a、e 会当拼音，「a₁」念成「啊 1」、「E 的旋度」念成「鹅的旋度」。换成「诶」「伊」就是字母的念法。
 * - 「卷积」念成「倦积」。「锩」少见，别的声音不一定认得，它们本来就念得对。
 */
export const asTingtingReads = (text: string): string => text.replace(/(?<![试答考问案画])卷(?=积(?![极累攒]))/g, '锩').replace(LONE, (letter) => (/a/i.test(letter) ? '诶' : '伊'))

/** 前缀树：从左往右扫一遍，同一个地方挑最长的词。 */
interface TrieNode {
  readonly next: Map<string, TrieNode>
  value?: string
}

const buildTrie = (entries: readonly (readonly [string, string])[]): { readonly root: TrieNode; readonly first: ReadonlySet<string> } => {
  const root: TrieNode = { next: new Map() }
  const first = new Set<string>()
  for (const [src, dst] of entries) {
    if (!src) continue
    first.add(src[0]!)
    let node = root
    for (const ch of src) {
      let child = node.next.get(ch)
      if (!child) {
        child = { next: new Map() }
        node.next.set(ch, child)
      }
      node = child
    }
    node.value = dst
  }
  return { root, first }
}

/** `rest` 和 `text` 一样长：词表没换到的字，从这里拿。 */
const replaceWithTrie = (text: string, rest: string, trie: { readonly root: TrieNode; readonly first: ReadonlySet<string> }): string => {
  const n = text.length
  let out = ''
  let i = 0
  while (i < n) {
    if (!trie.first.has(text[i]!)) {
      out += rest[i]!
      i += 1
      continue
    }
    let node: TrieNode | undefined = trie.root
    let bestEnd = -1
    let bestVal: string | undefined
    let j = i
    while (j < n && node) {
      node = node.next.get(text[j]!)
      if (!node) break
      j += 1
      if (node.value !== undefined) {
        bestEnd = j
        bestVal = node.value
      }
    }
    if (bestVal !== undefined) {
      out += bestVal === text.slice(i, bestEnd) ? rest.slice(i, bestEnd) : bestVal
      i = bestEnd
    } else {
      out += rest[i]!
      i += 1
    }
  }
  return out
}

/**
 * 只给 DeepSeek 云端声音换：把实测会稳定念错的单个字换成带声调 Unicode 拼音（不加空格）。
 *
 * - DeepSeek 原生认得带声调的 Unicode 拼音，只换出错的单个字不断句，也不会像同音字替换那样把「方差」改成「方插」反而念错。
 * - 不用于系统自带声音（如婷婷）或开源小模型，避免被当成英文字母拼读，也不影响系统语音的逐字位置。
 * - 这张表不看前后的字。加新词先想想它会不会夹在别的词里，会的话把那个词写进下面的 `DEEPSEEK_LEAVES`。
 */
const DEEPSEEK_PINYIN_READS: readonly (readonly [string, string])[] = [
  // 数学与统计
  ['双曲线', '双qū线'], ['曲线', 'qū线'], ['曲面', 'qū面'],
  ['奇排列', 'jī排列'], ['行空间', 'háng空间'], ['行阶梯', 'háng阶梯'], ['重极点', 'chóng极点'],
  ['等差数列', '等chā数列'], ['协方差', '协方chā'], ['标准差', '标准chā'],
  ['方差', '方chā'], ['残差', '残chā'], ['公差', '公chā'], ['差集', 'chā集'], ['差商', 'chā商'],
  // 物理、电路与光学
  ['过载', '过zài'], ['载荷', '载hè'], ['过载荷', '过载hè'], ['转矩', 'zhuàn矩'], ['转速', 'zhuàn速'], ['自转', '自zhuàn'],
  ['相速度', 'xiàng速度'], ['三相点', '三xiàng点'], ['位差', '位chā'], ['压差', '压chā'],
  ['两相', '两xiàng'], ['两相交流', '两xiàng交流'], ['两相接地', '两xiàng接地'], ['两相通电', '两xiàng通电'], ['两相信号', '两xiàng信号'], ['两相间', '两xiàng间'],
  ['缝距', 'fèng距'], ['光栅', '光shān'],
  // 化学与生物
  ['乙二胺', '乙二àn'], ['脂肪胺', '脂肪àn'], ['伯胺', '伯àn'], ['仲胺', '仲àn'], ['叔胺', '叔àn'],
  ['甲胺', '甲àn'], ['酰胺', '酰àn'], ['亚胺', '亚àn'], ['羟胺', 'qiǎng胺'],
  ['重氮盐', 'chóng氮盐'], ['重氮化', 'chóng氮化'], ['重铬酸钾', 'chóng铬酸钾'],
  ['多肽', '多tài'], ['高锰酸钾', '高měng酸钾'], ['氯化铵', '氯化ǎn'], ['硝酸铵', '硝酸ǎn'],
  ['噻吩', 'sāi吩'], ['吡咯', '吡luò'], ['嘌呤', 'piào呤'],
  // 文科高频
  ['赋比兴', '赋比xìng'],
]

/** 看着像上面的词，其实不是：「旋转矩阵」里没有「转矩」，「两两相连」说的是互相。碰到就原样放过去。 */
const DEEPSEEK_LEAVES: readonly string[] = [
  // 转 zhuǎn。「反转」「流转」不列：「相反转速」「电流转速」要换
  '转矩阵', '旋转', '翻转', '偏转', '扭转', '运转', '回转', '倒转', '逆转', '各自转', '独自转', '自转换', '自转化', '自转移',
  // 相 xiāng
  '两两相', ...[...EACH_OTHER, ...'垂抵结情'].map((next) => `两相${next}`),
  // 行 xíng
  ...[...GOING].flatMap((before) => [`${before}行空间`, `${before}行阶梯`]),
  // 差 chà。「对方」不列：「对方差求导」要换
  '地方', '方差不多', '位差不多', '压差不多', '公差不多', '标准差不多', '位差一点', '压差一点',
  // 曲 qǔ
  '歌曲', '乐曲', '戏曲',
]

// 先放不换的，再放要换的：更长的词优先，「两相通」不换，「两相通电」换
const DEEPSEEK_TRIE = buildTrie([...DEEPSEEK_LEAVES.map((word) => [word, word] as const), ...DEEPSEEK_PINYIN_READS])

/** 交给 DeepSeek 去念的字：量过的词换成拼音，别的照 `asRead` 那张单子换。会变长，只能交出去念，不能拿来数念到第几个字。 */
export const asDeepSeekReads = (text: string): string => replaceWithTrie(text, swap(text, READINGS), DEEPSEEK_TRIE)
