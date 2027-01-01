/** 白板上的选择题，答完以后标出对错的样式。 */
export const ASK_STYLES = `
.dt2-wb-ask .dt2-choice[data-mark="right"]:disabled { opacity: 1; background: var(--dt2-green-tint); box-shadow: 0 0 0 1.5px var(--dt2-green); }
.dt2-wb-ask .dt2-choice[data-mark="right"] .dt2-choice-key { background: var(--dt2-green); color: var(--dt2-bg); box-shadow: none; }
.dt2-wb-ask .dt2-choice[data-mark="wrong"]:disabled { opacity: 1; background: var(--dt2-red-tint); box-shadow: 0 0 0 1.5px var(--dt2-red); }
.dt2-wb-ask .dt2-choice[data-mark="wrong"] .dt2-choice-key { background: var(--dt2-red); color: var(--dt2-bg); box-shadow: none; }
.dt2-wb-verdict { margin: 4px 0 0; line-height: 1.6; } .dt2-wb-verdict > b { font-weight: 600; } .dt2-wb-verdict[data-right="true"] > b { color: var(--dt2-green-ink); } .dt2-wb-verdict[data-right="false"] > b { color: var(--dt2-red); }
.dt2-wb-fast { position: absolute; z-index: 5; top: 14px; left: 50%; translate: -50% 0; margin: 0; padding: 6px 14px; border-radius: 999px; background: rgb(20 24 40 / 0.78); color: #fff; font-size: 13px; pointer-events: none; white-space: nowrap; }
.dt2-wb-stage[data-fast] { user-select: none; -webkit-user-select: none; }
.dt2-wb-options { display: grid; gap: inherit; }
.dt2-wb-options[data-pair] { grid-template-columns: repeat(auto-fit, minmax(min(100%, max(40%, 250px)), 1fr)); }
/* 过一遍的课多出快点、慢点、来一道：和播放键放一排，不把上面的图顶掉一截。别的按钮只留小图，腾出地方 */
.dt2-wb-dock:has(.dt2-wb-quick) { width: min(820px, calc(100% - 32px)); } .dt2-wb-bar:has(.dt2-wb-quick) .dt2-wb-hand-label { display: none; }
.dt2-wb-quick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; } .dt2-wb-quick > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; font-size: 13px; white-space: nowrap; } .dt2-wb-quick > .dt2-chip > span:first-child { display: none; }
.dt2-wb-quick-note { position: absolute; left: 16px; bottom: calc(100% + 8px); padding: 6px 12px; border-radius: 12px; background: var(--dt2-raised); color: var(--dt2-muted); box-shadow: var(--dt2-lift-1); font-size: 13px; line-height: 1.5; pointer-events: none; animation: dt2-wb-noted 6s linear forwards; }
@keyframes dt2-wb-noted { 0%, 85% { opacity: 1; } 100% { opacity: 0; } }
@container dt2-wb (min-width: 700px) and (max-width: 859px) {
  .dt2-wb-bar:has(.dt2-wb-quick) { grid-template-columns: auto minmax(0, 1fr) auto; }
}
@container dt2-wb (max-width: 699px) {
  .dt2-wb-dock:has(.dt2-wb-quick) { width: min(680px, calc(100% - 32px)); } .dt2-wb-bar:has(.dt2-wb-quick) { grid-template-columns: auto auto minmax(0, 1fr) auto; row-gap: 6px; }
  .dt2-wb-where:has(> .dt2-wb-quick) { display: contents; } .dt2-wb-where:has(> .dt2-wb-quick) > .dt2-wb-synth-tag { display: none; }
  .dt2-wb-where > .dt2-wb-count { grid-area: 2 / 1; } .dt2-wb-where > .dt2-wb-note-open { grid-area: 2 / 2; } .dt2-wb-bar:has(.dt2-wb-quick) > .dt2-wb-main { grid-area: 2 / 3; } .dt2-wb-bar:has(.dt2-wb-quick) > .dt2-wb-side { grid-area: 2 / 4; }
  .dt2-wb-quick { grid-area: 1 / 1 / 2 / -1; margin: 8px 4px 0; } .dt2-wb-quick > .dt2-chip > span:first-child { display: inline; } .dt2-wb-quick > .dt2-chip > span:last-child { display: none; }
  .dt2-wb-quick-note { position: static; padding: 0 4px; background: none; box-shadow: none; animation: none; }
}
@container dt2-wb (max-width: 560px) { .dt2-wb-dock:has(.dt2-wb-quick) { width: calc(100% - 16px); } }
/* 窗口不高的时候收紧一点，多留地方给上面的图 */
@media (max-height: 960px) {
  .dt2-wb-ask[data-dt2-wb-ask="open"] { padding-block: 14px; gap: 8px; }
  :is(.dt2-wb-item, .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] .dt2-wb-tag { display: none; }
}
/* Keep the circuit and choices together on one short screen. The tutor
   already appears on the playback dock. Keep 44px touch targets. */
@container dt2-wb (max-width: 560px) {
  /* 手机上底下只放得下一排按钮：讲到第几步写到进度条右边去，按钮收窄，播放键才不会被挤扁 */
  .dt2-wb-dock > .dt2-wb-steps { margin: 0 88px 8px 4px; } .dt2-wb-steps ~ .dt2-wb-bar .dt2-wb-count { position: absolute; top: 5px; right: 16px; padding: 0; font-size: 11.5px; line-height: 18px; }
  .dt2-wb-bar :is(.dt2-wb-where, .dt2-wb-side) > .dt2-btn, .dt2-wb-bar .dt2-wb-side > * > .dt2-btn { width: 40px; padding: 0; }
  .dt2-wb-bar > .dt2-wb-main { gap: 4px; } .dt2-wb-bar > .dt2-wb-side { gap: 0; } .dt2-wb-where > .dt2-wb-synth-tag { display: none; }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] {
    margin-top: -11px; padding: 10px 12px; gap: 5px;
  }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask[data-dt2-wb-ask="open"] .dt2-wb-tag { display: none; }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-choice { min-height: 44px; padding: 5px 9px; gap: 9px; }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-derive > li { padding-block: 4px; column-gap: 12px; }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-wb-question { line-height: 1.4; }
  :is(.dt2-wb-item[data-main], .dt2-wb-twins) + .dt2-wb-item .dt2-wb-ask .dt2-answer-row { margin-top: 0; }
}
`
