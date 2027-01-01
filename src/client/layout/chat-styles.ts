/**
 * 导师对话的样子。消息、公式、贴图、停下、授权确认这些还是宿主的，
 * 去掉跟学习无关的：发起说明、用时、用量、点赞、分支，输入框的提示也换成自己的话。
 * 访问模式要留着：把小抄存进工作区，得在那里放开。
 *
 * 只认宿主写在标签上的标记（rc.5 `data-slot`、`data-chat-*`、`data-composer-*`），不碰带乱码的类名；
 * 宿主哪天改了标记，最多是多露出一行，不影响说话。只对 `.dt2-chat-body` 里面生效。
 * 插槽外面那层的 `display` 是宿主写死在标签上的，盖不过，所以藏的是里面的东西。
 */
export const CHAT_STYLES = `
/* 「收到执行请求」是插件替学习者发的话。他自己点的、写的那句，由 views/said-row.tsx 画成他的气泡 */
.dt2-chat-body [data-chat-flow-key]:has(> [data-slot] > [data-turn-trigger]) { display: none; }
/* 「已完成，用时 N 秒」；停下了、出错了没有秒数，照样露出来 */
.dt2-chat-body [data-chat-flow-kind="turn-process"]:has([data-turn-process] span span) { display: none; }
/* 回答和自己的话下面只留「复制」和时间。「分支」会在左栏里多出一个普通会话，更不能留 */
.dt2-chat-body [data-slot="conversation.chat.assistant-actions"] *,
.dt2-chat-body [data-slot="conversation.chat.assistant-actions"] ~ button,
.dt2-chat-body [data-slot="conversation.chat.assistant-actions"] ~ * > :not(:last-child),
.dt2-chat-body [data-slot="conversation.chat.user-actions"] *,
.dt2-chat-body [data-composer-dock] { display: none; }
.dt2-chat-body [data-slot="conversation.input.placeholder"] { font-size: 0; }
.dt2-chat-body [data-slot="conversation.input.placeholder"]::after { content: var(--dt2-ask); font-size: 14px; }
.dt2-chat-body [data-composer-seat] { padding-bottom: 14px; }
.dt2-said { display: flex; justify-content: flex-end; }
.dt2-said > div { max-width: min(var(--dsh-chat-bubble-max-width, 525px), 82%); min-width: 0; box-sizing: border-box; padding: 10px 16px; border-radius: var(--dsw-radius-xl, 20px); background: var(--dsw-specific-bubble, rgba(77, 107, 254, 0.12)); color: var(--dsw-alias-label-primary); font-size: var(--dsh-content-font-size, 14px); line-height: calc(22px + var(--dsh-content-font-delta, 0px)); white-space: pre-wrap; overflow-wrap: anywhere; }
`
