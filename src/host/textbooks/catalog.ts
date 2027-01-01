/** 先按主题找，接着看基础、时间和用途。学生写的原话到这里为止。 */
import type { SelectionState, Title } from '../../model/book/textbook.js'
import { isNewcomer } from '../../model/course/types.js'
import type { Course } from '../../model/course/types.js'
import { biologyChapter, supplements } from './notes.js'
import { forChapter, zhPhysics } from './zh-physics.js'
import { physics } from './physics.js'
import { chem } from './chem.js'
import { earth } from './earth.js'
import { cs } from './cs.js'
import { stats } from './stats.js'
import { bio } from './bio.js'
import { numbers } from './numbers.js'
import { math } from './math.js'
import { asked } from './asked.js'
import { topics } from './topics.js'

export const catalog = [...math, ...supplements, ...numbers, ...bio, ...cs, ...zhPhysics, ...physics, ...chem, ...earth, ...stats]
export const chapterCard = (book: Title, topic: string | undefined): Title => biologyChapter(forChapter(book, topic), topic)

const levels = ['middle', 'high', 'college', 'advanced', 'unspecified'] as const
const normalize = (text: string): string => text.normalize('NFKC').toLowerCase().replace(/[\s-]+/g, ' ')
const terms = [...Object.entries(topics), ...Object.entries(asked)].flatMap(([key, words]) => words.map((word) => ({ key, word: normalize(word) })))

/** 量子力学包含力学；先保留完整的名字。多个独立主题时取后面点明的小节。 */
export function topicOf(text: string): string | undefined {
  // 目标比补充的背景更重要，如「想学机器学习，我会一点 Python」。
  const clauses = normalize(text).split(/[，,。；;！？!?\n]/).map((part) => part.trim())
  const focus = clauses.filter((part) => !/^(?:但(?:是)?|不过|只是|可我)?(?:我)?(?:已经|只|原来|之前|还|完全)?(?:不太会|没学过|学过|会一点|只会|会用|不会|用过|基础是)|^(?:but )?(?:i )?(?:already know|know |have studied|can use |have no background)/i.test(part))
  // 想弄懂的那句里认不出，再看他说自己学过什么：「SN1 和 SN2……我只学过有机的命名」
  return find(focus.join(' ')) ?? find(clauses.join(' '))
}

function find(text: string): string | undefined {
  // 「行列式的几何意义」问的不是几何
  const input = text.replace(/几何意义|物理意义|geometric meaning/g, '')
  const all = terms.flatMap(({ key, word }) => {
    const at = input.indexOf(word)
    if (at < 0 || (/^[a-z]/.test(word) && /[a-z]/.test(input[at - 1] ?? '')) || (/[a-z]$/.test(word) && /[a-z]/.test(input[at + word.length] ?? ''))) return []
    return [{ key, at, end: at + word.length }]
  })
  // 「减数分裂」里没有「数分」，「核函数」问的不是函数
  const hits = all.filter((one) => !all.some((other) => other.at <= one.at && other.end >= one.end && other.end - other.at > one.end - one.at))
  // 通用学科名不覆盖具体知识点，包括「线性代数，数学大一」。
  const general = new Set(['physics', 'chemistry', 'biology', 'geography', 'statistics'])
  const specific = hits.filter((hit) => !general.has(hit.key))
  return (specific.length ? specific : hits).sort((a, b) => b.end - a.end || a.at - b.at)[0]?.key
}

function context(course: Course): string {
  const answers = [...(course.basics ?? []).map(({ answer }) => answer), ...course.rounds.flatMap(({ answers }) => answers ?? [])]
  return [course.topic, ...answers].join(' ')
}

