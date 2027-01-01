/** 复习备考：看看忘了多少、带着过一遍，这两段的文字，中英各一份。 */
import type { Depth, Heap } from '../../model/course/gauge.js'
import type { Locale } from '../../model/schema.js'
import { useLocale } from '../text.js'
import type { Usual } from './text.js'

const zh = {
  title: '先看看哪几块还记得，哪几块忘了', hint: '这不是考试，不打分。每一块只问第一步做什么，不用算。想不起来就点「想不起来了」，那几块会专门从头讲。',
  writing: '导师正在出题，每一块一道…', writingHint: { hint: '一般一两分钟。出好了一道道问你，全答完大约 5 分钟。', over: 150 } as Usual,
  counter: (at: number, total: number) => `第 ${at} 块，共 ${total} 块`, firstStep: '第一步做什么？',
  cannot: '想不起来了', previous: '上一块', skipRest: '后面的不答了', skipAll: '不用看了，直接带我过一遍', skipHint: '没答的都按「有点忘」来讲。',
  passed: (names: readonly string[]) => `${names.map((name) => `「${name}」`).join('')}先不问了：要靠前面想不起来的那块。`,

  heaps: { kept: '还记得', rusty: '有点忘', lost: '忘光了', out: '不考' } satisfies Record<Heap, string>,
  how: { kept: '看一眼长什么样、第一步是什么，每块约 2 分钟', rusty: '带着走一道典型题，每块约 6 分钟', lost: '从这块是干什么的讲起，每块 10 分钟出头', out: '不讲' } satisfies Record<Heap, string>,
  none: '没有',
  resultTitle: (count: number) => `${count} 块都看过了`, resultHint: '这不是成绩，只决定每块讲多细。放得不对就点开，挪到别的堆里。',
  yours: '你选的', right: '第一步', unsure: '想不起来了', notAsked: '没问：要靠前面想不起来的那块', notAnswered: '没答', moveTo: '挪到',
  // 速通
  listing: '导师正在列要考哪几块，每块大概几分…', listingHint: { hint: '一般一两分钟。列好了你先看一眼，再排课。', over: 150 } as Usual,
  sprint: '速通复习', sprintTitle: (hours: string, count: number) => `${hours}，先过这 ${count} 块`, sprintAll: (hours: string, count: number) => `${hours}够用，${count} 块都能过一遍`, sprintNoHours: '从分多的过起，时间到了就停',
  sprintHint: (printed: boolean) => `分多又补得快的排前面。${printed ? '分数照你放的卷子算' : '分数是导师估的'}，放得不对就点开改。`,
  now: '这次过', later: '先放下', laterHint: '时间不够。考前那一页会写上它们的第一步。', marks: (count: number) => `值 ${count} 分`, takes: (minutes: string) => `讲 ${minutes}`,
  spare: '剩下的留给你自己试几道', full: '没剩多少时间自己试', tight: (hours: string) => `超过你有的 ${hours}了`, leftOut: (count: number) => `还有 ${count} 块先放下了，有时间就点下面的「把这次没讲的补上」。`, notGone: '没过，只看第一步',
  more: '还考别的？写在这里', time: (minutes: string) => `带着过一遍，大约 ${minutes}`, settle: '就照这个排课',

  depth: { kept: '还记得', rusty: '有点忘', lost: '忘光了' } satisfies Record<Depth, string>,
  done: '这一节过完了', doneFacts: (parts: number, answers: number) => `讲了 ${parts} 段${answers > 0 ? `，你答了 ${answers} 次` : ''}。`,
  next: (title: string) => `接着过「${title}」`, one: '来一道自己做', oneTab: '来一道', oneNone: '想试试自己做，就让导师照刚才的样子出一道。不做也行，这一节已经算过完了。',
  walked: (tried: number, right: number) => `过完了${tried > 0 ? ` · 自己做了 ${tried} 道，对 ${right} 道` : ''}`, faster: '这块我会，快点', slower: '没跟上，慢点', brief: { faster: '快点', slower: '慢点' }, oneHint: '照刚才的样子出一道，自己做做看', fasterHint: '后面没听的不讲了，只留第一步和容易错的地方', slowerHint: '从停下的地方拆小步再讲一遍，后面也讲细些',
  slowerAsk: '这里没跟上。请从我停下的地方，拆成更小的几步再讲一遍，后面也讲细一点。', fasterNote: '好，后面只留一段收尾。', lastNote: '这已经是最后一段了。', failed: '没能叫到导师，再点一次试试。',
  finished: '整门过了一遍', finishedFacts: (blocks: number, lessons: number, tried: number, right: number) => `${blocks > 0 ? `${blocks} 块，` : ''}一共 ${lessons} 节${tried > 0 ? `，自己做了 ${tried} 道，对 ${right} 道` : ''}。跟着走过一遍，和自己做得出来还差一步：挑一两块点「来一道」试试。`,
  page: '考前这一页', pageHint: '每一块第一步做什么、当时弄混了什么。进考场前看这一页就行。', mixed: '当时选成了',
}
export type GaugeCopy = typeof zh
const en: GaugeCopy = {
  title: 'First, which parts are still there and which are gone', hint: 'This is not a test and there is no score. Each part asks only for the first step, nothing to work out. If it is gone, say so: those parts are taught from the beginning.',
  writing: 'The tutor is writing one question for each part…', writingHint: { hint: 'Usually a minute or two. Answering them takes about 5 minutes.', over: 150 },
  counter: (at, total) => `Part ${at} of ${total}`, firstStep: 'What is the first step?',
  cannot: 'I cannot recall', previous: 'Previous', skipRest: 'Skip the rest', skipAll: 'No need, just go over it with me', skipHint: 'What you do not answer is treated as rusty.',
  passed: (names) => `Not asking about ${names.join(', ')}: it needs a part you could not recall.`,

  heaps: { kept: 'Still there', rusty: 'Rusty', lost: 'Gone', out: 'Not on the exam' },
  how: { kept: 'What it looks like and the first step, about 2 minutes each', rusty: 'We walk through one typical question, about 6 minutes each', lost: 'From what it is for, a little over 10 minutes each', out: 'Left out' },
  none: 'None',
  resultTitle: (count) => `That is all ${count} parts`, resultHint: 'This is not a grade. It only decides how closely each part is gone over. Open one and move it if it is in the wrong place.',
  yours: 'You chose', right: 'First step', unsure: 'Could not recall', notAsked: 'Not asked: it needs a part you could not recall', notAnswered: 'Not answered', moveTo: 'Move to',
  listing: 'The tutor is listing what the exam covers and what each part is worth…', listingHint: { hint: 'Usually a minute or two. You look it over before the lessons are planned.', over: 150 },
  sprint: 'Sprint', sprintTitle: (hours, count) => `${hours}: these ${count} parts first`, sprintAll: (hours, count) => `${hours} is enough for all ${count} parts`, sprintNoHours: 'Most marks first, stop when time is up',
  sprintHint: (printed) => `Parts that bring the most marks for the time come first. ${printed ? 'Marks are counted from your papers' : 'Marks are the tutor’s estimate'}. Open a part to move it.`,
  now: 'This time', later: 'Set aside', laterHint: 'Not enough time. Their first steps go on the page before the exam.', marks: (count) => `${count} marks`, takes: (minutes) => minutes,
  spare: 'the rest is for trying some alone', full: 'little time left to try any alone', tight: (hours) => `more than the ${hours} you have`, leftOut: (count) => `${count} ${count === 1 ? 'part is' : 'parts are'} still set aside. If there is time, choose “Cover what was left out” below.`, notGone: 'Not gone over, first step only',
  more: 'Anything else on the exam? Write it here', time: (minutes) => `Going over it takes about ${minutes}`, settle: 'Plan from this',

  depth: { kept: 'Still there', rusty: 'Rusty', lost: 'Gone' },
  done: 'That is this lesson gone over', doneFacts: (parts, answers) => `${parts} ${parts === 1 ? 'part' : 'parts'}${answers > 0 ? `, and you answered ${answers}` : ''}.`,
  next: (title) => `Go on to “${title}”`, one: 'Give me one to do', oneTab: 'Do one', oneNone: 'To try one alone, ask the tutor for a question like the one you just saw. You do not have to: this lesson already counts as done.',
  walked: (tried, right) => `Gone over${tried > 0 ? ` · ${right} of ${tried} right on your own` : ''}`, faster: 'I know this, go faster', slower: 'Lost me, slow down', brief: { faster: 'Faster', slower: 'Slower' }, oneHint: 'One like the example just now, to try alone', fasterHint: 'Drop what you have not heard and keep only the first step and the usual mistake', slowerHint: 'Go again from here in smaller steps, and more slowly after that',
  slowerAsk: 'You lost me here. Please go again from where I stopped, in smaller steps, and take the rest more slowly too.', fasterNote: 'All right, one last part to finish.', lastNote: 'This is already the last part.', failed: 'The tutor could not be reached. Try again.',
  finished: 'You have been through all of it', finishedFacts: (blocks, lessons, tried, right) => `${blocks > 0 ? `${blocks} parts, ` : ''}${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}${tried > 0 ? `, ${right} of ${tried} right on your own` : ''}. Following along is not yet doing it alone: pick a part or two and ask for one to do.`,
  page: 'The page before the exam', pageHint: 'The first step for each part, and what you mixed up. This is the page to read before you go in.', mixed: 'You had chosen',
}
export const gaugeText = (locale: Locale): GaugeCopy => (locale === 'zh' ? zh : en)
export const useGaugeText = (): GaugeCopy => gaugeText(useLocale())
