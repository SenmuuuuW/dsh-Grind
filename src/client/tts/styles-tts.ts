/**
 * 「模型」与「语音」设置弹窗及自定义 SelectMenu / Collapsible 的样式体系。
 * 遵循 uiux-design：中性灰阶层次、无过冲减速动效、双层同心托盘、极简底线 Tab、无左侧彩条、零原生 select 丑陋外观。
 */
export const TTS_STYLES = `
.dt2-set-dialog { box-sizing: border-box; width: min(580px, calc(100vw - 32px)); max-height: calc(100dvh - 40px); margin: auto; padding: 0; overflow: visible; border: 0.5px solid var(--dt2-line); border-radius: 18px; background: var(--dt2-bg); color: var(--dt2-text); box-shadow: var(--dt2-lift-3); }
.dt2-set-dialog::backdrop { background: rgb(0 0 0 / 0.45); }
.dt2-set-scroll { max-height: calc(100dvh - 42px); overflow-y: auto; overscroll-behavior: contain; border-radius: 18px; }
.dt2-set-body { display: flex; flex-direction: column; gap: 16px; padding: 20px 22px 22px; }
.dt2-set-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-right: -4px; }
.dt2-set-head h2 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; }
.dt2-set-note { margin: 0; color: var(--dt2-muted); font-size: 12.5px; line-height: 1.55; }

/* 同心双层托盘卡（用于顶部当前选择 / GPT-SoVITS 状态条） */
.dt2-tray { padding: 4px; border-radius: 15px; background: var(--dt2-hover); }
.dt2-tray-in { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border-radius: 11px; background: var(--dt2-raised); box-shadow: 0 0 0 0.5px var(--dt2-line), 0 1px 2px rgb(0 0 0 / 0.05); }
.dt2-tray-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }
.dt2-tray-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 0; }
.dt2-tray-meta > b { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; line-height: 1.35; }
.dt2-tray-meta > small { color: var(--dt2-muted); font-size: 12px; line-height: 1.45; }

/* 极简底线 Tab（替代厚重灰底胶囊条） */
.dt2-tabs { display: flex; align-items: center; gap: 20px; border-bottom: 0.5px solid var(--dt2-line); }
.dt2-tab { position: relative; padding: 8px 2px 10px; border: 0; background: none; color: var(--dt2-muted); font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer; transition: color 140ms cubic-bezier(0.22, 1, 0.36, 1); white-space: nowrap; }
.dt2-tab:hover { color: var(--dt2-text); }
.dt2-tab[aria-selected="true"] { color: var(--dt2-text); font-weight: 600; }
.dt2-tab[aria-selected="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: -0.5px; height: 2px; border-radius: 2px; background: var(--dt2-accent); }

/* 桌面端设置左右键值行 */
.dt2-set-group { display: flex; flex-direction: column; border-top: 0.5px solid var(--dt2-line); }
.dt2-set-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(170px, 230px); align-items: center; gap: 8px 16px; padding: 10px 0; border-bottom: 0.5px solid var(--dt2-line-soft); }
.dt2-set-row:last-child { border-bottom: 0; }
.dt2-set-row-label { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dt2-set-row-label > span { font-size: 13.5px; font-weight: 500; color: var(--dt2-text); line-height: 1.4; }
.dt2-set-row-label > small { font-size: 12px; color: var(--dt2-muted); line-height: 1.45; }
@media (max-width: 480px) { .dt2-set-row { grid-template-columns: 1fr; } }

.dt2-set-sec { display: flex; flex-direction: column; gap: 10px; padding-top: 14px; border-top: 0.5px solid var(--dt2-line); }
.dt2-set-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.dt2-set-sec-head h3 { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--dt2-text); }
.dt2-set-pick { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }

/* 自定义 SelectMenu（零原生 select，无回弹，选中态用圆角底+对勾） */
.dt2-sel { position: relative; min-width: 0; width: 100%; }
.dt2-sel-btn { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 34px; padding: 0 10px 0 12px; border: 0.5px solid var(--dt2-line); border-radius: 10px; background: var(--dt2-raised); color: var(--dt2-text); font: inherit; font-size: 13.5px; line-height: 1.3; text-align: left; cursor: pointer; transition: border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease; }
.dt2-sel[data-compact] .dt2-sel-btn { min-height: 32px; font-size: 13px; border-radius: 9px; }
.dt2-sel-btn:hover:not(:disabled) { border-color: color-mix(in srgb, var(--dt2-text) 24%, transparent); background: var(--dt2-hover); }
.dt2-sel[data-open] .dt2-sel-btn { border-color: var(--dt2-accent); box-shadow: 0 0 0 2px var(--dt2-tint-line); }
.dt2-sel-btn:disabled { opacity: 0.5; cursor: default; }
.dt2-sel-val { min-width: 0; flex: 1 1 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt2-sel-val[data-empty] { color: var(--dt2-faint); }
.dt2-sel-arrow { flex: none; display: grid; place-items: center; color: var(--dt2-muted); transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.dt2-sel[data-open] .dt2-sel-arrow { transform: rotate(180deg); color: var(--dt2-text); }

.dt2-sel-pop { position: absolute; z-index: 40; left: 0; right: 0; top: calc(100% + 5px); min-width: 180px; border: 0.5px solid var(--dt2-line); border-radius: 12px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-3); overflow: hidden; animation: dt2-sel-in 130ms cubic-bezier(0.22, 1, 0.36, 1); }
.dt2-sel[data-up] .dt2-sel-pop { top: auto; bottom: calc(100% + 5px); }
@keyframes dt2-sel-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
.dt2-sel-search { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border-bottom: 0.5px solid var(--dt2-line); color: var(--dt2-muted); }
.dt2-sel-search input { flex: 1; min-width: 0; border: 0; background: none; color: var(--dt2-text); font: inherit; font-size: 13px; outline: none; }
.dt2-sel-scroll { max-height: 248px; overflow-y: auto; overscroll-behavior: contain; padding: 4px; }
.dt2-sel-grp + .dt2-sel-grp { margin-top: 4px; padding-top: 4px; border-top: 0.5px solid var(--dt2-line-soft); }
.dt2-sel-grp-label { padding: 4px 8px 3px; font-size: 11px; font-weight: 600; color: var(--dt2-faint); letter-spacing: 0.02em; }
.dt2-sel-opt { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 32px; padding: 5px 8px; border: 0; border-radius: 8px; background: none; color: var(--dt2-text); font: inherit; font-size: 13px; text-align: left; cursor: pointer; transition: background-color 100ms ease; }
.dt2-sel-opt:hover:not(:disabled), .dt2-sel-opt[data-focused]:not(:disabled) { background: var(--dt2-hover); }
.dt2-sel-opt[aria-selected="true"] { background: var(--dt2-tint); color: var(--dt2-text); }
.dt2-sel-opt[aria-selected="true"] .dt2-sel-opt-text b { font-weight: 600; }
.dt2-sel-opt:disabled { opacity: 0.42; cursor: default; }
.dt2-sel-opt-text { display: flex; flex-direction: column; min-width: 0; flex: 1 1 0; }
.dt2-sel-opt-text b { font-weight: 500; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt2-sel-opt-text small { font-size: 11.5px; color: var(--dt2-muted); line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt2-sel-check { flex: none; color: var(--dt2-accent); display: grid; place-items: center; }

/* 平滑折叠面板（零跳动，替代原生 details） */
.dt2-col { display: flex; flex-direction: column; }
.dt2-col-head { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; padding: 4px 2px; border: 0; background: none; color: var(--dt2-muted); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; transition: color 120ms ease; }
.dt2-col-head:hover { color: var(--dt2-text); }
.dt2-col-chevron { display: grid; place-items: center; transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1); }
.dt2-col[data-open] .dt2-col-chevron { transform: rotate(90deg); }
.dt2-col-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 220ms cubic-bezier(0.22, 1, 0.36, 1); }
.dt2-col[data-open] .dt2-col-body { grid-template-rows: 1fr; }
.dt2-col-inner { min-height: 0; overflow: hidden; }
.dt2-col[data-open] .dt2-col-inner { overflow: visible; padding-top: 10px; }

/* 状态指示、进度条、列表与拖拽上传区 */
.dt2-tts-status { display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 99px; font-size: 11.5px; font-weight: 500; background: var(--dt2-hover); color: var(--dt2-muted); white-space: nowrap; }
.dt2-tts-status::before { content: ''; width: 6px; height: 6px; border-radius: 50%; corner-shape: round; background: currentColor; }
.dt2-tts-status[data-phase="running"] { background: var(--dt2-green-tint); color: var(--dt2-green-ink); }
.dt2-tts-status[data-phase="starting"] { background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); }
.dt2-tts-status[data-phase="error"] { background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); }

.dt2-tts-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dt2-tts-bar { width: 100%; height: 3px; overflow: hidden; border-radius: 99px; background: var(--dt2-hover); }
.dt2-tts-bar > i { display: block; height: 100%; border-radius: 99px; background: var(--dt2-accent); transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1); }

.dt2-tts-list { display: flex; flex-direction: column; gap: 2px; margin: 0 -6px; padding: 0; list-style: none; }
.dt2-tts-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 38px; padding: 6px 6px 6px 10px; border-radius: 10px; transition: background-color 110ms ease; }
.dt2-tts-item:hover { background: var(--dt2-hover); }
.dt2-tts-item[data-active="true"] { background: var(--dt2-tint); }
.dt2-tts-item-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1 1 0; }
.dt2-tts-item-info b { font-size: 13.5px; font-weight: 500; line-height: 1.4; overflow-wrap: anywhere; }
.dt2-tts-item[data-active="true"] .dt2-tts-item-info b { font-weight: 600; }
.dt2-tts-item-info small { color: var(--dt2-muted); font-size: 12px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dt2-tts-badge { display: inline-block; margin-left: 6px; padding: 1px 6px; border-radius: 6px; background: var(--dt2-hover); color: var(--dt2-muted); font-size: 11px; font-weight: 500; }
.dt2-tts-badge-wrap { display: inline-flex; align-items: center; gap: 4px; flex: none; }
.dt2-tts-badge-wrap .dt2-tts-badge { margin-left: 0; }
.dt2-tts-help { display: inline-grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; corner-shape: round; background: transparent; color: var(--dt2-muted); cursor: pointer; transition: background-color 120ms ease, color 120ms ease; }
.dt2-tts-help:hover { background: var(--dt2-hover); color: var(--dt2-text); }
.dt2-tts-help[aria-expanded="true"] { background: var(--dt2-tint); color: var(--dt2-accent); }
.dt2-tts-guide { box-sizing: border-box; width: min(440px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); margin: auto; padding: 0; overflow: auto; border: 0.5px solid var(--dt2-line); border-radius: 16px; outline: none; background: var(--dt2-raised); color: var(--dt2-text); box-shadow: var(--dt2-lift-3); }
.dt2-tts-guide::backdrop { background: rgb(0 0 0 / 0.45); backdrop-filter: blur(4px); }
.dt2-tts-guide-in { display: flex; flex-direction: column; gap: 10px; padding: 16px 18px 18px; }
.dt2-tts-guide-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-right: -4px; }
.dt2-tts-guide-head b { font-size: 14px; font-weight: 600; line-height: 1.35; }
.dt2-tts-guide-list { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
.dt2-tts-guide-item { display: flex; flex-direction: column; gap: 4px; padding: 9px 11px; border-radius: 10px; background: var(--dt2-hover); }
.dt2-tts-guide-item[data-active] { background: var(--dt2-tint); box-shadow: inset 0 0 0 0.5px var(--dt2-tint-line); }
.dt2-tts-guide-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dt2-tts-guide-ver { display: inline-flex; align-items: center; gap: 6px; }
.dt2-tts-guide-ver b { font-size: 13px; font-weight: 600; line-height: 1.3; }
.dt2-tts-guide-cur { padding: 0 6px; border-radius: 5px; background: var(--dt2-tint-2); color: var(--dt2-accent-ink); font-size: 11px; font-weight: 600; line-height: 1.5; }
.dt2-tts-guide-metrics { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.dt2-tts-guide-pill { padding: 1px 7px; border-radius: 6px; background: var(--dt2-raised); color: var(--dt2-muted); font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dt2-tts-guide-pill[data-tier="fast"] { background: var(--dt2-green-tint); color: var(--dt2-green-ink); }
.dt2-tts-guide-pill[data-tier="slow"] { background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); }
.dt2-tts-guide-item small { color: var(--dt2-muted); font-size: 12px; line-height: 1.5; }
.dt2-tts-guide-foot { margin: 2px 0 0; color: var(--dt2-muted); font-size: 12px; line-height: 1.5; }
.dt2-tts-find-ver { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; }
@media (max-width: 480px) { .dt2-tts-find-ver { grid-template-columns: 1fr; gap: 6px; } }

.dt2-tts-form { display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: var(--dt2-hover); }
.dt2-tts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; }
@media (max-width: 480px) { .dt2-tts-grid { grid-template-columns: 1fr; } }
.dt2-tts-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.dt2-tts-field > span { color: var(--dt2-muted); font-size: 12px; font-weight: 500; }
.dt2-tts-field > small { color: var(--dt2-muted); font-size: 11.5px; line-height: 1.5; }
.dt2-tts-num { text-align: right; font-variant-numeric: tabular-nums; }

.dt2-dropzone { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border: 1px dashed var(--dt2-line); border-radius: 10px; background: var(--dt2-raised); transition: border-color 120ms ease, background-color 120ms ease; }
.dt2-dropzone:hover { border-color: var(--dt2-accent); }
.dt2-dropzone > span { font-size: 12.5px; color: var(--dt2-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1; }

.dt2-tts-logs { max-height: 156px; margin: 0; padding: 10px 12px; overflow: auto; border-radius: 10px; background: var(--dt2-raised); border: 0.5px solid var(--dt2-line); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-all; color: var(--dt2-muted); }
.dt2-tts-notice { margin: 0; padding: 9px 12px; border-radius: 10px; background: var(--dt2-tint); color: var(--dt2-accent-ink); font-size: 12.5px; line-height: 1.5; }
.dt2-tts-lack { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.dt2-tts-specs { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 16px; margin: 0; font-size: 13px; line-height: 1.6; }
.dt2-tts-specs dt { color: var(--dt2-muted); }
.dt2-tts-specs dd { margin: 0; }
.dt2-tts-warn { margin: 0; padding: 12px 14px; border-radius: 12px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 13px; line-height: 1.6; }
.dt2-tts-err { margin: 0; padding: 9px 12px; border-radius: 10px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); font-size: 12.5px; line-height: 1.5; }
.dt2-tts-err-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
.dt2-tts-err-row > span { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
.dt2-tts-danger { background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); }
.dt2-tts-danger:hover:not(:disabled) { filter: brightness(0.95); }
.dt2-tts-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--dt2-muted); cursor: pointer; }

.dt2-tts-vrow { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto; gap: 6px; align-items: center; }
@media (max-width: 480px) { .dt2-tts-vrow { grid-template-columns: 1fr 1fr; } }

.dt2-tts-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.dt2-tts-chips > .dt2-chip { min-height: 30px; padding: 4px 11px; background: var(--dt2-raised); font-size: 13px; }
.dt2-tts-chips > .dt2-chip[aria-pressed="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); }
.dt2-tts-links { display: flex; flex-wrap: wrap; gap: 4px 14px; }
.dt2-tts-links a { color: var(--dt2-accent); text-decoration: none; }
.dt2-tts-links a:hover { text-decoration: underline; }
.dt2-tts-code { min-height: 84px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.6; }

.dt2-tts-crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 12px; color: var(--dt2-muted); }
.dt2-tts-crumbs button { padding: 2px 6px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; cursor: pointer; }
.dt2-tts-crumbs button:hover { background: var(--dt2-hover); color: var(--dt2-text); }
.dt2-tts-tree { max-height: 220px; overflow: auto; }

/* GPT-SoVITS 冷启动 / 加载模型时的全屏阻塞遮罩（原生 modal dialog 置顶，彻底阻断底层点击与快捷键） */
.dt2-tts-blocking { box-sizing: border-box; width: min(416px, calc(100vw - 40px)); margin: auto; padding: 0; border: 0.5px solid var(--dt2-line); border-radius: 16px; outline: none; background: var(--dt2-raised); color: var(--dt2-text); box-shadow: var(--dt2-lift-3); overflow: hidden; }
.dt2-tts-blocking::backdrop { background: rgb(0 0 0 / 0.5); backdrop-filter: blur(6px); }
.dt2-tts-blocking-in { display: flex; align-items: center; gap: 14px; padding: 18px 16px 18px 20px; }
.dt2-tts-blocking-close { flex: none; align-self: flex-start; margin: -4px -2px 0 0; }
.dt2-tts-blocking-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1 1 0; }
.dt2-tts-blocking-copy > b { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 600; line-height: 1.4; }
.dt2-tts-blocking-copy > small { color: var(--dt2-muted); font-size: 12px; line-height: 1.5; }
.dt2-tts-elapsed { flex: none; color: var(--dt2-faint); font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }
.dt2-tts-wave { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 3px; width: 38px; height: 38px; border-radius: 11px; background: var(--dt2-tint); }
.dt2-tts-wave > i { width: 3px; height: 14px; border-radius: 99px; corner-shape: round; background: var(--dt2-accent); animation: dt2-tts-eq 1.1s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
.dt2-tts-wave > i:nth-child(2) { height: 20px; animation-delay: 0.15s; }
.dt2-tts-wave > i:nth-child(3) { height: 16px; animation-delay: 0.3s; }
.dt2-tts-wave > i:nth-child(4) { height: 12px; animation-delay: 0.45s; }
@keyframes dt2-tts-eq { 0%, 100% { transform: scaleY(0.45); opacity: 0.55; } 50% { transform: scaleY(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dt2-tts-wave > i { animation: none; opacity: 0.85; } }

/* 语音合成中的中央按钮律动与状态标签（零方圆畸变，无过冲减速） */
.dt2-wb-synth { background: var(--dt2-tint-2); color: var(--dt2-accent); animation: dt2-wb-pulse 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
.dt2-wb-synth:hover:not(:disabled) { background: var(--dt2-tint-line); }
.dt2-wb-synth-wave { display: inline-flex; align-items: center; justify-content: center; gap: 3px; height: 18px; }
.dt2-wb-synth-wave > i { width: 3px; height: 11px; border-radius: 99px; corner-shape: round; background: currentColor; animation: dt2-tts-eq 1s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
.dt2-wb-synth-wave > i:nth-child(2) { height: 18px; animation-delay: 0.16s; }
.dt2-wb-synth-wave > i:nth-child(3) { height: 11px; animation-delay: 0.32s; }
.dt2-wb-synth-tag { display: inline-flex; align-items: center; margin-left: 6px; padding: 2px 8px; border-radius: 99px; background: var(--dt2-tint); color: var(--dt2-accent-ink); font-size: 11.5px; font-weight: 500; white-space: nowrap; }
@keyframes dt2-wb-pulse { 0%, 100% { box-shadow: 0 0 0 0 var(--dt2-tint-line); } 50% { box-shadow: 0 0 0 6px transparent; } }
@media (prefers-reduced-motion: reduce) { .dt2-wb-synth, .dt2-wb-synth-wave > i { animation: none; } }
`
