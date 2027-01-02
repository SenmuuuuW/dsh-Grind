/** 白板讲课的界面文字，中英各一份。语言和插件其余部分共用一个开关（`../text.ts`）。 */
import { circleEn, circleZh } from './circle-text.js'
import { PASSING } from './cloud-voice.js'
import type { CloudProblem } from './cloud-voice.js'
import { jotEn, jotZh } from './jot-text.js'
import { liveEn, liveZh } from './live-text.js'
import { pauseEn, pauseZh } from './pause-text.js'
import { retellEn, retellZh } from './retell-text.js'
import { getLocale, useLocale } from '../text.js'
import { SEARCH_YUAN } from '../book/web-text.js'
import { PAID_PER_LESSON } from '../../model/lecture/types.js'

export type VoiceProblem = CloudProblem

const zh = {
  startTitle: '让导师在白板上讲一遍', startHint: '导师边讲边写写画画，听不懂随时举手打断。',
  topic: '主题', topicPlaceholder: '比如：CPU 是怎么从内存里取数据的', background: '你已经会什么（选填）', backgroundPlaceholder: '比如：会一点 Python，没学过计算机组成',
  start: '开始听讲', starting: '正在叫导师…', noAgent: '主题记下了，但没能叫到导师。在对话里随便发一句话，再回来点下面的按钮。',
  preparing: '导师正在备第一段课…', waited: (time: string) => `已经等了 ${time}`, waitHint: '一般要一到两分钟。备好了，这里会出现「开始听」。可以先去做别的，回来还在这里。', waitLonger: '这次比平时久，还在备，不用重来。备好了，这里会出现「开始听」。', whileWaiting: '等的时候，先看试听课', thinkFirst: '等的时候先想想，不用写下来：', willCover: '这一节会讲到',
  idle: '导师停下了，第一段课还没备好。原因一般写在对话里。', callAgain: '再叫一次导师', resumeAnswer: '请接着回答', openChat: '看对话', askPrep: '请导师接着准备', preparingNext: '正在准备下一段…',
  ready: '第一段备好了。哪里没听懂，点「圈一下」或「举手提问」。', play: '开始听', readReady: '第一段备好了。哪里没看懂，点「圈一下」或「举手提问」。', startRead: '开始读', listens: { sound: '出声讲', mute: '静音', read: '自己读' }, listenHints: { sound: '导师边讲边写，会出声。', mute: '不出声，导师照样一步一步讲，下面有字幕。', read: '不用等人讲：一段的讲解和板书一次全摆出来，读完点一下，再看下一段。' }, resumePlay: '接着讲', pause: '暂停', back: '上一步', skip: '下一步', keys: { back: '上一步（← 键）', skip: '下一步（→ 键，按住快进）', pause: '暂停（空格）', play: '接着讲（空格）' }, fast: (rate: number) => `${rate} 倍速，松开恢复`, nextPart: '接着讲下一段', readNext: '看下一段', holdHere: '先停一下', didIt: '做好了，接着讲', showWork: '写给导师看', workHint: '写到哪算哪，卡在哪一步也写上', workBack: '先不写了', didRead: '做好了，往下看',
  interrupt: '举手提问', listening: '你说，我听着。', questionPlaceholder: '哪里没听懂？', effort: '推理等级', effortSame: (now?: string, answers?: boolean) => now ? `${answers ? '平时回答' : '和上课一样'}（${now}）` : '和上课一样', effortTip: '只管这次回答', send: '发送', cancel: '不问了', thinking: '导师正在回答你…', listenOn: '先往下听，答好了会插进来', moreComing: '导师还在给你准备下半截，马上接着讲。不想等，点「回到刚才讲到的地方」就行。',
  inChat: '导师没有在白板上回答，可能写在对话里了。', resume: '回到刚才讲到的地方',
  ways: [
    ['打个比方', '刚才这里没听懂。请打个比方，换个办法再讲一遍。'], ['举个例子', '请给刚才这里举一个具体的例子。'], ['画给我看', '请把刚才这里画出来给我看。'],
    ['讲简单点', '刚才这里有点难，请讲得再简单一点。'], ['讲深一点', '刚才这里我懂了，想听得再深一点。'],
  ] as readonly (readonly [string, string])[],
  doubt: ['这里讲错了吧？', '刚才这里好像讲错了。请从头核对一遍，再告诉我对不对。'] as readonly [string, string], fixTag: '导师的更正', crossed: '这里讲错了，看更正', wrongWay: '这样做不对', answerReady: '导师的回应准备好了，点播放就听。', opening: '正在打开…', answerTag: '导师的回应', askedTag: '你的提问',
  askTag: '想一想', replyPlaceholder: '写下你的回答', replyInstead: '或者用自己的话说', submit: '回答', skipAsk: '先跳过', skipped: '这题跳过了', yourAnswer: '你的回答：', askRight: '对了', askWrong: '不对。', askAnswer: '正确答案：', askFirst: '轮到你了。在上面选一个，或者自己写。', askOpen: '轮到你了，写在上面。打字、手写、放照片都行。', saidAbove: '回你的话写在板上了。',
  coverAsk: '随堂题先盖住白板', coverAskHint: '出题的时候先把白板盖住，自己想。想不起来，能点开看一眼。', coverOn: '开', coverOff: '关',
  peekBoard: '看一眼白板', coverBoardAgain: '盖回白板', askCoverLabel: '随堂题',
  askCoveredNote: '白板先盖住了，自己想想看。题目要用到板上的东西，就点「看一眼白板」。',
  hearAgain: '从这一段再听一遍',
  readingYours: '导师正在看你写的，看完会回你。也可以先往下听。', readingOnly: '导师正在看你写的…',
  sheetTitle: '课后笔记', sheetHint: '这一节的硬知识', sheetKept: '已经收进小抄，随时能翻', sheetLearned: '这一节学了什么', sheetCareful: '容易弄错的地方',
  lostStep: '这一步少了画面。', redraw: '请导师重画', redrawAsk: '刚才这一步的画面没画出来，我看不到。请换个简单点的画法重新画一次。',
  wonder: '也可以先问：', terms: '这一节的新词：', termTip: '点一下，看它是什么意思', termClose: '收起', scene: { name: '主图', hint: '点空着的手，自己接着拼', attach: '在这里接一块', closed: (n: number) => `合上了！这一圈是 ${n} 块`, reset: '收起我拼的', earlier: '前面写过的' },
  turnFirst: '轮到你了。先试试，还是直接听，都行。', tryFirst: '我先试试', justListen: '直接听', always: '以后都这样，不用再问', drawHere: '从圆点按住，往右画到头', drawLabel: '画出你猜的样子', dragBars: '第一根是真的，后面几根你来拖', reveal: '看真的', redoGuess: '重来', giveUp: '不猜了，直接听',
  mineDrawn: '你画的', mineGuessed: '你猜的', aboutMine: '讲讲我哪里想错了', askMine: (what: string) => `刚才那张图我先猜了一下。${what}请讲讲我是哪里想错了。`, trying: '遇到能先猜的图', tryings: { ask: '每次问我', try: '先试试', listen: '直接听' },
  stickers: { key: '记住这一句', example: '看个例子', yours: '你来算', careful: '容易错' }, plane: '坐标平面', area: (size: string) => `面积 ${size}`, slope: (value: string) => `斜率 ${value}`, dragHint: '自己拖拖看', dragFree: '自己拖拖看，上下左右都行', dragReset: '恢复原样',
  done: '这堂课讲完了', doneFacts: (parts: number, answers: number) => `一共讲了 ${parts} 段${answers > 0 ? `，你回答了 ${answers} 题` : ''}。要不要看看哪些真的记住了？`, toReview: '考考我', toHome: '回主页', replay: '从头再听一遍',
  sampleDone: '试听到这里', sampleFacts: '正式上课也是这样：听、举手、答题，都在这块白板上。', sampleHome: '换我说一个主题', sampleBack: '回去等导师备课',
  tune: '声音、语速和字体', size: '字号', sizes: { small: '小', medium: '中', large: '大' }, font: '字体', fontCmu: 'CMU Serif ＋ 宋体', fontSystem: '黑体（和界面一样）', fontOwn: '自己填一个…', fontOwnHint: '本机装着的字体名', flow: '连着讲', step: '一步一停', pace: '节奏', speed: '语速', sound: '怎么上课',
  speaker: '谁来讲', manageVoices: '管理声音', ownVoices: '电脑自带（免费）', autoVoice: '自动挑一个', goodVoice: '音质好', cloudVoices: 'DeepSeek 语音（用你的余额）', cloudLocked: 'DeepSeek 语音（要先填 API Key）', cloudNames: { stella: '海星 · 女声', tide: '暗潮 · 男声' }, gptsovitsVoices: 'GPT-SoVITS 自定义音色', gptsovitsHint: '使用本机或远程 GPT-SoVITS 合成。首次按需启动时加载模型可能需要 15–40 秒，之后会很快。', gptsovitsStarting: '正在启动 GPT-SoVITS 并加载模型，请稍候…', sapiVoices: 'Windows SAPI 5 语音', sapiHint: '来自这台电脑上的 Windows SAPI 5 引擎，比如 NaturalVoiceSAPIAdapter。名字带 Online 或 Azure 的，要念的文字会发给微软在线合成，Azure 按你自己的订阅收费。Windows 自带的在本机合成；别的引擎联不联网，看它自己的说明。', openaiHint: '用你自己接的服务念，讲稿会发给它。念过的先存着，马上重听不用再念一遍。', tryVoice: '试听一句', stopTrying: '停下', tryLine: '你好，我是你的导师。我们一边画，一边把它弄明白。',
  ownHint: '在系统设置的「辅助功能」里能下载更自然的嗓音，下好就会出现在这里。', cloudHint: '从你的 DeepSeek 余额里扣，一节课大约几毛钱。念过的会先存着，马上重听不再花钱。', changeVoice: '换个声音', fixVoiceByDsh: '让 DSH 解决', gptsovitsStartingHint: '头一次要加载模型，好了就自动开讲。', synthesizing: '正在合成…', synthesizingTip: '正在合成语音…（点击暂停）',
  /** 选的声音出了什么事。`who` 是哪家的声音，`mine` 说明是 DeepSeek。 */
  voiceTrouble: (problem: VoiceProblem, who: string, mine: boolean): string => ({
    'no-account': mine ? '还没有 DeepSeek 的 API Key' : `${who} 没认这个 API Key`,
    'no-balance': mine ? 'DeepSeek 余额不够了' : `${who} 说余额不够了`,
    'not-configured': `${who} 还没设置好，或者参考录音找不到了`,
    busy: `${who} 等了很久没念出来`, offline: `刚才没连上 ${who}`, failed: `${who} 刚才出了点错`, lost: '声音断了',
  })[problem],
  voiceInstead: '先用电脑自带的声音。', voiceInsteadForNow: '先用电脑自带的声音，过一会儿自动再试。', voiceLost: '先看字幕，过一会儿自动再试。', deepseekVoice: 'DeepSeek 语音', sapiVoice: 'Windows SAPI', otherVoice: '这个语音服务', skipStarting: '不等了，先用电脑自带的声音',
  photos: '网上配图', photoSources: { off: '不找', wiki: '维基百科', web: '全网（收费）' },
  photoHints: { off: '只用导师自己画的图和实验。', wiki: '画的不够直观时，导师去维基百科找真实照片和讲解图，不花钱。没连 VPN 无法使用（国内直连维基百科通常不通）。只发搜索词，不发你写的话。', web: `维基百科没有合适的或连不上，再用 DeepSeek 搜全网。搜一次约 ${SEARCH_YUAN} 元，从你的 DeepSeek 余额扣，一节课最多 ${PAID_PER_LESSON} 次。` },
  photoKey: '搜全网要先在 DSH 里登录 DeepSeek，或者填好 API Key。', photoAll: '网上配图是所有课一起换。',
  photoSource: '出处', photoLarge: '看大图', photoClose: '收起来', photoFrom: (site: string) => `来自 ${site}`, photoAway: '这张图是网上搜来的，没有跟着文件走。点「出处」去原网页看。', photoLost: '这张图没读出来', photoSearching: '正在网上找合适的图…', photoFound: (count: number) => `找到 ${count} 张图，挑合适的贴上白板`, photoNone: '没找到合适的图，改用画的讲',
  share: '存成文件，发给别人', sharing: '正在做文件…', shareMade: '文件做好了。用电脑上的浏览器打开就能听，不用装 DSH。', shareFailed: '文件没做成，请再试一次。',
  shareHint: '文件里有导师讲的内容和图片。你的回答和提问不会放进去，但导师讲课时提到你的话会留着。',
  sharedReady: '这是一堂 AI 导师讲的课。边讲边画，中间会停下来问你。', sharedFacts: (parts: number) => `一共讲了 ${parts} 段。`, sharedMade: 'AI 讲的课，可能有讲错的地方 · 做自 ', sharedPlugin: 'DeepSeek Harness 学习插件', sharedArt: '插画为二次创作 · 原角色「溟月」：上善无形 · DeepSeek 鲸鱼娘：ZipZipPipe · CC BY-NC-SA 4.0',
  sharedNote: '接下来，导师回应的是当时那位同学的回答。',
  noVoice: '现在用不了语音，先用字幕讲。', follow: '回到正在讲的地方', followEnd: '回到最后',
  part: (n: number, step: number, total: number) => `第 ${n} 段 ${step}/${total}`, failed: '没有成功，请再试一次。', loadFailed: '白板没打开', loadFailedHint: '讲过的内容都还在，再试一次就好。', retry: '重试',
  card: (title: string) => `写在白板上了：${title}`, cardAnswer: (title: string) => `在白板上回答你：${title}`, cardFix: (title: string) => `在白板上更正了：${title}`, cardBusy: '正在写板书…', cardFailed: '这段板书写得不对，导师正在重写', openBoard: '去白板看',
  live: liveZh, ...circleZh, ...jotZh, ...pauseZh, ...retellZh,
}
export type Copy = typeof zh
const en: Copy = {
  startTitle: 'Have it explained on the board', startHint: 'The tutor talks while drawing. Raise your hand whenever you are lost.',
  topic: 'Topic', topicPlaceholder: 'e.g. how a CPU reads data from memory', background: 'What you already know (optional)', backgroundPlaceholder: 'e.g. some Python, no computer architecture',
  start: 'Start listening', starting: 'Calling the tutor…', noAgent: 'Your topic is saved, but the tutor could not be reached. Send any message in the chat, then come back and press the button below.',
  preparing: 'The tutor is preparing the first part…', waited: (time) => `${time} so far`, waitHint: 'Usually one to two minutes. “Start listening” appears here when it is ready. You can do something else; this page will wait.', waitLonger: 'Longer than usual this time. The tutor is still working; no need to start over. “Start listening” appears here when it is ready.', whileWaiting: 'Watch the sample lesson meanwhile', thinkFirst: 'Something to think about while you wait:', willCover: 'This lesson covers',
  idle: 'The tutor stopped before the first part was ready. The chat usually says why.', callAgain: 'Call the tutor again', resumeAnswer: 'Continue the answer', openChat: 'Show chat', askPrep: 'Get next part', preparingNext: 'Preparing the next part…',
  ready: 'The first part is ready. If you get lost, press “Circle it” or “Raise hand”.', play: 'Start listening', readReady: 'The first part is ready. If you get lost, press “Circle it” or “Raise hand”.', startRead: 'Start reading', listens: { sound: 'Aloud', mute: 'Muted', read: 'Read it' }, listenHints: { sound: 'The tutor talks while writing.', mute: 'No sound; the tutor still goes step by step, with captions.', read: 'No waiting: each part appears whole, explanation and board together. Read it, then click for the next.' }, resumePlay: 'Continue', pause: 'Pause', back: 'Previous step', skip: 'Next step', keys: { back: 'Previous step (←)', skip: 'Next step (→, hold to speed up)', pause: 'Pause (Space)', play: 'Continue (Space)' }, fast: (rate) => `${rate}× speed. Let go to slow down`, nextPart: 'Next part', readNext: 'Next part', holdHere: 'Wait here', didIt: 'Done, go on', showWork: 'Show my work', workHint: 'Write as far as you got, or where you are stuck', workBack: 'Not now', didRead: 'Done, read on',
  interrupt: 'Raise hand', listening: 'Go ahead, I’m listening.', questionPlaceholder: 'What was unclear?', effort: 'Reasoning effort', effortSame: (now, answers) => now ? `${answers ? 'Usual for replies' : 'Same as the lesson'} (${now})` : 'Same as the lesson', effortTip: 'For this answer only', send: 'Send', cancel: 'Never mind', thinking: 'The tutor is answering you…', listenOn: 'Go on meanwhile. The answer will come in when it is ready', moreComing: 'There is more coming in a moment. If you would rather go on, choose “Back to where we stopped”.',
  inChat: 'The tutor did not answer on the board. The answer may be in the chat.', resume: 'Back to the lesson',
  ways: [
    ['Use a comparison', 'I did not follow that. Please explain it another way, with a comparison.'], ['Give an example', 'Please give a concrete example of that.'], ['Draw it', 'Please draw that for me.'],
    ['Make it simpler', 'That was hard to follow. Please make it simpler.'], ['Go deeper', 'I understood that. Please go deeper.'],
  ],
  doubt: ['Is this wrong?', 'I think that may be wrong. Please check it from the start and tell me whether it is right.'], fixTag: 'Correction from your tutor', crossed: 'This was wrong. See the correction.', wrongWay: 'This way is wrong', answerReady: 'The tutor’s reply is ready. Press play to hear it.', opening: 'Opening…', answerTag: 'Your tutor responds', askedTag: 'You asked',
  askTag: 'Think about it', replyPlaceholder: 'Write your answer', replyInstead: 'Or say it in your own words', submit: 'Answer', skipAsk: 'Skip', skipped: 'Skipped', yourAnswer: 'Your answer: ', askRight: 'Correct', askWrong: 'Not quite. ', askAnswer: 'The answer is: ', askFirst: 'Your turn. Pick one above, or write your own.', askOpen: 'Your turn. Write it above: type, handwrite or add a photo.', saidAbove: 'The reply is on the board.',
  coverAsk: 'Cover the board for in-class questions', coverAskHint: 'Covers the board when a question comes up, so you think first. You can still take a look.', coverOn: 'On', coverOff: 'Off',
  peekBoard: 'Show the board', coverBoardAgain: 'Cover the board again', askCoverLabel: 'In-class question',
  askCoveredNote: 'The board is covered so you can think first. If the question needs something on it, choose “Show the board”.',
  hearAgain: 'Hear it again from here',
  readingYours: 'The tutor is reading what you wrote and will answer. You can go on meanwhile.', readingOnly: 'The tutor is reading what you wrote…',
  sheetTitle: 'Lesson notes', sheetHint: 'What to keep from this lesson', sheetKept: 'Also kept in your cheat sheet', sheetLearned: 'What this lesson covered', sheetCareful: 'Easy to get wrong',
  lostStep: 'This step has no picture.', redraw: 'Draw it again', redrawAsk: 'The picture for this step did not come out, so I cannot see it. Please draw it again in a simpler way.',
  wonder: 'Or ask first:', terms: 'New words so far:', termTip: 'Tap to see what it means', termClose: 'Close', scene: { name: 'Main picture', hint: 'Tap an open hand to keep building', attach: 'Attach a piece here', closed: (n) => `It closed! ${n} pieces in this ring`, reset: 'Clear mine', earlier: 'Written earlier' },
  turnFirst: 'Your turn. Try it first or just listen, whichever you like.', tryFirst: 'Let me try first', justListen: 'Just listen', always: 'Do this every time', drawHere: 'Press on the dot and draw to the right edge', drawLabel: 'Draw your guess', dragBars: 'The first bar is real. Drag the others.', reveal: 'Show the real one', redoGuess: 'Start over', giveUp: 'Skip, just listen',
  mineDrawn: 'Yours', mineGuessed: 'Your guess', aboutMine: 'Explain where I went wrong', askMine: (what) => `I tried to guess that picture first. ${what} Please explain where my thinking went wrong.`, trying: 'Pictures you can guess first', tryings: { ask: 'Ask me', try: 'Try first', listen: 'Listen' },
  stickers: { key: 'Keep this', example: 'Example', yours: 'Your turn', careful: 'Watch out' }, plane: 'Coordinate plane', area: (size) => `area ${size}`, slope: (value) => `slope ${value}`, dragHint: 'Drag it yourself', dragFree: 'Drag it yourself, in any direction', dragReset: 'Reset',
  done: 'That’s the whole lesson', doneFacts: (parts, answers) => `${parts === 1 ? '1 part' : `${parts} parts`}${answers > 0 ? `, and you answered ${answers === 1 ? '1 question' : `${answers} questions`}` : ''}. Want to check what really stuck?`, toReview: 'Quiz me', toHome: 'Back to home', replay: 'Watch from the start',
  sampleDone: 'That was the sample', sampleFacts: 'Real lessons work the same way: listen, raise your hand, and answer on this board.', sampleHome: 'Name my own topic', sampleBack: 'Back to my lesson',
  tune: 'Sound, speed and type', size: 'Text size', sizes: { small: 'S', medium: 'M', large: 'L' }, font: 'Font', fontCmu: 'CMU Serif', fontSystem: 'Same as the app', fontOwn: 'Another font…', fontOwnHint: 'Name of an installed font', flow: 'Continuous', step: 'Step by step', pace: 'Pace', speed: 'Speed', sound: 'How to take it in',
  speaker: 'Voice', manageVoices: 'Manage voices', ownVoices: 'On this computer (free)', autoVoice: 'Pick one for me', goodVoice: 'better quality', cloudVoices: 'DeepSeek speech (uses your balance)', cloudLocked: 'DeepSeek speech (needs an API key)', cloudNames: { stella: 'Stella · female', tide: 'Tide · male' }, gptsovitsVoices: 'GPT-SoVITS custom voices', gptsovitsHint: 'Synthesized by your local or remote GPT-SoVITS server. Cold-starting the model on first use may take 15–40 seconds.', gptsovitsStarting: 'Starting GPT-SoVITS and loading models…', sapiVoices: 'Windows SAPI 5 voices', sapiHint: 'From the Windows SAPI 5 engines on this computer, such as NaturalVoiceSAPIAdapter. Names with Online or Azure send the text to Microsoft to be spoken, and Azure is charged to your own subscription. Voices that come with Windows are made on this computer; for other engines, check whether they go online.', openaiHint: 'Read by the service you connected, so the script is sent to it. Lines already read are kept, and replaying them right away is free.', tryVoice: 'Play a sample', stopTrying: 'Stop', tryLine: 'Hi, I am your tutor. Let us draw it out and make sense of it.',
  ownHint: 'You can download more natural voices under Accessibility in System Settings. They will show up here.', cloudHint: 'Charged to your DeepSeek balance, a few cents per lesson. Lines already spoken are kept for a while, so hearing them again is free.', changeVoice: 'Change the voice', fixVoiceByDsh: 'Fix with DSH', gptsovitsStartingHint: 'The model has to load the first time. The lesson starts by itself when it is ready.', synthesizing: 'Synthesizing…', synthesizingTip: 'Synthesizing speech… (click to pause)',
  voiceTrouble: (problem, who, mine) => ({
    'no-account': mine ? 'There is no DeepSeek API key yet' : `${who} did not accept this API key`,
    'no-balance': mine ? 'Your DeepSeek balance is too low' : `${who} says the balance is too low`,
    'not-configured': `${who} is not set up yet, or its reference recording is missing`,
    busy: `${who} took too long`, offline: `Could not reach ${who}`, failed: `${who} ran into an error`, lost: 'The voice stopped working',
  })[problem],
  voiceInstead: 'Using a voice on your computer.', voiceInsteadForNow: 'Using a voice on your computer for now; it will try again by itself.', voiceLost: 'Follow the captions for now; it will try again shortly.', deepseekVoice: 'DeepSeek speech', sapiVoice: 'Windows SAPI', otherVoice: 'This speech service', skipStarting: 'Use a voice on my computer instead',
  photos: 'Pictures from the web', photoSources: { off: 'None', wiki: 'Wikipedia', web: 'Whole web (paid)' },
  photoHints: { off: 'Only what the tutor draws, and the experiments.', wiki: 'When a drawing is not enough, the tutor looks for real photos and explanatory pictures on Wikipedia. Free. Without a VPN it will not work where Wikipedia is blocked. Only the search words are sent, nothing you write.', web: `If Wikipedia has nothing that fits or cannot be reached, DeepSeek searches the whole web. About ¥${SEARCH_YUAN} a search from your DeepSeek balance, at most ${PAID_PER_LESSON} in one lesson.` },
  photoKey: 'To search the whole web, sign in to DeepSeek in DSH or add an API key first.', photoAll: ' Pictures from the web change for all courses.',
  photoSource: 'Source', photoLarge: 'Enlarge', photoClose: 'Close', photoFrom: (site) => `From ${site}`, photoAway: 'This picture came from a web search and is not in the file. Follow “Source” to see it.', photoLost: 'This picture could not be loaded', photoSearching: 'Looking for a fitting picture on the web…', photoFound: (count) => `Found ${count === 1 ? '1 picture' : `${count} pictures`}, choosing the one that fits`, photoNone: 'No fitting picture, so it will be drawn instead',
  share: 'Save as a file to share', sharing: 'Making the file…', shareMade: 'The file is ready. It opens in a browser on any computer, without DSH.', shareFailed: 'The file could not be made. Please try again.',
  shareHint: 'The file has what the tutor taught and the pictures. Your answers and questions are left out, but anything the tutor said about you while teaching stays in.',
  sharedReady: 'A lesson taught by an AI tutor. It draws as it talks and stops to ask you questions.', sharedFacts: (parts) => (parts === 1 ? '1 part in total.' : `${parts} parts in total.`), sharedMade: 'Taught by AI, so it may contain mistakes · Made with the ', sharedPlugin: 'DeepSeek Harness learning plugin', sharedArt: 'Fan art · original character Mingyue by 上善无形 · DeepSeek whale girl by ZipZipPipe · CC BY-NC-SA 4.0',
  sharedNote: 'Next, the tutor responds to the answer given by the original learner.',
  noVoice: 'Speech is not available right now, so the lesson uses captions.', follow: 'Back to the current step', followEnd: 'Back to the end',
  part: (n, step, total) => `Part ${n} ${step}/${total}`, failed: 'That did not work. Please try again.', loadFailed: 'The board did not open', loadFailedHint: 'Everything you covered is still there. Try once more.', retry: 'Retry',
  card: (title) => `On the board: ${title}`, cardAnswer: (title) => `Answered on the board: ${title}`, cardFix: (title) => `Corrected on the board: ${title}`, cardBusy: 'Writing on the board…', cardFailed: 'This part had mistakes; the tutor is rewriting it', openBoard: 'Open the whiteboard',
  live: liveEn, ...circleEn, ...jotEn, ...pauseEn, ...retellEn,
}

