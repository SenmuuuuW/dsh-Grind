/**
 * 构建零安装纯静态在线试玩站（dist-playground/），可直接部署到 Cloudflare Pages / EdgeOne Pages / GitHub Pages。
 * 用法：node tools/playground/build.mjs [输出目录，默认 dist-playground]
 */
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, extname, join, resolve } from 'node:path'

import { readReadme } from './readme.mjs'

const root = resolve(import.meta.dirname, '../..')
const out = resolve(root, process.argv[2] ?? 'dist-playground')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

// 1. 收集实验插画并复制到输出目录 art/，避免把大量图片打进 JS 单文件
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const artRoot = join(root, 'src/client/lecture/art')
const artMap = {}
for (const rel of readdirSync(artRoot, { recursive: true })) {
  const relStr = String(rel).replace(/\\/g, '/')
  if (!relStr.endsWith('.webp')) continue
  const dest = join(out, 'art', relStr)
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(join(artRoot, relStr), dest)
  artMap[relStr.slice(0, -5)] = `./art/${relStr}`
}

// 2. 图片和字体放成单独的文件，用到哪张才下载哪张；塞进 JS 的话，第一次打开要多等好几兆
const files = new Map()
const addFile = (path) => {
  const bytes = readFileSync(path)
  const name = `${basename(path, extname(path))}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}${extname(path)}`
  files.set(name, bytes)
  return `./files/${name}`
}
const asFiles = {
  name: 'as-files',
  load: (id) => /\.(webp|woff2)$/.test(id) ? { code: `export default ${JSON.stringify(addFile(id))}`, moduleType: 'js' } : null,
}

// 3. 使用仓库已有的 rolldown 打包成纯静态 JS
const require = createRequire(join(root, 'package.json'))
const { build } = await import(createRequire(require.resolve('tsdown')).resolve('rolldown'))
const { output } = await build({
  input: join(import.meta.dirname, 'app.tsx'),
  platform: 'browser',
  cwd: root,
  write: false,
  logLevel: 'warn',
  moduleTypes: { '.svg': 'dataurl' },
  plugins: [asFiles],
  transform: {
    define: {
      'process.env.NODE_ENV': '"production"',
      __PLAYGROUND_ART__: JSON.stringify(artMap),
      __README__: JSON.stringify(readReadme(root, addFile)),
      __VERSION__: JSON.stringify(version),
    },
  },
  output: { format: 'iife', minify: true, codeSplitting: false },
})

const reactDom = createRequire(require.resolve('react-dom'))
const notices = [
  ...['NOTICE', 'LICENSE', 'licenses/CC-BY-NC-SA-4.0.txt', 'src/client/lecture/fonts/LICENSE'].map((p) => join(root, p)),
  join(require.resolve('react/package.json'), '../LICENSE'),
  join(require.resolve('react-dom/package.json'), '../LICENSE'),
  join(reactDom.resolve('scheduler/package.json'), '../LICENSE'),
  join(require.resolve('katex/package.json'), '../LICENSE'),
]
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n\n')
  .replace(/\*\//g, '* /')

const js = `/*!\n${notices}\n*/\n${output[0].code}`
writeFileSync(join(out, 'app.js'), js)
mkdirSync(join(out, 'files'), { recursive: true })
for (const [name, bytes] of files) writeFileSync(join(out, 'files', name), bytes)

const html = `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect x='1.5' y='2.5' width='13' height='9' rx='1.5' fill='none' stroke='%233f64e8' stroke-width='1.5'/><path d='M5.5 14 7 11.5M10.5 14 9 11.5M4.5 8.5C6 5 7 9.5 8.5 7' fill='none' stroke='%233f64e8' stroke-width='1.5' stroke-linecap='round'/></svg>" />
  <title>DSH-Grind 在线试玩</title>
  <meta name="description" content="不用安装，先听一节一分钟的白板课，再动手做几百个数学、物理、计算机和工程实验。" />
</head>
<body>
  <div id="root"></div>
  <script src="./app.js" defer></script>
</body>
</html>
`
writeFileSync(join(out, 'index.html'), html)


const sizeMB = (Buffer.byteLength(js, 'utf8') / 1024 / 1024).toFixed(2)
console.log(`Built static playground -> ${out} (app.js: ${sizeMB} MB, art files: ${Object.keys(artMap).length}, other files: ${files.size})`)
