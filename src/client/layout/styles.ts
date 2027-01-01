/** 外框的样式：左边一整块白板，右边是对话。 */
import { BOARD_LEAST } from './divider.js'

export const LAYOUT_STYLES = `
.dt2-shell { display: flex; flex-direction: column; height: 100%; min-width: 0; min-height: 0; background: var(--dt2-bg); container: dt2-shell / inline-size; }
.dt2-cols { flex: 1 1 0; display: flex; min-width: 0; min-height: 0; }
.dt2-shell-narrow .dt2-cols { flex-direction: column; }
.dt2-board-col { flex: 1 1 0; min-width: 0; min-height: 0; overflow: auto; box-sizing: border-box; background: var(--dt2-board); }
.dt2-chat-col { flex: 0 0 var(--dt2-chat, clamp(320px, 27%, 400px)); min-width: 0; max-width: calc(100% - ${BOARD_LEAST}px); min-height: 0; display: flex; flex-direction: column; position: relative; overflow: hidden; }
.dt2-shell-narrow .dt2-chat-col { flex: 1 1 0; max-width: none; }
/* 中间那条线：看着细，按得住的地方宽。中间那一小截一直在，看得出能拖 */
.dt2-divider { position: relative; z-index: 2; flex: 0 0 1px; background: var(--dt2-line); cursor: col-resize; touch-action: none; outline: none; }
.dt2-divider::before { content: ''; position: absolute; inset: 0 -6px; }
.dt2-divider::after { content: ''; position: absolute; left: -2px; top: calc(50% - 18px); width: 5px; height: 36px; border-radius: 99px; background: var(--dt2-faint); transition: background-color 160ms, height 160ms, top 160ms; }
.dt2-divider:is(:hover, :focus-visible, [data-dragging]) { background: var(--dt2-accent); } .dt2-divider:is(:hover, :focus-visible, [data-dragging])::after { top: calc(50% - 28px); height: 56px; background: var(--dt2-accent); }
.dt2-cols:has(> .dt2-divider[data-dragging]) { user-select: none; -webkit-user-select: none; }
.dt2-hidden { display: none; }
/* 对话已经在旁边了，就不用再给「看对话」 */
.dt2-shell[data-dt2-chat="shown"] .dt2-btn[data-dt2-wb-act="open-chat"] { display: none; }
.dt2-chat-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px 0 20px; color: var(--dt2-muted); font-size: 13px; }
.dt2-chat-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; position: relative; }
.dt2-mirror { height: 100%; overflow: auto; background: var(--dt2-board); }
.dt2-loading { display: flex; height: 100%; align-items: center; justify-content: center; gap: 14px; color: var(--dt2-muted); }
.dt2-empty { margin: auto; padding: 20px; color: var(--dt2-muted); text-align: center; }
.dt2-error { margin: 0; color: var(--dt2-red); font-size: 13px; } .dt2-error > small { display: block; margin-top: 4px; color: var(--dt2-muted); font-size: 12px; overflow-wrap: anywhere; user-select: text; }
.dt2-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dt2-muted { margin: 0; color: var(--dt2-muted); font-size: 13px; }
`
