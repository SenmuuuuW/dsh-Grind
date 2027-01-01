/** 手写板、放照片、认字用到的字，中英各一份。 */
import type { Locale } from '../../model/schema.js'
import { useLocale } from '../text.js'

const zh = {
  open: '手写，或者放张照片', close: '收起手写板', pad: '手写板', hint: '在这里写。手写笔、手指、鼠标都行；写在纸上的，拍张照放进来。',
  pen: '笔', erase: '橡皮', undo: '撤销上一笔', clear: '清空', photo: '放照片', photoOf: '你放的照片', back: '换回手写板',
  drop: '也能直接拖进来，或者粘贴截图', opening: '正在打开照片…',
  read: '认成文字', by: (name: string) => `请 ${name} 看图认，用的是你自己的额度。认好先放进框里，你看过再发。`,
  others: (name: string | undefined) => (name === undefined ? '现在没有能用的模型，先到 DSH 里登录或者选一个。' : `你平时用的 ${name} 看不了图。这一次可以请别的来认：`),
  ask: (name: string) => `请 ${name} 认`, mac: '用这台 Mac 自带的认', macHint: '不花额度，公式更容易认错。', checking: '看看能请哪个模型认…', again: '再看看',
  reading: '正在认…', stop: '不认了', done: '放进框里了。对着自己写的看一遍，不一样的直接改。分数、下标和划掉的数最容易认错，你写错的地方也可能被它悄悄改对。', more: '认过的变淡了，接着写，只认新写的。',
  trouble: {
    'no-key': '这个模型还不能用：没登录，或者钥匙不对。', 'no-balance': '这个模型的额度用完了。', busy: '模型那边正忙，过一会儿再点一次。', 'cannot-see': '这个模型看不了图，换一个能看图的再试。',
    faint: '没认出字来。字写大一点，或者照片拍清楚一点。', 'no-picture': '没能把写的变成图，重新写一次试试。', heic: '这台电脑打不开 HEIC 照片。在手机上存成 JPG，或者截个图再放。', 'bad-photo': '这张图打不开，换一张。', 'too-big': '这张照片太大了，换小一点的。',
    left: '这里还有没认成文字的。先认一下，不要的就清空或者收起来。', failed: '没认成，再点一次。写的都还在。',
  } as Readonly<Record<string, string>>,
}
const en: typeof zh = {
  open: 'Write by hand or add a photo', close: 'Close the writing pad', pad: 'Writing pad', hint: 'Write here with a pen, a finger or the mouse. For work on paper, add a photo.',
  pen: 'Pen', erase: 'Eraser', undo: 'Undo the last stroke', clear: 'Clear', photo: 'Add a photo', photoOf: 'Your photo', back: 'Back to the pad',
  drop: 'You can also drop a photo here or paste a screenshot', opening: 'Opening the photo…',
  read: 'Turn into text', by: (name) => `${name} reads the picture and uses your own quota. The text goes into the box first, so you can check it.`,
  others: (name) => (name === undefined ? 'There is no model to use yet. Sign in or choose one in DSH.' : `${name}, the model you use, cannot see pictures. Another one can read this time:`),
  ask: (name) => `Ask ${name}`, mac: 'Use what is built into this Mac', macHint: 'No quota needed, but more mistakes in formulas.', checking: 'Looking for a model that can read it…', again: 'Check again',
  reading: 'Reading…', stop: 'Stop', done: 'The text is in the box. Compare it with what you wrote and fix any difference. Fractions, subscripts and crossed-out numbers go wrong most often, and a mistake of yours may have been quietly corrected.', more: 'What was read is faded. Keep writing: only new strokes are read next time.',
  trouble: {
    'no-key': 'This model cannot be used yet: not signed in, or the key is wrong.', 'no-balance': 'The quota of this model is used up.', busy: 'The model is busy. Try again in a while.', 'cannot-see': 'This model cannot see pictures. Try one that can.',
    faint: 'No writing was found. Write larger, or take a sharper photo.', 'no-picture': 'The writing could not be turned into a picture. Please write it again.', heic: 'This computer cannot open HEIC photos. Save it as JPG on the phone, or use a screenshot.', 'bad-photo': 'This picture cannot be opened. Try another one.', 'too-big': 'This photo is too large. Try a smaller one.',
    left: 'Something here is not text yet. Turn it into text first, or clear it if you do not need it.', failed: 'That did not work. Press again; what you wrote is still here.',
  },
}
const texts: Record<Locale, typeof zh> = { zh, en }
export const useWriteText = (): typeof zh => texts[useLocale()]
