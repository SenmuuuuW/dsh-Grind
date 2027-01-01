/** 直接在白板上画。文字跟随板书字体，操作和 DSH 共用图标、字号、焦点和明暗色。 */
export const LAB_STYLES = `
.dt2-lab {
  --lab-ink: var(--dt2-text); --lab-muted: var(--dt2-muted); --lab-paper: var(--dt2-raised);
  --lab-print: #143283; --lab-sky: #c5dafd;
  --lab-line: color-mix(in srgb, var(--lab-muted) 32%, var(--lab-paper));
  --lab-blue: var(--dt2-accent-ink); --lab-accent: var(--dt2-teal); --lab-warm: var(--dt2-coral);
  --lab-green: var(--dt2-green-ink); --lab-amber: var(--dt2-amber-mark); --lab-ochre: var(--dt2-amber-ink);
  --lab-wash: color-mix(in srgb, var(--dt2-accent) 9%, var(--lab-paper));
  container: dt2-lab / inline-size; width: 100%; max-width: 760px; min-width: 0;
  color: var(--lab-ink); margin: 0 auto; text-align: start; line-height: 1.5;
}
body[data-ds-dark-theme] .dt2-lab { --lab-print: #9abaff; --lab-sky: #314672; }
body[data-ds-dark-theme] .dt2-lab [data-skin] { filter: contrast(.86) brightness(1.08); }
.dt2-lab header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dt2-lab header strong { font-size: 1.12em; margin-right: 0.65em; }
.dt2-lab header small { display: inline-block; font-size: 0.92em; color: var(--lab-muted); }
.dt2-lab .dt2-btn { padding: 0 9px; min-height: 36px; font: 500 13px/1.3 var(--dsw-font-family, system-ui, sans-serif); gap: 5px; }
.dt2-lab header button { flex: none; }
.dt2-lab:not([data-lesson]) header button:disabled { visibility: hidden; }
.dt2-lab[data-lesson=watch] header button { color: var(--lab-blue); }
.dt2-lab[data-lesson] .dt2-lab-tools { border-radius: 16px; box-shadow: var(--dt2-lift-1); }
.dt2-lab[data-lesson] .dt2-lab-tools[hidden] { display: none; }
.dt2-wb-col-draw[data-one]:has(.dt2-lab[data-lesson=try], [data-dc-mode=try]) { position: static; }
/* 讲义这时还没有推导，先让学生看整幅实验。旁边真的写了字再分栏。 */
.dt2-wb-two:has(> .dt2-wb-col-draw .dt2-lab):has(> .dt2-wb-col:not(.dt2-wb-col-draw):empty) { display: block; }
/* 对比时只有一条题设的双栏讲义，把整行让给两张图。长推导仍在原列。 */
.dt2-wb-two:has(> .dt2-wb-col-draw[data-one] .dt2-lab[data-lesson=try] .dt2-lab-stage[data-twin]):has(> .dt2-wb-col:not(.dt2-wb-col-draw) > .dt2-wb-item:only-child .dt2-wb-note) {
  display: flex; flex-direction: column; align-items: stretch; gap: 12px;
}
.dt2-lab-trying { display: none; flex: 1; min-width: 0; margin: 0; font-size: 15px; line-height: 1.5; }
.dt2-wb-stage:has(.dt2-lab[data-lesson=try] > header > button:enabled, [data-dc-mode=try]) .dt2-wb-say .dt2-lab-trying { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.dt2-lab-trying > button.dt2-btn { flex: none; min-height: 38px; padding: 0 8px; gap: 5px; font-size: 14px; color: var(--dt2-accent-ink); }
.dt2-wb-stage:has(.dt2-lab[data-lesson=try] > header > button:enabled, [data-dc-mode=try]) .dt2-wb-say .dt2-lab-trying + .dt2-wb-caption { display: none; }
.dt2-lab[data-prediction] header { min-height: 36px; }
.dt2-lab[data-prediction] header > div { max-width: calc(100% - 106px); }
.dt2-lab [data-guess-axis] { outline: none; }
.dt2-lab [data-guess-axis]:focus-visible { stroke-width: 1.75px; stroke: var(--dt2-accent-ink); stroke-dasharray: 4 5; }
.dt2-lab-givens { color: var(--lab-muted); text-wrap: balance; font-size: .96em; padding: 2px 0 6px; }
.dt2-lab-compare { min-height: 126px; }
.dt2-lab-compare .dt2-wb-turn { margin: 2px 0 0; gap: 9px; }
.dt2-lab-compare .dt2-wb-invite { margin: 0; text-wrap: balance; }
.dt2-lab-compare .dt2-btn { font-size: 14px; padding-inline: 15px; min-height: 40px; }
.dt2-lab-instruction { font-size: 14px; text-align: center; color: var(--lab-muted); text-wrap: pretty; }
.dt2-lab-compare .dt2-wb-turn-note p { font-size: 15px; }
.dt2-lab-compare .dt2-wb-turn-note:not(:has(> .dt2-react)) p { max-width: 36em; }
@container dt2-lab (max-width: 499px) {
  .dt2-lab-compare { min-height: 146px; }
  .dt2-lab-compare .dt2-wb-turn { gap: 6px; }
  .dt2-lab-compare .dt2-btn { padding-inline: 10px; }
}
@container dt2-lab (max-width: 325px) {
  .dt2-lab-compare { min-height: 128px; }
  .dt2-lab-compare .dt2-wb-invite { font-size: 14.5px; }
  .dt2-lab-compare .dt2-wb-turn-note p, .dt2-lab-givens { font-size: 14px; line-height: 1.45; }
  .dt2-lab-compare .dt2-wb-turn-ways { gap: 6px; }
}
.dt2-lab-stage { margin-block: 6px 4px; }
.dt2-lab-stage > svg { display: block; width: 100%; max-width: var(--dt2-lab-fit, 100%); margin: auto; height: auto; user-select: none; -webkit-user-select: none; }
.dt2-lab[data-quiet] [data-detail] { display:none; }
.dt2-lab-current { font-size:16px; text-align:center; font-variant-numeric:tabular-nums; }
.dt2-lab-current b { color:var(--lab-blue); }
.dt2-lab-disclaimer { color:var(--lab-muted); font-size:13px; text-align:center; text-wrap:balance; }
.dt2-lab-stage text { paint-order: stroke; stroke: var(--lab-paper); stroke-width: 4px; }
.dt2-lab-stage text.dt2-lab-bare { stroke: none; }
/* 自己试时，覆盖在热区上的标注、箭头和辅助线不截走按下事件。圈问仍按几何位置找图形。 */
.dt2-lab-stage > svg[data-trial] :is(path, polyline, line, polygon, circle, text):not(.dt2-lab-drag) { pointer-events: none; }
/* 普通圈问时整张纸冻结。复述时只把器材和控制交还给学生，其余地方仍能下笔。 */
.dt2-wb-board[data-retell][data-pen] .dt2-lab :is(.dt2-lab-drag, button, input, select, option, label) { pointer-events: auto; }
.dt2-lab-drag { cursor: grab; touch-action: none; transition: stroke 150ms, fill 150ms; }
.dt2-lab-drag:active { cursor: grabbing; }
@media (hover: hover) and (pointer: fine) {
  .dt2-lab-drag:hover { fill: color-mix(in srgb, var(--dt2-accent) 6%, transparent); stroke: var(--dt2-tint-line); }
}
.dt2-lab .dt2-lab-drag:is(:focus-visible, :active) {
  fill: color-mix(in srgb, var(--dt2-accent) 8%, transparent); stroke: var(--dt2-accent);
  stroke-width: 1.6; stroke-dasharray: 3 4; outline: none;
}
.dt2-lab-tools {
  --pad: clamp(10px, 3cqw, 20px); background: var(--lab-paper); padding: 2px var(--pad) 12px;
  border-radius: 20px; box-shadow: var(--dt2-lift-2);
}
.dt2-lab-time { height: 24px; display: flex; align-items: center; }
.dt2-lab :is(.dt2-lab-controls, .dt2-lab-ruler, .dt2-lab-moments, .dt2-lab-switches) {
  display: flex; align-items: center; gap: 12px; min-width: 0; font: 14px/1.45 var(--dsw-font-family, system-ui, sans-serif);
  font-variant-numeric: tabular-nums;
}
.dt2-lab .dt2-lab-play {
  width: 40px; height: 40px; flex: none; border-radius: 50%; padding: 0;
  background: var(--dt2-tint); color: var(--dt2-accent-ink);
}
.dt2-lab .dt2-lab-play:enabled:hover { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); }
.dt2-lab .dt2-lab-switches { gap: 2px; flex: none; }
.dt2-lab .dt2-btn:is([aria-expanded=true], [aria-pressed=true]) { color: var(--dt2-accent-ink); background: var(--dt2-tint); }
.dt2-lab .dt2-lab-ruler { flex: 1; gap: 10px; min-height: 40px; }
.dt2-lab .dt2-lab-ruler[hidden] { display: none; }
.dt2-lab-settings { display: flex; gap: 10px; min-width: 0; align-items: center; flex: 1; }
.dt2-lab-pick { position: relative; display: inline-flex; align-items: center; min-height: 40px; gap: 3px; padding: 0 3px; border-radius: 9px; font-size: 13.5px; font-weight: 500; }
.dt2-lab-pick span { overflow-wrap: anywhere; }
.dt2-lab-pick svg { transform: rotate(90deg); color: var(--lab-blue); flex: none; }
.dt2-lab-pick select { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
.dt2-lab-pick:focus-within { outline: 2px solid var(--dt2-accent); outline-offset: 2px; }
.dt2-lab-pick:has(select):hover { background: var(--dt2-hover); }
.dt2-lab-ruler > b::after { display: block; content: attr(data-reserve); height: 0; visibility: hidden; overflow: hidden; }
.dt2-lab-ruler > b { flex: none; font-size: 13.5px; font-weight: 550; color: var(--lab-blue); white-space: nowrap; text-align: end; min-width: 4em; }
.dt2-lab-observation { display: flex; align-items: center; gap: 12px; margin: 0 0 8px; font: inherit; text-wrap: pretty; }
.dt2-lab-observation > span { min-width: 0; flex: 1; }
.dt2-lab-switches .dt2-lab-step { flex: none; color: var(--lab-blue); padding: 0 3px; gap: 1px; }
.dt2-lab-observation[data-guide] { margin: 3px 0 14px; font-size: 1.09em; line-height: 1.6; min-height: 2.5em; font-weight: 500; }
.dt2-lab input[type=range] {
  --track: linear-gradient(to right, var(--dt2-fill) 0 var(--dt2-lab-progress), var(--dt2-line) var(--dt2-lab-progress) 100%);
  min-width: 0; width: 100%; height: 34px; margin: 0; padding: 0; cursor: pointer; background: transparent;
  appearance: none; border: 0; border-radius: 7px; touch-action: pan-y; accent-color: var(--dt2-fill);
}
.dt2-lab input[type=range]::-webkit-slider-runnable-track { height: 4px; border-radius: 6px; background: var(--track); }
.dt2-lab input[type=range]::-moz-range-track { height: 4px; border-radius: 6px; background: var(--track); }
.dt2-lab input[type=range]::-webkit-slider-thumb {
  width: 16px; height: 16px; appearance: none; border-radius: 50%; margin-top: -6px; background: var(--dt2-fill);
  border: 2px solid var(--lab-paper); box-shadow: 0 0 0 0.5px var(--dt2-line), 0 1.5px 4px var(--dt2-press);
  transition: transform 180ms var(--dt2-out);
}
.dt2-lab input[type=range]::-moz-range-thumb { width: 12px; height: 12px; border-radius: 50%; background: var(--dt2-fill); border: 2px solid var(--lab-paper); }
.dt2-lab input[type=range]:active::-webkit-slider-thumb { transform: scale(1.22); }
.dt2-lab .dt2-lab-time input[type=range] { height: 24px; }
.dt2-lab-time input[type=range]::-webkit-slider-thumb { transform: scale(0.3); box-shadow: none; border: 0; }
.dt2-lab-time input[type=range]:is(:hover,:focus-visible,:active)::-webkit-slider-thumb { transform: scale(0.84); }
.dt2-lab .dt2-lab-drawer[hidden] { display: none; }
.dt2-lab-drawer { margin-top: 10px; padding-block: 10px 2px; border-top: 1px solid var(--dt2-line); }
.dt2-lab .dt2-lab-moments { flex-wrap: wrap; gap: 4px; }
.dt2-lab-moments > span { margin-right: auto; color: var(--lab-muted); }
.dt2-lab-notes { display: grid; gap: 8px; overflow-wrap: anywhere; }
.dt2-lab-notes > b { white-space: pre-wrap; color: var(--lab-blue); font-size: 1.1em; }
.dt2-lab-metrics { display: flex; flex-wrap: wrap; color: var(--lab-muted); gap: 6px 1.65em; }
.dt2-lab-number { white-space: nowrap; }
.dt2-lab-metrics b { color: var(--lab-ink); white-space: nowrap; }
@container dt2-lab (max-width: 635px) {
  .dt2-lab-switch > span { display: none; }
  .dt2-lab .dt2-lab-switch { width: 38px; height: 40px; padding: 0; }
}
@container dt2-lab (max-width: 499px) {
  .dt2-lab header div { display: grid; min-width: 0; text-wrap: balance; overflow-wrap: anywhere; }
  .dt2-lab header strong { margin-right: 0; }
  .dt2-lab-notes { margin-top: 6px; padding-top: 6px; gap: 6px; }
  .dt2-lab-notes .dt2-lab-metrics { gap: 3px 1em; }
  .dt2-lab-notes .dt2-lab-tex { row-gap: 4px; }
  .dt2-lab-notes .dt2-lab-tex > span { padding-block: 2px; }
  .dt2-lab[data-lesson] .dt2-lab-tools:has(.dt2-lab-drawer:not([hidden])) .dt2-lab-observation { display: none; }
  .dt2-lab .dt2-lab-controls { display: grid; grid-template-columns: 40px 1fr auto; gap: 3px 10px; }
  .dt2-lab-controls > .dt2-lab-settings { grid-column: 2 / 4; grid-row: 1; }
  .dt2-lab .dt2-lab-switches { grid-column: 1 / 4; justify-content: space-around; margin: 0; }
  .dt2-lab .dt2-lab-switch { width: auto; padding-inline: 7px; }
  .dt2-lab-switch > span { display: inline; }
  .dt2-lab .dt2-lab-ruler { gap: 7px; }
  .dt2-lab-settings { gap: 6px; }
  .dt2-lab-observation, .dt2-lab-observation[data-guide] { margin: 0 0 9px; font-size: 1em; gap: 8px; line-height: 1.55; }
  .dt2-lab-ruler > b { min-width: max-content; }
  .dt2-lab-ruler > input[type=range] { flex: 1 1 40px; min-width: 40px; }
  .dt2-lab-pick { max-width: 42%; }
}
@container dt2-lab (max-width: 380px) {
  .dt2-lab-controls .dt2-lab-settings { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 5px; }
  .dt2-lab-settings .dt2-lab-pick { max-width: none; min-height: 32px; }
  .dt2-lab .dt2-lab-ruler:not([hidden]) { display: contents; }
  .dt2-lab .dt2-lab-ruler > input[type=range] { grid-area: 2 / 1 / 3 / 3; height: 28px; }
  .dt2-lab .dt2-lab-ruler > b { grid-area: 1 / 2; }
}
@container dt2-lab (max-width: 310px) {
  .dt2-lab[data-prediction] header > div { max-width: calc(100% - 49px); }
  .dt2-lab .dt2-lab-switches { gap: 0; }
  .dt2-lab-switch > span, .dt2-lab header button > span { display: none; }
  .dt2-lab .dt2-lab-switch { width: 42px; }
}
@container dt2-lab (max-width: 359px) {
  .dt2-lab .dt2-lab-step { font-size: 12px; padding: 0 2px; }
}
/* 对比时两边共用时钟。把要比较的条件放在对应画面上方。 */
@container dt2-lab (max-width: 499px) {
  .dt2-lab[data-lesson] .dt2-lab-compare { min-height: 114px; }
  .dt2-lab[data-lesson] header div { line-height: 1.2; }
  .dt2-lab[data-lesson=try] .dt2-lab-observation:not([data-guide]) { font-size: 14.5px; margin-bottom: 4px; line-height: 1.42; }
  .dt2-lab[data-lesson=try] .dt2-lab-tools { padding-bottom: 6px; }
  .dt2-lab[data-lesson=try] .dt2-lab-stage { margin-block: 3px; }
}
.dt2-lab .dt2-lab-stage > .dt2-lab-saved-data { display:none; }
.dt2-lab-pair-key, .dt2-lab-stage[data-twin] { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; align-items:center; }
.dt2-lab-pair-key { font: 550 14px/1.45 var(--dsw-font-family,system-ui); text-align:center; margin-top:8px; text-wrap:balance; overflow-wrap:anywhere; }
.dt2-lab-pair-key:has(> .dt2-lab-case) { text-align:start; align-items:start; font-weight:400; gap:14px; }
.dt2-lab-pair-key > span:first-child { color:var(--lab-muted); }
.dt2-lab-pair-key > span:last-child { color:var(--lab-blue); }
.dt2-lab-pair-key[data-overlay] > span::before { display:inline-block; content:""; width:24px; vertical-align:middle; margin-right:8px; border-top:2px solid; }
.dt2-lab-pair-key[data-overlay] > span:first-child::before { border-top-style:dashed; }
.dt2-lab-traces { display:block; margin:0 auto; width:100%; max-width:560px; font: 14px var(--dsw-font-family,system-ui); font-variant-numeric:tabular-nums; user-select:none; }
.dt2-lab-tex { display:flex; flex-wrap:wrap; gap:10px 20px; font-size:1.12em; align-items:center; }
.dt2-lab-tex > span { max-width:100%; overflow:auto; padding:3px 0; }
.dt2-lab-notes small { color:var(--lab-muted); line-height:1.55; }
.dt2-lab-tools:has(.dt2-lab-traces) .dt2-lab-observation { display:none; }
.dt2-lab-switches .dt2-btn { white-space:nowrap; }
.dt2-lab-stage[data-twin] > svg { min-width:0; }
.dt2-lab-stage[data-stack] { grid-template-columns:minmax(0,1fr); }
.dt2-lab-stage[data-stack] > svg { max-width:min(100%,392px); }
.dt2-lab-stage[data-stack] > .dt2-lab-case { width:min(100%,420px); margin-inline:auto; overflow-wrap:anywhere; }
.dt2-lab-stage [data-dim] { opacity:.38; }
.dt2-lab-stage [data-pick]:focus-visible { outline:2px solid var(--lab-blue); outline-offset:3px; }
.dt2-lab-stage[data-stack] [data-detail] { display:none; }
.dt2-lab-case { display:flex; justify-content:space-between; align-items:baseline; flex-wrap:wrap; gap:1px 8px; font-size:14px; line-height:1.45; border-top:1px solid var(--lab-line); padding-top:6px; }
.dt2-lab-case b { font-weight:550; font-variant-numeric:tabular-nums; color:var(--lab-blue); }
.dt2-lab .dt2-lab-tools:has(.dt2-lab-traces) { padding-top:10px; }
.dt2-lab .dt2-lab-controls { flex-wrap:wrap; }
.dt2-lab .dt2-lab-switches { margin-left:auto; }
.dt2-lab .dt2-lab-settings { min-width:min(248px,100%); }
@container dt2-lab (max-width: 615px) {
  .dt2-lab .dt2-lab-switches { margin-left:0; justify-content:space-around; min-width:0; flex-wrap:wrap; }
  .dt2-lab .dt2-lab-settings { min-width:0; }
  .dt2-lab-pair-key { font-size:13px; }
  .dt2-lab .dt2-lab-switches .dt2-btn { padding-inline:6px; }
}
@media (prefers-reduced-motion: reduce) {
  .dt2-wb-group:has(.dt2-lab) .dt2-wb-title > span { animation: none; }
  /* 白板全局的 1ms 过渡也会让器材保留上一帧坐标，窄屏切换时整帧错位。 */
  .dt2-lab .dt2-lab-stage > svg, .dt2-lab .dt2-lab-stage > svg * { transition: none; }
  .dt2-lab input[type=range]::-webkit-slider-thumb { transition: none; }
  .dt2-lab .dt2-btn { transition: none; }
}
`
