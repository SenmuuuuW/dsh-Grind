/** 课后题的文字，中英各一份。 */
import type { Locale } from '../../model/schema.js'
import { useLocale } from '../text.js'

const zh = {
  name: '课后题', now: (state: string) => `课后题：${state}`, title: '这道题写出过程', hint: '一行写一步，写到哪算哪。写不下去就停，点「我卡在这里」，下一节从那一步讲起。',
  step: (no: number) => `第 ${no} 步`, first: '第一步写什么？', byHand: '手写，或者放张照片',
  send: '写完了，给导师看', stuck: '我卡在这里', stuckHint: '写到哪一步都行，一步没写也行', skip: '这次不做', skipped: '这道你说了不做。想做的话，现在写也行。',
  reading: '导师正在一步一步看…', stopped: '导师还没看，停下了。', again: '再请导师看', edit: '改一改，再给导师看', kept: '写了一半的会留着，随时能回来接着写。',
  right: '每一步都对', wrong: (no: number) => `从第 ${no} 步开始不对`, halt: (no: number) => (no === 0 ? '卡在第一步' : `写到第 ${no} 步停住了`), unread: (no: number) => `第 ${no} 步没看懂写的是什么`,
  next: (title: string) => `上下一节：${title}`, nextFrom: (title: string) => `上下一节：${title}，先讲这一步`, toQuiz: '看小测',
  bridge: (title: string) => `前面缺一块：${title}`, bridgeAsk: '要不要在下一节前面加一节短的，先把它补上？', bridgeYes: '加一节', bridgeNo: '不用，接着往下上', bridging: '导师正在加这一节…', bridged: '说好了，补的这一节会排在下一节前面。',
  card: '还有一道课后题', cardHint: '要写出过程。写不下去就停，导师看你停在哪一步。', cardGo: '写课后题', cardOn: '接着写', cardSee: '看课后题',
  states: { todo: '还没写', handed: '导师正在看', right: '每一步都对', skipped: '没做' },
  begins: (no: number, line: number) => `开头先讲第 ${no} 节课后题${line === 0 ? '的第一步' : `停在第 ${line} 步的地方`}`,
  switch: '课后题', on: '留', off: '不留', onHint: '要算、要推导、要写代码的课，讲完留一道要写过程的题。每一道都能不做。', offHint: '讲完只做小测。以前留的还能写。',
}
const en: typeof zh = {
  name: 'Homework', now: (state) => `Homework: ${state}`, title: 'Write out this one', hint: 'One step on each line, as far as you get. When you cannot go on, press “I am stuck here”: the next lesson starts from that step.',
  step: (no) => `Step ${no}`, first: 'What comes first?', byHand: 'Write by hand or add a photo',
  send: 'Done, show the tutor', stuck: 'I am stuck here', stuckHint: 'At any step, even before the first', skip: 'Not this time', skipped: 'You chose not to do this one. You can still write it now.',
  reading: 'The tutor is reading your steps…', stopped: 'The tutor stopped before reading it.', again: 'Ask the tutor again', edit: 'Fix it and show the tutor again', kept: 'Unfinished work is kept. Come back any time.',
  right: 'Every step is right', wrong: (no) => `It goes wrong at step ${no}`, halt: (no) => (no === 0 ? 'Stuck at the first step' : `Stopped after step ${no}`), unread: (no) => `Step ${no} could not be read`,
  next: (title) => `Next lesson: ${title}`, nextFrom: (title) => `Next lesson: ${title}, starting with this step`, toQuiz: 'See the quiz',
  bridge: (title) => `Something is missing before this: ${title}`, bridgeAsk: 'Add one short lesson before the next one to fill it in?', bridgeYes: 'Add it', bridgeNo: 'No, go on', bridging: 'The tutor is adding the lesson…', bridged: 'Agreed. The extra lesson comes before the next one.',
  card: 'One homework problem', cardHint: 'Write out your steps. Stop where you cannot go on, and the tutor starts from there.', cardGo: 'Write it', cardOn: 'Go on writing', cardSee: 'See the homework',
  states: { todo: 'not written yet', handed: 'the tutor is reading it', right: 'every step right', skipped: 'not done' },
  begins: (no, line) => `Starts with ${line === 0 ? 'the first step' : `step ${line}`} of the homework of lesson ${no}`,
  switch: 'Homework', on: 'Yes', off: 'No', onHint: 'After lessons with calculation, derivation or code, one problem to write out. You can leave out any of them.', offHint: 'Only the quiz after each lesson. Earlier homework can still be written.',
}
const texts: Record<Locale, typeof zh> = { zh, en }
export type WorkCopy = typeof zh
export const useWorkText = (): WorkCopy => texts[useLocale()]
