/**
 * 网页版的 DSH 有时放在子目录里（比如 /dsh/），接口也得跟着走。
 * 宿主在页面里写好了 <base href="./">。桌面版的自定义协议照旧从根目录请求。
 */
export function apiBase(base?: string): string {
  if (!base || !/^https?:/.test(base)) return '/diagnostic-tutor'
  // 开头只留一个斜杠，免得浏览器把双斜杠后面的目录名当成主机名。
  return new URL('diagnostic-tutor', base).pathname.replace(/^\/{2,}/, '/')
}

export const API_BASE = apiBase(typeof document === 'undefined' ? undefined : document.baseURI)
