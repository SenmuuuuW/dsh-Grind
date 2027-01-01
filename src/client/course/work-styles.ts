/** 课后题这一页的样式：题目、一步一行的框、导师说的话。 */
export const WORK_STYLES = `
.dt2-work { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: clamp(760px, 56cqi, 1080px); margin: 0 auto; padding: 32px 32px 56px; }
.dt2-work > header { display: flex; flex-direction: column; gap: 6px; }
.dt2-work-q { font-size: 18px; font-weight: 600; line-height: 1.6; overflow-wrap: anywhere; }
.dt2-written { display: flex; flex-direction: column; margin: 0; padding: 8px 0; border-radius: 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); list-style: none; }
.dt2-written > li { display: grid; grid-template-columns: 44px minmax(0, 1fr); align-items: start; padding-right: 14px; }
.dt2-written > li + li { box-shadow: 0 -0.5px 0 var(--dt2-line-soft); }
.dt2-written > li > span { padding: 11px 0; color: var(--dt2-faint); font-size: 13px; line-height: 22px; text-align: center; font-variant-numeric: tabular-nums; }
.dt2-written > li > :is(textarea, p) { margin: 0; padding: 10px 0; border: 0; background: none; color: inherit; font: inherit; font-size: 16px; line-height: 24px; white-space: pre-wrap; overflow-wrap: anywhere; }
.dt2-written > li > textarea { field-sizing: content; width: 100%; min-height: 44px; resize: none; }
.dt2-written.dt2-written > li > textarea:focus-visible { outline: none; }
.dt2-written > li > textarea::placeholder { color: var(--dt2-faint); opacity: 1; }
.dt2-written > li:focus-within > span { color: var(--dt2-accent-ink); font-weight: 600; }
.dt2-written:focus-within { box-shadow: 0 0 0 1.5px var(--dt2-accent), var(--dt2-lift-1); }
.dt2-written > li[data-mark] { background: var(--dt2-amber-tint); } .dt2-written > li[data-mark] > span { color: var(--dt2-amber-ink); font-weight: 700; }
.dt2-written > li[data-mark="wrong"] { background: var(--dt2-coral-tint); } .dt2-written > li[data-mark="wrong"] > span { color: var(--dt2-coral-ink); }
/* 字号跟着窗口走，--t 在课程样式里和小测一起定 */
.dt2-work > header .dt2-work-q { font-size: calc(var(--t) * 1.2); } .dt2-work > .dt2-work-said { font-size: var(--t); }
.dt2-work > .dt2-written > li > :is(textarea, p) { font-size: calc(var(--t) * 1.067); line-height: calc(var(--t) * 1.6); } .dt2-work > .dt2-written > li > span { font-size: calc(var(--t) * 0.867); line-height: calc(var(--t) * 1.6 - 2px); }
.dt2-work-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .dt2-work-tools > .dt2-sym { border-radius: 18px; padding: 10px 12px 12px; border-top: 0; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); } .dt2-work-tools > .dt2-btn-icon:not(:hover) { background: var(--dt2-hover); color: inherit; }
.dt2-work-send { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; } .dt2-work-send .dt2-btn-lg { max-width: 100%; height: auto; padding-block: 8px; white-space: normal; }
.dt2-work-said { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 12px; align-items: start; padding: 14px 18px; border-radius: 18px; background: var(--dt2-hover); font-size: 15px; line-height: 1.7; }
.dt2-work-said > div { display: flex; flex-direction: column; gap: 4px; min-width: 0; overflow-wrap: anywhere; } .dt2-work-said .dt2-row { margin-top: 8px; }
.dt2-work-said[data-verdict="right"] { background: var(--dt2-green-tint); } .dt2-work-said[data-verdict="right"] b { color: var(--dt2-green-ink); }
.dt2-work-bridge { display: flex; flex-direction: column; gap: 6px; padding: 14px 18px; border-radius: 18px; background: var(--dt2-tint); box-shadow: inset 0 0 0 1px var(--dt2-tint-line); line-height: 1.65; } .dt2-work-bridge .dt2-row { margin-top: 6px; }
.dt2-work-card { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; align-items: center; gap: 4px 14px; margin: 0 0 18px; padding: 16px 18px; border-radius: 18px; background: var(--dt2-raised); box-shadow: inset 0 0 0 1px var(--dt2-tint-line), var(--dt2-lift-1); text-align: left; }
.dt2-work-card > svg { align-self: start; margin-top: 4px; color: var(--dt2-accent-ink); } .dt2-work-card > div { display: flex; flex-direction: column; gap: 4px; min-width: 0; } .dt2-work-card .dt2-work-q { font-size: 15px; font-weight: 400; }
.dt2-work-line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0; font-size: 13px; color: var(--dt2-muted); } .dt2-work-line > svg { color: var(--dt2-accent-ink); }
@container dt2-course (max-width: 520px) { .dt2-work { padding: 20px 16px 40px; } .dt2-work-card { grid-template-columns: 18px minmax(0, 1fr); } .dt2-work-card > .dt2-btn { grid-column: 2; justify-self: start; } }
`
