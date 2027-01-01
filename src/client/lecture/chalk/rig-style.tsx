export const style=`
.grg-rig {width:100%;min-width:0;max-width:830px;margin:0 auto;text-align:left;line-height:1.45;
  color:var(--chalk-ink);font-size:14px;container:rig / inline-size;font-variant-numeric:tabular-nums;}
.grg-rig * {box-sizing:border-box}
.grg-rig svg {display:block;width:100%;max-width:none;overflow:visible;user-select:none;-webkit-touch-callout:none;-webkit-user-select:none}
.grg-rig svg text {font-family:inherit;cursor:default}
.grg-grip circle[role] {cursor:grab;outline:none}
.grg-grip circle[role]:active {cursor:grabbing}
.grg-grip circle[role]:focus-visible {stroke:var(--chalk-blue);stroke-width:2px}
.grg-working {display:flex;align-items:center;justify-content:center;gap:8px 22px;flex-wrap:wrap;padding:5px 1px 3px;min-width:0}
.grg-working strong {color:var(--chalk-green);font-size:15px;font-weight:640}
.grg-equation {overflow:auto;scrollbar-width:thin;max-width:100%;padding:3px 2px;white-space:nowrap;
  font-size:15px;line-height:1.5;color:var(--chalk-ink);text-align:start}
.grg-equation math {font-size:1.21em}
.grg-other,.grg-model,.grg-help {font-size:13px;color:var(--chalk-sub);text-align:center;line-height:1.55}
.grg-other {display:flex;gap:5px 20px;flex-wrap:wrap;justify-content:center;margin:4px 0 6px}
.grg-model {font-size:12px;margin-top:5px}
.grg-help {margin:6px 0}
.grg-notice {margin:8px 0;padding:4px 10px;border-inline-start:2px solid var(--chalk-hot);color:var(--chalk-hot)}
.grg-guess {font-size:14px;color:var(--chalk-sub);margin:9px 0;display:flex;justify-content:center;align-items:center;
  flex-wrap:wrap;gap:2px 10px;text-align:center}
.grg-guess b {color:var(--chalk-blue);font-weight:600}
.grg-guess span:last-child {width:100%}
.grg-controls {margin-top:13px;padding-top:11px;border-top:1px solid var(--chalk-line);font-size:14px;}
.grg-controls .grg-row,.grg-controls .grg-fields {display:flex;align-items:center;justify-content:center;gap:8px 15px;flex-wrap:wrap}
.grg-controls .grg-fields {align-items:end;padding:8px 0 4px}
.grg-controls label {display:flex;align-items:center;min-width:0;max-width:100%;gap:6px;font-size:13px;color:var(--chalk-sub)}
.grg-controls label.grg-field {flex-direction:column;gap:2px;align-items:stretch;flex:1 1 92px;max-width:185px}
.grg-field>span:first-child {padding-left:3px}
.grg-controls select,.grg-controls input,.grg-controls button {min-height:37px;border-radius:6px;padding:5px 8px;
  color:var(--chalk-ink);background:var(--chalk-paper);border:1px solid var(--chalk-line);font:inherit;font-size:14px;
  font-variant-numeric:inherit;max-width:100%;min-width:0}
.grg-controls input:focus,.grg-controls select:focus-visible,.grg-controls button:focus-visible {outline:2px solid var(--chalk-blue)}
.grg-controls select {max-width:165px}
.grg-controls .grg-number {display:flex;align-items:center;position:relative}
.grg-controls .grg-number input {width:100%;padding-right:33px}
.grg-controls .grg-number small {font-size:12px;position:absolute;right:6px;pointer-events:none}
.grg-controls button,.grg-add summary {color:var(--chalk-blue);cursor:pointer;font-weight:560}
.grg-add {margin:5px 0 0}
.grg-add summary {width:fit-content;margin:auto;padding:7px 10px}
@container rig (max-width:480px) {
  .grg-controls select,.grg-controls input {font-size:16px;min-height:41px}
  .grg-controls .grg-row {gap:9px 15px}
  .grg-controls .grg-fields {gap:7px 8px}
  .grg-controls .grg-row select {max-width:120px}
  .grg-controls .grg-help {font-size:12.5px;text-align:left}
  .grg-equation {font-size:13.3px}
  .grg-model {font-size:12px}
  .grg-other {font-size:12.5px}
}
`
