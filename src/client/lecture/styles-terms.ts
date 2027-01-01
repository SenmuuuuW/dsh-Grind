/** 术语卡、大括号、左右对比、圈边上的旁注、导师接着说的那一句，还有课后笔记。颜色都从 `../ui/styles.ts` 来。 */
const HAND = '"Hannotate SC", "HanziPen SC", "Kaiti SC", KaiTi, "Segoe Print", "Bradley Hand", cursive'

export const TERM_STYLES = `
/* 术语卡：左边一道马克笔，名字底下刷一笔 */
.dt2-wb-term { position: relative; margin: 0; padding: 12px 20px 14px 24px; border-radius: 16px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); line-height: 1.75; }
.dt2-wb-term::before { content: ''; position: absolute; left: 8px; top: 13px; bottom: 13px; width: 4px; border-radius: 4px; background: var(--dt2-accent); }
.dt2-wb-term > figcaption { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; }
.dt2-wb-term > figcaption > b { padding: 0 3px; font-size: 1.24em; font-weight: 600; line-height: 1.5; background: linear-gradient(var(--dt2-amber-mark), var(--dt2-amber-mark)) 0 86% / 100% 30% no-repeat; }
.dt2-wb-term > figcaption > i { color: var(--dt2-accent-ink); font-size: 1.02em; }
.dt2-wb-term > p:not(.dt2-wb-aside) { margin: 5px 0 0; overflow-wrap: anywhere; }
.dt2-wb-term > .dt2-math { margin-top: 6px; padding-bottom: 0.45em; margin-bottom: -0.2em; font-size: 1.12em; overflow-x: auto; overflow-y: hidden; }

/* 一个大括号，右边分几类 */
.dt2-wb-brace { position: relative; display: grid; grid-template-columns: minmax(3em, max-content) 22px minmax(0, 1fr); align-items: center; gap: 0 12px; margin: 0; padding: 6px 0; line-height: 1.6; }
.dt2-wb-brace > figcaption { max-width: 9em; font-size: 1.1em; font-weight: 600; text-align: center; text-wrap: balance; }
.dt2-wb-brace > svg:not(.dt2-wb-marks) { width: 22px; height: 100%; overflow: visible; } .dt2-wb-brace > svg:not(.dt2-wb-marks) path { fill: none; stroke: var(--dt2-accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.dt2-wb-brace > ol { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 4px 0; list-style: none; }
.dt2-wb-brace li { display: grid; gap: 0; overflow-wrap: anywhere; } .dt2-wb-brace li > b { color: color-mix(in srgb, var(--n) 82%, var(--dt2-text)); font-weight: 600; } .dt2-wb-brace li > span { color: var(--dt2-muted); font-size: 0.92em; }

/* 两样东西对着比 */
.dt2-wb-versus { position: relative; margin: 0; padding: 12px 18px 10px; border-radius: 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); }
.dt2-wb-versus table { width: 100%; table-layout: fixed; border-collapse: collapse; }
.dt2-wb-versus :is(th, td) { padding: 7px 14px 7px 0; text-align: left; vertical-align: top; line-height: 1.55; overflow-wrap: anywhere; } .dt2-wb-versus :is(th, td) + :is(th, td) { padding: 7px 0 7px 18px; border-left: 1.5px dashed var(--dt2-line); }
.dt2-wb-versus th { padding-bottom: 9px; font-size: 1.08em; font-weight: 600; } .dt2-wb-versus tbody tr + tr td { border-top: 0.5px solid var(--dt2-line); }
.dt2-wb-versus th > span { padding: 0 3px; background: linear-gradient(var(--dt2-coral-tint), var(--dt2-coral-tint)); box-shadow: inset 0 -2px 0 var(--dt2-coral); } .dt2-wb-versus th + th > span { background: linear-gradient(var(--dt2-teal-tint), var(--dt2-teal-tint)); box-shadow: inset 0 -2px 0 var(--dt2-teal); }

/* 圈边上手写的一句 */
.dt2-wb-aside { margin: -2px 0 2px; color: var(--dt2-coral-ink); font-family: ${HAND}; font-size: 0.95em; line-height: 1.5; }
/* 荧光笔垫在字底下，不能盖住字 */
.dt2-wb-marked { position: relative; } :is(.dt2-wb-marked, .dt2-wb-term, .dt2-wb-brace, .dt2-wb-versus) { isolation: isolate; } :is(.dt2-wb-marked, .dt2-wb-term, .dt2-wb-brace, .dt2-wb-versus) > .dt2-wb-marks { z-index: -1; } :is(.dt2-wb-derive > li, .dt2-wb-term > figcaption) > .dt2-wb-aside { flex: 1 0 100%; }
.dt2-wb-aside > span { display: inline-flex; align-items: baseline; gap: 6px; } .dt2-wb-aside svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* 选完一项，导师马上接着说的那句 */
.dt2-wb-group.dt2-wb-instant { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 12px; max-width: 760px; } .dt2-wb-group.dt2-wb-instant:not(:has(> .dt2-face)) { grid-template-columns: minmax(0, 1fr); }
.dt2-wb-instant > p { margin: 0; padding: 10px 16px; border-radius: 6px 18px 18px 18px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); line-height: 1.7; overflow-wrap: anywhere; }

/* 换你来讲时先挡住的几样 */
.dt2-wb-board[data-covered] :is(.dt2-wb-term > p, .dt2-wb-term > .dt2-math, .dt2-wb-brace li > span, .dt2-wb-versus td) { border-radius: 6px; background: color-mix(in srgb, var(--dt2-amber) 22%, var(--dt2-raised)); color: transparent; }

/* 课后笔记：像一页笔记本，左边一条红线 */
.dt2-wb-sheetcard { position: relative; width: min(680px, 100%); box-sizing: border-box; margin: 20px 0 0; padding: 16px 24px 20px 36px; border-radius: 22px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); text-align: left; }
.dt2-wb-sheetcard::before { content: ''; position: absolute; left: 20px; top: 16px; bottom: 16px; width: 1.5px; background: color-mix(in srgb, var(--dt2-coral) 46%, transparent); }
.dt2-wb-sheetcard > h4 { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; margin: 0 0 8px; font-size: 17px; font-weight: 600; line-height: 1.5; } .dt2-wb-sheetcard > h4 > svg { color: var(--dt2-accent); } .dt2-wb-sheetcard > h4 > small { color: var(--dt2-muted); font-size: 12px; font-weight: 400; }
.dt2-wb-sheetnote { font-size: 14.5px; line-height: 1.7; } .dt2-wb-sheetnote dl { margin: 0; }
.dt2-wb-sheetnote dl > div { display: grid; grid-template-columns: minmax(7.5em, 30%) minmax(0, 1fr); gap: 2px 20px; padding: 9px 0; border-bottom: 0.5px solid var(--dt2-line); }
.dt2-wb-sheetnote dt b { display: block; font-weight: 600; line-height: 1.55; } .dt2-wb-sheetnote dt i { display: block; color: var(--dt2-accent-ink); font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
.dt2-wb-sheetnote dd { min-width: 0; margin: 0; overflow-wrap: anywhere; } .dt2-wb-sheet-tex { display: block; margin-top: 2px; padding-bottom: 0.45em; margin-bottom: -0.2em; overflow-x: auto; overflow-y: hidden; }
.dt2-wb-sheetnote > section { margin-top: 14px; } .dt2-wb-sheetnote h5 { display: flex; align-items: center; gap: 6px; margin: 0 0 3px; font-size: 13px; font-weight: 600; line-height: 1.6; } .dt2-wb-sheetnote [data-kind="learned"] > h5 { color: var(--dt2-green-ink); } .dt2-wb-sheetnote [data-kind="careful"] > h5 { color: var(--dt2-coral-ink); }
.dt2-wb-sheetnote ul { margin: 0; padding: 0 0 0 1.3em; } .dt2-wb-sheetnote li { padding: 1px 0; }
/* 一个词不从中间拆开，两三个字的格子不折行；实在放不下就左右滑 */
.dt2-wb-table :is(th, td, .dt2-rich-text) { overflow-wrap: break-word; } .dt2-wb-table th small { display: block; color: var(--dt2-muted); font-size: 0.86em; font-weight: 400; white-space: nowrap; }
@container dt2-wb (min-width: 561px) { .dt2-wb-table [data-brief], .dt2-wb-table [data-brief] .dt2-rich-text { white-space: nowrap; } .dt2-wb-table[data-style="table"]:has(th:nth-child(5)) :is(th, td) { padding-inline: 10px; } .dt2-wb-table[data-style="table"]:has(th:nth-child(7)) :is(th, td) { padding-inline: 6px; } }
/* 自己读的时候，导师说的话。和写在板上的用不同的字，分得出哪句是讲、哪句是板书 */ .dt2-wb-said { margin: 0; font-family: var(--dsw-font-family, system-ui); font-size: 0.97em; line-height: 1.85; overflow-wrap: break-word; }
@container (max-width: 560px) {
  .dt2-wb-brace { grid-template-columns: minmax(0, 1fr); gap: 6px; } .dt2-wb-brace > figcaption { max-width: none; text-align: left; } .dt2-wb-brace > svg:not(.dt2-wb-marks) { display: none; } .dt2-wb-brace > ol { padding-left: 14px; border-left: 2.5px solid var(--dt2-accent); }
  .dt2-wb-sheetcard { padding: 14px 16px 16px 26px; } .dt2-wb-sheetcard::before { left: 13px; } .dt2-wb-sheetnote dl > div { grid-template-columns: minmax(0, 1fr); }
}
`
