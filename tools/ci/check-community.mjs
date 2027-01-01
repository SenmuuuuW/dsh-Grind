// Offline checks for the documents a visitor sees. Archived design notes refer to older trees.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { parse } from 'yaml'

const read = path => readFileSync(path, 'utf8')
const forms = ['bug', 'suggestion', 'voice']
const pages = [
  'README.md', 'README.en.md', 'CONTRIBUTING.md', 'CONTRIBUTING.en.md',
  'SECURITY.md', 'CODE_OF_CONDUCT.md', 'docs/guide.md', 'docs/development.md',
  'src/client/ui/art/README.md', 'src/client/lecture/fonts/README.md',
  '.github/pull_request_template.md',
]
const root = resolve('.')
const slug = heading => heading.toLowerCase().trim().replace(/[^\p{L}\p{N}_ \-]/gu, '').replaceAll(' ', '-')
function links(path, text) {
  // Ignore examples and comments. Include HTML used by the bilingual README banners.
  const body = text.replace(/^(\x60{3}|~~~)[^\n]*\n[\s\S]*?^\1\s*$/gm, '').replace(/<!--[\s\S]*?-->/g, '')
  const targets = [
    ...Array.from(body.matchAll(/\]\(\s*<?([^<>\s)]+)>?/g), m => m[1]),
    ...Array.from(body.matchAll(/<(?:a|img)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/gi), m => m[1]),
  ]
  for (const ref of targets) {
    if (/^(?:https?:|mailto:)/i.test(ref)) continue
    if (/^README(?:\.en)?\.md$/.test(path) && ['../../releases', '../../issues/new/choose'].includes(ref)) continue
    const [file, hash] = ref.split('#').map(decodeURIComponent)
    const dest = file ? resolve(dirname(path), file.split('?')[0]) : resolve(path)
    const rel = relative(root, dest)
    assert(!(rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) && existsSync(dest),
      path + ' has a missing or out-of-tree link: ' + ref)
    if (hash && dest.endsWith('.md')) {
      const content = read(dest)
      const ids = Array.from(content.matchAll(/^#{1,6}\s+(.+)$/gm), m => slug(m[1]))
      assert(ids.includes(hash) || content.includes('id="' + hash + '"'), path + ' has a missing anchor: ' + hash)
    }
  }
}
for (const path of pages) {
  const text = read(path)
  assert(text.trim(), path + ' is empty')
  links(path, text)
}
const names = new Set()
for (const kind of forms) {
  const path = '.github/ISSUE_TEMPLATE/' + kind + '.yml'
  const form = parse(read(path))
  assert(form.name?.trim() && !names.has(form.name) && form.description?.trim(), path)
  names.add(form.name)
  assert(Array.isArray(form.body) && form.body.length > 0, path)
  const ids = new Set()
  for (const item of form.body) {
    const attrs = item.attributes
    if (item.type === 'markdown') {
      assert(attrs.value.trim(), path)
      links(path, attrs.value)
      continue
    }
    assert(['input', 'textarea', 'dropdown', 'checkboxes'].includes(item.type), path)
    assert(item.id && /^[\w-]+$/.test(item.id) && !ids.has(item.id), path + ' invalid or duplicate field ID')
    assert(attrs.label.trim(), path)
    if (item.validations) assert.equal(typeof item.validations.required, 'boolean', path)
    if (['dropdown', 'checkboxes'].includes(item.type)) assert(attrs.options?.length, path)
    ids.add(item.id)
  }
  assert(form.body.some(f => f.validations?.required === true), path + ' needs a required input')
}
const workflow = parse(read('.github/workflows/ci.yml'))
assert.deepEqual(workflow.permissions, { contents: 'read' })
assert('pull_request' in workflow.on && !('pull_request_target' in workflow.on))
for (const job of Object.values(workflow.jobs)) assert(!job.permissions, 'CI jobs must inherit read-only permissions')

// 发 npm：检查和打包那一步拿不到发布的权限，发布那一步要先经维护者同意
const release = parse(read('.github/workflows/release.yml'))
assert.deepEqual(release.on, { push: { tags: ['v*'] } })
assert.deepEqual(release.permissions, { contents: 'read' })
assert(!release.jobs.package.permissions, 'The packaging job must not be able to publish')
assert.deepEqual(release.jobs.publish.permissions, { 'id-token': 'write' })
assert.equal(release.jobs.publish.environment, 'npm')
assert.equal(release.jobs.publish.needs, 'package')

for (const job of [...Object.values(workflow.jobs), ...Object.values(release.jobs)]) {
  for (const step of job.steps) {
    if (!step.uses) continue
    assert(/@[0-9a-f]{40}$/.test(step.uses), 'Pin actions to a full commit SHA')
    if (step.uses.startsWith('actions/checkout@')) assert.equal(step.with?.['persist-credentials'], false)
  }
}
console.log('Public docs, issue forms and CI policy passed.')
