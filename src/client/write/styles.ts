/** 手写板和照片那一块，跟着打字框走，所以和按钮、选项放在同一份共用样式里。 */
export const WRITE_STYLES = `
.dt2-write { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.dt2-hand { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 6px; border-radius: 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); text-align: left; }
.dt2-hand-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; }
.dt2-hand-tools > .dt2-btn[aria-pressed="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); }
.dt2-hand-close { margin-left: auto; }
.dt2-hand-sheet { position: relative; }
.dt2-hand-hint { position: absolute; inset: 14px 16px auto; margin: 0; color: var(--dt2-faint); font-size: 14px; line-height: 1.6; pointer-events: none; }
.dt2-pad { height: clamp(210px, 40vh, 360px); overflow: auto; border-radius: 13px; background: var(--dt2-hover); scrollbar-width: thin; }
.dt2-pad > svg { display: block; width: 100%; min-height: 100%; touch-action: none; cursor: crosshair; user-select: none; -webkit-user-select: none; }
.dt2-pad[data-erasing] > svg { cursor: cell; }
.dt2-pad path { fill: none; stroke: var(--dt2-text); stroke-width: 2.4px; stroke-linecap: round; stroke-linejoin: round; transition: opacity 200ms; }
.dt2-pad path[data-read] { opacity: 0.32; }
.dt2-hand-photo { display: grid; place-items: center; min-height: 140px; max-height: min(50vh, 460px); overflow: auto; border-radius: 13px; background: var(--dt2-hover); color: var(--dt2-muted); }
.dt2-hand-photo > img { display: block; max-width: 100%; }
/* 手写板开着时收起现成的问话，照片也矮一点：写的和认出来的字要能一起看见，好对着改 */
.dt2-wb-dock:has(.dt2-hand) :is(.dt2-wb-met, .dt2-wb-wonder, .dt2-wb-ways) { display: none; }
.dt2-wb-dock :is(.dt2-hand-photo, .dt2-pad) { max-height: clamp(140px, calc(100vh - 520px), 460px); }
.dt2-hand-foot { display: flex; flex-direction: column; gap: 6px; padding: 2px 6px 4px; font-size: 13px; line-height: 1.55; }
.dt2-hand-foot p { margin: 0; }
.dt2-hand-foot small { color: var(--dt2-muted); font-size: 12.5px; }
.dt2-hand-ways { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
.dt2-hand-ways > small { flex: 1 1 220px; min-width: 0; }
.dt2-hand-now { display: flex; align-items: center; gap: 12px; }
.dt2-hand-now > span { animation: dt2-hand-now 1.4s ease-in-out infinite alternate; }
@keyframes dt2-hand-now { from { opacity: 0.45; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dt2-hand-now > span { animation: none; } .dt2-pad path { transition: none; } }
`
