/** 增强面板样式：只在本组件内注入，全部用 dt2-adv- 前缀，不影响原来的主页与其他界面。 */
export const ADVANCED_STYLES = `
.dt2-adv-panel { margin: 28px 0 10px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); overflow: hidden; color: var(--dt2-text); font-size: 13px; line-height: 1.65; text-align: left; }
.dt2-adv-head { display: flex; justify-content: space-between; align-items: center; gap: 16px; width: 100%; padding: 15px 20px; border: 0; background: linear-gradient(90deg, var(--dt2-tint), transparent); color: inherit; text-align: left; cursor: pointer; font: inherit; }
.dt2-adv-head:hover { background: var(--dt2-hover); }
.dt2-adv-head b { display: block; font-size: 15px; font-weight: 600; }
.dt2-adv-head small { display: block; color: var(--dt2-muted); font-size: 12px; line-height: 1.55; }
.dt2-adv-head-chev { flex: none; color: var(--dt2-muted); font-size: 12px; white-space: nowrap; }
.dt2-adv-body { padding: 0 18px 18px; display: grid; gap: 14px; }
.dt2-adv-section { display: grid; gap: 10px; padding: 14px 16px; border-radius: 16px; background: var(--dt2-bg); box-shadow: inset 0 0 0 1px var(--dt2-line); min-width: 0; }
.dt2-adv-section h3 { margin: 0; font-size: 14px; font-weight: 600; }
.dt2-adv-section h4 { margin: 6px 0 0; font-size: 13px; font-weight: 600; }
.dt2-adv-section p { margin: 0; }
.dt2-adv-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.dt2-adv-grow { flex: 1 1 220px; min-width: 0; }
.dt2-adv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 12px; border: 1px solid var(--dt2-line); border-radius: 10px; background: var(--dt2-raised); color: var(--dt2-text); font: inherit; line-height: 1.45; cursor: pointer; }
.dt2-adv-btn:hover:not(:disabled) { background: var(--dt2-hover); }
.dt2-adv-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.dt2-adv-btn-primary { background: var(--dt2-accent); border-color: var(--dt2-accent); color: #fff; font-weight: 600; }
.dt2-adv-btn-primary:hover:not(:disabled) { background: var(--dt2-accent); filter: brightness(1.06); }
.dt2-adv-btn-quiet { color: var(--dt2-muted); }
.dt2-adv-btn-small { padding: 3px 8px; font-size: 12px; border-radius: 8px; }
.dt2-adv-input, .dt2-adv-select, .dt2-adv-textarea { box-sizing: border-box; font: inherit; color: var(--dt2-text); background: var(--dt2-raised); border: 1px solid var(--dt2-line); border-radius: 10px; padding: 6px 9px; min-width: 0; }
.dt2-adv-textarea { width: 100%; min-height: 74px; resize: vertical; }
.dt2-adv-input:focus, .dt2-adv-select:focus, .dt2-adv-textarea:focus { outline: 2px solid var(--dt2-accent); outline-offset: 1px; }
.dt2-adv-note { padding: 10px 12px; border-radius: 12px; background: var(--dt2-tint); color: var(--dt2-accent-ink); }
.dt2-adv-warn { padding: 10px 12px; border-radius: 12px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); }
.dt2-adv-err { padding: 10px 12px; border-radius: 12px; background: var(--dt2-coral-tint); color: var(--dt2-coral-ink); }
.dt2-adv-muted { color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; background: var(--dt2-hover); color: var(--dt2-text); font-size: 12px; line-height: 1.6; }
.dt2-adv-steps { display: flex; flex-wrap: wrap; gap: 6px; }
.dt2-adv-step { padding: 3px 10px; border-radius: 999px; background: var(--dt2-hover); color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-step-on { background: var(--dt2-accent); color: #fff; font-weight: 600; }
.dt2-adv-step-done { background: var(--dt2-tint); color: var(--dt2-accent-ink); }
.dt2-adv-w { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 6px; font-size: 12px; font-weight: 700; line-height: 1; }
.dt2-adv-w-A { background: #fee2e2; color: #991b1b; }
.dt2-adv-w-B { background: #fef3c7; color: #92400e; }
.dt2-adv-w-C { background: #d1fae5; color: #065f46; }
.dt2-adv-w-D { background: #e2e8f0; color: #334155; }
.dt2-adv-materials { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.dt2-adv-material { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 10px; background: var(--dt2-raised); box-shadow: inset 0 0 0 1px var(--dt2-line); }
.dt2-adv-material b { font-weight: 600; overflow-wrap: anywhere; }
.dt2-adv-material small { display: block; color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-grid-detail { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 6px 12px; align-items: start; }
.dt2-adv-grid-detail > dt { color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-grid-detail > dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.dt2-adv-factors { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.dt2-adv-factor { padding: 7px 9px; border-radius: 10px; background: var(--dt2-raised); box-shadow: inset 0 0 0 1px var(--dt2-line); }
.dt2-adv-factor b { font-weight: 600; }
.dt2-adv-factor small { display: block; color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-table-wrap { overflow-x: auto; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--dt2-line); }
.dt2-adv-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dt2-adv-table th, .dt2-adv-table td { padding: 7px 8px; border-bottom: 1px solid var(--dt2-line); text-align: left; vertical-align: top; }
.dt2-adv-table th { color: var(--dt2-muted); font-weight: 600; white-space: nowrap; }
.dt2-adv-table tr:last-child td { border-bottom: 0; }
.dt2-adv-table tbody tr { cursor: pointer; }
.dt2-adv-table tbody tr:hover { background: var(--dt2-hover); }
.dt2-adv-table tbody tr[data-selected="true"] { background: var(--dt2-tint); }
.dt2-adv-map-wrap { display: grid; gap: 8px; min-width: 0; }
.dt2-adv-map-tools { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dt2-adv-map-shell { position: relative; height: 360px; overflow: auto; border-radius: 12px; background: var(--dt2-raised); box-shadow: inset 0 0 0 1px var(--dt2-line); cursor: grab; }
.dt2-adv-map-shell:active { cursor: grabbing; }
.dt2-adv-map-full { position: fixed; z-index: 1000; inset: 14px; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 8px; padding: 12px; border-radius: 16px; background: var(--dt2-bg); box-shadow: var(--dt2-lift-3); overflow: hidden; }
.dt2-adv-map-full .dt2-adv-map-shell { height: auto; min-height: 0; }
.dt2-adv-map-canvas { position: relative; transform-origin: 0 0; padding: 20px; box-sizing: border-box; width: max-content; min-width: 100%; }
.dt2-adv-map-svg { position: absolute; inset: 0; pointer-events: none; overflow: visible; z-index: 0; }
.dt2-adv-tree, .dt2-adv-tree ul { list-style: none; margin: 0; padding: 0; }
.dt2-adv-tree ul { margin-left: 20px; padding-left: 12px; border-left: 2px solid var(--dt2-line); }
.dt2-adv-tree li { position: relative; padding: 4px 0; }
.dt2-adv-tree ul > li::before { content: ''; position: absolute; left: -12px; top: 22px; width: 12px; border-top: 2px solid var(--dt2-line); }
.dt2-adv-tree-row { display: flex; align-items: center; gap: 4px; position: relative; z-index: 1; }
.dt2-adv-collapse-btn { flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: var(--dt2-hover); color: var(--dt2-muted); font: inherit; font-size: 11px; line-height: 1; cursor: pointer; }
.dt2-adv-collapse-btn:hover { color: var(--dt2-text); }
.dt2-adv-collapse-gap { flex: none; width: 22px; }
.dt2-adv-node { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 5px 6px; max-width: 330px; padding: 6px 9px; border: 1px solid var(--dt2-line); border-radius: 10px; background: var(--dt2-raised); color: var(--dt2-text); font: inherit; text-align: left; cursor: pointer; }
.dt2-adv-node:hover { border-color: var(--dt2-accent); }
.dt2-adv-node[data-selected="true"] { box-shadow: 0 0 0 2px var(--dt2-accent); }
.dt2-adv-node[data-dim="true"] { opacity: 0.32; }
.dt2-adv-node-title { font-weight: 600; overflow-wrap: anywhere; }
.dt2-adv-node small { color: var(--dt2-muted); font-size: 11px; }
.dt2-adv-route { display: grid; gap: 10px; }
.dt2-adv-route-module { display: grid; gap: 6px; padding: 10px 12px; border-radius: 12px; background: var(--dt2-raised); box-shadow: inset 0 0 0 1px var(--dt2-line); }
.dt2-adv-route-module > b { font-size: 13px; }
.dt2-adv-route-lesson { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 4px 0; border-top: 1px dashed var(--dt2-line); font-size: 12px; }
.dt2-adv-route-lesson:first-of-type { border-top: 0; }
.dt2-adv-route-lesson > span:first-of-type { font-weight: 600; }
.dt2-adv-kv { color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.dt2-adv-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
@media (max-width: 640px) {
  .dt2-adv-body { padding: 0 10px 14px; }
  .dt2-adv-head { padding: 12px 14px; }
  .dt2-adv-grid-detail { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .dt2-adv-grid-detail > dd { margin-bottom: 6px; }
  .dt2-adv-map-shell { height: 300px; }
}
.dt2-adv-confirm { position: fixed; z-index: 1200; left: 50%; bottom: 18px; transform: translateX(-50%); width: min(760px, calc(100vw - 32px)); max-height: 70vh; overflow: auto; background: var(--dt2-raised); border: 1px solid var(--dt2-line); box-shadow: var(--dt2-lift-3); }
.dt2-adv-next { border: 1.5px solid #86efac; background: color-mix(in srgb, #86efac 24%, var(--dt2-raised)); }
.dt2-adv-next h3 { font-size: 15px; }
.dt2-adv-next .dt2-adv-btn-primary { background: #bbf7d0; border-color: #86efac; color: #14532d; }
.dt2-adv-toc { display: grid; gap: 6px; }
.dt2-adv-toc-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 10px 14px; border: 1px solid var(--dt2-line); border-radius: 12px; background: var(--dt2-raised); color: var(--dt2-text); font: inherit; text-align: left; cursor: pointer; }
.dt2-adv-toc-btn:hover { background: var(--dt2-hover); }
.dt2-adv-toc-btn b { display: block; font-size: 14px; font-weight: 600; }
.dt2-adv-toc-btn small { display: block; color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-toc-next { border-color: #86efac; background: color-mix(in srgb, #86efac 24%, var(--dt2-raised)); }
.dt2-adv-busy { padding: 10px 12px; border-radius: 12px; background: var(--dt2-hover); color: var(--dt2-text); }
.dt2-adv-progress { height: 6px; margin-top: 8px; overflow: hidden; border-radius: 99px; background: var(--dt2-press); }
.dt2-adv-progress > i { display: block; width: 35%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #86efac, var(--dt2-accent)); animation: dt2-adv-slide 1.4s linear infinite; }
@keyframes dt2-adv-slide { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
.dt2-adv-prog-dot { flex: none; display: inline-block; width: 8px; height: 8px; border-radius: 50%; box-sizing: border-box; box-shadow: inset 0 0 0 1.5px var(--dt2-faint); background: transparent; }
.dt2-adv-prog-dot[data-progress="learning"] { background: #f59e0b; box-shadow: none; }
.dt2-adv-prog-dot[data-progress="done"] { background: #22c55e; box-shadow: none; }
.dt2-adv-prog-dot[data-progress="review"] { background: #3b82f6; box-shadow: none; }
.dt2-adv-chapter-sort { display: grid; gap: 6px; padding: 8px 10px; border: 1px solid var(--dt2-line); border-radius: 10px; background: var(--dt2-bg); }
.dt2-adv-chapter-list { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
.dt2-adv-chapter-item { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 8px; background: var(--dt2-raised); }
.dt2-adv-chapter-title { flex: 1; min-width: 0; font-size: 13px; overflow-wrap: anywhere; }
.dt2-adv-chapter-item .dt2-adv-btn { padding: 2px 8px; }
.dt2-adv-chapter-item .dt2-adv-btn[data-blocked="true"] { opacity: 0.45; }
.dt2-adv-chapter-item .dt2-adv-btn:disabled { opacity: 0.3; }
.dt2-adv-prereq { font-size: 13px; }
.dt2-adv-prereq summary { cursor: pointer; }
.dt2-adv-prereq-list { margin: 6px 0; padding-left: 18px; }
.dt2-adv-compare { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(320px, .9fr); gap: 12px; align-items: start; min-width: 0; }
.dt2-adv-exam-map { display: grid; gap: 8px; max-height: 720px; overflow: auto; padding-right: 2px; }
.dt2-adv-exam-node { display: grid; gap: 6px; padding: 10px; border: 1px solid var(--dt2-line); border-radius: 12px; background: var(--dt2-raised); min-width: 0; }
.dt2-adv-exam-node[data-linked="true"] { border-color: var(--dt2-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dt2-accent) 25%, transparent); }
.dt2-adv-exam-title { display: grid; gap: 2px; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.dt2-adv-exam-title small { color: var(--dt2-muted); font-size: 12px; }
.dt2-adv-exam-links { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; font-size: 12px; }
.dt2-adv-exam-link { padding: 2px 7px; border: 1px solid var(--dt2-line); border-radius: 999px; background: var(--dt2-bg); color: var(--dt2-text); font: inherit; cursor: pointer; }
.dt2-adv-exam-link-on { border-color: var(--dt2-accent); background: var(--dt2-tint); }
.dt2-adv-exam-questions { display: grid; gap: 6px; margin: 0; padding: 8px 0 0; list-style: none; border-top: 1px solid var(--dt2-line); font-size: 12px; }
.dt2-adv-exam-questions li { display: grid; gap: 3px; }
.dt2-adv-exam-questions span { white-space: pre-wrap; color: var(--dt2-muted); }
@media (max-width: 1000px) { .dt2-adv-compare { grid-template-columns: minmax(0, 1fr); } }
`
