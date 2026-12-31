/** 试玩站自己的排版。颜色、按钮、卡片、封面、书架都用插件原来的样式，这里只补插件里没有的几块。 */
export const PLAYGROUND_STYLES = `
:root {
  --dsw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  --ds-font-family-code: 'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei', monospace;
  color-scheme: light;
}
:root:has(> body[data-ds-dark-theme]) { color-scheme: dark; }
html, body, #root { height: 100%; margin: 0; }
body { font-family: var(--dsw-font-family); -webkit-font-smoothing: antialiased; }
#root > .dt2-shell { height: 100dvh; }
.dt2-shell a { color: var(--dt2-accent-ink); text-decoration: none; } .dt2-shell a:hover { text-decoration: underline; text-underline-offset: 3px; }
.dt2-shell a.dt2-btn { text-decoration: none; } .dt2-shell a.dt2-btn:not(.dt2-btn-accent) { color: var(--dt2-text); } .dt2-shell a.dt2-btn-quiet:not(:hover) { color: var(--dt2-muted); } .dt2-shell a.dt2-btn-accent { color: var(--dt2-on-fill); }
.dt2-shell > .dt2-home { flex: 1 1 0; height: auto; min-height: 0; }
.dt2-shell .dt2-home-body { padding-top: 24px; }

.pg-brand { display: flex; align-items: center; gap: 10px; min-width: 0; } .dt2-shell a.pg-brand { color: var(--dt2-text); text-decoration: none; }
.pg-tag { flex: none; padding: 1px 9px; border-radius: 99px; background: var(--dt2-tint); color: var(--dt2-accent-ink); font-size: 12px; font-weight: 500; }
.pg-tools { gap: 2px; }
.pg-about > p { margin: 0 0 14px; color: var(--dt2-muted); font-size: 14px; } .pg-about > .pg-text { padding: 16px 0 6px; } .pg-about > .pg-links { justify-content: flex-start; margin: 0 0 16px; }
.pg-listen > .dt2-sample { margin-top: 0; } .pg-all { margin-left: auto; }
.pg-credit { flex: none; margin: 0; padding: 0 16px 8px; background: var(--dt2-board); color: var(--dt2-muted); font-size: 11px; line-height: 1.5; text-align: center; }

/* 页头那句话下面压着一张卡，跟主页的学习记录一个位置 */
.pg-top .dt2-bubble figcaption { gap: 12px; } .pg-top .dt2-bubble figcaption > span:first-child { min-width: 0; margin-right: auto; }
.pg-find > .dt2-search { flex: none; margin: 0; } .pg-find > .dt2-search > svg { left: 16px; }
.pg-find > .dt2-search > .dt2-composer-text { width: 100%; padding: 12px 14px 12px 46px; border-radius: 18px; } .pg-find > .dt2-search > input::-webkit-search-cancel-button { cursor: pointer; }
.pg-find > .dt2-shelf-kinds { padding: 2px 6px 8px; }

/* 封面下面写实验名，再写它要问的那句话 */
.pg-picks { margin-top: 0; gap: 22px 12px; } .dt2-shell a.dt2-idea { color: inherit; text-decoration: none; }
.dt2-idea > .pg-pick { display: grid; gap: 1px; } .pg-pick > b { font-size: 14px; font-weight: 600; } .pg-pick > small { color: var(--dt2-muted); font-size: 13px; font-weight: 400; line-height: 1.5; }

.pg-shelf { display: grid; gap: 14px; }
.pg-branches { display: grid; gap: 6px; margin: 4px 0 6px; padding: 0 12px; }
.pg-branch { display: grid; grid-template-columns: 116px minmax(0, 1fr); gap: 0 12px; } .pg-branch > h4 { margin: 0; padding: 5px 0; color: var(--dt2-muted); font-size: 13px; font-weight: 500; line-height: 1.5; }
.dt2-binder .pg-branch > ul { display: flex; flex-wrap: wrap; gap: 0 2px; margin: 0 -9px; }
.dt2-shell a.pg-lab { display: block; padding: 5px 9px; border-radius: 9px; color: var(--dt2-text); font-size: 14px; line-height: 1.5; transition: background-color 160ms, color 160ms; } .dt2-shell a.pg-lab:hover { background: var(--dt2-tint); color: var(--dt2-accent-ink); text-decoration: none; }

/* 实验的那一条字幕：和上课时的一样，只少了举手 */
.pg-stage { flex: 1 1 0; min-height: 0; background: var(--dt2-board); } .pg-stage .dt2-wb-round { flex: none; }

/* 安装 */
.pg-card { padding: 8px 24px; border-radius: 24px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); }
.pg-text { color: var(--dt2-muted); font-size: 14px; line-height: 1.75; overflow-wrap: anywhere; } .pg-text :is(p, ul, ol) { margin: 0 0 12px; } .pg-text > :last-child { margin-bottom: 0; }
.pg-text :is(ul, ol) { padding-left: 22px; } .pg-text li { margin: 0 0 6px; } .pg-text li > ul { margin: 6px 0 0; } .pg-text b { color: var(--dt2-text); font-weight: 600; }
.pg-text code { padding: 2px 6px; border-radius: 6px; background: var(--dt2-hover); color: var(--dt2-text); font-family: var(--ds-font-family-code); font-size: 13px; }
.pg-card > .pg-text { padding: 16px 0; }
.pg-install > p:first-child { color: var(--dt2-text); font-size: 15px; }
.pg-install > ol { display: grid; gap: 14px; margin: 20px 0; padding: 0; list-style: none; counter-reset: step; }
.pg-install > ol > li { position: relative; min-height: 32px; margin: 0; padding: 3px 0 0 48px; color: var(--dt2-text); font-size: 15px; counter-increment: step; }
.pg-install > ol > li::before { content: counter(step); position: absolute; left: 0; top: 0; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--dt2-tint); color: var(--dt2-accent-ink); font-family: Montserrat, var(--dsw-font-family, system-ui); font-weight: 600; }
.pg-install > p > img { display: block; width: min(440px, 100%); margin: 0 0 20px 48px; border-radius: 14px; box-shadow: var(--dt2-lift-1); }
.pg-name { display: inline-flex; align-items: center; gap: 6px; margin: 0 2px; padding: 1px 8px 1px 2px; border: 0; border-radius: 8px; background: var(--dt2-tint); color: var(--dt2-accent-ink); font: inherit; cursor: pointer; } .pg-name:hover { background: var(--dt2-tint-2); } .pg-text .pg-name > code { background: none; color: inherit; font-weight: 600; }
.pg-said { position: fixed; z-index: 5; left: 50%; bottom: 28px; margin: 0; padding: 8px 16px; border-radius: 14px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-3); font-size: 13px; translate: -50% 0; } .pg-said:empty { display: none; }
.pg-install > details { margin: 0 0 14px; padding: 0 16px; border-radius: 16px; background: var(--dt2-hover); }
.pg-more { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; margin: 0; }
.pg-more > figure { margin: 0; } .pg-more img { display: block; width: 100%; aspect-ratio: 1280 / 1000; border-radius: 18px; object-fit: cover; object-position: top; box-shadow: var(--dt2-lift-2); }
.pg-more figcaption { display: grid; gap: 2px; margin: 12px 4px 0; } .pg-more b { font-size: 15px; font-weight: 600; } .pg-more .pg-text { font-size: 13px; line-height: 1.7; }
.pg-faq > details + details { border-top: 0.5px solid var(--dt2-line); } .pg-card details > :last-child { padding-bottom: 16px; }
.pg-card summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 4px 14px 0; color: var(--dt2-text); font-size: 15px; font-weight: 500; line-height: 1.6; cursor: pointer; list-style: none; } .pg-card summary::-webkit-details-marker { display: none; }
.pg-card summary::after { content: ''; flex: none; width: 7px; height: 7px; border: solid var(--dt2-faint); border-width: 0 1.8px 1.8px 0; rotate: 45deg; translate: 0 -2px; transition: rotate 220ms var(--dt2-out); } .pg-card details[open] > summary::after { rotate: 225deg; translate: 0 2px; }
.pg-links { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }

@container dt2-shell (max-width: 800px) { .pg-tools .pg-word { display: none; } .dt2-bar > .dt2-seg { width: 100%; } .dt2-bar .dt2-seg-item { padding: 0 6px; } }
@container dt2-home (max-width: 760px) {
  .pg-branch { grid-template-columns: minmax(0, 1fr); } .pg-branch > h4 { padding: 4px 0 0; } .pg-branches { padding: 0 12px 0 8px; }
  .dt2-binder.pg-binder > .pg-branches { grid-column: 1 / -1; } .dt2-binder.pg-binder > header { align-self: center; }
  .pg-card { padding: 4px 18px; } .pg-install > p > img { margin-left: 0; }
}
@container dt2-home (max-width: 600px) { .pg-picks { grid-template-columns: 1fr 1fr; } .dt2-idea:last-child { display: flex; } .pg-more { grid-template-columns: minmax(0, 1fr); } .pg-top .dt2-today-date { font-size: 26px; margin-bottom: 12px; } }
@container dt2-home (max-width: 480px) { .pg-top .dt2-today-top { grid-template-columns: minmax(0, 1fr) auto; } .pg-top .dt2-today-say { padding-bottom: 20px; } .pg-top .dt2-tutor { height: 132px; } }
`
