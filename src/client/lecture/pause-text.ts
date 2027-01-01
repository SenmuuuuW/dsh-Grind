/** 「停下来的地方」用到的字，中英各一份。下课那张卡、课程页、小抄说的是同一套话，合进两边的 `text.ts` 里用。 */
import type { PauseKind } from '../../model/lecture/pauses.js'

export const pauseZh = {
  pauses: '停下来的地方', pausesHere: '这节课你停下来的地方', pauseLook: '回白板看这一处',
  pauseKinds: { guess: '先猜的时候猜偏了', pick: '选错过', wrote: '自己写的时候写错了', circle: '圈着问过', ask: '举手问过', told: '自己讲的时候没讲清', left: '自己讲的时候漏了' } as Record<PauseKind, string>,
  pauseAsked: (question: string) => `你问：${question}`, pauseDuring: (title: string) => `讲到「${title}」时问的`, pauseTaught: (title: string) => `导师讲了：${title}`,
  pauseStates: { right: '后来答对了', missed: '还没答对' }, pauseMore: (count: number) => `还有 ${count} 处`,
  check: (count: number) => (count === 1 ? '考我这一处' : `考我这 ${count} 处`), checkHint: '导师现出几道题，只考这里，不考别的。', checkNo: '不用了', checkNoted: '好。这几处小抄里都有，考前翻一翻就行。',
  checkGoOn: (left: number) => `接着答，还剩 ${left} 题`, checkClear: '这几处后来都答对了。', checkAgain: '再考一次',
  checkSample: '正式上课时，下课就会列出来。点一下，导师只围着这几处考你。',
}
export const pauseEn: typeof pauseZh = {
  pauses: 'Where you paused', pausesHere: 'Where you paused in this lesson', pauseLook: 'Show it on the board',
  pauseKinds: { guess: 'Your guess was off', pick: 'You chose a wrong one', wrote: 'You wrote it wrong', circle: 'You circled it', ask: 'You asked', told: 'Not clear when you explained it', left: 'Left out when you explained it' },
  pauseAsked: (question) => `You asked: ${question}`, pauseDuring: (title) => `Asked during “${title}”`, pauseTaught: (title) => `The tutor explained: ${title}`,
  pauseStates: { right: 'answered right later', missed: 'not right yet' }, pauseMore: (count) => `${count} more`,
  check: (count) => (count === 1 ? 'Quiz me on this' : `Quiz me on these ${count}`), checkHint: 'The tutor writes a few questions about these only.', checkNo: 'No thanks', checkNoted: 'All right. They are on your cheat sheet for later.',
  checkGoOn: (left) => `Go on, ${left} left`, checkClear: 'You got all of these right later.', checkAgain: 'Once more',
  checkSample: 'In a real lesson this list appears at the end. One press and the tutor quizzes you on these only.',
}
