/** 主图的样子。颜色和别的图一样：蓝是讲的东西，橙是学习者自己的，红是错的，绿是对的。 */
export const SCENE_STYLES = `
.dt2-wb-figure .dt2-wb-scene-text, .dt2-wb-figure .dt2-wb-scene-note, .dt2-wb-figure .dt2-wb-scene-new, .dt2-wb-figure .dt2-wb-scene-aside { text-anchor: middle; font-family: var(--dsw-font-family, system-ui); font-size: 15px; font-weight: 600; }
.dt2-wb-figure .dt2-wb-scene-note { font-size: 12.5px; font-weight: 400; fill: var(--dt2-muted); }
.dt2-wb-figure .dt2-wb-scene-aside { font-size: 14px; paint-order: stroke; stroke: var(--dt2-raised); stroke-width: 6px; stroke-linejoin: round; }
.dt2-wb-twins { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; }
.dt2-wb-figname { margin: 0 0 6px; text-align: center; font-size: 0.82em; line-height: 1.45; color: var(--dt2-muted); text-wrap: balance; }
.dt2-wb-scene { --p: var(--dt2-accent); } .dt2-wb-scene [data-tone="mine"] { --p: var(--mine); --ink: var(--dt2-amber-ink); } .dt2-wb-scene [data-tone="wrong"] { --p: var(--dt2-coral); --ink: var(--dt2-coral-ink); } .dt2-wb-scene [data-tone="right"] { --p: var(--dt2-green); --ink: var(--dt2-green); }
.dt2-wb-figure [data-tone] :is(.dt2-wb-scene-text, .dt2-wb-scene-aside) { fill: var(--ink); }
.dt2-wb-scene-card { fill: color-mix(in srgb, var(--p) 10%, var(--dt2-raised)); stroke: var(--p); stroke-width: 1.8; stroke-linejoin: round; } .dt2-wb-scene-shade { fill: var(--p); opacity: 0.13; }
[data-look="bright"] > g > .dt2-wb-scene-card { fill: color-mix(in srgb, var(--p) 24%, var(--dt2-raised)); stroke-width: 2.8; }
[data-look="ghost"] > g > .dt2-wb-scene-card { fill: var(--dt2-raised); stroke-dasharray: 5 6; } [data-look="ghost"] > g > .dt2-wb-scene-shade { opacity: 0; }
.dt2-wb-figure [data-look="ghost"] .dt2-wb-scene-text { fill: color-mix(in srgb, var(--p) 78%, var(--dt2-text)); }
.dt2-wb-scene-line path { fill: none; stroke: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); stroke-width: 2.4; stroke-linecap: round; } .dt2-wb-scene-line path[data-thick] { stroke-width: 6; } .dt2-wb-scene-line[data-look="bright"] path { stroke: var(--p); stroke-width: 4; }
.dt2-wb-scene-line path[data-bond="near"] { fill: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); stroke-width: 1; stroke-linejoin: round; } .dt2-wb-scene-line path[data-bond="far"] { stroke-width: 2; stroke-linecap: butt; }
.dt2-wb-scene-tip { fill: color-mix(in srgb, var(--p) 74%, var(--dt2-text)); fill: context-stroke; }
/* 主图是这节课的主角，纸面带一点蓝，不是一张白卡片 */
.dt2-wb-figure.dt2-wb-scene .dt2-wb-paper { background: radial-gradient(130% 100% at 50% 0%, color-mix(in srgb, var(--dt2-accent) 15%, var(--dt2-raised)), color-mix(in srgb, var(--dt2-accent) 5%, var(--dt2-raised)) 72%); }
.dt2-wb-scene-thing image { transition: opacity 300ms, filter 300ms; } .dt2-wb-scene-thing[data-look="ghost"] image { opacity: 0.4; filter: grayscale(1); }
/* 前面几段写过的，缩成一行留在上面 */
.dt2-wb-earlier { display: flex; flex-direction: column; gap: 2px; padding-bottom: 10px; border-bottom: 1px dashed color-mix(in srgb, var(--dt2-accent) 34%, transparent); }
.dt2-wb-earlier > span { color: var(--dt2-muted); font-family: var(--dsw-font-family, system-ui); font-size: 12px; }
.dt2-wb-earlier > button { margin: 0 -8px; padding: 3px 8px; border: 0; border-radius: 8px; background: none; color: color-mix(in srgb, var(--dt2-text) 72%, var(--dt2-board)); font: inherit; font-size: 0.86em; line-height: 1.6; text-align: left; cursor: pointer; transition: background-color 160ms; }
.dt2-wb-earlier > button:hover { background: var(--dt2-tint); }
/* 主图旁边的板书：画通一步写一行，一行接一行往下长。左边一条线串起来，看得出是一步推一步 */
.dt2-wb-group[data-scene] .dt2-wb-note:not([data-style]) { padding: 2px 0 2px 22px; font-size: 1.12em; line-height: 1.75; }
.dt2-wb-group[data-scene] .dt2-wb-note:not([data-style])::before { content: ''; position: absolute; top: 0.72em; bottom: 0.5em; left: 5px; width: 3px; border-radius: 9px; background: linear-gradient(var(--dt2-accent), color-mix(in srgb, var(--dt2-accent) 18%, transparent)); }
.dt2-wb-group[data-scene] .dt2-wb-note:not([data-style])::after { content: ''; position: absolute; top: 0.62em; left: 0; width: 13px; height: 13px; border-radius: 50%; background: var(--dt2-accent); box-shadow: 0 0 0 4px var(--dt2-board); }
.dt2-wb-scene-dot circle { fill: var(--dt2-coral); stroke: var(--dt2-raised); stroke-width: 1.5; } .dt2-wb-scene-dot[data-look="bright"] text { fill: var(--dt2-coral-ink); }
.dt2-wb-scene-shape { fill: color-mix(in srgb, var(--p) 13%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--p) 80%, var(--dt2-text)); stroke-width: 2.6; stroke-linejoin: round; } .dt2-wb-scene-shape[data-look="ghost"] { fill: none; stroke-dasharray: 5 7; } .dt2-wb-scene-shape[data-look="bright"] { fill: color-mix(in srgb, var(--p) 26%, var(--dt2-raised)); }
.dt2-wb-scene-block path { stroke: color-mix(in srgb, var(--p) 62%, var(--dt2-text)); stroke-linecap: round; } .dt2-wb-scene-body { fill: var(--p); stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); stroke-width: 2; } .dt2-wb-scene-shine { fill: #ffffff; opacity: 0.55; }
.dt2-wb-scene-palm { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--p) 62%, var(--dt2-text)); stroke-width: 1.8; }
.dt2-wb-scene-block[data-look="bright"] .dt2-wb-scene-body { stroke-width: 4; }
.dt2-wb-scene-open { fill: var(--mine); fill-opacity: 0; stroke: none; cursor: pointer; } .dt2-wb-scene-open:is(:hover, :focus-visible) { fill-opacity: 0.32; outline: none; }
.dt2-wb-scene-word rect { fill: var(--dt2-fill); } .dt2-wb-figure .dt2-wb-scene-word text { fill: var(--dt2-on-fill); } .dt2-wb-figure .dt2-wb-scene-word .dt2-wb-scene-note { opacity: 0.92; } .dt2-wb-scene-leader { fill: none; stroke: var(--dt2-fill); stroke-width: 2.4; stroke-linecap: round; }
.dt2-wb-lost { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 10px 4px 2px; color: var(--dt2-coral-ink); font-size: 13px; } .dt2-wb-lost > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; }
.dt2-wb-wonder { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 10px 4px 2px; color: var(--dt2-muted); font-size: 13px; } .dt2-wb-wonder > .dt2-chip { min-height: 32px; padding: 0 12px; border-radius: 99px; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 13px; } .dt2-wb-wonder > .dt2-chip:hover { background: color-mix(in srgb, var(--dt2-amber) 24%, transparent); color: var(--dt2-amber-ink); }
.dt2-wb-scene-line path[data-film] { stroke: transparent; stroke-width: 24; } .dt2-wb-scene-membrane circle { fill: color-mix(in srgb, var(--p) 58%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--p) 80%, var(--dt2-text)); stroke-width: 1.2; }
.dt2-wb-figure .dt2-wb-scene-line .dt2-wb-scene-membrane path { stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-raised)); stroke-width: 1.4; }
.dt2-wb-scene-ion { --i: var(--dt2-accent); } .dt2-wb-scene-ion[data-tint="amber"] { --i: var(--dt2-amber); } .dt2-wb-scene-ion[data-tint="coral"] { --i: var(--dt2-coral); } .dt2-wb-scene-ion[data-tint="green"] { --i: var(--dt2-green); }
.dt2-wb-scene-ion circle { fill: color-mix(in srgb, var(--i) 22%, var(--dt2-raised)); stroke: var(--i); stroke-width: 1.8; } .dt2-wb-figure .dt2-wb-scene-ion text { text-anchor: middle; font-family: var(--dsw-font-family, system-ui); font-size: 11.5px; font-weight: 700; fill: var(--dt2-text); }
/* 实验仪器：玻璃是细线加一层很淡的底，里面的东西才有颜色 */
.dt2-wb-ware { --g: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); } .dt2-wb-ware path, .dt2-wb-ware-pipe path { vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-linejoin: round; }
.dt2-wb-ware-body { fill: color-mix(in srgb, var(--dt2-raised) 78%, transparent); } .dt2-wb-ware-body[data-metal] { fill: color-mix(in srgb, var(--dt2-text) 34%, var(--dt2-raised)); stroke: var(--g); stroke-width: 1.8; }
.dt2-wb-ware-body[data-paint] { fill: color-mix(in srgb, var(--p) 26%, var(--dt2-raised)); fill-rule: evenodd; } .dt2-wb-ware path.dt2-wb-ware-limb { vector-effect: none; fill: none; stroke: color-mix(in srgb, var(--dt2-text) 72%, var(--p)); } .dt2-wb-ware path.dt2-wb-ware-limb[data-shirt] { stroke: color-mix(in srgb, var(--p) 78%, var(--dt2-raised)); }
.dt2-wb-ware-rim { fill: none; stroke: var(--g); stroke-width: 2.2; } [data-look="bright"] > .dt2-wb-ware > .dt2-wb-ware-rim { stroke: var(--p); stroke-width: 3; }
.dt2-wb-ware-marks { fill: none; stroke: var(--g); stroke-width: 1; opacity: 0.6; } .dt2-wb-ware-solid { fill: color-mix(in srgb, var(--dt2-text) 46%, var(--dt2-raised)); stroke: var(--g); stroke-width: 1.4; }
.dt2-wb-ware-cork { fill: color-mix(in srgb, var(--dt2-amber) 52%, var(--dt2-raised)); stroke: color-mix(in srgb, var(--dt2-amber) 70%, var(--dt2-text)); stroke-width: 1.4; }
.dt2-wb-ware-liquid { --l: var(--dt2-accent); --d: 24%; } .dt2-wb-ware-liquid > rect { fill: color-mix(in srgb, var(--l) var(--d), var(--dt2-raised)); } .dt2-wb-ware-liquid > path { stroke: color-mix(in srgb, var(--l) 70%, var(--dt2-text)); stroke-width: 1.6; } .dt2-wb-ware-liquid > circle { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--l) 60%, var(--dt2-text)); stroke-width: 1.1; opacity: 0.9; }
.dt2-wb-ware-liquid[data-liquid="blue"] { --l: #2f7df0; --d: 58%; } .dt2-wb-ware-liquid[data-liquid="green"] { --l: #2ea36b; --d: 52%; } .dt2-wb-ware-liquid[data-liquid="yellow"] { --l: #eabf1c; --d: 58%; } .dt2-wb-ware-liquid[data-liquid="orange"] { --l: #ef8a2b; --d: 60%; } .dt2-wb-ware-liquid[data-liquid="red"] { --l: #d8433f; --d: 56%; }
.dt2-wb-ware-liquid[data-liquid="pink"] { --l: #ef6fa8; --d: 46%; } .dt2-wb-ware-liquid[data-liquid="purple"] { --l: #8a3cc4; --d: 62%; } .dt2-wb-ware-liquid[data-liquid="brown"] { --l: #97592b; --d: 60%; } .dt2-wb-ware-liquid[data-liquid="white"] { --l: #aab6c6; --d: 46%; }
.dt2-wb-ware-red path { stroke: var(--dt2-coral); stroke-width: 2.4; } .dt2-wb-ware-red circle { fill: var(--dt2-coral); } .dt2-wb-ware-flame path { fill: var(--dt2-amber); opacity: 0.85; } .dt2-wb-ware-flame path[data-inner] { fill: var(--dt2-coral); opacity: 0.8; }
.dt2-wb-ware-pipe > path { fill: none; stroke: color-mix(in srgb, var(--p) 46%, var(--dt2-text)); stroke-width: 9; stroke-linecap: butt; } .dt2-wb-ware-pipe > path[data-inside] { stroke: var(--dt2-raised); stroke-width: 5; } .dt2-wb-ware-pipe[data-solid] > path[data-inside] { stroke: color-mix(in srgb, var(--dt2-amber) 34%, var(--dt2-raised)); stroke-width: 10; } .dt2-wb-ware-pipe[data-solid] > path:first-child { stroke-width: 14; }
.dt2-wb-ware-lead { fill: none; stroke: color-mix(in srgb, var(--dt2-text) 55%, var(--dt2-raised)); stroke-width: 1.3; } circle.dt2-wb-ware-lead { fill: var(--dt2-text); stroke: none; }
.dt2-wb-ware-pipe > path[data-flow] { fill: var(--dt2-coral); stroke: var(--dt2-raised); stroke-width: 1.6; } .dt2-wb-ware-pipe > circle { fill: var(--dt2-raised); stroke: color-mix(in srgb, var(--p) 60%, var(--dt2-text)); stroke-width: 1.2; }
.dt2-wb-scene-shape[data-tiny] { fill: color-mix(in srgb, var(--p) 72%, var(--dt2-raised)); stroke-width: 1.4; }
.dt2-wb-scene-gates .dt2-wb-scene-shape { fill: color-mix(in srgb, var(--dt2-amber) 55%, var(--dt2-raised)); stroke: var(--dt2-amber); }
`
