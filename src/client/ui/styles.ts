/**
 * 全插件共用的设计底子：颜色、阴影、圆角、动效和基础控件。别的样式表只排版，不再自己定颜色。
 *
 * - 中性色、蓝色和阴影都取宿主的主题变量，跟着深浅色变；宿主没给时用同样的数值兜底。
 * - 宿主之外只加四支「马克笔」（珊瑚、琥珀、青、绿），用在板书、封面和知识点状态上，不用在普通按钮上。
 */
import { WRITE_STYLES } from '../write/styles.js'

const ROOTS = ['home', 'shell', 'mirror', 'wb-root', 'toolcard', 'wb-toolcard', 'return']
const each = (prefix = ''): string => ROOTS.map((name) => `${prefix}.dt2-${name}`).join(', ')

/** 封面周围的颜色，跟画里的底色走：底色两档、字的颜色。 */
const ART: Record<string, readonly [light: string, dark: string]> = {
  sea: ['#e6eefe #cadcff #1f3f9a', '#1d2b4b #16213a #c3d6ff'],
  coral: ['#ffece4 #ffd2c1 #93341d', '#45261d #331c16 #ffd5c7'],
  sun: ['#fff4dc #ffe1a6 #8a5206', '#40311a #2f2413 #ffe6b8'],
  leaf: ['#e5f7e8 #c4ebcc #175c31', '#1b3a25 #142b1c #c6f0d1'],
  slate: ['#e9edf8 #ccd6ee #26336b', '#262d45 #1c2235 #d3ddff'],
}
const paint = (colors: string): string => colors.split(' ').map((color, i) => `--dt2-art-${['0', '1', 'ink'][i]}: ${color};`).join(' ')
const ART_CSS = Object.entries(ART).map(([name, [light, dark]]) => `
.dt2-art-${name} { ${paint(light)} }
body[data-ds-dark-theme] .dt2-art-${name} { ${paint(dark)} }`).join('')

