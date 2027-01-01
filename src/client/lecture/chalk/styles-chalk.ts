/** Same pigments as the board. The surface stays open while teaching. */
export const CHALK_STYLES=`
.dt2-chalk {
 --chalk-ink:var(--dt2-text); --chalk-sub:var(--dt2-muted); --chalk-blue:var(--dt2-accent-ink);
 --chalk-hot:#ba581f;--chalk-green:#08766c;--chalk-line:color-mix(in srgb,var(--dt2-text) 21%,transparent);
 --chalk-paper:var(--dt2-board);
 width:100%; max-width:850px; min-width:0; margin-inline:auto; position:relative; font:inherit;
 font-family:system-ui,-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
 font-size:14px; line-height:1.55; color:var(--chalk-ink); font-variant-numeric:tabular-nums;
 overflow-wrap:anywhere; container:chalk / inline-size;
}
body[data-ds-dark-theme] .dt2-chalk{--chalk-hot:#ff9c66;--chalk-green:#52d5b6}
.dt2-chalk button,.dt2-chalk input,.dt2-chalk select{font:inherit;color:inherit;accent-color:var(--dt2-fill)}
.dt2-chalk input[type=range]{max-width:100%;min-height:28px;cursor:pointer;touch-action:pan-y}
.dt2-chalk button:focus-visible,.dt2-chalk input:focus-visible,.dt2-chalk select:focus-visible,
.dt2-chalk svg [tabindex]:focus-visible{outline:2px solid var(--chalk-blue);outline-offset:2px}
.dt2-chalk-heading,.dt2-chalk-tools,.dt2-chalk-time,.dt2-chalk-choices,.dt2-chalk-answers {
 display:flex;align-items:center;gap:4px 9px;flex-wrap:wrap;min-width:0
}
.dt2-chalk-heading{justify-content:space-between;flex-wrap:nowrap;line-height:1.35;min-height:34px;padding:1px 0 6px}
.dt2-chalk-heading>strong{font-size:15px;letter-spacing:.01em;font-weight:580;min-width:0;text-wrap:pretty}
.dt2-chalk-example{color:var(--chalk-blue);font-weight:480;margin-right:.55em;font-size:13px}
.dt2-chalk .dt2-chalk-op{border:0;color:var(--chalk-sub);font-weight:500;cursor:pointer;min-height:35px;padding:5px 9px;border-radius:8px;background:none;font-size:13px;white-space:nowrap}
.dt2-chalk .dt2-chalk-op[aria-pressed=true]{color:var(--chalk-blue);background:var(--dt2-tint)}
.dt2-chalk .dt2-chalk-op:hover{color:var(--chalk-blue);background:var(--dt2-hover)}
.dt2-chalk .dt2-chalk-op:disabled{opacity:.5;cursor:default;background:none}
.dt2-chalk .dt2-chalk-mode{display:inline-flex;align-items:center;gap:5px;flex:none;color:var(--chalk-blue);padding-inline:6px}
.dt2-chalk-paper{min-width:0;position:relative;display:flex;flex-direction:column;justify-content:center;gap:5px}
.dt2-chalk-paper>div{min-width:0;inline-size:100%;box-sizing:border-box}
.dt2-chalk-paper>svg{max-width:100%;display:block;margin:auto}
.dt2-chalk-trace{display:grid;align-items:start;gap:18px;grid-template-columns:repeat(2,minmax(0,1fr))}
.dt2-chalk-compare{border-bottom:1px solid var(--chalk-line);color:var(--chalk-sub);padding:3px 0;font-size:13px}
.dt2-chalk-trace>div{min-width:0}
.dt2-chalk-trace>div+div>.dt2-chalk-compare{color:var(--chalk-blue)}
.dt2-chalk-caption{color:var(--chalk-sub);font-size:13px;line-height:1.55;margin:7px 0 3px;text-align:center;text-wrap:pretty}
.dt2-chalk-tools{justify-content:flex-end;border-top:1px solid var(--dt2-line);margin-top:8px;padding-top:5px;gap:3px;font-size:13px}
.dt2-chalk-tools .dt2-chalk-reset{margin-right:auto;color:var(--chalk-blue)}
.dt2-chalk-time{flex-wrap:nowrap;justify-content:flex-start;min-height:38px;gap:5px}
.dt2-chalk-time input[type=range]{flex:1;width:60px;min-width:20px}
.dt2-chalk-time span{font-size:12px;color:var(--chalk-sub);white-space:nowrap;min-width:3em;text-align:center}
.dt2-chalk-controls{margin-top:7px}
.dt2-chalk-controls label{display:grid;grid-template-columns:minmax(3.7em,auto) minmax(42px,1fr) minmax(60px,auto);gap:5px 10px;align-items:center;font-size:13px;min-height:38px}
.dt2-chalk-controls input[type=range]{width:100%;margin:0}
.dt2-chalk .dt2-chalk-field{min-width:0;border:1px solid var(--dt2-line);border-radius:7px;background:var(--dt2-raised);width:6.5em;max-width:100%;padding:4px 7px;min-height:32px}
.dt2-chalk-choices{justify-content:center;margin:4px auto}
.dt2-chalk-choices .dt2-chalk-op{border:1px solid var(--dt2-line);min-width:42px;max-width:100%;white-space:normal}
.dt2-chalk-answers{justify-content:center;gap:9px;font-size:14px}
.dt2-chalk-issue{margin:6px auto;color:var(--chalk-hot);font-size:13px}
.dt2-chalk-quiet{color:var(--chalk-sub);font-size:13px;padding:12px 0}
.dt2-chalk-inline{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0}
.dt2-chalk-inline input{flex:1;min-width:7em;border:1px solid var(--dt2-line);background:var(--dt2-raised);border-radius:8px;padding:8px 10px}
.dt2-chalk-inline .dt2-chalk-op{color:var(--chalk-blue)}
.dt2-chalk-inline small{width:100%;font-size:12px;color:var(--chalk-sub)}
.dt2-chalk-toggle{display:none}
@container chalk (max-width: 610px){
 .dt2-chalk-toggle{display:flex;align-items:center;gap:4px;margin-bottom:6px}
 .dt2-chalk-toggle span{margin-left:auto;color:var(--chalk-ink);font-size:13px;text-align:right;font-variant-numeric:tabular-nums}
 .dt2-chalk-trace[data-selected] .dt2-chalk-compare,
 .dt2-chalk-trace[data-selected=before]>div+div,.dt2-chalk-trace[data-selected=now]>div:first-child{display:none}
 .dt2-chalk-trace{grid-template-columns:1fr;gap:9px}
 .dt2-chalk .dt2-chalk-op{min-height:39px}
 .dt2-chalk-heading>strong{font-size:14px}
 .dt2-chalk-heading{gap:4px}
 .dt2-chalk-controls label{gap:4px 6px}
}
`
