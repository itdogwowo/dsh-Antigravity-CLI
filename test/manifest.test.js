import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

function readJson(relative) {
  return JSON.parse(readFileSync(join(root, relative), 'utf8'))
}

test('manifest declares a two-row subagent bundle with icon and locales', () => {
  const manifest = readJson('package.json')
  assert.equal(manifest.name, 'dsh-antigravity-cli')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.main, './index.js')
  assert.equal(manifest.exports['.'], './index.js')
  assert.equal(manifest.exports['./client'], './client.js')
  assert.equal(manifest.exports['./icon'], './icon.svg')
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json')
  assert.equal(manifest.exports['./subagent'], undefined)
  assert.equal(manifest.exports['./subagent/locale/*.json'], undefined)
  assert.equal(typeof manifest.engines.dsh, 'string')
  assert.ok(manifest.files.includes('index.js'))
  assert.ok(manifest.files.includes('subagent.js'))
  assert.ok(manifest.files.includes('lib/agy.js'))
  assert.ok(manifest.files.includes('client.js'))
  assert.ok(manifest.files.includes('icon.svg'))
  assert.equal(manifest.dependencies['@deepseek-ai/schemastery'], '~3.21.0')
  assert.equal(existsSync(join(root, 'client.js')), true)
  assert.equal(existsSync(join(root, 'index.js')), true)
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-slots'))
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'))

  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /name: dsh-antigravity-cli\n/)
  assert.match(patch, /name: '@deepseek-ai\/dsh-tool-subagent'/)
  assert.match(patch, /provider: antigravity/)
  assert.match(patch, /toolName: subagent_antigravity/)
  assert.match(patch, /maxDepth: provider-managed/)
  assert.ok(!patch.includes('id: dsh-antigravity-cli\n'))
})

test('every locale carries non-empty plugin metadata', () => {
  for (const locale of ['en', 'zh', 'zh-CN', 'zh-TW']) {
    const meta = readJson(`locale/${locale}.json`).meta
    assert.equal(typeof meta.title, 'string')
    assert.equal(typeof meta.description, 'string')
    assert.ok(meta.title.length > 0, `${locale} title is empty`)
    assert.ok(meta.description.length > 20, `${locale} description is too short`)
    assert.equal(meta.detail, undefined, 'no preview document is declared')
  }
})

test('icon is self-contained SVG under the display limit', () => {
  const iconPath = join(root, 'icon.svg')
  const icon = readFileSync(iconPath, 'utf8')
  assert.ok(statSync(iconPath).size < 256 * 1024)
  assert.match(icon, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.doesNotMatch(icon, /<script|<image|<foreignObject|<style/i)
})