export const UI_STYLES = `
${each()} {
  --dt2-bg: var(--dsw-alias-bg-base, #ffffff);
  --dt2-board: #f6f8fc;
  --dt2-raised: var(--dsw-alias-bg-layer-2, #ffffff);
  --dt2-hover: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, 0.06));
  --dt2-press: var(--dsw-alias-interactive-bg-active, rgba(38, 49, 72, 0.1));
  --dt2-line: var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));
  --dt2-line-soft: var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.04));
  --dt2-text: var(--dsw-alias-label-primary, #0f1115);
  --dt2-muted: var(--dsw-alias-label-secondary, #61666b);
  --dt2-faint: var(--dsw-alias-label-tertiary, #81858c);
  --dt2-accent: var(--dsw-static-deepseek-500, #4176e6); --dt2-accent-ink: #3060cc;
  --dt2-fill: #3a6ee0;
  --dt2-fill-hover: #2f61d0;
  --dt2-on-fill: #ffffff;
  --dt2-tint: var(--dsw-static-deepseek-50, #edf3fe);
  --dt2-tint-2: var(--dsw-static-deepseek-100, #e4edfd);
  --dt2-tint-line: var(--dsw-static-deepseek-200, #d3e2ff);
  --dt2-coral: #dd5a35; --dt2-coral-ink: #b8401d; --dt2-coral-tint: #ffeee8;
  --dt2-amber: #b57305; --dt2-amber-ink: #8a5700; --dt2-amber-tint: #fff5e0; --dt2-amber-mark: #ffe08a;
  --dt2-teal: #0b8578; --dt2-teal-tint: #e2f6f3; --dt2-plum: #8a4bb0; --dt2-moss: #5b7a1c;
  --dt2-green: #1f8a45; --dt2-green-ink: #1a7339; --dt2-green-tint: #e6f7ea;
  --dt2-plum: #9444b5; --dt2-plum-tint: #f6ebfb;
  --dt2-red: var(--dsw-alias-state-error-primary, #ec1313); --dt2-red-tint: color-mix(in srgb, var(--dt2-red) 9%, transparent);
  --dt2-dot: rgba(40, 60, 110, 0.13);
  --dt2-lift-1: var(--dsw-elevation-panel, 0 0 0 0.5px rgba(0, 0, 0, 0.16), 0 3px 8px rgba(0, 0, 0, 0.03));
  --dt2-lift-2: 0 0 0 0.5px var(--dt2-line), 0 2px 6px rgba(31, 53, 110, 0.04), 0 12px 32px -8px rgba(31, 53, 110, 0.14);
  --dt2-lift-3: 0 0 0 0.5px var(--dt2-line), 0 4px 12px rgba(31, 53, 110, 0.06), 0 24px 56px -16px rgba(31, 53, 110, 0.24);
  --dt2-out: cubic-bezier(0.23, 1, 0.32, 1);
  --dt2-inout: cubic-bezier(0.77, 0, 0.175, 1);
  --dt2-spring: linear(0, 0.36 9%, 0.77 19%, 0.98 28%, 1.05 36%, 1.06 43%, 1.02 60%, 1);
  color: var(--dt2-text);
  font-family: var(--dsw-font-family, system-ui, sans-serif);
  font-size: 14px;
  line-height: 1.6;
}
${each('body[data-ds-dark-theme] ')} {
  --dt2-board: #1a1b1f;
  --dt2-bg: var(--dsw-alias-bg-base, #16171b);
  --dt2-text: var(--dsw-alias-label-primary, #f2f3f5);
  --dt2-muted: var(--dsw-alias-label-secondary, #c2c6ce);
  --dt2-faint: var(--dsw-alias-label-tertiary, #adb3bf);
  --dt2-line: var(--dsw-alias-border-l2, rgba(255, 255, 255, .18));
  --dt2-line-soft: var(--dsw-alias-border-l1, rgba(255, 255, 255, .10));
  --dt2-raised: var(--dsw-static-neutral-bluish-850, #2c2c2e);
  --dt2-accent: var(--dsw-static-deepseek-400, #7aaaff); --dt2-accent-ink: #7aaaff;
  --dt2-fill: var(--dsw-static-deepseek-400, #7aaaff);
  --dt2-fill-hover: #97bcff;
  --dt2-on-fill: #0f1115;
  --dt2-tint: rgba(122, 170, 255, 0.1);
  --dt2-tint-2: rgba(122, 170, 255, 0.16);
  --dt2-tint-line: rgba(122, 170, 255, 0.28);
  --dt2-coral: #ff9a7a; --dt2-coral-ink: #ff9a7a; --dt2-coral-tint: rgba(255, 138, 105, 0.13);
  --dt2-amber: #f9bd57; --dt2-amber-ink: #f9bd57; --dt2-amber-tint: rgba(247, 184, 75, 0.13); --dt2-amber-mark: rgba(247, 184, 75, 0.34);
  --dt2-teal: #4cd3c0; --dt2-teal-tint: rgba(63, 208, 188, 0.13); --dt2-plum: #cf9bf0; --dt2-moss: #b5d36b;
  --dt2-green: #5fd487; --dt2-green-ink: #5fd487; --dt2-green-tint: rgba(78, 209, 126, 0.13);
  --dt2-plum: #d69af0; --dt2-plum-tint: rgba(205, 140, 236, 0.14);
  --dt2-dot: rgba(190, 208, 255, 0.11);
  --dt2-lift-2: 0 0 0 0.5px rgba(255, 255, 255, 0.12), 0 12px 32px -8px rgba(0, 0, 0, 0.5);
  --dt2-lift-3: 0 0 0 0.5px rgba(255, 255, 255, 0.14), 0 24px 56px -16px rgba(0, 0, 0, 0.7);
}
.dt2-home *, .dt2-shell .dt2-bar *, .dt2-board *, .dt2-wb-root *, .dt2-toolcard *, .dt2-wb-toolcard * { box-sizing: border-box; }
:is(.dt2-home, .dt2-board-col, .dt2-mirror, .dt2-hero, .dt2-wb-board, .dt2-map-panel) { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l1, rgba(127, 127, 127, 0.35)) transparent; }
.dt2-home ::selection, .dt2-board ::selection, .dt2-wb-root ::selection { background: var(--dt2-tint-line); }

/* 有的皮肤会在中间一栏铺一层模糊（女仆工坊是 z-index: 1），学习页要在它上面。
   只能比它高一点点：DSH 左上角的按钮是 15，右侧栏是 10，再高就把它们压住了。 */
:is(.dt2-home, .dt2-shell) { position: relative; z-index: 2; isolation: isolate; }

/* 按钮：默认是安静的浅底，每一屏只有一个蓝色的主按钮 */
.dt2-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 14px; border: 0; border-radius: 10px; background: var(--dt2-hover); color: var(--dt2-text); font: inherit; font-size: 13px; font-weight: 500; line-height: 1.3; white-space: nowrap; cursor: pointer; transition: transform 160ms var(--dt2-out), background-color 160ms, color 160ms, box-shadow 200ms; }
.dt2-btn svg { flex: none; }
.dt2-btn:hover:not(:disabled) { background: var(--dt2-press); }
.dt2-btn:active:not(:disabled) { transform: scale(0.97); }
.dt2-btn:disabled { cursor: default; opacity: 0.45; }
.dt2-btn-accent { background: var(--dt2-fill); color: var(--dt2-on-fill); font-weight: 600; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 1px 2px rgba(31, 53, 110, 0.2), 0 6px 16px -6px rgba(58, 110, 224, 0.55); }
.dt2-btn-accent:hover:not(:disabled) { background: var(--dt2-fill-hover); }
.dt2-btn-accent:disabled { box-shadow: none; }
.dt2-btn-quiet { background: transparent; color: var(--dt2-muted); }
.dt2-btn-quiet:hover:not(:disabled) { background: var(--dt2-hover); color: var(--dt2-text); }
.dt2-btn-tint { background: var(--dt2-tint); color: var(--dt2-accent-ink); } .dt2-btn-tint:hover:not(:disabled) { background: var(--dt2-tint-2); }
.dt2-btn-danger { background: color-mix(in srgb, var(--dt2-red) 11%, transparent); color: var(--dt2-red); font-weight: 600; } .dt2-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--dt2-red) 18%, transparent); }
.dt2-btn-lg { min-height: 44px; padding: 0 22px; border-radius: 14px; font-size: 15px; }
.dt2-btn-icon { width: 34px; padding: 0; }
.dt2-btn-link { display: inline-flex; align-items: center; gap: 4px; padding: 2px 0; border: 0; background: none; color: var(--dt2-accent-ink); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
.dt2-btn-link:hover { text-decoration: underline; text-underline-offset: 3px; }
:is(.dt2-home, .dt2-shell, .dt2-mirror, .dt2-wb-root, .dt2-toolcard, .dt2-wb-toolcard) :is(button, input, select, textarea, summary, a, [tabindex="0"]):focus-visible { outline: 2px solid var(--dt2-accent); outline-offset: 2px; }

.dt2-input { width: 100%; min-height: 40px; padding: 8px 12px; border: 0; border-radius: 12px; background: var(--dt2-hover); color: var(--dt2-text); font: inherit; font-size: 14px; line-height: 1.5; transition: background-color 160ms, box-shadow 160ms; }
.dt2-input:focus { background: var(--dt2-raised); box-shadow: 0 0 0 1.5px var(--dt2-accent); outline: none; }

/* 二选一、三选一的滑块 */
.dt2-seg { position: relative; display: inline-grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: 3px; border: 0; margin: 0; border-radius: 12px; background: var(--dt2-hover); isolation: isolate; }
.dt2-seg::before { content: ''; position: absolute; z-index: -1; top: 3px; bottom: 3px; left: 3px; width: calc((100% - 6px) / var(--of, 2)); border-radius: 9px; background: var(--dt2-raised); box-shadow: 0 0 0 0.5px var(--dt2-line), 0 2px 6px rgba(31, 53, 110, 0.12); transition: transform 320ms var(--dt2-spring); }
.dt2-seg[data-at="1"]::before { transform: translateX(100%); } .dt2-seg[data-at="2"]::before { transform: translateX(200%); } .dt2-seg[data-of="3"] { --of: 3; }
body[data-ds-dark-theme] .dt2-seg::before { background: var(--dsw-static-neutral-bluish-750, #43454a); }
.dt2-seg-item { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 30px; padding: 0 14px; border: 0; border-radius: 9px; background: none; color: var(--dt2-muted); font: inherit; font-size: 13px; font-weight: 500; line-height: 1.2; white-space: nowrap; cursor: pointer; transition: color 200ms; }
.dt2-seg-item:hover { color: var(--dt2-text); }
.dt2-seg-item:is([aria-pressed="true"], [aria-selected="true"], :has(input:checked)) { color: var(--dt2-text); font-weight: 600; }
.dt2-seg-item:is([aria-pressed="true"], [aria-selected="true"], :has(input:checked)) svg { color: var(--dt2-accent); }
.dt2-seg-item input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.dt2-seg-item:has(input:focus-visible) { outline: 2px solid var(--dt2-accent); outline-offset: 1px; }

/* 选项和写回答的一行：白板提问和复习出题共用 */
.dt2-choice { position: relative; display: flex; align-items: center; gap: 14px; width: 100%; min-height: 54px; padding: 10px 18px 10px 12px; border: 0; border-radius: 16px; background: var(--dt2-hover); color: var(--dt2-text); font: inherit; font-size: 15px; line-height: 1.5; text-align: left; cursor: pointer; transition: background-color 160ms, box-shadow 160ms, transform 160ms var(--dt2-out), opacity 200ms; }
.dt2-choice > :last-child { min-width: 0; overflow-wrap: anywhere; }
.dt2-choice-key { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--dt2-raised); box-shadow: 0 0 0 0.5px var(--dt2-line), 0 1.5px 0 0.5px var(--dt2-line); color: var(--dt2-muted); font-size: 13px; font-weight: 600; transition: background-color 160ms, color 160ms, box-shadow 160ms; }
/* 蓝色只给选中的：鼠标指着的加深一点灰。选项里的代码和加粗也不上色，不然没选就有一项跟别的不一样，像在给答案 */
.dt2-choice[data-near]:not(:disabled, [aria-pressed="true"]) { background: color-mix(in srgb, var(--dt2-text) 7%, var(--dt2-hover)); }
.dt2-choice[data-near]:not(:disabled, [aria-pressed="true"]) .dt2-choice-key { color: var(--dt2-text); }
button.dt2-choice .dt2-rich-text code, button.dt2-choice code { padding: 0; background: none; } .dt2-choice :is(b, strong) { font-weight: inherit; }
.dt2-choice:active:not(:disabled) { transform: scale(0.985); }
.dt2-choice:disabled { cursor: default; }
.dt2-choice[data-letter]::after { content: attr(data-letter); flex: none; margin-left: auto; color: var(--dt2-muted); font-size: 13px; font-weight: 650; }
.dt2-choice:disabled:not([aria-pressed="true"]) { opacity: 0.5; }
.dt2-choice[aria-pressed="true"] { background: var(--dt2-tint-2); box-shadow: 0 0 0 1.5px var(--dt2-accent); }
.dt2-choice[aria-pressed="true"] .dt2-choice-key { background: var(--dt2-fill); box-shadow: none; color: var(--dt2-on-fill); }
.dt2-answer-row { display: flex; align-items: flex-end; gap: 6px; padding: 5px; border-radius: 18px; background: var(--dt2-hover); transition: background-color 160ms, box-shadow 160ms; }
.dt2-answer-row:focus-within { background: var(--dt2-raised); box-shadow: 0 0 0 1.5px var(--dt2-accent); }
.dt2-answer-text { flex: 1; min-width: 0; field-sizing: content; min-height: 38px; max-height: 180px; padding: 8px 10px; border: 0; background: none; color: inherit; font: inherit; font-size: 15px; line-height: 1.5; resize: none; }
.dt2-answer-row .dt2-answer-text:focus-visible { outline: none; }
.dt2-answer-text::placeholder { color: var(--dt2-faint); opacity: 1; }
.dt2-answer-row .dt2-btn { min-height: 38px; border-radius: 13px; }
.dt2-answer-row .dt2-btn-icon { width: 38px; }
/* 地方窄、按钮又多：打字的地方自己占一行，按钮排到底下，不然字挤成一两个一行 */
@container (max-width: 480px) { .dt2-answer-row:has(> button:nth-of-type(3)) { flex-wrap: wrap; justify-content: flex-end; row-gap: 0; } .dt2-answer-row:has(> button:nth-of-type(3)) > .dt2-answer-text { flex: 1 0 100%; } }
/* 打数学符号：面板和打字框连成一块。听课时打字框贴着底边，面板往上长，按钮就不会从鼠标底下跑掉；别处往下长，正在写的字不动 */
.dt2-answer-row:has(> .dt2-sym) { flex-wrap: wrap; }
.dt2-answer-row > .dt2-btn[aria-expanded="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); }
.dt2-sym { order: 1; flex: 1 0 100%; min-width: 0; padding: 8px 5px 4px; border-top: 1px solid var(--dt2-line); } .dt2-wb-board .dt2-sym { scroll-margin-bottom: 48px; }
.dt2-wb-dock .dt2-sym { order: -1; padding: 4px 5px 9px; border-top: 0; border-bottom: 1px solid var(--dt2-line); }
.dt2-sym-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 32px; margin-bottom: 6px; }
.dt2-sym-tabs { display: flex; min-width: 0; margin: -4px; padding: 4px; overflow-x: auto; scrollbar-width: none; }
.dt2-sym-tab { flex: none; min-height: 32px; padding: 0 10px; border: 0; border-radius: 10px; background: none; color: var(--dt2-muted); font: inherit; font-size: 13px; line-height: 1.3; white-space: nowrap; cursor: pointer; transition: background-color 160ms, color 160ms; }
.dt2-sym-tab:hover { color: var(--dt2-text); } .dt2-sym-tab[aria-selected="true"] { background: var(--dt2-tint-2); color: var(--dt2-accent-ink); font-weight: 600; }
.dt2-sym-keys { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 6px; max-height: min(34vh, 194px); margin: -3px; padding: 4px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.dt2-sym-key { display: inline-flex; align-items: center; justify-content: center; min-width: 0; min-height: 38px; padding: 0 2px; border: 0; border-radius: 10px; background: var(--dt2-raised); box-shadow: 0 0 0 0.5px var(--dt2-line), 0 1.5px 0 0.5px var(--dt2-line); color: var(--dt2-text); font: inherit; font-size: 17px; line-height: 1; white-space: nowrap; cursor: pointer; user-select: none; touch-action: manipulation; transition: background-color 120ms, color 120ms, transform 120ms var(--dt2-out); }
.dt2-sym-key:is([data-dt2-symbol="ℱ"], [data-dt2-symbol="ℒ"], [data-dt2-symbol="ℝ"]) { font-size: 23px; } .dt2-sym-key:is([data-dt2-symbol^="∫"], [data-dt2-symbol^="∑"]) { font-size: 19px; }
body[data-ds-dark-theme] .dt2-sym-key { background: color-mix(in srgb, var(--dt2-text) 9%, var(--dt2-raised)); }
.dt2-sym-key:hover:not(:disabled) { background: color-mix(in srgb, var(--dt2-accent) 14%, var(--dt2-raised)); color: var(--dt2-accent-ink); }
.dt2-sym-key:active:not(:disabled) { transform: translateY(1px) scale(0.96); } .dt2-sym-key:disabled { cursor: default; opacity: 0.45; }
.dt2-sym-key :is(sup, sub), .dt2-sym-tip :is(sup, sub) { font-size: 0.66em; line-height: 1; } .dt2-sym-key > span > span { display: inline-flex; flex-direction: column; gap: 3px; margin-left: 1px; vertical-align: middle; } .dt2-sym-key > span > span > :is(sup, sub) { vertical-align: 0; }
/* 空着等人写的格子 */
.dt2-sym-key i, .dt2-sym-tip i { display: inline-block; width: 0.62em; height: 0.68em; margin: 0 1px; border: 1px dashed currentColor; border-radius: 2px; opacity: 0.75; }
.dt2-sym-tip { flex: none; display: inline-flex; align-items: center; gap: 7px; min-height: 30px; padding: 0 9px; border: 0; border-radius: 10px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font: inherit; font-size: 12.5px; line-height: 1; white-space: nowrap; cursor: pointer; } .dt2-answer-row > .dt2-sym-tip { min-height: 38px; border-radius: 13px; }
.dt2-sym-tip > b { font-size: 16px; font-weight: 600; } .dt2-sym-tip > kbd { padding: 3px 5px; border-radius: 5px; box-shadow: inset 0 0 0 1px currentColor; font: inherit; font-size: 10.5px; opacity: 0.8; }
/* 手指点：键大一点；没有 Tab 键，就不写 */
/* 平板和手机上拿手指点：按钮放大一点，电脑上不变 */
@media (pointer: coarse) {
  .dt2-btn:not(.dt2-btn-lg, .dt2-wb-round) { min-height: 42px; } .dt2-btn-icon.dt2-btn:not(.dt2-wb-round) { flex: none; width: 42px; } .dt2-seg-item.dt2-seg-item { min-height: 38px; }
  :is(.dt2-home, .dt2-shell, .dt2-mirror) :is(.dt2-chip, .dt2-kind-chip, .dt2-way, .dt2-wb-show, .dt2-wb-stuff, .dt2-wb-levels button):not(:disabled) { min-height: 40px; }
}
@media (pointer: coarse) { .dt2-sym-keys { grid-template-columns: repeat(auto-fill, minmax(48px, 1fr)); max-height: min(38vh, 236px); } .dt2-sym-key, .dt2-sym-tab { min-height: 44px; } .dt2-sym-tip > kbd { display: none; } }

/* 从卷子上剪下来的一道题：白纸条，右边撕得不太齐 */
.dt2-clip { display: block; } .dt2-clip-piece { position: relative; display: block; width: 100%; overflow: hidden; background: #fff; color: #23262d; } .dt2-clip-piece + .dt2-clip-piece { margin-top: 6px; border-top: 1px dashed #c8cedb; }
.dt2-clip[data-whole] { display: flex; flex-direction: column-reverse; gap: 8px; } .dt2-clip[data-whole='peek'] { flex-direction: row; gap: 12px; } .dt2-clip[data-whole='peek'] .dt2-clip-piece { flex: none; width: 48px; align-self: flex-start; } .dt2-clip-words { min-width: 0; color: #23262d; font-size: 13px; line-height: 1.6; }
.dt2-clip-piece > span { position: absolute; display: block; } .dt2-clip-piece :is(img, svg) { display: block; width: 100%; height: 100%; max-width: none; } .dt2-clip-piece text { fill: #23262d; font-family: var(--dsw-font-family, system-ui); }
/* 右边是剪刀剪出来的，影子跟着剪口走，所以用 drop-shadow */
.dt2-snip { position: relative; isolation: isolate; padding: 8px 8px 8px 10px; filter: drop-shadow(0 0 0.5px rgba(31, 53, 110, 0.5)) drop-shadow(0 3px 5px rgba(31, 53, 110, 0.16)); } .dt2-snip::before { content: ''; position: absolute; z-index: -1; inset: 0; background: #fff; clip-path: polygon(0 0, 100% 0, calc(100% - 3px) 12%, 100% 26%, calc(100% - 4px) 41%, calc(100% - 1px) 57%, calc(100% - 4px) 73%, 100% 88%, calc(100% - 2px) 100%, 0 100%); }
body[data-ds-dark-theme] .dt2-snip { filter: brightness(0.9); }

/* 导师的头像：讲话时嘴一张一合，想事情时轻轻上下晃 */
.dt2-face { position: relative; flex: none; display: inline-block; width: 28px; height: 28px; border-radius: 50%; corner-shape: round; overflow: hidden; background: #b9e6fd; }
.dt2-face img { position: absolute; inset: 0; width: 100%; height: 100%; }
.dt2-thinking { flex: none; display: inline-block; width: 10px; height: 10px; margin: 0 4px; border-radius: 50%; background: var(--dt2-accent); animation: dt2-think 1.2s ease-in-out infinite; }
.dt2-face-open { animation: dt2-speak 640ms steps(1) infinite; }
.dt2-face[data-mood="think"] { animation: dt2-think 1.8s ease-in-out infinite; }
@keyframes dt2-speak { 0% { opacity: 1; } 45% { opacity: 0; } 70% { opacity: 1; } 88% { opacity: 0; } }
@keyframes dt2-think { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }

/* 上课时的反应：冒出来一下，下边淡掉，不像被切了一刀 */
.dt2-react { flex: none; display: block; width: auto; height: 104px; pointer-events: none; user-select: none; -webkit-mask-image: linear-gradient(#000 86%, transparent); mask-image: linear-gradient(#000 86%, transparent); transform-origin: 50% 100%; animation: dt2-pop-up 420ms var(--dt2-spring) both; }
@keyframes dt2-pop-up { from { opacity: 0; transform: translateY(14px) scale(0.9); } }

/* 关系图里的月亮 */
.dt2-moon { fill: #33457f; stroke: #14286b; stroke-width: 2; } .dt2-moon path { fill: #fbf6e3; stroke-width: 1.2; } .dt2-moon-edge { fill: none; }
body[data-ds-dark-theme] .dt2-moon { stroke: #8ea2e8; }

/* 主题封面 */
${ART_CSS}
.dt2-art { display: block; position: relative; overflow: hidden; background: linear-gradient(160deg, var(--dt2-art-0), var(--dt2-art-1)); }
/* 画的纸是白的，浅色页面上要有一条淡边才看得出是张卡片 */
.dt2-art::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dt2-art-ink) 13%, transparent); pointer-events: none; }
.dt2-art img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 420ms var(--dt2-spring); }
body[data-ds-dark-theme] .dt2-art img, body[data-ds-dark-theme] .dt2-face img { filter: brightness(0.92); }
@media (hover: hover) and (pointer: fine) { :is(button, a):hover .dt2-art img { transform: scale(1.03); } }
.dt2-art-draw img { animation: dt2-print 820ms var(--dt2-inout) both; animation-delay: calc(var(--n, 0) * 110ms); }
@keyframes dt2-print { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }

/* 四支马克笔轮着用：流程图的方框、学习路线的模块 */
/* 宿主会把公式放大 1.21 倍，这里压回跟旁边的字一样大 */
.dt2-math > span, .dt2-math > span > span { margin: 0; font-size: 1em; }
.dt2-held { white-space: nowrap; }
.dt2-tone-0 { --n: var(--dt2-accent); } .dt2-tone-1 { --n: var(--dt2-teal); } .dt2-tone-2 { --n: var(--dt2-amber); } .dt2-tone-3 { --n: var(--dt2-coral); } .dt2-tone-4 { --n: var(--dt2-plum); } .dt2-tone-5 { --n: var(--dt2-moss); }

/* 开场、备课、读不出来：一幅画、一句话、一个按钮 */
.dt2-hero { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 32px 24px; text-align: center; }
.dt2-hero::before, .dt2-hero::after { content: ''; flex: 1 0 0; }
.dt2-hero .dt2-art { flex: none; width: min(440px, 100%); aspect-ratio: 8 / 5; border-radius: 28px; }
.dt2-hero-title { margin: 26px 0 0; max-width: 24em; font-size: 26px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; text-wrap: balance; overflow-wrap: anywhere; }
.dt2-hero-say { display: flex; align-items: center; gap: 10px; margin: 10px 0 24px; max-width: 34em; color: var(--dt2-muted); font-size: 15px; text-align: left; }
/* 很快就读到的话不露面 */
.dt2-steady { display: contents; }
.dt2-opening { flex: 1; display: flex; align-items: center; justify-content: center; gap: 12px; margin: 0; padding: 24px; color: var(--dt2-muted); font-size: 15px; animation: dt2-late 260ms ease-out 350ms backwards; }
@keyframes dt2-late { from { opacity: 0; } }
.dt2-building .dt2-art { animation: dt2-idle 5.4s ease-in-out infinite; }
@keyframes dt2-idle { 0%, 100% { transform: translateY(4px); } 50% { transform: translateY(-4px); } }

@media (prefers-reduced-motion: reduce) {
  :is(.dt2-home, .dt2-shell, .dt2-mirror, .dt2-wb-root, .dt2-toolcard, .dt2-wb-toolcard) :is(*, *::before, *::after) { animation-duration: 1ms; animation-delay: 0ms; animation-iteration-count: 1; transition-duration: 1ms; }
}

/* 电路图。题面和白板共享一张纸。图内的点沿传统电流方向走，不表示电子速度。 */
.dt2-still { width: 100%; max-width: 640px; min-width: 0; margin: 10px auto 16px; }
.dt2-still:not([data-dt2-figure="table"], [data-dt2-figure="diagram"], [data-dt2-figure="bars"]) { max-width: min(640px, max(420px, 64vh)); }
.dt2-dc {
  --dc-paper: var(--dt2-raised); --dc-ink: #25386b; --dc-current: #142369;
  --dc-active: var(--dt2-accent-ink); --dc-warm: var(--dt2-coral-ink); --dc-teal: var(--dt2-teal); --dc-light: #ffda72;
  color: var(--dt2-text); font-variant-numeric: tabular-nums; text-align: start;
  width: 100%; min-width: 0; max-width: 620px; margin: 8px auto; box-sizing: border-box;
  font-size: 14px; line-height: 1.55; container-type: inline-size;
}
body[data-ds-dark-theme] .dt2-dc { --dc-ink: #d8e2ff; --dc-current: #ffffff; --dc-light: #b97f1f; }
.dt2-dc-paper { display: block; width: 100%; height: auto; margin: 0 auto; color: var(--dc-ink); font-family: inherit; user-select: none; overflow: visible; }
/* 题图再高也要露出选项 */
.dt2-dc[data-dc-mode="question"] > .dt2-dc-paper { max-height: max(220px, 34vh); }
.dt2-dc-paper text { font-family: inherit; letter-spacing: normal; }
.dt2-dc-hot, .dt2-dc-pins g { cursor: pointer; outline: none; }
.dt2-dc-pins { touch-action: none; }
.dt2-dc-hot:focus-visible, .dt2-dc-pins g:focus-visible { outline: 2px solid var(--dc-active); outline-offset: 1px; }
.dt2-dc-hot:hover .dt2-dc-handle, .dt2-dc-pins g:hover > circle:first-child { fill: var(--dc-active); fill-opacity: .09; }
@keyframes dt2-dc-march { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -18; } }
@media (prefers-reduced-motion: no-preference) {
  .dt2-dc-pulse { animation-name: dt2-dc-march; animation-timing-function: linear; animation-iteration-count: infinite; animation-play-state: paused; }
  .dt2-dc-paper[data-running=true] .dt2-dc-pulse { animation-play-state: running; }
}
.dt2-dc-row, .dt2-dc-knob, .dt2-dc-builder, .dt2-dc-changes, .dt2-dc-guess {
  display: flex; gap: 6px 10px; align-items: center; flex-wrap: wrap; min-width: 0;
}
.dt2-dc-row + .dt2-dc-row, .dt2-dc-builder, .dt2-dc-knob, .dt2-dc-changes { margin-block-start: 6px; }
.dt2-dc-row:empty { display: none; }
.dt2-dc-knob input[type=range] { flex: 1 1 6em; min-width: 0; margin: 0; accent-color: var(--dc-active); height: 34px; }
.dt2-dc .dt2-dc-btn, .dt2-dc select, .dt2-dc input[type=number] {
  min-height: 34px; box-sizing: border-box; margin: 0; padding: 5px 9px; font: inherit;
  font-size: 13px; line-height: 1.4; border: 1px solid var(--dt2-line); border-radius: 9px;
  color: var(--dt2-text); background: var(--dt2-raised); box-shadow: none; cursor: pointer;
}
.dt2-dc input[type=number] { font: inherit; width: 7em; cursor: text; }
.dt2-dc .dt2-dc-btn:disabled { opacity: .45; cursor: default; }
.dt2-dc .dt2-dc-btn:not(:disabled):hover { background: var(--dt2-hover); }
.dt2-dc .dt2-dc-btn[aria-pressed=true], .dt2-dc button.dt2-dc-next { color: var(--dc-active); background: var(--dt2-tint); border-color: transparent; font-weight: 600; }
.dt2-dc .dt2-dc-btn:focus-visible, .dt2-dc input:focus-visible, .dt2-dc select:focus-visible { outline: 2px solid var(--dt2-accent); outline-offset: 2px; }
.dt2-dc-builder > span { flex: 1 1 10em; }
.dt2-dc .dt2-dc-tip, .dt2-dc-builder, .dt2-dc-changes, .dt2-dc-counter { font-size: 13px; color: var(--dt2-muted); }
.dt2-dc .dt2-dc-tip, .dt2-dc .dt2-dc-error { margin: 6px 0 0; line-height: 1.5; }
.dt2-dc-value, .dt2-dc-changes b, .dt2-dc .dt2-dc-error { color: var(--dc-warm); }
.dt2-dc-why { border-inline-start: 2px solid var(--dt2-tint-line); padding-inline-start: 12px; margin: 4px 0 10px; overflow-wrap: anywhere; }
.dt2-dc-why .dt2-dc-row { justify-content: space-between; }
.dt2-dc .dt2-dc-why p { color: var(--dt2-text); margin: 4px 0; line-height: 1.55; font-size: inherit; }
.dt2-dc-eq { overflow-x: auto; overflow-y: hidden; padding-block: 3px; color: var(--dc-ink); font-size: 16px; }
.dt2-dc-sum { display: flex; align-items: flex-start; gap: 10px; width: max-content; line-height: 1.5; font-variant-numeric: tabular-nums; }
.dt2-dc-term { display: grid; justify-items: center; min-width: 2em; }
.dt2-dc-term small { font: 13px/1.5 var(--dsw-font-family,system-ui,sans-serif); color: var(--dt2-muted); }
.dt2-dc details { margin-block-start: 6px; }
.dt2-dc summary { cursor: pointer; color: var(--dc-active); }
.dt2-dc .dt2-dc-foot { justify-content: space-between; }
@container (max-width: 370px) {
  .dt2-dc-row { gap: 5px 6px; }
  .dt2-dc .dt2-dc-btn { padding: 6px 8px; min-height: 38px; }
}
` + WRITE_STYLES

/** 放进宿主自己界面里的小按钮。每段回答下面都有一个，所以单独一小份，只用宿主的变量，和旁边的图标一个样子。 */
export const LEARN_STYLES = `
.dt2-learn { display: inline-flex; }
.dt2-learn > button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-width: 28px; height: 28px; padding: 0 6px; border: 0; border-radius: 8px; background: none; color: var(--dsw-alias-label-tertiary, #81858c); font: inherit; font-size: 13px; line-height: 1; white-space: nowrap; cursor: pointer; }
.dt2-learn > button:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, 0.06)); color: var(--dsw-alias-label-primary, #0f1115); }
.dt2-learn > button:focus-visible { outline: 2px solid var(--dsw-static-deepseek-500, #4176e6); outline-offset: 1px; }
`
