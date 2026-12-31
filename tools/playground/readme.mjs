/**
 * 安装页的字全部取自 README，一个字不改；README 改了，重新构建就跟着变。
 * 只认 README 里用到的那几样写法。标题改了名、找不到，就让构建失败，不留一块空白。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const REPO = 'https://github.com/SenmuuuuW/dsh-Grind'
const COPY = '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 7.5h8.5v8.5H7.5zM12.5 7.5V4H4v8.5h3.5"/></svg>'
const PAGES = {
  zh: { file: 'README.md', install: '安装', update: '更新和卸载', faq: '常见问题', features: '功能', picks: ['用自己的课本', '往年卷子', '换你来讲', '排课和复习'] },
  en: { file: 'README.en.md', install: 'Install', faq: 'FAQ', features: 'Features', picks: ['Your own textbook', 'Past papers', 'Now you teach', 'Planning and review'] },
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const linkTo = (to) => /^https?:/.test(to) ? to : to.startsWith('#') ? `${REPO}${to}` : to.startsWith('../../') ? `${REPO}/${to.slice(6)}` : `${REPO}/blob/main/${to}`

/** `addFile`：把图放进输出目录，交回网址。 */
export function readReadme(root, addFile) {
  const inline = (text) => escape(text)
    .replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `<img src="${addFile(join(root, src))}" alt="${alt}" loading="lazy">`)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, to) => `<a href="${linkTo(to)}" target="_blank" rel="noreferrer noopener">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')

  const render = (lines) => {
    const html = []
    /** 还没关上的列表，从外到里。 */
    const open = []
    const close = (depth) => { while (open.length > depth) html.push(`</li></${open.pop()}>`) }
    for (const line of lines) {
      const item = /^( *)(-|\d+\.) (.*)$/.exec(line)
      if (item) {
        const depth = item[1] === '' ? 1 : 2
        close(depth)
        if (open.length === depth) html.push('</li>')
        else { open.push(item[2] === '-' ? 'ul' : 'ol'); html.push(`<${open.at(-1)}>`) }
        html.push(`<li>${inline(item[3])}`)
      } else if (line.trim() === '') continue
      else {
        close(0)
        if (/^<\/?details>$|^<summary>[^<]*<\/summary>$/.test(line)) html.push(line)
        else if (/^[<#|>]|^```|^\s/.test(line)) throw new Error(`README 里有还不会排的写法：${line}`)
        else html.push(`<p>${inline(line)}</p>`)
      }
    }
    close(0)
    return html.join('')
  }

  return Object.fromEntries(Object.entries(PAGES).map(([locale, page]) => {
    const text = readFileSync(join(root, page.file), 'utf8').replace(/\r/g, '')
    const need = (found, what) => { if (!found) throw new Error(`${page.file} 里找不到：${what}`); return found }
    const section = (source, mark, name) => {
      const all = source.split('\n')
      const at = all.indexOf(`${mark} ${name}`)
      need(at >= 0, name)
      const rest = all.slice(at + 1)
      const end = rest.findIndex((line) => /^#+ /.test(line) && line.indexOf(' ') <= mark.length)
      return rest.slice(0, end < 0 ? undefined : end)
    }
    const install = section(text, '##', page.install)
    const cut = page.update ? install.indexOf(`### ${page.update}`) : install.length
    need(cut >= 0, page.update)
    const faq = []
    for (const line of section(text, '##', page.faq)) {
      const ask = /^\*\*(.+)\*\*$/.exec(line)
      if (ask) faq.push({ ask: ask[1], lines: [] })
      else if (faq.length > 0) faq.at(-1).lines.push(line)
    }
    const features = section(text, '##', page.features).join('\n')
    return [locale, {
      install: page.install, update: page.update ?? '', faqName: page.faq, featuresName: page.features,
      slogan: need(/banner-\w+\.webp"[^>]*alt="DSH-Grind[。.] ?([^"]+)"/.exec(text)?.[1], '横幅上的话'),
      intro: render([need(text.split('\n').find((line) => line.startsWith('DSH-Grind ')), '开头的介绍')]),
      independent: need(text.split('\n').find((line) => /^DSH-Grind (和深度求索|is not affiliated)/.test(line)), '没有隶属关系的声明'),
      installHtml: render(install.slice(0, cut)).replaceAll('<code>dsh-grind</code>', `<button type="button" class="pg-name" data-copy="dsh-grind"><code>dsh-grind</code>${COPY}</button>`),
      updateHtml: render(install.slice(cut + 1)),
      faq: faq.map(({ ask, lines }) => ({ ask, html: render(lines) })),
      features: page.picks.map((name) => {
        const lines = section(features, '###', name)
        const pictures = [...lines.join('\n').matchAll(/<img src="([^"]+)"[^>]*alt="([^"]*)"/g)]
        const shot = pictures.find(([, src]) => src.includes('route')) ?? pictures[0]
        return { name, html: render([need(lines.find((line) => line.trim() !== ''), name)]), ...(shot ? { src: addFile(join(root, shot[1])), alt: shot[2] } : {}) }
      }),
    }]
  }))
}
