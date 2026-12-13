import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { legacy } from '../../master-craft/tests/legacy-inventory.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const restore = join(root, 'lab/optional/restore.mjs')
const run = (...args) => execFileSync(process.execPath, args, { encoding: 'utf8', stdio: 'pipe' })
const inventory = dir => JSON.parse(run(join(dir, 'master-craft/scripts/inventory.mjs'), '--local', '--json')).skills

test('default inventory contains no optional collection', () => {
  assert.equal(existsSync(join(root, 'collections/matt-pocock-skills')), false)
  assert.equal(inventory(root).some(item => item.origin === 'matt-pocock'), false)
})

test('restore all files with original bytes, modes, symlink, MIT notice and 39 policies', t => {
  const dir = mkdtempSync(join(tmpdir(), 'matt-restore-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'collections'))
  const target = join(dir, 'collections/matt-pocock-skills')
  run(restore, target)
  assert.throws(() => run(restore, target), /EEXIST/)
  const tree = 'b28a8f2a1f8c5f5d914085159c9ec4bfc0d523e9'
  const records = execFileSync('git', ['ls-tree', '-rz', tree], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  assert.equal(records.length, 224)
  for (const record of records) {
    const [header, name] = record.split('\t')
    const [mode, , oid] = header.split(' ')
    const file = join(target, name)
    const stat = lstatSync(file)
    assert.equal(stat.isSymbolicLink() ? '120000' : (stat.mode & 0o111) ? '100755' : '100644', mode, name)
    const bytes = stat.isSymbolicLink() ? Buffer.from(readlinkSync(file)) : readFileSync(file)
    assert.equal(createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex'), oid, name)
  }
  assert.deepEqual(readFileSync(join(target, 'LICENSE')), readFileSync(join(root, 'lab/optional/LICENSE')))
  mkdirSync(join(dir, 'master-craft/scripts'), { recursive: true })
  for (const name of ['inventory.mjs', 'routing-policy.mjs']) {
    const script = join('master-craft/scripts', name)
    copyFileSync(join(root, script), join(dir, script))
  }
  assert.equal(legacy.length, 39)
  assert.deepEqual(inventory(dir), legacy)
})

test('missing history leaves no partial copy', t => {
  const dir = mkdtempSync(join(tmpdir(), 'matt-missing-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'lab/optional'), { recursive: true })
  const copy = join(dir, 'lab/optional/restore.mjs')
  copyFileSync(restore, copy)
  const target = join(dir, 'new')
  assert.throws(() => run(copy, target), /Missing Git history/)
  assert.equal(existsSync(target), false)
})