export { useLocale }
export const getText = (): Copy => (getLocale() === 'zh' ? zh : en)
export const useText = (): Copy => (useLocale() === 'zh' ? zh : en)
/** 把声音出的毛病说清楚：是哪家的，接下来怎么办。`who` 是学习者自己给服务起的名字。`alone`：只是试听，没有别的声音接着念。 */
export function troubleText(copy: Copy, choice: string, problem: VoiceProblem, { who, detail, alone = false }: { readonly who?: string | undefined; readonly detail?: string | undefined; readonly alone?: boolean } = {}): string {
  const mine = choice.startsWith('deepseek:')
  const name = mine ? copy.deepseekVoice : choice.startsWith('gptsovits:') ? 'GPT-SoVITS' : choice.startsWith('sapi:') ? copy.sapiVoice : who ?? copy.otherVoice
  const what = copy.voiceTrouble(problem, name, mine)
  const why = detail?.trim()
  const said = why && why !== problem ? `${what}：${why}` : what
  if (alone) return said
  const next = problem === 'lost' ? copy.voiceLost : PASSING.some((one) => one === problem) ? copy.voiceInsteadForNow : copy.voiceInstead
  return `${said}${said.endsWith('。') || said.endsWith('.') ? '' : copy === zh ? '，' : '. '}${next}`
}