export function wantsBooks(course: Course): boolean {
  const text = context(course)
  return !/不用书|不需要(书|教材)|without a (text)?book|skip the (text)?book/i.test(text) &&
    /无教材|没带(书|教材)|手里没书|没(有)?(合适的|自己的|指定的)?(教材|教科书|课本|书)|帮我(找|选|推荐)(一?本|教材|书)|推荐(教材|一本书)|还没有[，, ]*等你推荐|no (text)?book|don['’]t have (a |any )?(text)?books?|(?:recommend|find) (me )?a (text)?book/i.test(text)
}

export function profile(course: Course) {
  const text = context(course)
  const first = isNewcomer(course) || /零基础|没基础|入门|初学|刚开始|从零|听说过|beginner|heard (of|a little)|first time|from scratch/i.test(text)
  const quick = course.kind === 'short' || /今天|明天|十五分钟|半小时|一两个小时|today|tomorrow|half an hour|an hour or two|15 min/i.test(text)
  const practice = /动手|实践|项目|实战|编程|工作里|project|hands.on|make something|for work|study or work/i.test(text)
  const deep = /进阶|研究生|学深|深入|证明|advanced|graduate school|proofs?|go deep/i.test(text)
  const level = /初中|中考|初[一二三123]|[七八九789]年级|middle school|junior high|grade [7-9]\b/i.test(text) ? 0
    : /高中|高考|高[一二三123]|高三|high school|grade 1[012]\b/i.test(text) ? 1
      : /大[一二12]|freshman|first.year/i.test(text) || first ? 2 : deep ? 3 : 2
  const pace: SelectionState['pace'] = course.kind === 'review' ? 'exam' : quick ? 'quick' : practice ? 'practice' : !first && deep ? 'depth' : 'start'
  const language = /英文(书|版|教材)|in english|english textbook/i.test(text) ? 'en' : /中文(书|版|教材)|in chinese|chinese textbook/i.test(text) ? 'zh' : course.locale
  return { level: levels[level], pace, language, first }
}

export function recommend(course: Course, topic = topicOf(course.topic)): SelectionState {
  const { level, pace, language, first } = profile(course)
  const text = context(course)
  const score = (book: Title): number => {
    const distance = levels.indexOf(book.level) - levels.indexOf(level)
    const fit = -Math.abs(distance) * 6 - (distance > 0 && (first || pace === 'quick' || pace === 'exam') ? 4 : 0)
    const usable = book.access === 'download' ? 3 : book.access === 'online' ? 1 : -2
    const practical = pace === 'practice' && /代码|编程|动手|练习|实验|训练|实操/.test(book.why[0] + book.audience[0]) ? 3 : 0
    const light = pace === 'quick' && (book.format.includes('HTML') || (book.pages ?? Infinity) < 300) ? 2 : 0
    const specific = (book.id === 'wu-physics-2' && /高二|高2|grade 11/i.test(text)) ||
      (book.id === 'iris-ml' && /不会编程|没写过代码|不会写代码|没学过.{0,3}python|no coding/i.test(text)) ||
      (book.id === 'd2l-basics' && /会用?\s*python|学过\s*python|pytorch|train a model/i.test(text) && !/不会|没学过/i.test(text))
    const specificNotes = (book.id === 'pku-chem' && /医学|医科|medic/i.test(text)) ||
      (book.id === 'pku-physchem' && /化学势|偏摩尔|相平衡|拉乌尔|亨利定律|chemical potential|phase equilibrium/i.test(text))
    const partial = book.id === 'pku-chem' || book.id === 'ntnu-intro' || book.id === 'pku-physchem'
    const scope = specificNotes ? 16 : partial && pace !== 'quick' ? -5 : 0
    const syllabus = book.access === 'buy' && (pace === 'exam' || /人教版/.test(text)) && book.language === language ? 6 : 0
    return fit + scope + usable + practical + light + (book.language === language ? 4 : 0) + (specific ? 5 : 0) + syllabus
  }
  const matches = topic ? catalog.filter((book) => book.chapters[topic] &&
    !(book.id === 'ntnu-intro' && /图论|计数|排列组合|graph theory|combinatorics/i.test(text)) &&
    !(book.id === 'jiang-hs-math' && first && !/和角|两角和|addition formula/i.test(text)))
    .map((book) => chapterCard(book, topic)).sort((a, b) => score(b) - score(a)) : []
  // 同一本的中英文版本只占一张卡。
  const ranked = matches.filter((book, i) => matches.findIndex((other) => book.original === other.original && book.source === other.source) === i)
  // 同级已经有 2 本，就不为了补足 3 本把初中读物推给高中生。
  const school = level === 'middle' || level === 'high'
  const same = ranked.filter((book) => book.level === level)
  const cards = (school && same.length >= 2 ? same : ranked).slice(0, 3)
  // 买书之前也给一条能免费下载的路。
  const free = ranked.find((book) => book.access === 'download')
  if (free && !cards.includes(free)) cards[Math.min(2, cards.length)] = free
  return { step: 'find', topic, pace, cards }
}
