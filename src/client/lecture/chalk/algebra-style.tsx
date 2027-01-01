export const style=`
.ga-board{
  --g-ink:var(--chalk-ink,#1a2c58);--g-sub:var(--chalk-sub,#536481);
  --g-blue:var(--chalk-blue,#3659d7);--g-mint:var(--chalk-green,#117969);
  --g-warn:var(--chalk-hot,#be4927);--g-line:var(--chalk-line,#d6dde9);
  --g-base:var(--chalk-paper,#fffdf7);
  --g-tint:color-mix(in srgb,var(--g-blue) 9%,transparent);
  --g-cool:color-mix(in srgb,var(--g-mint) 10%,transparent);
  --g-glow:color-mix(in srgb,var(--g-warn) 12%,transparent);
  --g-pass:color-mix(in srgb,var(--g-mint) 77%,var(--g-ink));
  color:var(--g-ink);font-size:15px;line-height:1.38;text-align:center;
  display:grid;grid-template-columns:minmax(0,1fr);gap:13px;max-width:100%;min-width:0;
}
.ga-board *{box-sizing:border-box}
.ga-board button,.ga-board input,.ga-board select{
  font:inherit;line-height:1.25;margin:0;font-variant-numeric:tabular-nums;
  border:1px solid var(--g-line);border-radius:7px;background:var(--g-base);color:inherit;
  min-width:0;max-width:100%;padding:6px 8px;text-transform:none
}
.ga-board button,.ga-board select{cursor:pointer}
.ga-board button:focus-visible,.ga-board select:focus-visible,.ga-board input:focus-visible{
  outline:2px solid var(--g-blue);outline-offset:2px
}
.ga-board button:disabled{cursor:default;opacity:.55}
.ga-board .ga-soft{color:var(--g-sub);font-size:13px;font-weight:470}
.ga-board .ga-good{color:var(--g-pass);font-size:13px;font-weight:560}
.ga-board .ga-issue{color:var(--g-warn)}
.ga-board [role=alert]{font-size:14px}
.ga-board .ga-key{font-size:16px;min-width:25px;padding:2px 6px;border-radius:100%;border:1.5px solid var(--g-blue)}
.ga-board .ga-tex{display:inline-block;font-size:1em;white-space:nowrap;line-height:1.25}
.ga-board .ga-tex .katex{font-size:1em;color:inherit}
.ga-board .ga-tex math{font-size:1em;color:inherit}
.ga-board .ga-tex annotation{display:none}
.ga-board .ga-row-name{font:italic 560 16px Georgia,serif;color:inherit;white-space:nowrap}
.ga-board .ga-row-name sub{font:500 12px -apple-system,sans-serif}
.ga-board .ga-heading,.ga-board .ga-run,.ga-board .ga-maths,.ga-board .ga-finish,
.ga-board .ga-options,.ga-board .ga-entry,.ga-board .ga-fit,.ga-board .ga-eq-stack>div {
  display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:5px 13px;min-width:0
}
.ga-board .ga-heading{margin:3px auto 0;gap:5px 16px;font-weight:600;max-width:100%}
.ga-board .ga-run,.ga-board .ga-fit,.ga-board .ga-overflow,.ga-board .ga-eq-stack>div{
  max-width:100%;overflow:auto hidden;scrollbar-width:thin;padding-block:3px
}
.ga-board .ga-run,.ga-board .ga-fit,.ga-board .ga-eq-stack>div{
  justify-content:safe center;font-weight:400;font-size:18px;flex-wrap:nowrap
}
.ga-board .ga-op{color:var(--g-blue);font-size:22px;padding-inline:5px}
.ga-board .ga-table{
  --g-width:56px;--g-height:41px;--g-inset:5px;
  border-collapse:separate;border-spacing:0;margin:auto;max-width:none;width:max-content;
  font-variant-numeric:tabular-nums;font-size:18px;color:var(--g-ink)
}
.ga-board .ga-table :is(thead,tbody,tfoot,tr,th,td){background:transparent;border:none;padding:0;text-align:center}
.ga-board .ga-table th{font-weight:500;color:var(--g-sub);font-size:13px}
.ga-board .ga-table thead th{padding:1px 5px 6px}
.ga-board .ga-table thead .ga-tex{font-size:17px}
.ga-board .ga-table th[scope=row]{padding-inline-end:12px;text-align:right}
.ga-board .ga-table th[scope=row]>span:first-child:not(:only-child){margin-right:8px;font-size:12px}
.ga-board .ga-table .ga-grip{
  padding:2px 3px;display:inline-flex;min-height:33px;align-items:center;gap:4px;
  color:inherit;border:none;background:none;touch-action:none;user-select:none;cursor:grab
}
.ga-board .ga-grip:active{cursor:grabbing}
.ga-board .ga-grip svg{opacity:.7}
.ga-board .ga-table .ga-eq{padding:3px 24px 3px 6px;white-space:nowrap;text-align:left}
.ga-board .ga-table .ga-n{
  position:relative;min-width:var(--g-width);height:var(--g-height);vertical-align:middle;padding:4px 5px
}
.ga-board .ga-table .ga-divider{border-left:1.4px solid var(--g-sub)}
.ga-board .ga-table .ga-left{border-left:2px solid var(--g-ink);padding-left:9px}
.ga-board .ga-table .ga-right{border-right:2px solid var(--g-ink);padding-right:9px}
.ga-board .ga-table tr:first-child :is(.ga-left,.ga-right)::before,
.ga-board .ga-table tr:last-child :is(.ga-left,.ga-right)::after{
  content:"";position:absolute;background:var(--g-ink);height:2px;width:8px;pointer-events:none
}
.ga-board .ga-left::before,.ga-board .ga-left::after{left:0}
.ga-board .ga-right::before,.ga-board .ga-right::after{right:0}
.ga-board :is(.ga-left,.ga-right)::before{top:0}
.ga-board :is(.ga-left,.ga-right)::after{bottom:0}
.ga-board .ga-table :is(.ga-source,.ga-active) .ga-row-name{color:var(--g-blue)}
.ga-board .ga-table .ga-target .ga-row-name{color:var(--g-pass)}
.ga-board .ga-table .ga-target :is(.ga-n,.ga-eq){background:var(--g-cool)}
.ga-board .ga-table .ga-negative :is(.ga-n,.ga-eq){background:var(--g-glow);color:var(--g-warn)}
.ga-board .ga-table .ga-over :is(.ga-n,.ga-eq){background:var(--g-tint)}
.ga-board .ga-table .ga-n button{
  font-size:inherit;min-width:30px;min-height:30px;padding:2px 5px;max-width:none;
  line-height:1.2;position:relative;border:1.7px solid transparent;background:none;white-space:nowrap;
  display:inline-flex;justify-content:center;align-items:center;font-weight:450
}
.ga-board .ga-table .ga-n .ga-pivot{border-color:var(--g-blue);border-radius:50%;color:var(--g-blue);font-weight:620}
.ga-board .ga-table .ga-n .ga-answer{border-color:var(--g-pass);color:var(--g-pass);font-weight:650}
.ga-board .ga-table .ga-n .ga-fail{border-color:var(--g-warn);color:var(--g-warn)}
.ga-board .ga-table .ga-n .ga-rhs{color:var(--g-pass);font-weight:610}
.ga-board .ga-table .ga-n .ga-question{border-color:var(--g-blue);border-style:dashed}
.ga-board .ga-table .ga-n .ga-selection:after,.ga-board .ga-table .ga-n .ga-rhs:after{
  content:"";position:absolute;bottom:-1px;width:72%;height:2px;left:14%;background:currentColor
}
.ga-board .ga-table .ga-n .ga-selection:after{bottom:-4px;background:var(--g-blue)}
.ga-board .ga-table thead .ga-free{color:var(--g-pass);text-decoration:underline;text-underline-offset:5px}
.ga-board .ga-table tfoot :is(td,th){color:var(--g-sub);border-top:8px solid transparent;padding:4px 6px;font-size:15px}
.ga-board .ga-table tfoot th{padding-inline:0 13px}
.ga-board .ga-table tfoot .ga-divider{border-left:none}
.ga-board .ga-eq-stack{display:grid;gap:4px;margin-inline:auto;max-width:100%;min-width:0;grid-template-columns:minmax(0,1fr)}
.ga-board .ga-eq-stack>div{font-size:18px}
.ga-board .ga-eq-stack>div>span:first-child:not(.ga-row-name){color:var(--g-sub);font-size:13px}
.ga-board .ga-eq-stack .ga-before{color:var(--g-sub);font-size:16px}
.ga-board .ga-maths{gap:4px 18px}
.ga-board .ga-fit{font-size:18px;gap:7px}
.ga-board .ga-fit>span:first-child:not(.ga-tex){color:var(--g-pass);font-size:14px;font-weight:550;white-space:nowrap}
.ga-board .ga-finish{font-size:16px;gap:6px 20px}
.ga-board .ga-param-label{font-size:15px;color:var(--g-pass)}
.ga-board .ga-verify{display:grid;grid-template-columns:minmax(0,1fr);margin:auto;gap:6px;width:fit-content;max-width:100%}
.ga-board .ga-verify>.ga-soft{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 12px}
.ga-board .ga-check{display:grid;grid-template-columns:max-content minmax(0,1fr) max-content;align-items:center;gap:12px}
.ga-board .ga-check .ga-fit{font-size:16px}
.ga-board .ga-check>span:last-child{font-size:13px}
.ga-board .ga-params{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;color:var(--g-sub);font-size:13px}
.ga-board .ga-params label{display:flex;justify-content:center;gap:12px;align-items:center}
.ga-board .ga-params label>span{font-size:16px;min-width:74px;max-width:43%;overflow:auto;scrollbar-width:thin;padding-block:2px}
.ga-board .ga-params input[type=range]{width:min(180px,60%);padding:0;accent-color:var(--g-blue)}
.ga-board .ga-tools{padding:12px 0 3px;display:grid;grid-template-columns:minmax(0,1fr);gap:9px;border-top:1px solid var(--g-line);font-size:14px}
.ga-board .ga-entry,.ga-board .ga-options{gap:5px 7px}
.ga-board .ga-options button,.ga-board .ga-options select,.ga-board .ga-entry button,.ga-board .ga-entry select{font-size:13px;min-height:33px}
.ga-board .ga-entry input{text-align:center;padding:6px 4px}
.ga-board .ga-go{color:var(--g-blue);background:var(--g-tint);border-color:transparent;font-weight:550}
.ga-board .ga-options button.ga-undo .ga-tex{font-size:14px;vertical-align:middle}
.ga-board.ga-narrow .ga-table{--g-width:47px;--g-height:40px}
.ga-board.ga-narrow .ga-table.ga-dense{--g-width:38px;font-size:16px}
.ga-board.ga-narrow .ga-table .ga-n{padding-inline:3px}
.ga-board.ga-narrow .ga-table .ga-left{padding-left:6px}
.ga-board.ga-narrow .ga-table .ga-right{padding-right:6px}
.ga-board.ga-narrow .ga-table th[scope=row]{padding-right:6px}
.ga-board.ga-narrow .ga-table thead th{padding-inline:2px}
.ga-board.ga-narrow .ga-tools :is(select,button){padding-inline:6px}
.ga-board.ga-narrow .ga-fit{font-size:16px}
.ga-board.ga-narrow .ga-options button.ga-undo .ga-tex{display:none}
@media (hover:hover){
  .ga-board button:hover,.ga-board .ga-table .ga-n button:hover,.ga-board .ga-table .ga-grip:hover{background:var(--g-tint)}
}
@media (prefers-reduced-motion:no-preference){
  @keyframes algebra-entry{from{transform:translateY(-3px);opacity:.45}to{transform:none;opacity:1}}
  .ga-board .ga-table .ga-changed{animation:algebra-entry .24s ease-out both}
}
`
