/** Keep the live whiteboard's paper, ink and accent colours, including in saved lessons. */
export const css=`
.dt2-chance {
  --ch-faded:color-mix(in srgb,var(--chalk-line) 38%,var(--chalk-paper));
  --ch-tint:color-mix(in srgb,var(--chalk-blue) 12%,var(--chalk-paper));
  --ch-amber:color-mix(in srgb,var(--chalk-hot) 13%,var(--chalk-paper));
  --ch-hatch:repeating-linear-gradient(125deg,transparent 0 5px,color-mix(in srgb,var(--chalk-blue) 16%,transparent) 5px 6.5px);
  color:var(--chalk-ink);font-size:14px;font-variant-numeric:tabular-nums;line-height:1.48;
  width:100%;min-width:0;max-width:860px;margin-inline:auto;box-sizing:border-box;overflow-wrap:anywhere;
  text-align:left;container:chance / inline-size;
}
.dt2-chance *{box-sizing:border-box}
.dt2-chance b,.dt2-chance strong{font-weight:650}
.dt2-chance .ch-note,.dt2-chance small{font-size:12px;color:var(--chalk-sub)}
.dt2-chance .ch-note{display:block;margin:7px 0;line-height:1.55}
.dt2-chance .ch-muted{color:var(--chalk-sub)}
.dt2-chance .ch-blue{color:var(--chalk-blue)}
.dt2-chance .ch-red{color:var(--chalk-hot)}
.dt2-chance .ch-pair{display:flex;gap:6px 14px;justify-content:space-between;align-items:center;flex-wrap:wrap}
.dt2-chance .ch-wrap{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap}
.dt2-chance .ch-wrap>*{min-width:0;max-width:100%}
.dt2-chance button,.dt2-chance select,.dt2-chance input{
  font:inherit;color:inherit;white-space:normal;box-shadow:none;min-width:0;max-width:100%;height:auto;
  border:1px solid var(--chalk-line);background:var(--chalk-paper);padding:5px 9px;border-radius:7px;
}
.dt2-chance button,.dt2-chance select,.dt2-chance summary{cursor:pointer}
.dt2-chance input[type=range]{width:100%;flex:1;padding:0;accent-color:var(--chalk-blue);min-height:32px}
.dt2-chance input[type=text]{width:100px;font-variant-numeric:tabular-nums}
.dt2-chance .ch-flat{font:inherit;background:none;border:0;padding:2px;color:inherit;font-weight:600}
.dt2-chance button:focus-visible,.dt2-chance select:focus-visible,.dt2-chance [tabindex]:focus-visible,.dt2-chance summary:focus-visible{
  outline:2px solid var(--chalk-blue);outline-offset:-2px
}
.dt2-chance .ch-pick{position:relative;cursor:pointer;background:transparent;border:0;color:inherit;border-radius:5px;width:100%;text-align:inherit;padding:5px}
.dt2-chance .ch-pick[data-focus=true]{box-shadow:inset 0 -2px var(--chalk-blue)}
.dt2-chance .ch-answer,.dt2-chance .ch-guess{margin-top:12px}
.dt2-chance .ch-answer{font-size:15px}
.dt2-chance .ch-equation{display:flex;gap:8px 15px;flex-wrap:wrap;align-items:center;font-weight:520}
.dt2-chance .ch-number{font-size:18px;line-height:1.25;max-width:100%;overflow-wrap:anywhere}
.dt2-chance .ch-number math{font-size:1.08em}
.dt2-chance .ch-red.ch-clause{color:var(--chalk-hot)}
.dt2-chance .ch-clause{margin:6px 0 0;font-size:13px;color:var(--chalk-sub)}
.dt2-chance .ch-track{height:42px;width:calc(100% - 16px);margin-inline:8px;touch-action:none;position:relative;cursor:crosshair}
.dt2-chance .ch-track .rail{position:absolute;inset:15px 0;height:12px;overflow:hidden;border-radius:3px;background:var(--ch-faded)}
.dt2-chance .ch-track .fill{height:100%;background:var(--chalk-blue)}
.dt2-chance .ch-guess .scale{display:flex;justify-content:space-between;color:var(--chalk-sub);margin-top:0;font-size:12px}
.dt2-chance .ch-track .thumb{position:absolute;top:21px;transform:translate(-50%,-50%);width:17px;height:17px;border:3px solid var(--chalk-hot);border-radius:50%;background:var(--chalk-paper)}
.dt2-chance .ch-track svg{display:block;overflow:visible}
.dt2-chance .ch-given{border-inline-start:2px solid var(--chalk-line);padding:2px 0 2px 10px;margin:8px 0}
.dt2-chance .ch-tree{display:grid;position:relative;min-width:0;column-gap:0;align-items:stretch}
.dt2-chance .ch-tree .ch-stem{position:relative;display:flex;align-items:center;justify-content:start}
.dt2-chance .ch-tree .ch-origin{position:relative;font-family:Georgia,serif;font-size:18px;background:var(--chalk-paper);padding-inline-end:1px}
.dt2-chance .ch-tree svg{position:absolute;inset:0;width:100%;height:100%;color:var(--chalk-sub);pointer-events:none}
.dt2-chance .ch-tree .ch-head{font-size:12px;color:var(--chalk-sub);font-weight:500;align-self:end;padding:2px 5px 5px}
.dt2-chance .ch-tree .ch-pick{min-height:46px;line-height:1.32;text-align:left;padding:5px}
.dt2-chance .ch-tree .ch-pick strong{display:block}
.dt2-chance .ch-tree .ch-edge{display:grid;place-items:center;font-size:16px;color:var(--chalk-sub)}
.dt2-chance .ch-tree .ch-br-trace{box-shadow:inset 0 0 0 1px var(--chalk-blue);color:var(--chalk-blue);background:var(--ch-hatch),var(--ch-tint)}
.dt2-chance .ch-tree .ch-br-mass{display:grid;align-items:center;position:relative;z-index:0;line-height:1.2}
.dt2-chance .ch-br-mass .ch-mass-mark{position:absolute;bottom:4px;left:5px;height:3px;background:currentColor}
.dt2-chance .ch-scroll{overflow-x:auto;scrollbar-width:thin;max-width:100%;padding-bottom:2px}
.dt2-chance table{margin:0;width:100%;border:0;border-collapse:separate;border-spacing:3px;table-layout:fixed;font:inherit}
.dt2-chance td,.dt2-chance th{padding:0;text-align:center;vertical-align:middle;line-height:1.28;border:0;font:inherit;color:inherit;background:none}
.dt2-chance .ch-grid th .ch-pick{font-size:13px;font-weight:600;min-height:34px;padding:4px}
.dt2-chance .ch-grid tbody th{text-align:left}
.dt2-chance .ch-grid tr th:first-child{position:sticky;left:0;background:var(--chalk-paper);z-index:1}
.dt2-chance .ch-grid .ch-pick{position:relative}
.dt2-chance .ch-grid td .ch-pick{font-variant-numeric:tabular-nums;min-height:38px;font-weight:550;background:var(--ch-faded);padding:4px}
.dt2-chance .ch-grid .ch-dots{font-size:12px;color:var(--chalk-sub)}
.dt2-chance .ch-grid .ch-square{display:block;border:1px solid currentColor;border-radius:50%;width:9px;height:9px;margin:2px auto}
.dt2-chance .ch-points{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(90px,100%),1fr));gap:6px}
.dt2-chance .ch-points .ch-pick{display:grid;align-content:center;min-height:52px;background:var(--ch-faded);text-align:center;padding:6px}
.dt2-chance .ch-points .ch-pick span{font-size:13px}
.dt2-chance .ch-pick[data-state=given]{background:var(--ch-amber)!important;box-shadow:inset 0 -2px var(--chalk-hot);color:var(--chalk-hot)}
.dt2-chance .ch-pick[data-state=hit]{background:var(--ch-hatch),var(--ch-tint)!important;box-shadow:inset 0 0 0 1.5px var(--chalk-blue);color:var(--chalk-blue)}
.dt2-chance .ch-pick[data-state=hit] .ch-square{border-color:var(--chalk-blue);background:var(--chalk-blue)}
.dt2-chance .ch-pick[data-state=out]{background:transparent!important;color:var(--chalk-sub);outline:1px dotted var(--chalk-line);outline-offset:-1px}
.dt2-chance .ch-pick[data-cell=true]:not(.ch-br-mass):before{content:'';height:6px;width:6px;background:currentColor;position:absolute;border-radius:50%;left:5px;top:4px}
.dt2-chance .ch-zoom{margin:13px 0 0;position:relative}
.dt2-chance .ch-zoom figcaption{display:flex;justify-content:space-between;gap:4px 8px;flex-wrap:wrap;font-size:13px}
.dt2-chance .ch-zoom svg{display:block;width:100%;overflow:visible}
.dt2-chance .ch-edit{margin-top:14px;padding-top:12px;border-top:1px solid var(--chalk-line)}
.dt2-chance .ch-edit label{min-width:0;max-width:100%;display:grid;gap:4px}
.dt2-chance .ch-edit .ch-caption{color:var(--chalk-sub);font-size:12px}
.dt2-chance .ch-choice{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:end;gap:7px}
.dt2-chance .ch-choice [aria-pressed=true]{color:var(--chalk-blue);background:var(--ch-tint);border-color:var(--chalk-blue)}
.dt2-chance .ch-edit .ch-revise{margin-top:11px}
.dt2-chance .ch-slip{color:var(--chalk-hot);font-size:13px;margin:6px 0}
.dt2-chance .ch-trigger{color:var(--chalk-blue);border-color:var(--chalk-blue)}
.dt2-chance .ch-edit button,.dt2-chance .ch-edit input,.dt2-chance .ch-edit select{min-height:35px}
.dt2-chance .ch-edit summary{font-weight:540;margin-top:7px}
@container chance (max-width:460px){
  .dt2-chance .ch-grid .ch-pick{font-size:13px}
  .dt2-chance .ch-grid th .ch-pick{font-size:12px}
  .dt2-chance .ch-grid .ch-square{width:8px;height:8px}
  .dt2-chance .ch-tree .ch-pick{font-size:13px;padding-inline:3px}
  .dt2-chance .ch-tree .ch-head{padding-inline:3px}
  .dt2-chance .ch-choice{gap:5px}
  .dt2-chance .ch-choice select,.dt2-chance .ch-choice button{font-size:13px;padding-inline:5px}
  .dt2-chance .ch-edit .ch-revise{font-size:13px}
}
@media (hover:hover){.dt2-chance button:hover{box-shadow:inset 0 0 0 1.5px var(--chalk-blue)}}
@media (prefers-reduced-motion:no-preference){
 .dt2-chance .ch-pick{transition:color .18s ease,background-color .18s ease}
}
`
