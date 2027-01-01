/** 白板笔记用到的字，中英各一份，合进 `text.ts` 里用。 */
import type { JotColor } from '../../model/lecture/jots-limits.js'
import type { Tool } from './jot/state.js'

export const jotZh = {
  jot: '笔记', jotTip: '在白板上写写画画', jotBar: '笔记工具', jotUndo: '撤销', jotAsk: '拿这些去问', jotAskTip: '把眼前这块板上你写的认成文字，拿去问导师', jotClose: '收起', jotUnsaved: '还没存上，正在重试', jotHere: '写点什么', jotAside: '看写在边上的笔记',
  jotKeep: '存下我的笔记', jotKeeping: '正在存…', jotKept: '存好了，双击就能看，也能打印。', jotFile: '笔记', jotPrint: '打印',
  jotTools: { hand: '拖动白板', pen: '画笔', mark: '荧光笔', erase: '橡皮', text: '打字' } as Readonly<Record<Tool, string>>,
  jotColors: { ink: '黑色', blue: '蓝色', red: '红色', green: '绿色', amber: '黄色' } as Readonly<Record<JotColor, string>>,
}
export const jotEn: typeof jotZh = {
  jot: 'Notes', jotTip: 'Write and draw on the board', jotBar: 'Note tools', jotUndo: 'Undo', jotAsk: 'Ask about these', jotAskTip: 'Turn what you wrote on this part of the board into text and ask the tutor', jotClose: 'Put away', jotUnsaved: 'Not saved yet. Trying again.', jotHere: 'Write a note', jotAside: 'See the notes at the side',
  jotKeep: 'Save my notes', jotKeeping: 'Saving…', jotKept: 'Saved. Open the file to read or print it.', jotFile: 'notes', jotPrint: 'Print',
  jotTools: { hand: 'Move the board', pen: 'Pen', mark: 'Highlighter', erase: 'Eraser', text: 'Type' },
  jotColors: { ink: 'Black', blue: 'Blue', red: 'Red', green: 'Green', amber: 'Yellow' },
}
